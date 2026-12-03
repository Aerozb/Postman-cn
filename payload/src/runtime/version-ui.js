  var VERSION_CHECK_BOX_ID = "postman-zh-version-check";
  var VERSION_CHECK_BUTTON_ID = "postman-zh-version-check-button";
  var VERSION_CHECK_LABEL_ID = "postman-zh-version-check-label";
  var VERSION_CHECK_STATUS_ID = "postman-zh-version-check-status";
  var VERSION_CHECK_ACTION_ID = "postman-zh-version-check-action";
  var VERSION_CHECK_NOW_ID = "postman-zh-version-check-now";
  var VERSION_BANNER_ID = "postman-zh-version-banner";
  var VERSION_CHECK_INTERVAL_MS = 60 * 60 * 1000;
  var versionCheckStarted = false;
  var versionCheckTimer = null;
  var versionCheckPending = null;
  var versionCheckResult = null;
  var versionCheckEnabled = true;
  var versionCheckPreferenceRevision = 0;
  var versionCheckSetting = false;
  var versionCheckRefreshQueued = false;

  function renderVersionCheckState(button, enabled) {
    var on = enabled !== false;
    if (versionCheckEnabled !== on) {
      versionCheckPreferenceRevision += 1;
      versionCheckResult = null;
    }
    versionCheckEnabled = on;
    if (!on) {
      versionCheckRefreshQueued = false;
      removeVersionBanner();
    }
    button.setAttribute("aria-checked", on ? "true" : "false");
    button.setAttribute("data-enabled", on ? "true" : "false");
    var label = document.getElementById(VERSION_CHECK_LABEL_ID);
    if (label) {
      label.textContent = on ? "已开启" : "已关闭";
    }
    renderVersionCheckResult();
  }

  function describeVersionResult(result) {
    if (!result) {
      return "";
    }
    if (result.status === "disabled") {
      return "检查已关闭，开启后可手动检查。";
    }
    if (result.status === "checking") {
      return "正在检查 GitHub 汉化发布版本…";
    }
    if (result.status === "error") {
      // 撞 GitHub 限额和真的断网，对用户的建议不一样：前者等一会儿自然恢复，
      // 后者查网络。detail 里带了 rate limited 就明说。
      if (/rate limited/.test(String(result.detail || ""))) {
        return "GitHub 接口访问次数暂时用尽，过一会儿会自动恢复；也可以直接打开发布页查看。";
      }
      return "暂时查不到最新版本，请稍后再试或直接打开发布页。";
    }
    if (result.status === "update-available") {
      return "发现新版本 " + (result.latestVersion || "") + "，当前 v" + (result.localVersion || "?") + "。";
    }
    if (result.status === "local-unpublished") {
      return "当前 Postman v" + (result.localVersion || "?") + " 对应的汉化包尚未在 GitHub 发布。最新已发布版本为 " + (result.latestVersion || "?") + "。";
    }
    if (result.status === "release-incomplete") {
      return "GitHub 上的 " + (result.latestVersion || "?") + " 汉化产物尚未上传完整，请稍后再检查。";
    }
    if (result.status === "latest") {
      return "已是 GitHub 最新已发布汉化版本（" + (result.latestVersion || "?") + "）。";
    }
    return "";
  }

  function renderVersionCheckResult(result) {
    if (result) {
      versionCheckResult = result;
    }
    if (typeof document.getElementById !== "function") {
      return;
    }
    var busy = versionCheckEnabled && !!versionCheckPending;
    result = !versionCheckEnabled ? { status: "disabled" }
      : busy ? { status: "checking" } : versionCheckResult;
    var status = document.getElementById(VERSION_CHECK_STATUS_ID);
    if (status) {
      var description = describeVersionResult(result);
      if (status.textContent !== description) status.textContent = description;
      status.setAttribute("aria-busy", busy ? "true" : "false");
    }
    var checkNow = document.getElementById(VERSION_CHECK_NOW_ID);
    if (checkNow) {
      checkNow.disabled = !versionCheckEnabled || !!versionCheckPending || versionCheckSetting;
      checkNow.textContent = busy ? "检查中…" : "立即检查";
      checkNow.title = versionCheckEnabled ? "刷新 GitHub 汉化发布状态" : "请先开启汉化版本更新检查";
    }
    var action = document.getElementById(VERSION_CHECK_ACTION_ID);
    if (action) {
      var showAction = !!result && (result.status === "update-available" || result.status === "error" ||
        result.status === "local-unpublished" || result.status === "release-incomplete");
      action.style.display = showAction ? "" : "none";
      action.textContent = result && result.status === "update-available" ? "打开发布页下载" : "查看发布页";
    }
  }

  // 启动、进入更新页、手动和定时检查共用一个 Promise，避免并发点击重复请求。
  function requestVersionCheck(force) {
    if (versionCheckPending) {
      return versionCheckPending;
    }
    var ipc = getUpdateToggleIpc();
    if (!ipc) {
      return Promise.resolve(null);
    }
    if (versionCheckTimer !== null) {
      clearTimeout(versionCheckTimer);
      versionCheckTimer = null;
    }
    var revision = versionCheckPreferenceRevision;
    versionCheckPending = Promise.resolve().then(function () {
      return ipc.invoke("postman-zh:version-check:check", force === true);
    }).then(function (result) {
      result = result || { status: "error" };
      // 本地开关发生过变化时，以新状态为准，防止迟到的响应把开关拨回去。
      if (revision === versionCheckPreferenceRevision && typeof result.enabled === "boolean") {
        var button = typeof document.getElementById === "function" && document.getElementById(VERSION_CHECK_BUTTON_ID);
        if (button) {
          renderVersionCheckState(button, result.enabled);
        } else {
          versionCheckEnabled = result.enabled;
        }
      }
      if (versionCheckEnabled && result.status === "update-available" && !result.dismissed) {
        showVersionBanner(result);
      } else {
        removeVersionBanner();
      }
      return result;
    })["catch"](function () {
      return { status: "error" };
    }).then(function (result) {
      versionCheckPending = null;
      renderVersionCheckResult(result);
      if (versionCheckRefreshQueued && versionCheckEnabled) {
        versionCheckRefreshQueued = false;
        return requestVersionCheck(true);
      }
      // 完成后再计时一小时，避免固定 interval 比缓存到期早几毫秒而漏掉一轮。
      // 手动检查也重置这个唯一的计时器；关闭状态只读主进程偏好，不请求 GitHub。
      if (versionCheckStarted) {
        versionCheckTimer = setTimeout(function () {
          versionCheckTimer = null;
          requestVersionCheck(false);
        }, VERSION_CHECK_INTERVAL_MS);
      }
      return result;
    });
    renderVersionCheckResult();
    return versionCheckPending;
  }

  // 设置页那一栏：开关 + 状态文字 + 手动检查 / 发布页按钮。
  // 插在 Postman 自动更新总闸下面，同属「更新」这一类。
  function installVersionCheckPanel(root) {
    if (typeof document.getElementById !== "function" || typeof document.createElement !== "function") {
      return;
    }
    // 依附在更新总闸后面：那块已经解决了「怎么在更新页找落点」的问题，
    // 不必再维护第二套锚点。
    var anchor = document.getElementById("postman-zh-update-switch");
    if (!anchor || !anchor.parentNode) {
      return;
    }
    var existing = document.getElementById(VERSION_CHECK_BOX_ID);
    if (existing) {
      if (existing.parentNode !== anchor.parentNode || anchor.nextSibling !== existing) {
        anchor.parentNode.insertBefore(existing, anchor.nextSibling);
      }
      return;
    }
    var ipc = getUpdateToggleIpc();
    if (!ipc) {
      return;
    }

    var box = document.createElement("div");
    box.id = VERSION_CHECK_BOX_ID;
    box.className = "postman-zh-update-panel";

    var container = document.createElement("div");
    container.className = "postman-zh-update-panel__content";

    var header = document.createElement("div");
    header.id = "postman-zh-version-check-title";
    header.className = "postman-zh-update-panel__title";
    header.textContent = "汉化版本更新检查";

    var body = document.createElement("div");
    body.className = "postman-zh-update-panel__control";

    var button = document.createElement("button");
    button.type = "button";
    button.id = VERSION_CHECK_BUTTON_ID;
    button.setAttribute("role", "switch");
    button.setAttribute("aria-labelledby", header.id);
    button.setAttribute("aria-describedby", "postman-zh-version-check-description " + VERSION_CHECK_STATUS_ID);
    // 和更新总闸同样的道理：审计脚本别拿合成点击去点它
    button.setAttribute("data-postman-zh-audit-skip", "true");
    var knob = document.createElement("span");
    knob.id = "postman-zh-version-check-knob";
    knob.className = "postman-zh-update-panel__knob";
    button.appendChild(knob);

    var stateLabel = document.createElement("span");
    stateLabel.id = VERSION_CHECK_LABEL_ID;
    stateLabel.className = "postman-zh-update-panel__state";

    body.appendChild(button);
    body.appendChild(stateLabel);

    var status = document.createElement("div");
    status.id = VERSION_CHECK_STATUS_ID;
    status.className = "postman-zh-update-panel__description";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    var actions = document.createElement("div");
    actions.className = "postman-zh-update-panel__actions";

    var checkNow = document.createElement("button");
    checkNow.type = "button";
    checkNow.id = VERSION_CHECK_NOW_ID;
    checkNow.setAttribute("aria-describedby", VERSION_CHECK_STATUS_ID);
    checkNow.setAttribute("data-postman-zh-audit-skip", "true");
    checkNow.textContent = "立即检查";

    var action = document.createElement("button");
    action.type = "button";
    action.id = VERSION_CHECK_ACTION_ID;
    action.setAttribute("data-postman-zh-audit-skip", "true");
    action.textContent = "打开发布页下载";
    action.style.display = "none";

    var footer = document.createElement("div");
    footer.id = "postman-zh-version-check-description";
    footer.className = "postman-zh-update-panel__description";
    // 不提供应用内下载：汉化包的 Release 标签 == Postman 版本号，所以「汉化有新版」
    // 必然意味着 Postman 也换了版本，那份 app.asar 不能装到当前版本目录里
    // （和目录里的 Electron 二进制、.pak 资源是配套的）。详见 docs/更新守卫.md。
    footer.textContent = "启动或进入本页时立即检查，此后每小时检查一次，也可手动检查。只提示，不自动下载或安装，与上面的 Postman 自动更新无关。";

    container.appendChild(header);
    container.appendChild(body);
    container.appendChild(footer);
    container.appendChild(status);
    actions.appendChild(checkNow);
    actions.appendChild(action);
    container.appendChild(actions);
    box.appendChild(container);
    anchor.parentNode.insertBefore(box, anchor.nextSibling);

    renderVersionCheckState(button, versionCheckEnabled);

    button.addEventListener("click", function () {
      if (versionCheckSetting) {
        return;
      }
      versionCheckSetting = true;
      versionCheckPreferenceRevision += 1;
      button.disabled = true;
      renderVersionCheckResult();
      var next = button.getAttribute("data-enabled") !== "true";
      Promise.resolve().then(function () {
        return ipc.invoke("postman-zh:version-check:set", next);
      }).then(function (value) {
        renderVersionCheckState(button, value);
        if (value !== false) {
          if (versionCheckPending) versionCheckRefreshQueued = true;
          else requestVersionCheck(true);
        }
      })["catch"](function () {})
        .then(function () {
          versionCheckSetting = false;
          button.disabled = false;
          renderVersionCheckResult();
        });
    });

    checkNow.addEventListener("click", function () {
      if (!checkNow.disabled) requestVersionCheck(true);
    });

    action.addEventListener("click", function () {
      // URL 由主进程写死，这里不传参数，避免渲染进程能指定任意外链
      Promise.resolve(ipc.invoke("postman-zh:version-check:open"))["catch"](function () {});
    });

    refreshVersionCheckToggle();
    // 每次真正进入更新页才刷新；已存在的面板和 900ms 状态巡检不会重查。
    requestVersionCheck(true);
  }

  function removeVersionBanner() {
    if (typeof document.getElementById !== "function") {
      return;
    }
    var banner = document.getElementById(VERSION_BANNER_ID);
    if (banner && banner.parentNode) {
      banner.parentNode.removeChild(banner);
    }
  }

  // `postman-zh.bat zh-updates on|off` 直接写偏好文件，页面开关要跟着回正
  // ——和 refreshUpdateToggle 同一个道理。只同步开关状态、不重查版本
  // （自动查询有一小时缓存），所以这轮轮询不产生任何网络请求。
  function refreshVersionCheckToggle() {
    if (typeof document.getElementById !== "function") {
      return;
    }
    var button = document.getElementById(VERSION_CHECK_BUTTON_ID);
    if (!button || versionCheckSetting) {
      return;
    }
    var ipc = getUpdateToggleIpc();
    if (!ipc) {
      return;
    }
    var revision = versionCheckPreferenceRevision;
    Promise.resolve(ipc.invoke("postman-zh:version-check:get")).then(function (value) {
      if (!versionCheckSetting && revision === versionCheckPreferenceRevision) {
        renderVersionCheckState(button, value);
      }
    })["catch"](function () {});
  }

  // 有新版时在右下角浮一个提示条。刻意做得克制：
  // 不挡工作区、不弹模态、可关闭、可「不再提示这个版本」。
  function showVersionBanner(result) {
    if (typeof document.getElementById !== "function" || typeof document.createElement !== "function") {
      return;
    }
    if (!document.body) {
      return;
    }
    var existing = document.getElementById(VERSION_BANNER_ID);
    if (existing && existing.getAttribute("data-version") === result.latestVersion) {
      return;
    }
    var ipc = getUpdateToggleIpc();
    if (!ipc) {
      return;
    }

    removeVersionBanner();
    var banner = document.createElement("div");
    banner.id = VERSION_BANNER_ID;
    banner.setAttribute("data-version", result.latestVersion || "");
    banner.setAttribute("role", "status");
    // 审计脚本别点它，也别把它的文字当漏翻候选
    banner.setAttribute("data-postman-zh-audit-skip", "true");

    var title = document.createElement("div");
    title.className = "postman-zh-version-banner__title";
    title.textContent = "汉化有新版本 " + (result.latestVersion || "");

    var text = document.createElement("div");
    text.className = "postman-zh-version-banner__text";
    text.textContent = "当前 v" + (result.localVersion || "?") + "。前往发布页下载新版汉化包。";

    var actions = document.createElement("div");
    actions.className = "postman-zh-version-banner__actions";

    // 不提供应用内下载：新版汉化包对应的是新版 Postman，那份 app.asar 装不到
    // 当前版本目录里（详见 docs/更新守卫.md），只能把用户送到发布页。
    var open = document.createElement("button");
    open.type = "button";
    open.className = "postman-zh-version-banner__primary";
    open.setAttribute("data-postman-zh-audit-skip", "true");
    open.textContent = "打开发布页";
    open.addEventListener("click", function () {
      Promise.resolve(ipc.invoke("postman-zh:version-check:open"))["catch"](function () {});
      removeVersionBanner();
    });

    var later = document.createElement("button");
    later.type = "button";
    later.className = "postman-zh-version-banner__secondary";
    later.setAttribute("data-postman-zh-audit-skip", "true");
    later.textContent = "以后再说";
    later.addEventListener("click", removeVersionBanner);

    var never = document.createElement("button");
    never.type = "button";
    never.className = "postman-zh-version-banner__secondary";
    never.setAttribute("data-postman-zh-audit-skip", "true");
    never.textContent = "不再提示此版本";
    never.addEventListener("click", function () {
      Promise.resolve(ipc.invoke("postman-zh:version-check:dismiss", result.latestVersion || ""))["catch"](function () {});
      removeVersionBanner();
    });

    actions.appendChild(open);
    actions.appendChild(later);
    actions.appendChild(never);
    banner.appendChild(title);
    banner.appendChild(text);
    banner.appendChild(actions);
    document.body.appendChild(banner);
  }

  // IPC 就绪后立即检查，随后每小时检查；重复 run() 只保留一个计时器。
  function startVersionCheck() {
    if (versionCheckStarted) {
      return;
    }
    var ipc = getUpdateToggleIpc();
    if (!ipc) {
      return;
    }
    versionCheckStarted = true;
    requestVersionCheck(false);
  }
