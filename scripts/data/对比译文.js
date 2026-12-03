#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { loadPayload } = require("../lib/汉化沙箱.js");
const { samples } = require("../runtime/翻译回归样例.js");
const { resolveDiagnosticOutputPath, writeDiagnosticReport } = require("../lib/诊断输出.js");
const ROOT = path.resolve(__dirname, "../..");
const { MANIFEST, assembleLocalizer } = require("../lib/构建汉化.js");

function loadBaselineSource(commit, git) {
  const files = git(["ls-tree", "-r", "--name-only", commit, "--", MANIFEST]).trim();
  return files === MANIFEST
    ? assembleLocalizer({ read: name => git(["show", commit + ":" + name]).replace(/\r\n/g, "\n") })
    : git(["show", commit + ":payload/zh-localize.js"]);
}

// 保留空白和撇号原样；两版必须接收相同输入，不能各自归一后再比较。
function parseCorpus(text) {
  const inputs = JSON.parse(text.replace(/^\ufeff/, ""));
  if (!Array.isArray(inputs) || inputs.some(input => typeof input !== "string")) {
    throw new TypeError("语料应为已展开的原文字符串 JSON 数组，不能直接传入 i18n 对象或译文映射。");
  }
  return inputs;
}

function compareTranslations(baseline, current, inputs = []) {
  if (!Array.isArray(inputs) || inputs.some(input => typeof input !== "string")) {
    throw new TypeError("对比输入必须是字符串数组。");
  }
  if (typeof current.looksHalfTranslated !== "function") {
    throw new Error("当前汉化主体缺少半译检查函数，无法完成对比。");
  }
  const sources = new Set([
    ...Object.keys(baseline.dictionaries.EXACT), ...Object.keys(current.dictionaries.EXACT), ...inputs
  ]);
  const changes = [];
  for (const input of sources) {
    const before = baseline.localizer.translate(input);
    const after = current.localizer.translate(input);
    if (typeof before !== "string" || typeof after !== "string") throw new Error("translate() 返回了非字符串结果。");
    if (before === after) continue;
    const beforeChinese = /[\u3400-\u9fff]/.test(before);
    const afterChinese = /[\u3400-\u9fff]/.test(after);
    changes.push({
      input, before, after,
      lostChinese: beforeChinese && !afterChinese,
      addedChinese: !beforeChinese && afterChinese,
      // 两版用同一判据；只作为复核线索，不把保留的名称/技术词判为失败。
      newHalfTranslated: current.looksHalfTranslated(after) && !current.looksHalfTranslated(before),
      textTruncated: [input, before, after].some(text => text.length > 600)
    });
  }
  return { compared: sources.size, changes, complete: !changes.some(item => item.textTruncated) };
}

function parseArgs(args) {
  const options = { baseline: "HEAD", out: "translation-comparison.json", details: false };
  const valued = new Map([["--baseline", "baseline"], ["--corpus", "corpus"], ["--report", "out"]]);
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === "--details") { options.details = true; continue; }
    const key = valued.get(flag);
    if (!key || seen.has(key) || !args[i + 1] || args[i + 1].startsWith("-")) {
      const error = new Error("用法：postman-zh.bat compare [--baseline <Git引用>] [--corpus <JSON路径>] [--report <文件名>] [--details]");
      error.exitCode = 2;
      throw error;
    }
    seen.add(key);
    options[key] = args[++i];
  }
  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const inputs = [
    ...samples.knownEnglish, ...samples.translationProbeTargets,
    ...samples.translationProbeExpectations.map(([input]) => input), ...samples.translationPreservationTargets,
    ...(options.corpus ? parseCorpus(fs.readFileSync(path.resolve(ROOT, options.corpus), "utf8")) : [])
  ];
  const git = args => execFileSync("git", args, {
    cwd: ROOT, encoding: "utf8", maxBuffer: 20 * 1024 * 1024, timeout: 10000, windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  // 先解析为提交 SHA；Git 只读、不开 shell，不检出/写入历史 payload。
  const commit = git(["rev-parse", "--verify", "--end-of-options", options.baseline + "^{commit}"]).trim();
  const baseline = loadPayload({ source: loadBaselineSource(commit, git) });
  const current = loadPayload();
  const result = compareTranslations(baseline, current, inputs);
  const out = resolveDiagnosticOutputPath(options.out, "translation-comparison.json");
  const report = writeDiagnosticReport(out, {
    baselineCommit: commit,
    scope: "两版最终 EXACT 键、固定回归原文及显式传入的已展开语料；不代表全部界面覆盖",
    ...result
  });
  // 按最终写盘的结果计数；原文与前后译文都经过公共脱敏。
  console.log("译文对比：" + report.compared + " 条，变化 " + report.changes.length + " 条，丢失中文 " +
    report.changes.filter(item => item.lostChinese).length + " 条，新增疑似半译 " +
    report.changes.filter(item => item.newHalfTranslated).length + " 条。");
  if (report.changes.length) console.log("变化需人工复核；名称和技术词可能触发疑似半译提示。");
  if (!report.complete) console.log("报告中的长文本已截断，不能据此认定全部译文已完整复核。");
  console.log("报告：_generated/" + path.basename(out));
  if (options.details) console.log(JSON.stringify(report, null, 2));
}

if (require.main === module) {
  try { main(); } catch (error) {
    console.error("译文对比失败：" + error.message);
    process.exitCode = error.exitCode || 1;
  }
}

module.exports = { parseCorpus, compareTranslations, parseArgs, loadBaselineSource };
