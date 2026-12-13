  function run() {
    installShadowRootLocalization();
    patchLocale();
    installElectronMenuLocalization();
    installPostmanContextMenuManagerLocalization();
    patchEditableValueSetters();
    patchCanvasText();
    installEditableValueListeners();
    installTitleWatcher();
    installCompositeSweep();
    translateDocumentTitle();
    if (document.head) {
      injectStyle();
    }
    if (document.body || document.documentElement) {
      walk(document.body || document.documentElement);
      installUpdateToggle(document);
      installVersionCheckPanel(document);
    }
    startVersionCheck();
    observe();
  }

  var observer = null;
  function handleMutations(mutations) {
    var addedRoots = new Set();
    var textNodes = new Set();
    var attributeNodes = new Set();
    var repairRoots = new Set();
    for (var i = 0; i < mutations.length; i += 1) {
      var mutation = mutations[i];
      if (mutation.type === "characterData") {
        textNodes.add(mutation.target);
        repairRoots.add(mutation.target.parentNode);
        continue;
      }
      if (mutation.type === "attributes") {
        attributeNodes.add(mutation.target);
        repairRoots.add(mutation.target);
        continue;
      }
      for (var j = 0; j < mutation.addedNodes.length; j += 1) {
        var added = mutation.addedNodes[j];
        if (added.nodeType === 3) {
          textNodes.add(added);
          repairRoots.add(added.parentNode);
        } else if (added.nodeType === 1 || added.nodeType === 9 || added.nodeType === 11) {
          addedRoots.add(added);
        }
      }
    }

    // 同一批次的父子新增记录只 walk 最外层；属性/文字修补随后读取最终 DOM。
    var roots = minimalTranslationRoots(addedRoots);
    function coveredByWalk(node) {
      for (var i = 0; i < roots.length; i += 1) {
        if (containsTranslationRoot(roots[i], node)) {
          return true;
        }
      }
      return false;
    }
    for (var r = 0; r < roots.length; r += 1) {
      walk(roots[r]);
    }
    textNodes.forEach(function (node) {
      if (connectedTranslationRoot(node) && !coveredByWalk(node)) {
        translateTextNode(node);
      }
    });
    attributeNodes.forEach(function (node) {
      if (connectedTranslationRoot(node) && !coveredByWalk(node)) {
        translateAttributes(node);
        translateEditableValues(node);
        scheduleEditableValueSweep(node);
      }
    });
    var repairs = minimalTranslationRoots(repairRoots);
    for (var k = 0; k < repairs.length; k += 1) {
      if (!coveredByWalk(repairs[k])) {
        fixForceCloseConfirmParagraphs(repairs[k]);
        fixCompositeTextBlocks(repairs[k]);
        repairRequestAndSearchText(repairs[k]);
        fixPerformanceCompositeText(repairs[k]);
      }
    }
  }

  function observe() {
    if (observer) {
      return;
    }
    // 预加载时 html 可能尚未创建，远端页面初始化时也可能替换它。监听稳定的 Document。
    var nextObserver = new MutationObserver(handleMutations);
    nextObserver.observe(document, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
    observer = nextObserver;
  }
