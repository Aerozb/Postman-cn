  function renderUpdateToggleState(button, enabled) {
    var on = enabled === true;
    button.setAttribute("aria-checked", on ? "true" : "false");
    button.setAttribute("data-enabled", on ? "true" : "false");
    var label = typeof document.getElementById === "function"
      ? document.getElementById("postman-zh-update-switch-label")
      : null;
    if (label) {
      label.textContent = on ? "已开启" : "已关闭";
    }
  }

  // 「设置 > 更新」页在不同状态下渲染完全不同的组件，锚点也不一样：
  //   .settings-autoupdate                  → 旧版“已是最新”状态里 Postman 自带的自动下载开关
  //   .settings-update-changelog-container  → “有可用更新”状态（发布说明视图）
  // 但 12.25.1 的“已是最新”状态两个都没有，只能靠状态按钮定位：
  // Postman 给这些按钮起的是语义类名（update-not-available__button、
  // update-idle__button 等），比 styled-components 随机类名稳定得多。
  var UPDATE_TOGGLE_ANCHORS = [".settings-update-changelog-container", ".settings-autoupdate"];
  // 12.39 的下载完成状态改用 Aether 按钮，只保留稳定的 data-testid。
  var UPDATE_STATE_BUTTON = '[class*="update-"][class*="__button"],[data-testid="settings-update-install-update-button"]';
  var SETTINGS_PANE = ".settings-tab-contents";
  var UPDATE_CONTROLS_ID = "postman-zh-update-controls";

  // 返回 { parent, before }：把开关插到 parent 里、before 之前（before 为 null 则追加到末尾）
  //
  // 三级锚点都必须要求节点**当前可见**，不能只判断"存在"（2026-09-02 用户报「每个设置
  // 页都有更新开关」就是这么来的）：Postman 的设置对话框切页签时**不卸载**已渲染过的
  // 页面，"更新"页那个 update-not-available__button 会隐藏但留在 DOM 里，于是在"通用"
  // "主题"等任何页签上第三级锚点都能命中，面板就被插进了共享容器 .settings-tab-contents。
  function isVisibleNode(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }
    try {
      // offsetParent 为 null 覆盖 display:none 和祖先隐藏；再要求有实际尺寸，
      // 兼顾 visibility:hidden 和 height:0 的折叠容器。
      if (el.offsetParent === null && el !== document.body) {
        return false;
      }
      var rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    } catch (e) {
      return false;
    }
  }

  // 排除自己的设置区和两块面板，也兼容旧版复用 settings-autoupdate 的节点，
  // 避免切页签后自己给自己当参照。
  //
  // id 写成字面量而不是引用 VERSION_CHECK_BOX_ID：那个常量声明在本函数下方约 200 行，
  // 靠 var 提升虽然不报错，但取值时机就依赖 IIFE 的执行顺序了，太脆。
  function isOwnPanel(el) {
    return !!el && (el.id === "postman-zh-update-controls" || el.id === "postman-zh-version-check" || el.id === "postman-zh-update-switch");
  }

  // 发布说明可能被包在横向 flex / grid 中。插到它的同级会挤成几列，
  // 应越过这些横排包装，放在整个说明区上方；保留 Postman 自己的布局样式。
  function stackedUpdateSlot(anchor) {
    var before = anchor;
    var parent = anchor.parentElement;
    var pane = typeof anchor.closest === "function" ? anchor.closest(SETTINGS_PANE) : null;
    var view = anchor.ownerDocument && anchor.ownerDocument.defaultView;
    while (parent && parent !== pane && view && typeof view.getComputedStyle === "function") {
      var css = view.getComputedStyle(parent);
      var horizontal = /^(inline-)?flex$/.test(css.display) && !/^column/.test(css.flexDirection);
      if (!horizontal && !/^(inline-)?grid$/.test(css.display)) {
        break;
      }
      before = parent;
      parent = parent.parentElement;
    }
    return parent ? { parent: parent, before: before } : null;
  }

  function findUpdateToggleSlot(scope) {
    // 1) 优先放在整块发布说明上方；旧版没有说明时再用自带的自动更新块。
    for (var i = 0; i < UPDATE_TOGGLE_ANCHORS.length; i += 1) {
      var nodes;
      try {
        nodes = scope.querySelectorAll(UPDATE_TOGGLE_ANCHORS[i]);
      } catch (e) {
        continue;
      }
      for (var j = 0; j < nodes.length; j += 1) {
        if (isOwnPanel(nodes[j])) {
          continue;
        }
        if (nodes[j].parentNode && isVisibleNode(nodes[j])) {
          return stackedUpdateSlot(nodes[j]);
        }
      }
    }

    // 2) 兜底：靠更新状态按钮确认当前**正在**看更新页，插到状态块之后。
    //    必须逐个查可见性——隐藏的旧页签节点不算。
    var buttons;
    try {
      buttons = scope.querySelectorAll(UPDATE_STATE_BUTTON);
    } catch (e) {
      return null;
    }
    for (var k = 0; k < buttons.length; k += 1) {
      var btn = buttons[k];
      if (typeof btn.closest !== "function" || !isVisibleNode(btn)) {
        continue;
      }
      var pane = btn.closest(SETTINGS_PANE);
      if (!pane) {
        continue;
      }
      // 找到 pane 的直接子节点里包含该按钮的那个
      var child = btn;
      while (child.parentElement && child.parentElement !== pane) {
        child = child.parentElement;
      }
      if (child.parentElement !== pane) {
        continue;
      }
      return { parent: pane, before: child.nextSibling };
    }
    return null;
  }

  // 切到别的设置页签后，我们插的面板会跟着留在共享容器里（Postman 不卸载旧页签）。
  // 所以每轮轮询都要确认「当前确实还在更新页」，不在就把自己摘掉。
  function removeStrayUpdatePanels() {
    if (typeof document.getElementById !== "function") {
      return false;
    }
    var controls = document.getElementById(UPDATE_CONTROLS_ID);
    var box = document.getElementById("postman-zh-update-switch");
    var verBox = document.getElementById("postman-zh-version-check");
    if (!controls && !box && !verBox) {
      return false;
    }
    // 判断依据和第二级锚点一致：更新页的状态按钮当前可见，或者 Postman 自带的
    // 自动更新块 / 发布说明块可见。
    var onUpdatePage = false;
    try {
      var probes = [];
      for (var i = 0; i < UPDATE_TOGGLE_ANCHORS.length; i += 1) {
        var found = document.querySelectorAll(UPDATE_TOGGLE_ANCHORS[i]);
        for (var j = 0; j < found.length; j += 1) {
          if (!isOwnPanel(found[j])) {
            probes.push(found[j]);
          }
        }
      }
      var btns = document.querySelectorAll(UPDATE_STATE_BUTTON);
      for (var k = 0; k < btns.length; k += 1) {
        probes.push(btns[k]);
      }
      for (var m = 0; m < probes.length; m += 1) {
        if (isVisibleNode(probes[m])) {
          onUpdatePage = true;
          break;
        }
      }
    } catch (e) {
      return false;
    }
    if (onUpdatePage) {
      return false;
    }
    if (controls && controls.parentNode) {
      controls.parentNode.removeChild(controls);
    }
    if (box && box.parentNode) {
      box.parentNode.removeChild(box);
    }
    if (verBox && verBox.parentNode) {
      verBox.parentNode.removeChild(verBox);
    }
    return true;
  }

  function installUpdateToggle(root) {
    // 静态扫描（scripts/data/提取界面文案.js）只为了拿 translate() 就在 vm 沙箱里
    // 加载本文件，那里的 document 是极简桩，没有 getElementById/querySelectorAll。
    // 缺任一 API 就直接放弃注入，绝不能让翻译主流程崩掉。
    if (typeof document.getElementById !== "function" || typeof document.querySelectorAll !== "function") {
      return;
    }
    var scope = root && typeof root.querySelectorAll === "function" ? root : document;
    var slot = findUpdateToggleSlot(scope);
    if (!slot && scope !== document) {
      slot = findUpdateToggleSlot(document);
    }
    if (!slot || !slot.parent) {
      return;
    }
    var ipc = getUpdateToggleIpc();
    if (!ipc) {
      return;
    }
    if (typeof document.createElement !== "function") {
      return;
    }

    var controls = document.getElementById(UPDATE_CONTROLS_ID);
    if (!controls) {
      controls = document.createElement("section");
      controls.id = UPDATE_CONTROLS_ID;
      controls.setAttribute("aria-label", "更新设置");
    }
    // 更新状态切换后重新定位同一个设置区，保留按钮和 IPC 事件处理器。
    // 兜底锚点的 nextSibling 可能就是设置区本身，此时无需移动。
    if (slot.before !== controls && (controls.parentNode !== slot.parent || controls.nextSibling !== slot.before)) {
      slot.parent.insertBefore(controls, slot.before || null);
    }
    var existing = document.getElementById("postman-zh-update-switch");
    if (existing) {
      if (existing.parentNode !== controls) {
        controls.insertBefore(existing, controls.firstChild);
      }
      return;
    }

    var box = document.createElement("div");
    box.id = "postman-zh-update-switch";
    box.className = "postman-zh-update-panel";

    var container = document.createElement("div");
    container.className = "postman-zh-update-panel__content";

    var header = document.createElement("div");
    header.id = "postman-zh-update-switch-title";
    header.className = "postman-zh-update-panel__title";
    header.textContent = "Postman 自动更新（汉化工具开关）";

    var body = document.createElement("div");
    body.className = "postman-zh-update-panel__control";
    // 做成真正的滑动开关：一个 role=switch 的按钮当轨道，里面一个圆钮，右侧配文字。
    var button = document.createElement("button");
    button.type = "button";
    button.id = "postman-zh-update-switch-button";
    button.setAttribute("role", "switch");
    button.setAttribute("aria-labelledby", header.id);
    button.setAttribute("aria-describedby", "postman-zh-update-switch-description");
    // 给自动化审计一个明确的“别点我”标记：本轮真出过事——审计脚本把按钮文字
    // 「已关闭」当成设置页标签名点了一下，自动更新被打开，Postman 随即自更新，
    // 汉化被英文原版覆盖。
    button.setAttribute("data-postman-zh-audit-skip", "true");
    var knob = document.createElement("span");
    knob.id = "postman-zh-update-switch-knob";
    knob.className = "postman-zh-update-panel__knob";
    button.appendChild(knob);

    var stateLabel = document.createElement("span");
    stateLabel.id = "postman-zh-update-switch-label";
    stateLabel.className = "postman-zh-update-panel__state";

    body.appendChild(button);
    body.appendChild(stateLabel);
    renderUpdateToggleState(button, false);

    var footer = document.createElement("div");
    footer.id = "postman-zh-update-switch-description";
    footer.className = "postman-zh-update-panel__description";
    footer.textContent = "默认关闭以保护汉化。开启后 Postman 可能自动升级，升级后界面会变回英文，需要重新运行汉化工具。";

    container.appendChild(header);
    container.appendChild(body);
    container.appendChild(footer);
    box.appendChild(container);
    controls.insertBefore(box, controls.firstChild);

    var busy = false;
    button.addEventListener("click", function () {
      if (busy) {
        return;
      }
      busy = true;
      var next = button.getAttribute("data-enabled") !== "true";
      Promise.resolve(ipc.invoke("postman-zh:updates:set", next)).then(function (value) {
        renderUpdateToggleState(button, value);
      })["catch"](function () {})
        .then(function () {
          busy = false;
        });
    });

    Promise.resolve(ipc.invoke("postman-zh:updates:get")).then(function (value) {
      renderUpdateToggleState(button, value);
    })["catch"](function () {});
  }

  // `postman-zh.bat updates on|off` 直接写偏好文件，页面开关要跟着回正。
  function refreshUpdateToggle() {
    if (typeof document.getElementById !== "function") {
      return;
    }
    var button = document.getElementById("postman-zh-update-switch-button");
    if (!button) {
      return;
    }
    var ipc = getUpdateToggleIpc();
    if (!ipc) {
      return;
    }
    Promise.resolve(ipc.invoke("postman-zh:updates:get")).then(function (value) {
      renderUpdateToggleState(button, value);
    })["catch"](function () {});
  }

  // ── 汉化版本更新检查（渲染进程侧）────────────────────────────────
  // 与上面那个「Postman 自动更新」开关是两回事，别混：
  //   上面那个默认**关闭**，管的是 Postman 官方升级（升级会覆盖汉化，所以默认拦）；
  //   这个默认**开启**，只查本汉化包 GitHub 上有没有新版，永远只提示、不下载不安装。
  // 网络请求全在主进程（payload/zh-version-check-main.js），这里只经 IPC 拿结果，
  // 因为渲染进程受 Postman 的 CSP 约束，connect-src 不一定放行 api.github.com。
