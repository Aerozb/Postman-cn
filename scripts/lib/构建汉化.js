"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createHash, randomUUID } = require("node:crypto");
const ROOT = path.resolve(__dirname, "../..");
const MANIFEST = "payload/src/manifest.json";
const EXACT_SOURCE = "payload/src/dictionary/exact-base.js";
const HEADER = '// Generated from payload/src; run postman-zh.bat build. Do not edit.\n';
const OPEN = '(function () {\n  "use strict";\n\n  if (window.__POSTMAN_ZH_LOCALIZER__) {\n    window.__POSTMAN_ZH_LOCALIZER__.run();\n    return;\n  }\n\n';
const readSource = name => fs.readFileSync(path.join(ROOT, name), "utf8").replace(/\r\n/g, "\n");

function readManifest(read = readSource) {
  const manifest = JSON.parse(read(MANIFEST));
  if (manifest.format !== 1 || !Array.isArray(manifest.localizer) || !manifest.localizer.length) throw new Error("不支持的汉化源码清单。");
  const seen = new Set();
  for (const file of manifest.localizer) {
    if (typeof file !== "string" || !/^(dictionary|runtime)\/[a-z-]+\.js$/.test(file) || seen.has(file)) throw new Error("源码清单路径无效或重复：" + file);
    seen.add(file);
  }
  if (manifest.localizer.at(-1) !== "runtime/bootstrap.js") throw new Error("启动模块必须位于清单末尾。");
  return manifest;
}

// 所有调用方使用同一组装器。测试钩子仅进入内存副本，不写入生产产物。
function assembleLocalizer({ read = readSource, bootstrap = true, inspection = "" } = {}) {
  const manifest = readManifest(read);
  const source = HEADER + OPEN + manifest.localizer.map(file => {
    if (file === "runtime/bootstrap.js") return inspection + (bootstrap ? read("payload/src/" + file) : "");
    return read("payload/src/" + file);
  }).join("\n") + "\n})();\n";
  new vm.Script(source, { filename: "zh-localize.js" });
  return source;
}

function assembleParts(parts, { read = readSource, inspection = "" } = {}) {
  const allowed = new Set(readManifest(read).localizer);
  const source = parts.map(file => {
    if (!allowed.has(file)) throw new Error("未知的测试模块：" + file);
    return read("payload/src/" + file);
  }).join("\n") + "\n" + inspection;
  new vm.Script(source);
  return source;
}

const hash = text => createHash("sha256").update(text).digest("hex");
function createArtifacts({ read = readSource } = {}) {
  const localizer = assembleLocalizer({ read });
  const menu = JSON.parse(read("payload/src/main/menu-translations.json"));
  if (!Array.isArray(menu.keys) || !menu.overrides || typeof menu.overrides !== "object" || Array.isArray(menu.overrides) ||
      menu.keys.some(key => typeof key !== "string" || !key.trim()) || new Set(menu.keys).size !== menu.keys.length ||
      Object.entries(menu.overrides).some(([key, value]) => !menu.keys.includes(key) || typeof value !== "string")) {
    throw new Error("原生菜单键或覆盖词典无效。");
  }
  const { loadPayload } = require("./汉化沙箱.js");
  const translator = loadPayload({ source: localizer }).localizer;
  const translations = {};
  for (const key of menu.keys) translations[key] = Object.hasOwn(menu.overrides, key) ? menu.overrides[key] : translator.translate(key.trim());
  const menuJson = JSON.stringify(translations).replace(/[\u007f-\uffff]/g, char => "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0"));
  const outputs = new Map([["payload/zh-localize.js", localizer]]);
  for (const name of ["native-menu", "update-guard", "external-url"]) {
    let source = read("payload/src/main/" + name + ".js");
    if (name === "native-menu") {
      const marker = "/*__MENU_TRANSLATIONS__*/ {}";
      if (source.split(marker).length !== 2) throw new Error("原生菜单词典锚点缺失或重复。");
      source = source.replace(marker, () => menuJson);
    }
    source = HEADER + source;
    new vm.Script(source, { filename: name + ".js" });
    outputs.set("payload/zh-" + name + ".js", source);
  }
  const files = {};
  for (const [file, source] of outputs) files[path.basename(file)] = hash(source);
  for (const name of ["zh-auth-webview-preload.js", "zh-version-check-main.js", "zh-oopif-inject-main.js"]) {
    const source = read("payload/" + name);
    new vm.Script(source, { filename: name });
    files[name] = hash(source);
  }
  const metadata = { format: 1, digest: hash(JSON.stringify(files) + read("scripts/internal/安装汉化.ps1")), files };
  outputs.set("payload/zh-build.json", JSON.stringify(metadata, null, 2) + "\n");
  return { outputs, metadata };
}

function atomicWrite(file, text) {
  const temporary = file + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(temporary, text, { encoding: "utf8", flag: "wx" });
    fs.renameSync(temporary, file);
  } finally {
    try { fs.unlinkSync(temporary); } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
}

function build({ root = ROOT, check = false, read = readSource } = {}) {
  // 全部组装/校验通过才开始写文件，元数据最后更新；失败不能使用旧产物继续安装。
  const { outputs, metadata } = createArtifacts({ read });
  const stale = [...outputs].filter(([name, text]) => {
    try { return fs.readFileSync(path.join(root, name), "utf8") !== text; } catch (error) { if (error.code !== "ENOENT") throw error; return true; }
  });
  if (check && stale.length) throw new Error("汉化构建产物缺失或过期，请运行 postman-zh.bat build。");
  if (!check) for (const [name, text] of stale) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    atomicWrite(file, text);
  }
  return { changed: stale.length, metadata };
}

module.exports = { ROOT, MANIFEST, EXACT_SOURCE, readSource, readManifest, assembleLocalizer, assembleParts, createArtifacts, atomicWrite, build, hash };
