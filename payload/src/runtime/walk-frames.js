  function walk(root) {
    if (!root) {
      return;
    }

    if (root.nodeType === 3) {
      translateTextNode(root);
      return;
    }

    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) {
      return;
    }

    translateAttributeTree(root);
    localizeImages(root);
    translateEditableExact(root);
    forceRequestTypeSpecialText(root);
    forceGlobalSearchSpecialText(root);
    fixPerformanceCompositeText(root);
    scheduleWalkRetries(root);

    if (root.nodeType === 1) {
      if (shouldSkipElement(root)) {
        return;
      }
    }

    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (node) {
        if (node.nodeType === 1) {
          return shouldSkipElement(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
        if (node.nodeType === 3) {
          return shouldSkipElement(node.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_SKIP;
      }
    });

    var current = root.nodeType === 1 ? root : walker.nextNode();
    while (current) {
      if (current.nodeType === 1) {
        translateAttributes(current);
      } else if (current.nodeType === 3) {
        translateTextNode(current);
      }
      current = walker.nextNode();
    }

    fixForceCloseConfirmParagraphs(root);
    fixCompositeTextBlocks(root);
    fixPerformanceCompositeText(root);
    walkOpenShadowRoots(root);
    walkSameOriginIframes(root);
  }

  function walkOpenShadowRoots(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)) {
      return;
    }

    if (root.nodeType === 11 && root.host) {
      observeShadowRoot(root);
    }

    if (root.nodeType === 1 && root.shadowRoot) {
      observeShadowRoot(root.shadowRoot);
      walk(root.shadowRoot);
    }

    if (!root.querySelectorAll) {
      return;
    }

    var nodes = root.querySelectorAll("*");
    for (var i = 0; i < nodes.length; i += 1) {
      if (nodes[i].shadowRoot) {
        observeShadowRoot(nodes[i].shadowRoot);
        walk(nodes[i].shadowRoot);
      }
    }
  }

  var observedShadowRoots = typeof WeakSet !== "undefined" ? new WeakSet() : null;
  function observeShadowRoot(root) {
    if (!root || root.nodeType !== 11) {
      return;
    }
    if (observedShadowRoots && observedShadowRoots.has(root)) {
      return;
    }
    if (!observedShadowRoots && root.__postmanZhObserved) {
      return;
    }
    try {
      var shadowObserver = new MutationObserver(handleMutations);
      shadowObserver.observe(root, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ATTRS
      });
      if (observedShadowRoots) {
        observedShadowRoots.add(root);
      } else {
        root.__postmanZhObserved = true;
      }
    } catch (e) {}
  }

  function installShadowRootLocalization() {
    try {
      if (typeof Element === "undefined" || !Element.prototype || Element.prototype.__postmanZhAttachShadowPatched) {
        return;
      }
      var originalAttachShadow = Element.prototype.attachShadow;
      if (typeof originalAttachShadow !== "function") {
        return;
      }
      Element.prototype.attachShadow = function () {
        var shadowRoot = originalAttachShadow.apply(this, arguments);
        try {
          observeShadowRoot(shadowRoot);
          setTimeout(function () {
            try {
              walk(shadowRoot);
            } catch (e) {}
          }, 0);
        } catch (e) {}
        return shadowRoot;
      };
      Object.defineProperty(Element.prototype, "__postmanZhAttachShadowPatched", {
        value: true,
        configurable: true
      });
    } catch (e) {}
  }

  function walkSameOriginIframes(root) {
    if (!root) {
      return;
    }
    if (root.nodeType === 1 && String(root.tagName || "").toUpperCase() === "IFRAME") {
      attachIframeLocalization(root);
    }
    if (!root.querySelectorAll) {
      return;
    }
    var frames;
    try {
      frames = root.querySelectorAll("iframe");
    } catch (e) {
      return;
    }
    for (var i = 0; i < frames.length; i += 1) {
      attachIframeLocalization(frames[i]);
    }
  }

  function attachIframeLocalization(frame) {
    var doc;
    try {
      doc = frame.contentDocument;
    } catch (e) {
      return; // cross-origin
    }
    if (!doc || !doc.documentElement) {
      return;
    }
    try {
      if (doc.body) {
        walk(doc.body);
      }
      if (!doc.__postmanZhObserved) {
        doc.__postmanZhObserved = true;
        var timer = null;
        var frameObserver = new MutationObserver(function () {
          if (timer) {
            return;
          }
          timer = setTimeout(function () {
            timer = null;
            try {
              if (doc.body) {
                walk(doc.body);
              }
            } catch (e) {}
          }, 300);
        });
        frameObserver.observe(doc.documentElement, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ATTRS
        });
        frame.addEventListener("load", function () {
          try {
            attachIframeLocalization(frame);
          } catch (e) {}
        }, { once: true });
      }
    } catch (e) {}
  }
