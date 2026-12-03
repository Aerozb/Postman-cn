;(() => {
  "use strict";
  try {
    /* postman-zh:app-menu */
    const menu = require("electron").Menu;
    const translations = /*__MENU_TRANSLATIONS__*/ {};
    function translateLabel(value) {
      if (!value || typeof value !== "string") return value;
      const key = value.replace(/\s+/g, " ").trim();
      return Object.hasOwn(translations, key) ? value.replace(key, translations[key]) : value;
    }
    function translateItem(item) {
      if (!item || typeof item !== "object") return item;
      try {
        for (const key of ["label", "sublabel", "toolTip"]) {
          if (typeof item[key] === "string") item[key] = translateLabel(item[key]);
        }
        if (Array.isArray(item.submenu)) item.submenu.forEach(translateItem);
        else if (item.submenu && item.submenu.items) Array.prototype.forEach.call(item.submenu.items, translateItem);
      } catch (_) {}
      return item;
    }
    function postmanZhLocalizeMenuTemplate(template) {
      if (Array.isArray(template)) template.forEach(translateItem);
      return template;
    }
    if (menu && menu.buildFromTemplate && !menu.__postmanZhMenuPatched) {
      const build = menu.buildFromTemplate.bind(menu);
      menu.buildFromTemplate = function (template) {
        try { postmanZhLocalizeMenuTemplate(template); } catch (_) {}
        return build(template);
      };
      menu.__postmanZhMenuPatched = true;
    }
  } catch (error) { try { console.warn("postman-zh menu patch failed", error); } catch (_) {} }
})();
