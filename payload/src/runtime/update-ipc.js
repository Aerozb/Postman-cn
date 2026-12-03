  var updateToggleIpc;
  function getUpdateToggleIpc() {
    if (updateToggleIpc) {
      return updateToggleIpc;
    }
    updateToggleIpc = null;
    try {
      if (typeof require === "function") {
        var electron = require("electron");
        if (electron && electron.ipcRenderer && electron.ipcRenderer.invoke) {
          updateToggleIpc = electron.ipcRenderer;
        }
      }
    } catch (e) {}
    return updateToggleIpc;
  }
