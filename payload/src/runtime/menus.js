  function translateMenuItemOptions(item) {
    if (!item || typeof item !== "object") {
      return item;
    }
    try {
      if (typeof item.label === "string") {
        item.label = translate(item.label);
      }
      if (typeof item.sublabel === "string") {
        item.sublabel = translate(item.sublabel);
      }
      if (typeof item.toolTip === "string") {
        item.toolTip = translate(item.toolTip);
      }
      if (Array.isArray(item.submenu)) {
        for (var i = 0; i < item.submenu.length; i += 1) {
          translateMenuItemOptions(item.submenu[i]);
        }
      } else if (item.submenu && item.submenu.items) {
        translateMenuObject(item.submenu);
      }
    } catch (e) {}
    return item;
  }

  function translateMenuTemplate(template) {
    if (!Array.isArray(template)) {
      return template;
    }
    for (var i = 0; i < template.length; i += 1) {
      translateMenuItemOptions(template[i]);
    }
    return template;
  }

  function translateMenuObject(menu) {
    if (!menu || !menu.items) {
      return menu;
    }
    try {
      for (var i = 0; i < menu.items.length; i += 1) {
        var item = menu.items[i];
        if (item && typeof item.label === "string") {
          var translated = translate(item.label);
          if (translated !== item.label) {
            try { item.label = translated; } catch (_) {}
          }
        }
        if (item && item.submenu) {
          translateMenuObject(item.submenu);
        }
      }
    } catch (e) {}
    return menu;
  }

  function patchMenuNamespace(remoteLike) {
    if (!remoteLike) {
      return;
    }

    try {
      var Menu = remoteLike.Menu;
      if (Menu && Menu.buildFromTemplate && !Menu.__postmanZhBuildFromTemplatePatched) {
        var originalBuildFromTemplate = Menu.buildFromTemplate;
        Menu.buildFromTemplate = function (template) {
          translateMenuTemplate(template);
          return originalBuildFromTemplate.apply(this, arguments);
        };
        Menu.__postmanZhBuildFromTemplatePatched = true;
      }

      if (Menu && Menu.prototype && Menu.prototype.append && !Menu.prototype.__postmanZhAppendPatched) {
        var originalAppend = Menu.prototype.append;
        Menu.prototype.append = function (item) {
          translateMenuObject({ items: [item] });
          return originalAppend.apply(this, arguments);
        };
        Menu.prototype.__postmanZhAppendPatched = true;
      }

      if (Menu && Menu.prototype && Menu.prototype.popup && !Menu.prototype.__postmanZhPopupPatched) {
        var originalPopup = Menu.prototype.popup;
        Menu.prototype.popup = function () {
          translateMenuObject(this);
          return originalPopup.apply(this, arguments);
        };
        Menu.prototype.__postmanZhPopupPatched = true;
      }
    } catch (e) {}

    try {
      var MenuItem = remoteLike.MenuItem;
      if (MenuItem && typeof Proxy !== "undefined" && typeof Reflect !== "undefined" && !MenuItem.__postmanZhMenuItemPatched) {
        var proxiedMenuItem = new Proxy(MenuItem, {
          construct: function (target, args, newTarget) {
            if (args && args[0]) {
              translateMenuItemOptions(args[0]);
            }
            return Reflect.construct(target, args, newTarget);
          },
          apply: function (target, thisArg, args) {
            if (args && args[0]) {
              translateMenuItemOptions(args[0]);
            }
            return Reflect.apply(target, thisArg, args);
          }
        });
        proxiedMenuItem.__postmanZhMenuItemPatched = true;
        remoteLike.MenuItem = proxiedMenuItem;
      }
    } catch (e) {}
  }

  var electronMenuLocalizationInstalled = false;
  function installElectronMenuLocalization() {
    if (electronMenuLocalizationInstalled) {
      return;
    }
    electronMenuLocalizationInstalled = true;
    try {
      var localRequire = typeof require === "function" ? require : null;
      if (!localRequire) {
        return;
      }
      try { patchMenuNamespace(localRequire("@electron/remote")); } catch (_) {}
      try { patchMenuNamespace(localRequire("electron").remote); } catch (_) {}
      try { patchMenuNamespace(localRequire("electron")); } catch (_) {}
    } catch (e) {}
  }

  function patchPostmanContextMenuManager() {
    try {
      if (!window.pm || !window.pm.contextMenuManager) {
        return false;
      }
      var manager = window.pm.contextMenuManager;

      if (manager.MenuItem && typeof Proxy !== "undefined" && typeof Reflect !== "undefined" && !manager.__postmanZhMenuItemPatched) {
        var OriginalMenuItem = manager.MenuItem;
        manager.MenuItem = new Proxy(OriginalMenuItem, {
          construct: function (target, args, newTarget) {
            if (args && args[0]) {
              translateMenuItemOptions(args[0]);
            }
            return Reflect.construct(target, args, newTarget);
          },
          apply: function (target, thisArg, args) {
            if (args && args[0]) {
              translateMenuItemOptions(args[0]);
            }
            return Reflect.apply(target, thisArg, args);
          }
        });
        manager.__postmanZhMenuItemPatched = true;
      }

      if (typeof manager.buildMenu === "function" && !manager.__postmanZhBuildMenuPatched) {
        var originalBuildMenu = manager.buildMenu;
        manager.buildMenu = function () {
          var menu = originalBuildMenu.apply(this, arguments);
          translateMenuObject(menu);
          return menu;
        };
        manager.__postmanZhBuildMenuPatched = true;
      }

      if (typeof manager.buildTabMenu === "function" && !manager.__postmanZhBuildTabMenuPatched) {
        var originalBuildTabMenu = manager.buildTabMenu;
        manager.buildTabMenu = function (menu) {
          var result = originalBuildTabMenu.apply(this, arguments);
          translateMenuObject(menu);
          return result;
        };
        manager.__postmanZhBuildTabMenuPatched = true;
      }

      return true;
    } catch (e) {
      return false;
    }
  }

  var postmanContextMenuManagerPoll = null;
  function installPostmanContextMenuManagerLocalization() {
    if (patchPostmanContextMenuManager()) {
      return;
    }
    if (postmanContextMenuManagerPoll) {
      return;
    }
    var tries = 0;
    postmanContextMenuManagerPoll = setInterval(function () {
      tries += 1;
      if (patchPostmanContextMenuManager() || tries > 80) {
        clearInterval(postmanContextMenuManagerPoll);
        postmanContextMenuManagerPoll = null;
      }
    }, 250);
  }

  // closest() 不穿过 ShadowRoot；数据保护仍需继承宿主所在的编辑器边界。
