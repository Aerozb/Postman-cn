  function translateTextNode(node) {
    if (!node || node.nodeType !== 3 || !node.nodeValue) {
      return;
    }
    var restoredHeaderToken = restoreFixedHeaderDataToken(textContextElement(node), node.nodeValue);
    if (restoredHeaderToken !== null) {
      if (restoredHeaderToken !== node.nodeValue) {
        node.nodeValue = restoredHeaderToken;
      }
      return;
    }
    if (!canTranslateTextNode(node)) {
      return;
    }
    var inline = node.parentElement;
    if (inline && normalize(node.nodeValue) === "copy link") {
      var link = inline.tagName === "SPAN" ? inline.parentElement : inline;
      if (link && link.tagName === "A" && link.parentElement && !isVolatileDropdownElement(link) &&
          fixInlineNotice(link.parentElement)) return;
    }
    if (inline && /^(B|STRONG|SPAN)$/.test(inline.tagName) && inline.childNodes.length === 1) {
      var owner = inline.parentElement;
      if (owner && /^(B|STRONG|SPAN)$/.test(owner.tagName) && owner.childNodes.length === 1) owner = owner.parentElement;
      if (owner && owner.childNodes[1] && owner.childNodes[1].contains(node) && fixPushNotice(owner)) return;
      var upgrade = upgradeNoticeParts(owner);
      if (upgrade && upgrade.name === node) return;
    }
    if (
      normalize(node.nodeValue).toLowerCase() === "hidden" &&
      node.parentElement &&
      node.parentElement.closest &&
      node.parentElement.closest(".preview-toggle__text") &&
      /^\d+\s*hidden$/i.test(normalize(node.parentElement.textContent || ""))
    ) {
      node.nodeValue = preserveOuter(node.nodeValue, "个隐藏");
      return;
    }
    if (
      normalize(node.nodeValue) === "." &&
      /[\u4e00-\u9fff]$/.test(previousSiblingText(node))
    ) {
      node.nodeValue = preserveOuter(node.nodeValue, "。");
      return;
    }
    if (shouldPreserveFixedHeaderToken(node.parentElement, node.nodeValue)) {
      return;
    }
    var menuLabel = translateMenuItemLabel(node.parentElement, node.nodeValue);
    if (menuLabel !== null && menuLabel !== node.nodeValue) {
      node.nodeValue = menuLabel;
      return;
    }
    var translated = translate(node.nodeValue);
    if (translated !== node.nodeValue) {
      node.nodeValue = translated;
    }
  }

  function translateAttributes(el) {
    if (!canTranslateAttributes(el)) {
      return;
    }
    for (var i = 0; i < ATTRS.length; i += 1) {
      var attr = ATTRS[i];
      if (!el.hasAttribute || !el.hasAttribute(attr)) {
        continue;
      }
      var value = el.getAttribute(attr);
      // 集成图标的名称来自用户选择的服务，只在图片的替代文本里翻译 logo 后缀。
      if (attr === "alt" && el.tagName === "IMG" && !shouldSkipElement(el) &&
          /^[^<>\r\n]{1,100} logo$/.test(value) && translate(value) === value) {
        el.setAttribute(attr, value.slice(0, -5) + " 标志");
        continue;
      }
      // 外部保管库的选择框可使用任意密钥名。仅在复选框的无障碍标签中处理未知名称。
      if (attr === "aria-label" && /^Select [^<>\r\n]{1,180}$/.test(value) &&
          ((el.tagName === "INPUT" && el.getAttribute("type") === "checkbox" && canTranslateEditableValue(el)) ||
           (el.getAttribute("role") === "checkbox" && !shouldSkipElement(el))) && translate(value) === value) {
        el.setAttribute(attr, "选择 " + value.slice(7));
        continue;
      }
      // 文档树的动态名称属于用户内容；仅给具有原生展开状态的控件翻译无障碍动作。
      // 普通文本、代码区和没有 aria-expanded 的未知标签不套用宽泛名称规则。
      var expansionLabel = attr === "aria-label" && !shouldSkipElement(el) &&
        /^(?:true|false)$/.test(el.getAttribute("aria-expanded") || "") &&
        value.match(/^(Expand|Collapse) ([^<>\r\n]{1,160})$/);
      if (expansionLabel) {
        var existingExpansionTranslation = translate(value);
        el.setAttribute(attr, existingExpansionTranslation !== value ? existingExpansionTranslation :
          (expansionLabel[1] === "Expand" ? "展开 " : "折叠 ") + expansionLabel[2]);
        continue;
      }
      var menuLabel = translateMenuItemLabel(el, value);
      if (menuLabel !== null) {
        if (menuLabel !== value) {
          el.setAttribute(attr, menuLabel);
        }
        continue;
      }
      if (value === "[object Object]") {
        var fallback = normalize(el.innerText || el.textContent || "");
        if (fallback) {
          el.setAttribute(attr, fallback);
        } else {
          el.removeAttribute(attr);
        }
        continue;
      }
      var restoredHeaderAttr = restoreFixedHeaderDataToken(el, value);
      if (restoredHeaderAttr !== null) {
        if (restoredHeaderAttr !== value) {
          el.setAttribute(attr, restoredHeaderAttr);
        }
        continue;
      }
      if (shouldPreserveFixedHeaderToken(el, value)) {
        continue;
      }
      var translated = translate(value);
      if (translated !== value) {
        el.setAttribute(attr, translated);
      }
    }
  }

  function setInputValue(el, value) {
    try {
      var proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      var descriptor = Object.getOwnPropertyDescriptor(proto, "value");
      if (descriptor && descriptor.set) {
        descriptor.set.call(el, value);
      } else {
        el.value = value;
      }
      el.setAttribute("value", value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    } catch (e) {
      try {
        el.value = value;
      } catch (_) {}
    }
  }

  function translateEditableValues(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)) {
      return;
    }

    var fields = [];
    if (root.nodeType === 1 && root.matches && root.matches("input,textarea")) {
      fields.push(root);
    }
    if (root.querySelectorAll) {
      fields = fields.concat(Array.prototype.slice.call(root.querySelectorAll("input,textarea")));
    }

    for (var i = 0; i < fields.length; i += 1) {
      var field = fields[i];
      if (!canTranslateEditableValue(field)) {
        continue;
      }
      var current = normalize(field.value);
      var generated = translateGeneratedEditableValue(field.value);
      if (generated !== field.value) {
        setInputValue(field, generated);
        continue;
      }
      if (!Object.prototype.hasOwnProperty.call(EDITABLE_EXACT, current)) {
        continue;
      }
      var translated = translate(field.value);
      if (translated !== field.value) {
        setInputValue(field, translated);
      }
    }
  }
