"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createArtifacts, hash } = require("./构建汉化.js");

// 有界读取包内文件，不执行、解包或信任安装器残留目录。
function readAsarFile(asar, name, maxBytes = 32 * 1024 * 1024) {
  const fd = fs.openSync(asar, "r");
  const read = (size, position) => {
    const buffer = Buffer.alloc(size);
    if (fs.readSync(fd, buffer, 0, size, position) !== size) throw new Error("ASAR 内容不完整。");
    return buffer;
  };
  try {
    const size = fs.fstatSync(fd).size;
    const prefix = read(16, 0), headerSize = prefix.readUInt32LE(4), jsonSize = prefix.readUInt32LE(12);
    if (prefix.readUInt32LE(0) !== 4 || headerSize < 8 || headerSize > 16 * 1024 * 1024 || headerSize % 4 ||
        prefix.readUInt32LE(8) !== headerSize - 4 || !jsonSize || jsonSize > headerSize - 8 || headerSize - 8 - jsonSize > 3 || headerSize + 8 > size) {
      throw new Error("ASAR 文件头无效。");
    }
    let entry = JSON.parse(read(jsonSize, 16).toString("utf8"));
    for (const part of name.split("/")) {
      if (!entry.files || !Object.hasOwn(entry.files, part)) throw new Error("包内缺少 " + name + "，请重新安装汉化。");
      entry = entry.files[part];
    }
    if (entry.link || entry.unpacked || !Number.isSafeInteger(entry.size) || entry.size < 0 || entry.size > maxBytes ||
        typeof entry.offset !== "string" || !/^(0|[1-9]\d*)$/.test(entry.offset)) throw new Error("ASAR 文件索引无效：" + name);
    const offset = Number(entry.offset), start = 8 + headerSize;
    if (!Number.isSafeInteger(offset) || offset > size - start - entry.size) throw new Error("ASAR 文件越界：" + name);
    return read(entry.size, start + offset).toString("utf8").replace(/\r\n/g, "\n");
  } finally { fs.closeSync(fd); }
}

function verifyInstalledBuild(asar, expected = createArtifacts()) {
  const installed = JSON.parse(readAsarFile(asar, "js/zh-build.json", 65536));
  if (installed.format !== 1 || installed.digest !== expected.metadata.digest || JSON.stringify(installed.files) !== JSON.stringify(expected.metadata.files)) {
    throw new Error("已安装汉化与当前源码不一致，请运行 postman-zh.bat install 后重试。");
  }
  for (const name of ["zh-localize.js", "zh-auth-webview-preload.js", "zh-version-check-main.js", "zh-oopif-inject-main.js"]) {
    if (hash(readAsarFile(asar, "js/" + name)) !== installed.files[name]) throw new Error("安装产物已变化：" + name + "，请重新安装汉化。");
  }
  const main = readAsarFile(asar, "main.js");
  for (const name of ["native-menu", "external-url", "update-guard"]) {
    if (name === "update-guard" && !main.includes("postman-zh:update-guard")) continue;
    if (!main.includes(expected.outputs.get("payload/zh-" + name + ".js").trimEnd())) throw new Error("主进程补丁与源码不一致：" + name);
  }
  return { digest: installed.digest, matched: true };
}

if (require.main === module) {
  try {
    if (process.argv.length !== 3) throw new Error("需要提供 app.asar 路径。");
    verifyInstalledBuild(path.resolve(process.argv[2]));
    console.log("安装产物与当前源码一致。");
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { readAsarFile, verifyInstalledBuild };
