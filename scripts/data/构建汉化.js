"use strict";
const { build } = require("../lib/构建汉化.js");
try {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== "--check")) { console.error("用法：postman-zh.bat build [--check]"); process.exitCode = 2; }
  else {
    const result = build({ check: args.includes("--check") });
    console.log("汉化构建通过：更新 " + result.changed + " 个产物。");
  }
} catch (error) { console.error("汉化构建失败：" + error.message); process.exitCode = 1; }
