"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");
const { readSource, MANIFEST, EXACT_SOURCE, build, createArtifacts, assembleLocalizer, readManifest } = require("../lib/构建汉化.js");
const { planMerge } = require("../data/合并译文.js");
const { loadPayload } = require("../lib/汉化沙箱.js");
const { loadBaselineSource } = require("../data/对比译文.js");
const { verifyInstalledBuild, readAsarFile } = require("../lib/安装产物.js");

function writeAsar(destination, contents) {
  const header = { files: {} }, buffers = [];
  let offset = 0;
  for (const [name, text] of contents) {
    const parts = name.split("/");
    let parent = header;
    for (const part of parts.slice(0, -1)) parent = parent.files[part] ||= { files: {} };
    const buffer = Buffer.from(text);
    parent.files[parts.at(-1)] = { size: buffer.length, offset: String(offset) };
    buffers.push(buffer); offset += buffer.length;
  }
  const json = Buffer.from(JSON.stringify(header));
  const headerSize = 8 + Math.ceil(json.length / 4) * 4;
  const prefix = Buffer.alloc(8 + headerSize);
  prefix.writeUInt32LE(4, 0); prefix.writeUInt32LE(headerSize, 4);
  prefix.writeUInt32LE(headerSize - 4, 8); prefix.writeUInt32LE(json.length, 12);
  json.copy(prefix, 16);
  fs.writeFileSync(destination, Buffer.concat([prefix, ...buffers]));
}

async function runBuildTests() {
  let passed = 0;
  const test = (name, fn) => { try { fn(); passed++; } catch (error) { throw new Error(name + "：" + error.message, { cause: error }); } };
  const artifacts = createArtifacts();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "postman-zh-build-"));
  try {
    test("清洁目录构建、重复构建及纯检查", () => {
      assert.throws(() => build({ root: temp, check: true }), /缺失或过期/);
      assert.equal(build({ root: temp }).changed, 5);
      const file = path.join(temp, "payload/zh-localize.js"), before = fs.statSync(file).mtimeMs;
      assert.equal(build({ root: temp }).changed, 0);
      assert.equal(build({ root: temp, check: true }).changed, 0);
      assert.equal(fs.statSync(file).mtimeMs, before);
      assert.deepEqual([...createArtifacts({ read: name => readSource(name).replace(/\n/g, "\r\n").replace(/\r\n/g, "\n") }).outputs], [...artifacts.outputs]);
    });
    test("缺失源文件和语法错误保留所有既有产物", () => {
      const before = [...artifacts.outputs.keys()].map(name => fs.readFileSync(path.join(temp, name), "utf8"));
      for (const broken of [() => { throw new Error("source missing"); }, () => "syntax !!!"]) {
        assert.throws(() => build({ root: temp, read: name => name.endsWith("runtime/styles.js") ? broken() : readSource(name) }));
        assert.deepEqual([...artifacts.outputs.keys()].map(name => fs.readFileSync(path.join(temp, name), "utf8")), before);
      }
    });
    test("新模块合并只改基础词典，实际翻译回读且再次合并幂等", () => {
      const source = assembleLocalizer();
      const documents = [{ data: { "A complete fixture-only guidance sentence.": "完整测试文案" } }];
      const merged = planMerge(source, documents);
      const base = readSource(EXACT_SOURCE), anchor = "  var EXACT = {", at = base.indexOf(anchor) + anchor.length;
      const changed = base.slice(0, at) + merged.insertion + base.slice(at);
      const read = name => name === EXACT_SOURCE ? changed : readSource(name);
      assert.equal(assembleLocalizer({ read }), merged.source);
      assert.equal(loadPayload({ source: merged.source }).localizer.translate("A complete fixture-only guidance sentence."), "完整测试文案");
      assert.equal(planMerge(merged.source, documents).entries.size, 0);
      assert.throws(() => build({ root: temp, read, check: true }), /过期/);
      assert.equal(fs.readFileSync(path.join(temp, "payload/zh-localize.js"), "utf8"), artifacts.outputs.get("payload/zh-localize.js"));
    });
    test("显式清单拒绝重复、越界及提前启动", () => {
      for (const names of [["../secret.js"], ["runtime/api.js", "runtime/api.js", "runtime/bootstrap.js"], ["runtime/bootstrap.js", "runtime/api.js"]]) {
        assert.throws(() => readManifest(() => JSON.stringify({ format: 1, localizer: names })));
      }
    });
    test("主进程菜单保留覆盖、嵌套和原函数上下文，重复注入不叠加", () => {
      const calls = [], Menu = { buildFromTemplate(template) { assert.equal(this, Menu); calls.push(template); return template; } };
      const context = vm.createContext({ require: name => { assert.equal(name, "electron"); return { Menu }; }, console });
      const source = artifacts.outputs.get("payload/zh-native-menu.js");
      assert.doesNotMatch(source, /[\u3400-\u9fff]/, "嵌入 main.js 的中文必须使用 Unicode 转义");
      vm.runInContext(source, context); const wrapped = Menu.buildFromTemplate;
      vm.runInContext(source, context); assert.equal(Menu.buildFromTemplate, wrapped);
      const click = () => {}, items = [{ label: "New Tab", submenu: [{ label: "Show DevTools", click, accelerator: "Ctrl+X" }] }, { label: " New Window ", sublabel: "View Logs", toolTip: "View Logs in Explorer" }, { label: "Keep Unknown Label" }];
      assert.equal(Menu.buildFromTemplate(items), items);
      assert.equal(items[0].label, "新建标签页"); assert.equal(items[0].submenu[0].label, "显示开发者工具");
      assert.equal(items[0].submenu[0].click, click); assert.equal(items[0].submenu[0].accelerator, "Ctrl+X");
      assert.equal(items[1].label, " 新建窗口 "); assert.equal(items[1].sublabel, "查看日志");
      assert.equal(items[1].toolTip, "在资源管理器中查看日志"); assert.equal(items[2].label, "Keep Unknown Label");
      assert.equal(calls.length, 1);
    });
    test("外部链接包装保留参数返回值，只去外层引号且幂等", () => {
      const calls = [], sentinel = {}, shell = { openExternal(...args) { assert.equal(this, shell); calls.push(args); return sentinel; } };
      const context = vm.createContext({ require: () => ({ shell }), process: { env: {} }, console });
      const source = artifacts.outputs.get("payload/zh-external-url.js");
      vm.runInContext(source, context); const wrapped = shell.openExternal;
      vm.runInContext(source, context); assert.equal(shell.openExternal, wrapped);
      for (const input of ['"https://example.invalid/a?q=1"', '%2522https://example.invalid/a?q=1%2522', '&quot;https://example.invalid/a?q=1&quot;']) {
        const options = { activate: false };
        assert.equal(shell.openExternal(input, options), sentinel);
        assert.deepEqual(calls.at(-1), ["https://example.invalid/a?q=1", options]);
      }
      shell.openExternal(42); assert.equal(calls.at(-1)[0], 42);
    });
    test("更新守卫默认拦截、启用恢复原方法、重复注入不叠加", () => {
      const calls = [], handlers = new Map(), files = new Map(), timers = [];
      const updater = { emit: (...args) => calls.push(args) };
      for (const name of ["checkForUpdates", "quitAndInstall", "downloadUpdate"]) updater[name] = function (...args) { assert.equal(this, updater); calls.push([name, ...args]); return name; };
      const context = vm.createContext({ process: { env: { APPDATA: "fixture" }, pid: 1 }, console,
        setTimeout: fn => timers.push(fn), require(name) {
          if (name === "electron") return { autoUpdater: updater, ipcMain: { handle(name, fn) { assert.ok(!handlers.has(name)); handlers.set(name, fn); } } };
          if (name === "path") return path;
          if (name === "fs") return {
            readFileSync(file) { if (!files.has(file)) throw new Error("ENOENT"); return files.get(file); },
            mkdirSync() {}, writeFileSync(file, text) { files.set(file, text); },
            renameSync(from, to) { files.set(to, files.get(from)); files.delete(from); }, unlinkSync(file) { files.delete(file); }
          };
          throw new Error(name);
        }
      });
      const source = artifacts.outputs.get("payload/zh-update-guard.js");
      vm.runInContext(source, context); const wrapped = updater.checkForUpdates;
      vm.runInContext(source, context); assert.equal(updater.checkForUpdates, wrapped);
      updater.checkForUpdates(); updater.downloadUpdate(); updater.quitAndInstall();
      assert.equal(calls.length, 0); timers.forEach(fn => fn()); assert.equal(calls.length, 2); calls.length = 0;
      handlers.get("postman-zh:updates:set")({}, true);
      for (const name of ["checkForUpdates", "quitAndInstall", "downloadUpdate"]) assert.equal(updater[name]("option"), name);
      assert.deepEqual(calls, [["checkForUpdates", "option"], ["quitAndInstall", "option"], ["downloadUpdate", "option"]]);
    });
    test("包内摘要、实际文件与嵌入补丁同时校验", () => {
      const contents = new Map([["js/zh-build.json", artifacts.outputs.get("payload/zh-build.json")]]);
      for (const name of ["zh-localize.js", "zh-auth-webview-preload.js", "zh-version-check-main.js", "zh-oopif-inject-main.js"]) contents.set("js/" + name, artifacts.outputs.get("payload/" + name) || readSource("payload/" + name));
      contents.set("main.js", ["native-menu", "external-url", "update-guard"].map(name => artifacts.outputs.get("payload/zh-" + name + ".js")).join("\n"));
      const file = path.join(temp, "fixture.asar");
      writeAsar(file, contents);
      assert.equal(verifyInstalledBuild(file, artifacts).matched, true);
      assert.throws(() => readAsarFile(file, "js/absent.json"), /缺少/);
      contents.set("js/zh-localize.js", "tampered"); writeAsar(file, contents);
      assert.throws(() => verifyInstalledBuild(file, artifacts), /已变化/);
      contents.set("js/zh-localize.js", artifacts.outputs.get("payload/zh-localize.js"));
      contents.set("main.js", "not patched"); writeAsar(file, contents);
      assert.throws(() => verifyInstalledBuild(file, artifacts), /补丁/);
      contents.set("js/zh-build.json", JSON.stringify({ ...artifacts.metadata, digest: "outdated" })); writeAsar(file, contents);
      assert.throws(() => verifyInstalledBuild(file, artifacts), /不一致/);
    });
    test("真实 Git 基线兼容旧单文件和新模块源码，且不检出文件", () => {
      const directory = path.join(temp, "history"); fs.mkdirSync(directory);
      const git = args => execFileSync("git", args, { cwd: directory, encoding: "utf8", windowsHide: true, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 20e6 });
      git(["init", "--quiet"]);
      const save = (name, text) => { const file = path.join(directory, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
      const commit = () => git(["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", "commit", "--quiet", "-m", "fixture"]);
      save("payload/zh-localize.js", "old baseline"); git(["add", "."]); commit();
      const old = git(["rev-parse", "HEAD"]).trim();
      save(MANIFEST, readSource(MANIFEST));
      for (const name of readManifest().localizer) save("payload/src/" + name, readSource("payload/src/" + name));
      git(["add", "."]); commit();
      assert.equal(loadBaselineSource(old, git), "old baseline");
      assert.equal(loadBaselineSource("HEAD", git), assembleLocalizer());
      assert.equal(git(["status", "--porcelain"]), "");
    });
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
  return { passed, failures: [] };
}
module.exports = { runBuildTests };
