  var editableValueListenersInstalled = false;
  function installEditableValueListeners() {
    if (editableValueListenersInstalled || !document.addEventListener) {
      return;
    }
    editableValueListenersInstalled = true;
    document.addEventListener("focusin", translateActiveEditableValue, true);
    document.addEventListener("click", function () {
      for (var i = 0; i < activeEditableCheckPhases.length; i += 1) {
        scheduleTranslationPhase(activeEditableCheckPhases[i], document.documentElement);
      }
    }, true);
    document.addEventListener("input", translateActiveEditableValue, true);
  }

  function maybeTranslateEditableValue(value, el) {
    // React 常先设置 value 再挂载；落位前保留原值，交给插入后的扫描判断数据区上下文。
    if (!value || typeof value !== "string" || (el && (el.isConnected === false || !canTranslateEditableValue(el)))) {
      return value;
    }
    var generated = translateGeneratedEditableValue(value);
    if (generated !== value) {
      return generated;
    }
    if (!Object.prototype.hasOwnProperty.call(EDITABLE_EXACT, normalize(value))) {
      return value;
    }
    return translate(value);
  }

  function patchEditableValueSetterFor(proto) {
    if (!proto || proto.__postmanZhValuePatched) {
      return;
    }
    var descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    if (!descriptor || !descriptor.get || !descriptor.set) {
      return;
    }
    Object.defineProperty(proto, "value", {
      configurable: true,
      enumerable: descriptor.enumerable,
      get: function () {
        return descriptor.get.call(this);
      },
      set: function (value) {
        descriptor.set.call(this, maybeTranslateEditableValue(value, this));
      }
    });
    proto.__postmanZhValuePatched = true;
  }

  var editableValueSetterPatched = false;
  function patchEditableValueSetters() {
    if (editableValueSetterPatched) {
      return;
    }
    editableValueSetterPatched = true;
    try {
      patchEditableValueSetterFor(typeof HTMLInputElement !== "undefined" ? HTMLInputElement.prototype : null);
      patchEditableValueSetterFor(typeof HTMLTextAreaElement !== "undefined" ? HTMLTextAreaElement.prototype : null);
    } catch (e) {}
  }

  function maybeTranslateCanvasText(value) {
    if (typeof value !== "string" || !value) {
      return value;
    }
    if (
      FIXED_HEADER_TOKEN.test(normalize(value)) ||
      /^(?:<\s*)?(?:calculated at runtime|calculated when request is sent|运行时计算|发送请求时计算)(?:\s*>)?$/i.test(normalize(value))
    ) {
      var trimmed = normalize(value);
      var hasAngles = trimmed.charAt(0) === "<" || trimmed.charAt(trimmed.length - 1) === ">";
      if (/^<?\s*运行时计算\s*>?$/.test(trimmed)) {
        return preserveOuter(value, hasAngles ? "<calculated at runtime>" : "calculated at runtime");
      }
      if (/^<?\s*发送请求时计算\s*>?$/.test(trimmed)) {
        return preserveOuter(value, hasAngles ? "<calculated when request is sent>" : "calculated when request is sent");
      }
      return value;
    }
    return translate(value);
  }

  function patchCanvasTextFor(proto) {
    if (!proto || proto.__postmanZhCanvasTextPatched) {
      return;
    }
    ["fillText", "strokeText", "measureText"].forEach(function (method) {
      var original = proto[method];
      if (typeof original !== "function") {
        return;
      }
      proto[method] = function () {
        if (arguments.length > 0) {
          arguments[0] = maybeTranslateCanvasText(arguments[0]);
        }
        return original.apply(this, arguments);
      };
    });
    proto.__postmanZhCanvasTextPatched = true;
  }

  var canvasTextPatched = false;
  function patchCanvasText() {
    if (canvasTextPatched) {
      return;
    }
    canvasTextPatched = true;
    try {
      patchCanvasTextFor(typeof CanvasRenderingContext2D !== "undefined" ? CanvasRenderingContext2D.prototype : null);
      patchCanvasTextFor(typeof OffscreenCanvasRenderingContext2D !== "undefined" ? OffscreenCanvasRenderingContext2D.prototype : null);
    } catch (e) {}
  }

  function translateEditableExact(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)) {
      return;
    }

    translateEditableValues(root);

    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        return Object.prototype.hasOwnProperty.call(EDITABLE_EXACT, normalize(node.nodeValue)) ?
          NodeFilter.FILTER_ACCEPT :
          NodeFilter.FILTER_SKIP;
      }
    });

    while (walker.nextNode()) {
      translateTextNode(walker.currentNode);
    }
  }
