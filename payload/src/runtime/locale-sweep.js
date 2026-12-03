  function patchLocale() {
    try {
      document.documentElement.lang = "zh-CN";
      document.documentElement.setAttribute("data-postman-zh-localized", "true");
    } catch (e) {}

    try {
      Object.defineProperty(navigator, "language", { get: function () { return "zh-CN"; }, configurable: true });
      Object.defineProperty(navigator, "languages", { get: function () { return ["zh-CN", "zh"]; }, configurable: true });
    } catch (e) {}

    try {
      localStorage.setItem("postman:locale", "zh-CN");
      localStorage.setItem("locale", "zh-CN");
      localStorage.setItem("language", "zh-CN");
    } catch (e) {}
  }

  function translateDocumentTitle() {
    try {
      var translated = translate(document.title);
      if (translated !== document.title) {
        document.title = translated;
      }
    } catch (e) {}
  }

  var titleWatcherInstalled = false;
  function installTitleWatcher() {
    if (titleWatcherInstalled) {
      return;
    }
    titleWatcherInstalled = true;
    setInterval(translateDocumentTitle, 500);
  }

  var compositeSweepInstalled = false;
  function installCompositeSweep() {
    if (compositeSweepInstalled) {
      return;
    }
    compositeSweepInstalled = true;
    setInterval(function () {
      var root = document.body || document.documentElement;
      if (!root) {
        return;
      }
      fixForceCloseConfirmParagraphs(root);
      fixCompositeTextBlocks(root);
      forceRequestTypeSpecialText(root);
      forceGlobalSearchSpecialText(root);
      // React 重渲染会抹掉外来节点，靠这轮轮询补回；同时把命令行改过的状态同步回按钮。
      // 切到别的设置页签后 Postman 不卸载旧页面，我们插的面板会滞留在共享容器里，
      // 所以先摘掉跑偏的，再决定要不要重新插（顺序反了会立刻插回去）。
      startVersionCheck();
      if (!removeStrayUpdatePanels()) {
        installUpdateToggle(root);
        refreshUpdateToggle();
        installVersionCheckPanel(root);
        refreshVersionCheckToggle();
      }
    }, 900);
  }

  // 汉化工具自己的自动更新总闸，注入到 Postman「设置 > 更新」页。
  // 偏好由主进程守卫（安装汉化.ps1 prepend 到 main.js）持有，这里只经 IPC 读写，
  // 页面本身不碰文件。取不到 ipcRenderer 就静默跳过，绝不影响翻译主流程。
