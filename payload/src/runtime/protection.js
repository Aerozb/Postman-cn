  function closestTranslationAncestor(el, selector) {
    while (el && el.nodeType === 1) {
      var found = el.closest && el.closest(selector);
      if (found) {
        return found;
      }
      var root = el.getRootNode && el.getRootNode();
      el = root && root.host;
    }
    return null;
  }

  function textContextElement(node) {
    return node && (node.parentElement || (node.parentNode && node.parentNode.host));
  }

  function shouldSkipElement(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }
    return !!closestTranslationAncestor(el, SKIP_SELECTOR);
  }

  function isVolatileDropdownElement(el) {
    if (!el || el.nodeType !== 1 || !el.closest) {
      return false;
    }
    return !!el.closest("[role='listbox'],[role='option'],[role='menu'],[role='menuitem'],[data-testid*='dropdown'],[class*='Dropdown']");
  }

  var FIXED_HEADER_TOKEN = /^(Host|Connection|Upgrade|Origin|Cookie|Authorization|Content-Type|Accept|Accept-Encoding|User-Agent|Postman-Token|Sec-WebSocket-(?:Key|Version|Extensions|Origin|Protocol)|websocket|keep-alive|gzip,\s*deflate,\s*br|permessage-deflate;\s*client_max_window_bits|13|\*\/\*)$/i;
  function isKeyValueEditorElement(el) {
    if (!el || el.nodeType !== 1 || !el.closest) {
      return false;
    }
    return !!closestTranslationAncestor(el, ".key-value-form-row,.key-value-cell,.key-value-form-column,.key-value-form-editor-sortable,.auto-suggest-group");
  }

  function containsKeyValueEditorElement(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }
    if (isKeyValueEditorElement(el)) {
      return true;
    }
    if (!el.querySelector) {
      return false;
    }
    return !!el.querySelector(".key-value-form-row,.key-value-cell,.key-value-form-column,.key-value-form-editor-sortable,.auto-suggest-group");
  }

  function containsKeyValueDataElement(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }
    if (isKeyValueDataElement(el)) {
      return true;
    }
    if (!el.querySelectorAll) {
      return false;
    }
    var candidates = el.querySelectorAll(".key-value-form-row,.key-value-cell,.key-value-form-column,.key-value-form-editor-sortable,.auto-suggest-group");
    for (var i = 0; i < candidates.length; i += 1) {
      if (isKeyValueDataElement(candidates[i])) {
        return true;
      }
    }
    return false;
  }

  function isKeyValueDataElement(el) {
    if (!el || el.nodeType !== 1 || !el.closest) {
      return false;
    }
    if (!isKeyValueEditorElement(el)) {
      return false;
    }
    if (closestTranslationAncestor(el, ".header-row,.key-value-form-header-row,.key-value-cell__placeholder,.goto-bulk-editor,.bulk-editor-preset__controls")) {
      return false;
    }
    return !closestTranslationAncestor(el, ".requester-tabs,.requester-tab,.request-url,.requester-builder-tabs,[role='tablist'],[role='tab'],[role='menu'],[role='menuitem'],[role='tooltip']");
  }

  // 文档授权来源的链接/名称不是 UI 标签；兼容修补前的两节点及修补后的三节点结构。
  function isDocumentationAuthSourceName(el) {
    if (!el || !/^(?:A|SPAN)$/.test(el.tagName) || el.childNodes.length !== 1 ||
        el.firstChild.nodeType !== 3 || !el.parentElement || !/^(?:P|DIV|SPAN)$/.test(el.parentElement.tagName)) {
      return false;
    }
    var parts = el.parentElement.childNodes;
    if (parts[1] !== el || parts[0].nodeType !== 3) {
      return false;
    }
    var prefix = normalize(parts[0].nodeValue);
    return (parts.length === 2 &&
      /^This (?:request|folder) is using an authorization helper from (?:folder|collection)$/.test(prefix)) ||
      (parts.length === 3 && /^此(?:请求|文件夹)使用了(?:文件夹|集合)$/.test(prefix) &&
        parts[2].nodeType === 3 && normalize(parts[2].nodeValue) === "的授权辅助工具");
  }

  // 文本和属性有意分开：编辑器正文保留原样，输入框的 placeholder 等界面属性仍翻译。
  // 特殊文案修补与普通翻译共用这些判断，避免绕过键值数据区保护。
  function canTranslateTextNode(node) {
    if (!node || node.nodeType !== 3) {
      return false;
    }
    var el = textContextElement(node);
    if (isDocumentationAuthSourceName(el)) {
      return false;
    }
    // textarea 的子文本也是 defaultValue；编辑器内的白名单命中也应服从 value 保护。
    if (el && el.matches && el.matches("input,textarea") && !canTranslateEditableValue(el)) {
      return false;
    }
    if (isKeyValueDataElement(el)) return false;
    if (!shouldSkipElement(el)) return true;
    // 白名单仅允许独立输入控件的默认名称，不能越过代码、响应或富文本正文的边界。
    return !!(el && el.matches && el.matches("input,textarea") && canTranslateEditableValue(el) &&
      Object.prototype.hasOwnProperty.call(EDITABLE_EXACT, normalize(node.nodeValue || "")));
  }

  function canTranslateAttributes(el) {
    return !!el && el.nodeType === 1 && !isKeyValueDataElement(el);
  }

  function canTranslateEditableValue(el) {
    // 输入框自身属于 SKIP_SELECTOR，默认名称仍可翻；代码/响应编辑器等祖先中的 value 是数据。
    return canTranslateAttributes(el) && !shouldSkipElement(textContextElement(el));
  }

  function canRewriteCompositeText(el) {
    if (!el || el.nodeType !== 1 || shouldSkipElement(el) || containsKeyValueDataElement(el)) {
      return false;
    }
    // 整块替换会删除子节点；含代码、输入框等受保护后代的容器也保留原样。
    return !(el.querySelector && el.querySelector(SKIP_SELECTOR));
  }

  function restoreFixedHeaderDataToken(el, text) {
    if (!isKeyValueDataElement(el)) {
      return null;
    }
    var trimmed = normalize(text);
    if (!trimmed) {
      return null;
    }
    var hasAngles = trimmed.charAt(0) === "<" || trimmed.charAt(trimmed.length - 1) === ">";
    if (/^<?\s*运行时计算\s*>?$/.test(trimmed)) {
      return preserveOuter(text, hasAngles ? "<calculated at runtime>" : "calculated at runtime");
    }
    if (/^<?\s*发送请求时计算\s*>?$/.test(trimmed)) {
      return preserveOuter(text, hasAngles ? "<calculated when request is sent>" : "calculated when request is sent");
    }
    return null;
  }

  function shouldPreserveFixedHeaderToken(el, text) {
    return isKeyValueDataElement(el) && (
      FIXED_HEADER_TOKEN.test(normalize(text)) ||
      /(?:^|[<\s])(?:calculated at runtime|calculated when request is sent|运行时计算|发送请求时计算)(?:[>\s]|$)/i.test(normalize(text))
    );
  }

  function translateMenuItemLabel(el, text) {
    var trimmed = normalize(text);
    if (!trimmed || !Object.prototype.hasOwnProperty.call(MENU_ITEM_EXACT, trimmed)) {
      return null;
    }
    if (el && el.closest && el.closest("[role='menuitem']")) {
      return preserveOuter(text, MENU_ITEM_EXACT[trimmed]);
    }
    return null;
  }

  function previousSiblingText(node) {
    var current = node;
    while (current) {
      var previous = current.previousSibling;
      while (previous) {
        var text = normalize(previous.textContent || previous.nodeValue || "");
        if (text) {
          return text;
        }
        previous = previous.previousSibling;
      }
      current = current.parentNode;
      if (!current || current.nodeType === 9) {
        break;
      }
    }
    return "";
  }
