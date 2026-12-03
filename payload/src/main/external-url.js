;(() => {
  "use strict";
  try {
    /* postmanZhPatchOpenExternalQuotes */
    const shell = require("electron").shell;
    if (!shell || !shell.openExternal || shell.__postmanZhOpenExternalPatched) return;
    const original = shell.openExternal.bind(shell);
    function normalizeUrl(value) {
      if (typeof value !== "string") return value;
      let text = value.trim();
      for (let i = 0; i < 8; i++) {
        const before = text;
        text = text.replace(/^\\(["'])([\s\S]*)\\\1$/, "$2")
          .replace(/^%5c%22([\s\S]*)%5c%22$/i, "$1")
          .replace(/^%5c%27([\s\S]*)%5c%27$/i, "$1")
          .replace(/^%2522([\s\S]*)%2522$/i, "$1")
          .replace(/^%2527([\s\S]*)%2527$/i, "$1")
          .replace(/^%22([\s\S]*)%22$/i, "$1")
          .replace(/^%27([\s\S]*)%27$/i, "$1")
          .replace(/^&quot;([\s\S]*)&quot;$/i, "$1")
          .replace(/^&#34;([\s\S]*)&#34;$/i, "$1")
          .replace(/^&#39;([\s\S]*)&#39;$/i, "$1").trim();
        if ((text[0] === '"' && text.at(-1) === '"') || (text[0] === "'" && text.at(-1) === "'")) text = text.slice(1, -1).trim();
        if (text === before) break;
      }
      return text;
    }
    function debug(before, after) {
      if (!process || !process.env || !process.env.POSTMAN_ZH_DEBUG_OPEN_EXTERNAL) return;
      try {
        const fs = require("fs"), path = require("path"), base = process.env.APPDATA || process.env.TEMP;
        if (!base) return;
        const directory = path.join(base, "Postman", "logs");
        try { fs.mkdirSync(directory, { recursive: true }); } catch (_) {}
        fs.appendFileSync(path.join(directory, "postman-zh-open-external.log"), JSON.stringify({ time: new Date().toISOString(), before, after }) + "\n");
      } catch (_) {}
    }
    shell.openExternal = function (...args) {
      if (args.length) {
        const before = args[0];
        args[0] = normalizeUrl(before);
        debug(before, args[0]);
      }
      return original(...args);
    };
    shell.__postmanZhNormalizeExternalUrl = normalizeUrl;
    shell.__postmanZhOpenExternalPatched = true;
  } catch (error) { try { console.warn("Postman zh openExternal quote patch failed", error); } catch (_) {} }
})();
