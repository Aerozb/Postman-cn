;(() => {
  "use strict";
  try {
    /* postman-zh:update-guard */
    const electron = require("electron"), path = require("path"), fs = require("fs");
    const file = path.join(process.env.APPDATA || "", "Postman", "postman-zh-updates.json");
    let cached = null, checkedAt = 0;
    function read() {
      const now = Date.now();
      if (cached !== null && now - checkedAt < 1000) return cached;
      checkedAt = now;
      try { cached = JSON.parse(fs.readFileSync(file, "utf8")).enabled === true; } catch (_) { cached = false; }
      return cached;
    }
    function write(value) {
      const enabled = value === true;
      const temporary = file + ".tmp-" + process.pid + "-" + Math.random().toString(16).slice(2);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      try {
        fs.writeFileSync(temporary, JSON.stringify({ enabled }), { encoding: "utf8", flag: "wx" });
        fs.renameSync(temporary, file);
      } finally { try { fs.unlinkSync(temporary); } catch (_) {} }
      cached = enabled; checkedAt = Date.now();
      return enabled;
    }
    globalThis.__postmanZhUpdatesAllowed = read;
    try {
      if (electron.ipcMain && electron.ipcMain.handle && !globalThis.__postmanZhUpdateIpc) {
        electron.ipcMain.handle("postman-zh:updates:get", () => read());
        electron.ipcMain.handle("postman-zh:updates:set", (_event, value) => write(value));
        globalThis.__postmanZhUpdateIpc = true;
      }
    } catch (_) {}
    const updater = electron.autoUpdater;
    if (updater && !updater.__postmanZhUpdateGuard) {
      const originals = {};
      for (const name of ["checkForUpdates", "quitAndInstall", "downloadUpdate"]) {
        if (typeof updater[name] === "function") originals[name] = updater[name].bind(updater);
      }
      function patch(name, fn) {
        try { updater[name] = fn; } catch (_) {
          try { Object.defineProperty(updater, name, { value: fn, configurable: true, writable: true }); } catch (_) {}
        }
      }
      function unavailable() {
        setTimeout(() => { try { updater.emit("update-not-available", {}, "postman-zh update guard"); } catch (_) {} }, 0);
      }
      patch("checkForUpdates", function () {
        if (read() && originals.checkForUpdates) return originals.checkForUpdates.apply(null, arguments);
        unavailable(); return Promise.resolve(null);
      });
      patch("quitAndInstall", function () {
        if (read() && originals.quitAndInstall) return originals.quitAndInstall.apply(null, arguments);
      });
      if (originals.downloadUpdate) patch("downloadUpdate", function () {
        if (read()) return originals.downloadUpdate.apply(null, arguments);
        unavailable(); return Promise.resolve(null);
      });
      updater.__postmanZhUpdateGuard = true;
    }
  } catch (error) { try { console.warn("Postman zh update guard failed", error); } catch (_) {} }
})();
