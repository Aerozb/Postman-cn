  function containsTranslationRoot(parent, child) {
    return parent === child || !!(parent && parent.contains && parent.contains(child));
  }

  function connectedTranslationRoot(root) {
    if (!root || root.isConnected === false) {
      return false;
    }
    try {
      var doc = root.nodeType === 9 ? root : root.ownerDocument;
      var frame = doc && doc.defaultView && doc.defaultView.frameElement;
      if (frame && frame.isConnected === false) {
        return false;
      }
    } catch (e) {}
    return true;
  }

  function minimalTranslationRoots(roots) {
    var result = [];
    roots.forEach(function (root) {
      if (!connectedTranslationRoot(root)) {
        return;
      }
      for (var parent = root.parentNode; parent; parent = parent.parentNode) {
        if (roots.has(parent)) {
          return;
        }
      }
      result.push(root);
    });
    return result;
  }

  function createTranslationPhase(delay, apply) {
    return { delay: delay, apply: apply, roots: new Map(), timer: null, timerAt: 0, flushing: false };
  }

  function mergeTranslationPhaseRoot(phase, root, due, trailingDue) {
    // 不越过 ShadowRoot 合并：父页面 walk 可发现 open root，但 closed root 依赖独立队列。
    for (var parent = root; parent; parent = parent.parentNode) {
      var ancestor = phase.roots.get(parent);
      if (ancestor) {
        ancestor.due = Math.min(ancestor.due, due);
        ancestor.trailingDue = Math.max(ancestor.trailingDue, trailingDue);
        return;
      }
    }
    phase.roots.forEach(function (entry, child) {
      if (containsTranslationRoot(root, child)) {
        due = Math.min(due, entry.due);
        trailingDue = Math.max(trailingDue, entry.trailingDue);
        phase.roots.delete(child);
      }
    });
    phase.roots.set(root, { due: due, trailingDue: trailingDue });
  }

  function armTranslationPhase(phase) {
    if (phase.flushing) {
      return;
    }
    var at = Infinity;
    phase.roots.forEach(function (entry) { at = Math.min(at, entry.due); });
    if (phase.timer !== null && phase.timerAt === at) {
      return;
    }
    if (phase.timer !== null) {
      clearTimeout(phase.timer);
      phase.timer = null;
    }
    if (at === Infinity) {
      return;
    }
    phase.timerAt = at;
    phase.timer = setTimeout(function () {
      phase.timer = null;
      phase.flushing = true;
      var pending = phase.roots;
      phase.roots = new Map();
      var now = Date.now();
      try {
        pending.forEach(function (entry, root) {
          if (!connectedTranslationRoot(root)) {
            return;
          }
          if (entry.due > now) {
            mergeTranslationPhaseRoot(phase, root, entry.due, entry.trailingDue);
            return;
          }
          // 第一轮按原期限执行；晚加入或重入的修改仍保留自己的完整重试窗口。
          if (entry.trailingDue > now) {
            mergeTranslationPhaseRoot(phase, root, entry.trailingDue, entry.trailingDue);
          }
          try { phase.apply(root); } catch (e) {}
        });
      } finally {
        phase.flushing = false;
        armTranslationPhase(phase);
      }
    }, Math.max(0, at - Date.now()));
  }

  function scheduleTranslationPhase(phase, root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)) {
      return;
    }
    var due = Date.now() + phase.delay;
    mergeTranslationPhaseRoot(phase, root, due, due);
    armTranslationPhase(phase);
  }

  function repairRequestAndSearchText(root) {
    forceRequestTypeSpecialText(root);
    forceGlobalSearchSpecialText(root);
  }

  // 阶段沿用原有 React 重试时机；同一阶段只保留一个计时器，而非每个节点一个。
  var editableValueSweepPhase = createTranslationPhase(60, translateEditableValues);
  var walkRetryPhases = [
    createTranslationPhase(80, fixPerformanceCompositeText),
    createTranslationPhase(160, translateEditableValues),
    createTranslationPhase(180, repairRequestAndSearchText),
    createTranslationPhase(260, fixPerformanceCompositeText),
    createTranslationPhase(500, translateEditableValues),
    createTranslationPhase(520, repairRequestAndSearchText),
    createTranslationPhase(700, fixPerformanceCompositeText)
  ];
  var activeEditableValuePhases = [
    createTranslationPhase(80, translateEditableValues),
    createTranslationPhase(240, translateEditableValues)
  ];
  var activeEditableCheckPhases = [
    createTranslationPhase(80, translateActiveEditableValue),
    createTranslationPhase(240, translateActiveEditableValue),
    createTranslationPhase(500, translateActiveEditableValue)
  ];

  function scheduleEditableValueSweep(root) {
    scheduleTranslationPhase(editableValueSweepPhase, root || document.documentElement);
  }

  function scheduleWalkRetries(root) {
    scheduleEditableValueSweep(root);
    for (var i = 0; i < walkRetryPhases.length; i += 1) {
      scheduleTranslationPhase(walkRetryPhases[i], root);
    }
  }

  function translateActiveEditableValue() {
    try {
      var active = document.activeElement;
      if (active && active.matches && active.matches("input,textarea")) {
        translateEditableValues(active);
        for (var i = 0; i < activeEditableValuePhases.length; i += 1) {
          scheduleTranslationPhase(activeEditableValuePhases[i], active);
        }
      }
    } catch (e) {}
  }
