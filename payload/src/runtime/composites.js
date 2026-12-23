  function fixForceCloseConfirmParagraphs(root) {
    if (!root) {
      return;
    }

    var scope = root.nodeType === 3 ? root.parentElement : root;
    if (!scope || (scope.nodeType !== 1 && scope.nodeType !== 9 && scope.nodeType !== 11)) {
      return;
    }

    var nodes = [];
    if (scope.nodeType === 1 && /^(P|DIV)$/i.test(scope.tagName || "")) {
      nodes.push(scope);
    }
    if (scope.querySelectorAll) {
      var found = scope.querySelectorAll("p, [role='dialog'] p, .modal p, .ReactModal__Content p");
      for (var i = 0; i < found.length; i += 1) {
        nodes.push(found[i]);
      }
    }

    for (var j = 0; j < nodes.length; j += 1) {
      if (!canRewriteCompositeText(nodes[j])) {
        continue;
      }
      var text = normalize(nodes[j].innerText || nodes[j].textContent || "");
      var count = text.match(/^(\d+)/);
      if (count && /\btabs have\b/i.test(text) && /\bif you\b/i.test(text) && /\bthese tabs\b/i.test(text)) {
        nodes[j].textContent = count[1] + " 个标签页有未保存的更改。如果强制关闭这些标签页，你的更改将会丢失。确定要强制关闭吗？";
        continue;
      }
      if (count && /\btab has\b/i.test(text) && /\bif you\b/i.test(text) && /\bthis tab\b/i.test(text)) {
        nodes[j].textContent = count[1] + " 个标签页有未保存的更改。如果强制关闭此标签页，你的更改将会丢失。确定要强制关闭吗？";
      }
    }
  }

  // 链接和强调节点分隔的固定句式。只拆分完整词条，不建立残句词典。
  var inlineNoticeTags = {
    link: /^A$/, action: /^(?:A|BUTTON|SPAN)$/, bold: /^(?:B|STRONG|SPAN)$/, role: /^(?:A|B|STRONG|SPAN)$/
  };
  var inlineNotices = [
      {
        parts: ["Set up CI/CD", " to keep Postman Cloud in sync automatically."],
        kinds: ["action", "text"]
      },
      {
        parts: ["There are no views in this dataset yet. ", "Create one", " now from a CSV or JSON."],
        kinds: ["text", "action", "text"], lineBreak: true
      },
      {
        parts: ["Store this value securely in your ", "vault", " and use it through a variable."],
        kinds: ["text", "link", "text"]
      },
      {
        parts: ["Run this test on every build with the Postman CLI. ", "Read the setup guide"],
        kinds: ["text", "link"]
      },
      {
        parts: ["Run this on the machine that runs your pipeline, or see ", "other ways to install", "."],
        kinds: ["text", "link", "text"]
      },
      {
        parts: ["Making this workspace accessible to ", "Anyone on the internet", " will make all its content publicly viewable. You can change the workspace access at any time."],
        kinds: ["text", "bold", "text"]
      },
      {
        parts: ["You’ll become the ", "Partner Manager", " and can manage partner access."],
        kinds: ["text", "role", "text"]
      },
      {
        parts: ["Anyone on the internet", " will lose access to this workspace. You can change the workspace access at any time."],
        kinds: ["bold", "text"]
      },
      {
        parts: ["To make this workspace accessible to ", "anyone on the internet", ", you need approval from one of your Community Managers."],
        kinds: ["text", "bold", "text"]
      },
      {
        parts: ["To share this workspace with ", "invited partners", ", you need approval from one of your Partner Managers."],
        kinds: ["text", "bold", "text"]
      },
      {
        parts: ["Meanwhile, ", "everyone in your team", " will get access."],
        kinds: ["text", "bold", "text"]
      },
      {
        parts: ["To connect Wiz, ", "create a Service Account in Wiz", " and paste the credentials below."],
        kinds: ["text", "link", "text"]
      },
      {
        parts: ["The Workflow in Microsoft Teams that determines where the notification is posted. ", "Learn how to set up a workflow"],
        kinds: ["text", "link"]
      },
      { parts: ["If not, ", "copy link", " and paste it in."], kinds: ["text", "link", "text"] },
      { parts: ["What issue are you facing?", " (required)"], kinds: ["bold", "text"] },
      { parts: ["Describe your issue", " (required)"], kinds: ["bold", "text"] },
      {
        parts: ["By downloading and using Postman, you agree to the ", "Privacy Policy", " and ", "Terms", "."],
        kinds: ["text", "link", "text", "link", "text"]
      },
      {
        parts: ["Not your OS?", " Download for Windows (", "x64", ", ", "ARM64", ") or Linux (", "x64", ", ", "ARM64", ")"],
        kinds: ["bold", "text", "link", "text", "link", "text", "link", "text", "link", "text"]
      },
      {
        parts: ["Not your OS?", " Download for Mac (", "Apple Silicon Chip", ", ", "Intel Chip", ") or Linux (", "x64", ", ", "ARM64", ")"],
        kinds: ["bold", "text", "link", "text", "link", "text", "link", "text", "link", "text"]
      },
      {
        parts: ["Not your OS?", " Download for Mac (", "Apple Silicon Chip", ", ", "Intel Chip", ") or Windows (", "x64", ", ", "ARM64", ")"],
        kinds: ["bold", "text", "link", "text", "link", "text", "link", "text", "link", "text"]
      }
  ];

  // 工作区权限弹窗在 strong 中展示团队范围或合作伙伴人数。只接受已知的完整上下文。
  function accessNotice(el) {
    var nodes = el.childNodes;
    if (nodes.length === 2 && inlineNoticeTags.bold.test(nodes[0].tagName)) {
      var count = normalize(nodes[0].textContent).match(/^(\d+(?:,\d{3})*) (?:partners?|位合作伙伴)$/);
      if (count) {
        var single = count[1] === "1";
        return {
          parts: [count[1] + (single ? " partner" : " partners"), (single ? " has" : " have") +
            " access to this workspace. Partners are removed before it moves inside your team, and lose access to it."],
          kinds: ["bold", "text"]
        };
      }
    }
    if (nodes.length !== 3 || !inlineNoticeTags.bold.test(nodes[1].tagName)) return null;
    var team = normalize(nodes[1].textContent).match(/^(?:everyone in ([^<>]{1,160})|([^<>]{1,160}) 中的所有成员)$/);
    if (!team) return null;
    var label = "everyone in " + (team[1] || team[2]);
    var request = /^(?:To give|如需授予)$/.test(normalize(nodes[0].nodeValue));
    return {
      parts: request ? ["To give ", label, " access to this workspace, you need approval from one of your reviewers."] :
        ["Meanwhile, ", label, " will get access."],
      kinds: ["text", "bold", "text"]
    };
  }

  function fixInlineNotice(el) {
    if (!/^(?:P|DIV|SPAN|LABEL)$/.test(el.tagName) || !canRewriteCompositeText(el)) return false;
    var dynamic = accessNotice(el);
    for (var patternIndex = dynamic ? -1 : 0; patternIndex < inlineNotices.length; patternIndex += 1) {
      var pattern = patternIndex < 0 ? dynamic : inlineNotices[patternIndex];
      var hasBreak = pattern.lineBreak && el.childNodes.length === 4 && el.childNodes[1].tagName === "BR";
      if (el.childNodes.length !== pattern.parts.length + (hasBreak ? 1 : 0)) continue;
      var source = normalize(pattern.parts.join(""));
      var translated = pattern === dynamic ? translate(source) : EXACT[source];
      if (!translated || translated === source) continue;
      var leaves = [], replacements = [], cursor = 0, valid = true;
      for (var partIndex = 0; partIndex < pattern.parts.length; partIndex += 1) {
        var kind = pattern.kinds[partIndex];
        var leaf = el.childNodes[partIndex + (hasBreak && partIndex > 0 ? 1 : 0)];
        if (kind !== "text") {
          if (leaf.nodeType !== 1 || !inlineNoticeTags[kind].test(leaf.tagName) ||
              !canRewriteCompositeText(leaf) || leaf.childNodes.length !== 1) { valid = false; break; }
          leaf = leaf.firstChild;
          // Text 组件可在链接中增加一层 span；其他嵌套不猜测。
          if (leaf.nodeType === 1 && (leaf.tagName === "SPAN" || (kind === "role" && inlineNoticeTags.role.test(leaf.tagName))) &&
              canRewriteCompositeText(leaf) && leaf.childNodes.length === 1) {
            leaf = leaf.firstChild;
          }
        }
        if (leaf.nodeType !== 3 || !canTranslateTextNode(leaf)) { valid = false; break; }
        var replacement;
        if (kind === "text") {
          var end = partIndex + 1 < pattern.parts.length ? translated.indexOf(inlineLabel(pattern.parts[partIndex + 1]), cursor) : translated.length;
          if (end < cursor) { valid = false; break; }
          replacement = translated.slice(cursor, end);
        } else {
          replacement = inlineLabel(pattern.parts[partIndex]);
          if (translated.slice(cursor, cursor + replacement.length) !== replacement) { valid = false; break; }
        }
        var current = normalize(leaf.nodeValue);
        if (current !== normalize(pattern.parts[partIndex]) &&
            current !== normalize(translate(pattern.parts[partIndex])) && current !== normalize(replacement)) {
          valid = false; break;
        }
        leaves.push(leaf); replacements.push(replacement); cursor += replacement.length;
      }
      if (!valid || cursor !== translated.length) continue;
      for (var leafIndex = 0; leafIndex < leaves.length; leafIndex += 1) {
        if (leaves[leafIndex].nodeValue !== replacements[leafIndex]) leaves[leafIndex].nodeValue = replacements[leafIndex];
      }
      return true;
    }
    return false;

    function inlineLabel(part) {
      return translate(part === "copy link" ? "Copy link" : part);
    }
  }

  // 仅识别升级确认框的完整结构。加粗部分是用户输入的集合名，可能恰好叫 Send。
  function upgradeNoticeParts(el) {
    if (!el || !/^(P|DIV|SPAN|LABEL)$/.test(el.tagName)) return null;
    var nodes = el.childNodes;
    if ((nodes.length !== 2 && nodes.length !== 3) || nodes[0].nodeType !== 3 ||
        !/^(B|STRONG|SPAN)$/.test(nodes[1].tagName) || nodes[1].childNodes.length !== 1) return null;
    var confirm = nodes.length === 2, first = normalize(nodes[0].nodeValue);
    if (confirm ? !/^(To confirm, type|如要确认，请输入)$/.test(first) : !/^(You are about to upgrade|你即将升级)$/.test(first)) return null;
    if (!canRewriteCompositeText(el) || !canTranslateTextNode(nodes[0])) return null;
    var name = nodes[1].firstChild;
    if (name.tagName === "SPAN" && name.childNodes.length === 1) name = name.firstChild;
    if (!canTranslateTextNode(name) || !normalize(name.nodeValue)) return null;
    var tail = ". After the upgrade, it can hold gRPC, GraphQL, WebSocket and other requests.";
    // 用固定标记切分整句，避免名称中的空白、美元符或英文单词被归一化或再次翻译。
    var parts = translate(confirm ? "To confirm, type {name}" : "You are about to upgrade {name}" + tail).split("{name}");
    if (parts.length !== 2 || !/[\u4e00-\u9fff]/.test(parts[0])) return null;
    if (!confirm && (!canTranslateTextNode(nodes[2]) ||
        (normalize(nodes[2].nodeValue) !== tail && normalize(nodes[2].nodeValue) !== parts[1]))) return null;
    return { name: name, parts: parts };
  }

  // 自动推送横幅将分支名放在独立的 code/span 中。只改写其两侧的普通文本，
  // 使用占位符定位译文，避免分支名恰好叫 Send 或 Settings 时被翻译。
  var pushNotices = [
    ["Keep this workspace in sync with ", ", no CI needed. Postman pushes every merge for you through the Postman GitHub App, so you don’t need a workflow file or an API key."],
    ["One more step: install the Postman GitHub App on {owner}. It lets Postman see merges to ", " and push them to this workspace."],
    ["Turn on auto-push and Postman pushes every merge to ", " here. No CI or API key needed."],
    ["Merges to ", " will push here. Waiting for the first one."],
    ["Merges to ", " aren’t pushing. Turn it off and on again from Get Started."],
    ["Auto-push is on. Every merge to ", " updates this workspace. Track each push in the Workspace section of the sidebar."],
    ["Auto-push is paused, so merges to ", " aren’t updating this workspace. Make sure you can still access the repo and this workspace, then turn auto-push off and on again."]
  ];

  function fixPushNotice(el) {
    if (!el || !/^(P|DIV|SPAN)$/.test(el.tagName)) return false;
    var nodes = el.childNodes;
    if ((nodes.length !== 3 && nodes.length !== 5) || nodes[0].nodeType !== 3 ||
        !/^(CODE|SPAN|STRONG|B)$/.test(nodes[1].tagName) || nodes[2].nodeType !== 3) return false;
    var prefix = normalize(nodes[0].nodeValue);
    if (!/^(?:Keep this workspace|让此工作区与|One more step:|还差一步：|Turn on auto-push|开启自动推送后|Merges to$|合并到$|Auto-push is (?:on|paused)|自动推送已(?:开启|暂停))/.test(prefix) ||
        !canTranslateTextNode(nodes[0]) || !canTranslateTextNode(nodes[2]) || isVolatileDropdownElement(el)) return false;
    var owner = prefix.match(/^(?:One more step: install the Postman GitHub App on |还差一步：请为 )([A-Za-z0-9-]{1,39})[. ]/);
    for (var i = 0; i < pushNotices.length; i++) {
      var before = pushNotices[i][0], after = pushNotices[i][1];
      if (before.includes("{owner}")) {
        if (!owner) continue;
        before = before.replace("{owner}", owner[1]);
      }
      var parts = translate(before + "{branch}" + after).split("{branch}");
      if (parts.length !== 2 || !/[一-鿿]/.test(parts[0]) ||
          (prefix !== normalize(before) && prefix !== normalize(parts[0]))) continue;
      var sources = [before, after], leaves = [nodes[0], nodes[2]];
      if (nodes.length === 5) {
        var label = "Workspace section", link = nodes[3];
        if (!after.includes(label) || !/^(A|SPAN|BUTTON)$/.test(link.tagName) || !canRewriteCompositeText(link) ||
            ![label, translate(label)].includes(normalize(link.textContent)) || !canTranslateTextNode(nodes[4])) continue;
        sources = [before].concat(after.split(label));
        parts = [parts[0]].concat(parts[1].split(translate(label)));
        leaves.push(nodes[4]);
      }
      if (parts.length !== leaves.length || !leaves.every(function (leaf, j) {
        var text = normalize(leaf.nodeValue);
        return text === normalize(sources[j]) || text === normalize(parts[j]);
      })) continue;
      leaves.forEach(function (leaf, j) {
        if (leaf.nodeValue !== parts[j]) leaf.nodeValue = parts[j];
      });
      return true;
    }
    return false;
  }

  // 不对带输入框的容器做整块替换，只修改已确认的两个普通文本节点。
  function fixNotificationLimit(el) {
    var nodes = el.childNodes;
    if (nodes.length !== 3 || nodes[1].tagName !== "INPUT" || nodes[1].getAttribute("type") !== "number" ||
        !canTranslateTextNode(nodes[0]) || !canTranslateTextNode(nodes[2]) || isVolatileDropdownElement(el)) return false;
    var before = normalize(nodes[0].nodeValue), after = normalize(nodes[2].nodeValue);
    if (!["Stop notifications after", translate("Stop notifications after"), "连续失败"].includes(before) ||
        !["consecutive failures", translate("consecutive failures"), "次后停止通知"].includes(after)) return false;
    if (nodes[0].nodeValue !== "连续失败 ") nodes[0].nodeValue = "连续失败 ";
    if (nodes[2].nodeValue !== " 次后停止通知") nodes[2].nodeValue = " 次后停止通知";
    return true;
  }

  // 文档登录和邮箱变更提示使用 <bold> 插值。用整句译文切分普通文本，保留原强调节点和插值。
  function fixAccountNotice(el) {
    if (!/^(P|DIV|SPAN)$/.test(el.tagName)) return false;
    var nodes = el.childNodes;
    var parts;
    if (nodes.length === 2) {
      parts = [null, " is private. Sign in with your Postman account to read it."];
    } else if (nodes.length === 3) {
      parts = ["Your account now uses ", null, ". For your security, we signed you out on every device."];
    } else if (nodes.length === 5) {
      parts = ["We sent a 6-digit code to ", null, ". Enter it to change your email to ", null, "."];
    } else return false;

    var source = "", values = [];
    for (var i = 0; i < parts.length; i++) {
      var node = nodes[i];
      if (parts[i] !== null) {
        if (!canTranslateTextNode(node)) return false;
        source += parts[i];
      } else {
        if (node.nodeType !== 1 || !/^(B|STRONG|SPAN)$/.test(node.tagName) ||
            !canRewriteCompositeText(node) || node.childNodes.length !== 1) return false;
        var leaf = node.firstChild;
        if (leaf.nodeType === 1 && leaf.tagName === "SPAN" && leaf.childNodes.length === 1) leaf = leaf.firstChild;
        if (!canTranslateTextNode(leaf) || !leaf.nodeValue || /\s/.test(leaf.nodeValue)) return false;
        values[i] = leaf.nodeValue;
        source += values[i];
      }
    }
    var translated = translate(source);
    if (translated === source) return false;
    var cursor = 0, replacements = [];
    for (var j = 0; j < parts.length; j++) {
      if (parts[j] === null) {
        if (!translated.startsWith(values[j], cursor)) return false;
        cursor += values[j].length;
      } else {
        var end = j + 1 < parts.length ? translated.indexOf(values[j + 1], cursor) : translated.length;
        if (end < cursor) return false;
        replacements[j] = translated.slice(cursor, end);
        var current = normalize(nodes[j].nodeValue);
        if (current !== normalize(parts[j]) && current !== normalize(replacements[j])) return false;
        cursor = end;
      }
    }
    for (var k = 0; k < parts.length; k++) {
      if (parts[k] !== null && nodes[k].nodeValue !== replacements[k]) nodes[k].nodeValue = replacements[k];
    }
    return true;
  }

  function fixCompositeTextBlocks(root) {
    if (!root) {
      return;
    }

    var scope = root.nodeType === 3 ? root.parentElement : root;
    if (!scope || (scope.nodeType !== 1 && scope.nodeType !== 9 && scope.nodeType !== 11)) {
      return;
    }

    var nodes = [];
    if (scope.nodeType === 1) {
      nodes.push(scope);
    }
    if (scope.querySelectorAll) {
      var found = scope.querySelectorAll("div, span, p, label, button, li, .error-block h3, [role='option'], [role='status'], [aria-live]");
      for (var i = 0; i < found.length; i += 1) {
        nodes.push(found[i]);
      }
    }

    for (var j = 0; j < nodes.length; j += 1) {
      if (nodes[j].childNodes.length === 3 && fixNotificationLimit(nodes[j])) continue;
      if (fixPushNotice(nodes[j])) continue;
      if (!canRewriteCompositeText(nodes[j]) || isVolatileDropdownElement(nodes[j])) {
        continue;
      }
      var text = normalize(nodes[j].innerText || nodes[j].textContent || "");
      if (/(?: is private\. Sign in with your Postman account to read it\.$|^We sent a 6-digit code to |^我们已向 |^Your account now uses |^你的账号现已改用 )/.test(text) &&
          fixAccountNotice(nodes[j])) continue;
      if (/^(?:To confirm, type |如要确认，请输入|You are about to upgrade |你即将升级)/.test(text)) {
        var notice = upgradeNoticeParts(nodes[j]);
        if (notice) {
          var children = nodes[j].childNodes;
          if (children[0].nodeValue !== notice.parts[0]) children[0].nodeValue = notice.parts[0];
          if (children[2] && children[2].nodeValue !== notice.parts[1]) children[2].nodeValue = notice.parts[1];
          continue;
        }
      }
      if (/^(?:By downloading and using Postman|下载并使用 Postman|Not your OS\?|不是你的操作系统？|To connect Wiz,|要连接 Wiz|The Workflow in Microsoft Teams|Microsoft Teams 中的工作流|If not,|如果不是，|如果没有，|What issue are you facing\?|你遇到了什么问题？|Describe your issue|描述你的问题)/.test(text) ||
          /^(?:Set up CI\/CD|设置 CI\/CD|There are no views in this dataset|此数据集还没有视图|Store this value securely|将此值安全地存入|Run this test on every build|在每次构建时使用|Run this on the machine|请在运行流水线|Making this workspace accessible|允许互联网上的任何人|You’ll become the|你将成为|Anyone on the internet|互联网上的任何人|To make this workspace accessible|如需允许互联网|To share this workspace with|如需与已邀请|Meanwhile,|在此期间，|To give |如需授予 |\d[\d,]* (?:partners? |位合作伙伴))/.test(text)) {
        if (fixInlineNotice(nodes[j])) continue;
      }
      // 12.39.5：完整帮助句被链接拆开时，复用整句词典并保留链接节点和事件。
      if (/^(?:P|DIV|SPAN)$/.test(nodes[j].tagName)) {
        var helpParts = nodes[j].childNodes;
        var helpPrefixes = [
          "Enter your PagerDuty Integration Key or",
          "Enter the API Key provided by Datadog or",
          "Enter the API Key provided by New Relic or",
          "Enter your API key generated in Statuspage or",
          "Enter your Statuspage API key again to change this integration, or"
        ];
        if (helpParts.length === 3 && helpParts[0].nodeType === 3 &&
            helpParts[1].nodeType === 1 && helpParts[1].tagName === "A" &&
            helpParts[1].childNodes.length === 1 && helpParts[1].firstChild.nodeType === 3 &&
            helpParts[2].nodeType === 3 && /^[.。]$/.test(normalize(helpParts[2].nodeValue)) &&
            canRewriteCompositeText(helpParts[1])) {
          var helpPrefix = normalize(helpParts[0].nodeValue);
          var helpIndex = helpPrefixes.indexOf(helpPrefix);
          if (helpIndex < 0) {
            for (var helpCandidate = 0; helpCandidate < helpPrefixes.length; helpCandidate += 1) {
              if (helpPrefix === translate(helpPrefixes[helpCandidate])) {
                helpIndex = helpCandidate;
                break;
              }
            }
          }
          var helpLink = helpIndex === 0 ? "create new one" : "generate one here";
          var helpLinkText = normalize(helpParts[1].textContent);
          if (helpIndex >= 0 && (helpLinkText === helpLink || helpLinkText === translate(helpLink))) {
            var helpKey = helpPrefixes[helpIndex] + " " + helpLink + ".";
            var helpTranslated = EXACT[helpKey];
            var helpSplit = helpTranslated && helpTranslated.lastIndexOf("或");
            if (helpSplit > 0 && helpTranslated.slice(-1) === "。") {
              var helpBefore = helpTranslated.slice(0, helpSplit + 1);
              var helpLabel = helpTranslated.slice(helpSplit + 1, -1);
              if (helpParts[0].nodeValue !== helpBefore) helpParts[0].nodeValue = helpBefore;
              if (helpParts[1].firstChild.nodeValue !== helpLabel) helpParts[1].firstChild.nodeValue = helpLabel;
              if (helpParts[2].nodeValue !== "。") helpParts[2].nodeValue = "。";
              continue;
            }
          }
        }
        // CLI 安装说明的链接可包含一个 Text span；只接受已知整句及此简单结构。
        if (helpParts.length === 2 && helpParts[0].nodeType === 1 && helpParts[0].tagName === "A" &&
            helpParts[1].nodeType === 3 && normalize(helpParts[1].nodeValue) === "on the machine that runs the command." &&
            canRewriteCompositeText(helpParts[0])) {
          var installLink = helpParts[0];
          var installText = installLink.childNodes.length === 1 ? installLink.firstChild : null;
          if (installText && installText.nodeType === 1 && installText.tagName === "SPAN" &&
              installText.childNodes.length === 1 && canRewriteCompositeText(installText)) {
            installText = installText.firstChild;
          }
          if (installText && installText.nodeType === 3 &&
              /^(?:Install the Postman CLI|安装 Postman CLI)$/.test(normalize(installText.nodeValue))) {
            var installKey = "Install the Postman CLI on the machine that runs the command.";
            var installTranslated = EXACT[installKey];
            var installPhrase = "安装 Postman CLI";
            var installSplit = installTranslated && installTranslated.indexOf(installPhrase);
            if (installSplit > 0 && installTranslated.slice(installSplit) === installPhrase + "。") {
              nodes[j].insertBefore(document.createTextNode(installTranslated.slice(0, installSplit)), installLink);
              installText.nodeValue = installPhrase;
              helpParts[helpParts.length - 1].nodeValue = "。";
              continue;
            }
          }
        }
      }
      // 12.37.2 集成落地页的整句被链接拆开；严格检查节点结构，只改正文和链接文字。
      // 词典保存完整句子，不让残句进入通用翻译路径，也不重建链接或覆盖点击事件。
      if (/^(?:P|DIV|SPAN)$/.test(nodes[j].tagName)) {
        var landingParts = nodes[j].childNodes;
        var simpleLandingLink = landingParts.length === 3 && landingParts[0].nodeType === 3 &&
          landingParts[1].nodeType === 1 && /^(?:A|BUTTON|SPAN)$/.test(landingParts[1].tagName) &&
          landingParts[1].childNodes.length === 1 && landingParts[1].firstChild.nodeType === 3 &&
          landingParts[2].nodeType === 3;
        if (simpleLandingLink && normalize(landingParts[0].nodeValue) === "Now you can" &&
            landingParts[1].tagName === "A" &&
            normalize(landingParts[1].textContent) === "create Jira issues directly from Postman" &&
            normalize(landingParts[2].nodeValue) === "requests, collection runs, and collections via the ellipsis in the top right.") {
          var jiraLandingKey = "Now you can create Jira issues directly from Postman requests, collection runs, and collections via the ellipsis in the top right.";
          var jiraLandingTranslation = EXACT[jiraLandingKey];
          var jiraLinkStart = jiraLandingTranslation && jiraLandingTranslation.indexOf("直接在 Postman 中创建 Jira 问题");
          if (jiraLinkStart > 0 && jiraLandingTranslation.slice(jiraLinkStart) === "直接在 Postman 中创建 Jira 问题。") {
            landingParts[0].nodeValue = jiraLandingTranslation.slice(0, jiraLinkStart);
            landingParts[1].firstChild.nodeValue = jiraLandingTranslation.slice(jiraLinkStart, -1);
            landingParts[2].nodeValue = "。";
            continue;
          }
        }
        if (simpleLandingLink &&
            normalize(landingParts[0].nodeValue) === "Lost? Try using the search to find what you’re looking for or" &&
            /^(?:go to Home|前往主页)$/.test(normalize(landingParts[1].textContent)) &&
            /^[.。]$/.test(normalize(landingParts[2].nodeValue))) {
          var lostLandingTranslation = EXACT["Lost? Try using the search to find what you’re looking for or go to Home."];
          var homeLabel = translate("go to Home");
          if (lostLandingTranslation && lostLandingTranslation.slice(-(homeLabel.length + 1)) === homeLabel + "。") {
            landingParts[0].nodeValue = lostLandingTranslation.slice(0, -(homeLabel.length + 1));
            landingParts[1].firstChild.nodeValue = homeLabel;
            landingParts[2].nodeValue = "。";
            continue;
          }
        }
        // 文档的授权来源由前缀和名称节点组成；只改前缀并追加译文尾部，保留名称节点。
        var authSourceMatch = landingParts.length === 2 && landingParts[0].nodeType === 3 &&
          normalize(landingParts[0].nodeValue).match(/^This (request|folder) is using an authorization helper from (folder|collection)$/);
        if (authSourceMatch && landingParts[1].nodeType === 1 && /^(?:A|SPAN)$/.test(landingParts[1].tagName) &&
            landingParts[1].childNodes.length === 1 && landingParts[1].firstChild.nodeType === 3 &&
            normalize(landingParts[1].textContent).length > 0 &&
            normalize(landingParts[1].textContent).length <= 160) {
          var authSourceName = normalize(landingParts[1].textContent);
          var authSourceKey = normalize(landingParts[0].nodeValue) + " " + authSourceName;
          var authSourceTranslation = translate(authSourceKey);
          var authSourcePrefix = "此" + i18nTerm(authSourceMatch[1]) + "使用了" + i18nTerm(authSourceMatch[2]) + " ";
          if (authSourceTranslation === authSourcePrefix + authSourceName + " 的授权辅助工具") {
            landingParts[0].nodeValue = authSourcePrefix;
            nodes[j].appendChild(document.createTextNode(" 的授权辅助工具"));
            continue;
          }
        }
      }
      // Teams 登录提示由正文、登录链接和句号组成；仅按完整词条重排文本，保留链接及事件。
      var teamsSignInMatch = text.match(/^Couldn’t load (channels|teams|group chats)\. Please (?:sign in|登录)[.。]$/);
      if (/^(?:P|DIV|SPAN)$/.test(nodes[j].tagName) && teamsSignInMatch) {
        var teamsSignInParts = nodes[j].childNodes;
        var teamsSignInKey = "Couldn’t load " + teamsSignInMatch[1] + ". Please sign in.";
        if (teamsSignInParts.length === 3 && teamsSignInParts[0].nodeType === 3 &&
            normalize(teamsSignInParts[0].nodeValue) === "Couldn’t load " + teamsSignInMatch[1] + ". Please" &&
            teamsSignInParts[1].nodeType === 1 && teamsSignInParts[1].tagName === "A" &&
            teamsSignInParts[1].childNodes.length === 1 && teamsSignInParts[1].firstChild.nodeType === 3 &&
            /^(?:sign in|登录)$/.test(normalize(teamsSignInParts[1].textContent)) &&
            teamsSignInParts[2].nodeType === 3 && /^[.。]$/.test(normalize(teamsSignInParts[2].nodeValue)) &&
            Object.prototype.hasOwnProperty.call(EXACT, teamsSignInKey)) {
          var teamsSignInTranslated = EXACT[teamsSignInKey];
          var teamsSignInLabel = translate("Sign in");
          var teamsSignInAt = teamsSignInTranslated.indexOf(teamsSignInLabel);
          if (teamsSignInLabel === "登录" && teamsSignInAt > 0 &&
              teamsSignInAt === teamsSignInTranslated.lastIndexOf(teamsSignInLabel) &&
              teamsSignInTranslated.slice(teamsSignInAt + teamsSignInLabel.length) === "。") {
            teamsSignInParts[0].nodeValue = teamsSignInTranslated.slice(0, teamsSignInAt);
            teamsSignInParts[1].firstChild.nodeValue = teamsSignInLabel;
            teamsSignInParts[2].nodeValue = teamsSignInTranslated.slice(teamsSignInAt + teamsSignInLabel.length);
            continue;
          }
        }
      }
      // 工作区自动更新说明由带链接的分支名 / 密钥名组成；保留节点和事件，仍使用完整 RULES 译文。
      // canRewriteCompositeText 已排除请求数据、可编辑区域和含代码的容器。
      if (/^(?:P|DIV|SPAN)$/.test(nodes[j].tagName) &&
          /^(?:Automatically update your cloud workspace when |Add your (?:Postman API Key|Postman API 密钥) to your )/.test(text)) {
        var syncParts = nodes[j].childNodes;
        var simpleSyncLabel = function (part) {
          return part && part.nodeType === 1 && /^(?:A|SPAN|STRONG)$/.test(part.tagName) &&
            part.childNodes.length === 1 && part.firstChild.nodeType === 3;
        };
        var syncTranslated = translate(text);
        if (syncTranslated !== text && syncParts.length === 3 && syncParts[0].nodeType === 3 &&
            simpleSyncLabel(syncParts[1]) && syncParts[2].nodeType === 3 &&
            normalize(syncParts[0].nodeValue) === "Automatically update your cloud workspace when" &&
            normalize(syncParts[2].nodeValue) === "is merged.") {
          var syncBranchName = normalize(syncParts[1].textContent);
          if (syncTranslated === "合并 " + syncBranchName + " 时自动更新云端工作区。") {
            syncParts[0].nodeValue = syncTranslated.slice(0, 3);
            syncParts[2].nodeValue = syncTranslated.slice(3 + syncBranchName.length);
            continue;
          }
        }
        if (syncTranslated !== text && syncParts.length === 5 && syncParts[0].nodeType === 3 &&
            simpleSyncLabel(syncParts[1]) && syncParts[2].nodeType === 3 && simpleSyncLabel(syncParts[3]) &&
            syncParts[4].nodeType === 3 && normalize(syncParts[0].nodeValue) === "Add your" &&
            /^(?:Postman API Key|Postman API 密钥)$/.test(normalize(syncParts[1].textContent)) &&
            normalize(syncParts[2].nodeValue) === "to your" &&
            /^(?:repository secrets|CI secrets|仓库密钥|CI 密钥)$/.test(normalize(syncParts[3].textContent)) &&
            normalize(syncParts[4].nodeValue) === "as POSTMAN_API_KEY.") {
          var syncKeyLabel = translate(normalize(syncParts[1].textContent));
          var syncSecretLabel = translate(normalize(syncParts[3].textContent));
          var syncSecretAt = syncTranslated.indexOf(syncSecretLabel, 2 + syncKeyLabel.length);
          if (syncTranslated.indexOf("将 " + syncKeyLabel) === 0 && syncSecretAt > 0 &&
              syncTranslated.slice(syncSecretAt + syncSecretLabel.length) === "。") {
            syncParts[0].nodeValue = syncTranslated.slice(0, 2);
            syncParts[1].firstChild.nodeValue = syncKeyLabel;
            syncParts[2].nodeValue = syncTranslated.slice(2 + syncKeyLabel.length, syncSecretAt);
            syncParts[3].firstChild.nodeValue = syncSecretLabel;
            syncParts[4].nodeValue = "。";
            continue;
          }
        }
      }
      // 官方 Passport 提示将品牌名包在链接或粗体中；仅在完整精确词条命中时改尾部文本。
      // 不替换容器或内联元素，保留链接地址、事件与所有受保护后代。
      if (/^(?:P|DIV|SPAN)$/.test(nodes[j].tagName) &&
          text.indexOf("Passport by Postman lets you ") === 0 &&
          Object.prototype.hasOwnProperty.call(EXACT, text)) {
        var passportParts = Array.prototype.filter.call(nodes[j].childNodes, function (node) {
          return node.nodeType !== 3 || normalize(node.nodeValue);
        });
        if (passportParts.length === 2 && passportParts[0].nodeType === 1 &&
            /^(?:A|B|STRONG|SPAN)$/.test(passportParts[0].tagName) &&
            passportParts[0].childNodes.length === 1 && passportParts[0].firstChild.nodeType === 3 &&
            normalize(passportParts[0].textContent) === "Passport by Postman" &&
            passportParts[1].nodeType === 3 && EXACT[text].indexOf("Passport by Postman ") === 0) {
          passportParts[1].nodeValue = EXACT[text].slice("Passport by Postman".length);
          continue;
        }
      }
      // 数据集拖放提示保留 browse 元素的点击处理，不将半句加入词典。
      if (/^Drop a CSV or JSON file, or (?:browse|浏览)$/.test(text)) {
        var browseParts = Array.prototype.filter.call(nodes[j].childNodes, function (node) {
          return node.nodeType !== 3 || normalize(node.nodeValue);
        });
        if (browseParts.length === 2 && browseParts[0].nodeType === 3 &&
            normalize(browseParts[0].nodeValue) === "Drop a CSV or JSON file, or" &&
            browseParts[1].nodeType === 1 && /^(?:A|BUTTON|SPAN)$/.test(browseParts[1].tagName) &&
            browseParts[1].childNodes.length === 1 && browseParts[1].firstChild.nodeType === 3 &&
            /^(?:browse|浏览)$/.test(normalize(browseParts[1].textContent))) {
          browseParts[0].nodeValue = EXACT["Drop a CSV or JSON file, or browse"].slice(0, -2);
          browseParts[1].firstChild.nodeValue = "浏览";
          continue;
        }
      }
      // 12.31.0 发行说明中的额度报告保留粗体；完整段落的译文仍只取 EXACT。
      var creditReportText = text.replace(/^Flows Analytics now includes a 额度报告 button/, "Flows Analytics now includes a Credits report button");
      if (nodes[j].tagName === "P" && creditReportText.indexOf("Flows Analytics now includes a Credits report button ") === 0 &&
          Object.prototype.hasOwnProperty.call(EXACT, creditReportText)) {
        var creditReportParts = nodes[j].childNodes;
        if (creditReportParts.length === 3 && creditReportParts[0].nodeType === 3 &&
            creditReportParts[1].nodeType === 1 && creditReportParts[1].tagName === "STRONG" &&
            /^(?:Credits report|额度报告)$/.test(normalize(creditReportParts[1].textContent)) &&
            creditReportParts[1].childNodes.length === 1 && creditReportParts[1].firstChild.nodeType === 3 &&
            creditReportParts[2].nodeType === 3 && EXACT[creditReportText].indexOf("Flows 分析现在提供额度报告") === 0) {
          creditReportParts[0].nodeValue = "Flows 分析现在提供";
          creditReportParts[1].firstChild.nodeValue = EXACT["Credits report"];
          creditReportParts[2].nodeValue = EXACT[creditReportText].slice("Flows 分析现在提供额度报告".length);
          continue;
        }
      }
      // 发行说明长段落的 Integrations 被 STRONG 拆开，且可能已经译为“集成”。
      // 仅匹配完整原文及实际三节点结构；在长度闸门前处理并保留元素身份与链接。
      if (nodes[j].tagName === "P" &&
          /^You can now browse, connect, and manage all Postman integrations from the (?:Integrations|集成) page\. The Integrations directory covers native integrations \(Slack, Teams, Jira, GitHub\), agent connectors \(New Relic, Wiz\), and legacy notification integrations \(Datadog, PagerDuty, Splunk, Statuspage, webhooks\) on the same page\. Each integration has a full listing of features, links to documentation, and a media gallery\. Existing integrations carry over automatically, nothing needs to be reconnected\.$/.test(text)) {
        var integrationParts = nodes[j].childNodes;
        if (integrationParts.length === 3 && integrationParts[0].nodeType === 3 &&
            integrationParts[1].nodeType === 1 && integrationParts[1].tagName === "STRONG" &&
            /^(?:Integrations|集成)$/.test(normalize(integrationParts[1].textContent)) &&
            integrationParts[1].childNodes.length === 1 && integrationParts[1].firstChild.nodeType === 3 &&
            integrationParts[2].nodeType === 3) {
          integrationParts[0].nodeValue = "现在，你可以在";
          integrationParts[1].firstChild.nodeValue = "集成";
          integrationParts[2].nodeValue = "页面浏览、连接和管理所有 Postman 集成。集成目录在同一页面汇集了原生集成（Slack、Teams、Jira、GitHub）、代理连接器（New Relic、Wiz）以及旧版通知集成（Datadog、PagerDuty、Splunk、Statuspage、Webhook）。每项集成都提供完整的功能列表、文档链接和媒体展示。现有集成会自动保留，无需重新连接。";
          continue;
        }
      }
      // 本地登录错误页的段落被域名和动态错误码拆开；只在完整原文匹配时翻译，保留子节点。
      if (nodes[j].matches && nodes[j].matches(".error-block h3") &&
          /^Check if your internet connection is stable\. If you are using a firewall or a proxy server, disable it or whitelist getpostman\.com and then retry\. If the problem persists, try again after some time\. \(Error code:\s*[^)]*\)$/i.test(text)) {
        var errorCodeNode = nodes[j].querySelector("#error-code");
        var domainNode = nodes[j].querySelector("u");
        if (errorCodeNode && domainNode && normalize(domainNode.textContent) === "getpostman.com") {
          for (var authIndex = 0; authIndex < nodes[j].childNodes.length; authIndex += 1) {
            var authChild = nodes[j].childNodes[authIndex];
            if (authChild.nodeType !== 3) { continue; }
            var authText = normalize(authChild.nodeValue || "");
            if (/^Check if your internet connection/.test(authText)) {
              authChild.nodeValue = "请检查网络连接是否稳定。如果正在使用防火墙或代理服务器，请关闭它们或将 ";
            } else if (/^and then retry\./.test(authText)) {
              authChild.nodeValue = " 加入白名单后重试。若问题仍然存在，请稍后再试。（错误代码：";
            } else if (authText === ")") {
              authChild.nodeValue = "）";
            }
          }
          continue;
        }
      }
      if (!text || text.length > 260) {
        continue;
      }

      var pmStateKeyDelete = text.match(/^This will permanently delete\s+(.+?)\s+from pm\.state\. This cannot be undone\.$/i);
      if (pmStateKeyDelete) {
        nodes[j].textContent = "这将从 pm.state 中永久删除 " + normalize(pmStateKeyDelete[1]) + "。此操作无法撤销。";
        continue;
      }

      var pmStateScopeDelete = text.match(/^This will permanently delete all keys in\s+(.+?)\s+and can[’']t be undone\.$/i);
      if (pmStateScopeDelete) {
        nodes[j].textContent = "这将永久删除 " + normalize(pmStateScopeDelete[1]) + " 中的所有键，且此操作无法撤销。";
        continue;
      }

      if (/^This will permanently delete all pm\.state keys and can[’']t be undone\.$/i.test(text)) {
        nodes[j].textContent = "这将永久删除所有 pm.state 键，且此操作无法撤销。";
        continue;
      }

      if (/^This will permanently delete all logs and pm\.state keys and can[’']t be undone\.$/i.test(text)) {
        nodes[j].textContent = "这将永久删除所有日志和 pm.state 键，且此操作无法撤销。";
        continue;
      }

      var mockDelete = text.match(/^This will permanently delete\s+(.+?), including all its logs and data, and can[’']t be undone\.$/i);
      if (mockDelete) {
        nodes[j].textContent = "这将永久删除 " + normalize(mockDelete[1]) + "，包括其所有日志和数据，且此操作无法撤销。";
        continue;
      }

      if (/^Collaborate with unlimited teammates and assign the right access levels\.?$/i.test(text)) {
        nodes[j].textContent = "与不限数量的团队成员协作，并分配适当的访问级别。";
        continue;
      }

      if (/^Run all requests in your collections to efficiently test your endpoints\.?$/i.test(text)) {
        nodes[j].textContent = "运行集合中的所有请求，高效测试你的端点。";
        continue;
      }

      if (/^启用\s+Po\s+tman\s+代理$/i.test(text) || /^启用\s+Postman\s+Agent$/i.test(text)) {
        nodes[j].textContent = "启用 Postman 代理";
        continue;
      }

      if (/^查看\s+all\s+(?:re\s*ults?|results?)$/i.test(text) || /^View\s+all\s+results?$/i.test(text)) {
        nodes[j].textContent = "查看全部结果";
        continue;
      }

      if (/^选择工作区\s+to continue$/i.test(text) || /^Choose workspace to continue$/i.test(text)) {
        nodes[j].textContent = "选择工作区后继续";
        continue;
      }

      if (/^按条件筛选\s+vi\s*ibility$/i.test(text) || /^按条件筛选\s+visibility$/i.test(text) || /^Filter by visibility$/i.test(text)) {
        nodes[j].textContent = "按可见性筛选";
        continue;
      }

      if (/^Postman\s*的\s+command-line companion lets you do amazing things!\s+With Newman, you can integrate Postman collections with your build system\. Or you can run automated tests for your API through a cron job\.?$/i.test(text)) {
        nodes[j].textContent = "Postman 的命令行伴侣可以帮你完成很多事情！借助 Newman，你可以将 Postman 集合集成到构建系统中，也可以通过定时任务运行 API 自动化测试。";
        continue;
      }

      // 分片文本可能已经分别命中 EXACT；四种中英文组合共用同一整句修补。
      var teamMatch = text.match(/^(?:Team Members|团队成员)\s+(?:are part of|属于)\s+(.+?)\s+(?:team|团队)$/i);
      if (teamMatch) {
        nodes[j].textContent = "团队成员属于 " + teamMatch[1] + " 团队";
        continue;
      }

      var trialMatch = text.match(/^Your Enterprise Trial ends in (\d+) days?$/i);
      if (trialMatch) {
        nodes[j].textContent = "你的企业试用还有 " + trialMatch[1] + " 天结束";
        continue;
      }

      var trialMixedMatch = text.match(/^\u4f60\u7684\s+\u4f01\u4e1a\u8bd5\u7528\s+\u8fd8\u6709\s+(\d+)\s+\u5929\u7ed3\u675f$/);
      if (trialMixedMatch) {
        nodes[j].textContent = "\u4f60\u7684\u4f01\u4e1a\u8bd5\u7528\u8fd8\u6709 " + trialMixedMatch[1] + " \u5929\u7ed3\u675f";
        continue;
      }

      var teamGrowthMatch = text.match(/^Your team grew to (\d+) teammates?$/i);
      if (teamGrowthMatch) {
        nodes[j].textContent = "你的团队已增长到 " + teamGrowthMatch[1] + " 位队友";
        continue;
      }

      var teamGrowthMixedMatch = text.match(/^\u4f60\u7684\u56e2\u961f\u5df2\u589e\u957f\u5230\s+(\d+)\s+teammates?$/i);
      if (teamGrowthMixedMatch) {
        nodes[j].textContent = "\u4f60\u7684\u56e2\u961f\u5df2\u589e\u957f\u5230 " + teamGrowthMixedMatch[1] + " \u4f4d\u961f\u53cb";
        continue;
      }

      var resultMatch = text.match(/^(\d+)\s+results?\s+available\.?\s*Use Up and Down to choose options, press Enter to select the currently focused option, press Escape to exit the menu, press Tab to select the option and exit the menu\.$/i);
      if (resultMatch) {
        nodes[j].textContent = "有 " + resultMatch[1] + " 个结果。使用上下方向键选择选项，按 Enter 选择当前聚焦的选项，按 Escape 退出菜单，按 Tab 选择该选项并退出菜单。";
        continue;
      }

      var selectedMatch = text.match(/^option\s*(.*?),?\s*selected\.?\s*(\d+)\s+results?\s+available\.?\s*Use Up and Down to choose options, press Enter to select the currently focused option, press Escape to exit the menu, press Tab to select the option and exit the menu\.$/i);
      if (selectedMatch) {
        var selected = normalize(selectedMatch[1]);
        nodes[j].textContent = (selected ? "选项 " + selected + " 已选中。" : "选项已选中。") +
          "有 " + selectedMatch[2] + " 个结果。使用上下方向键选择选项，按 Enter 选择当前聚焦的选项，按 Escape 退出菜单，按 Tab 选择该选项并退出菜单。";
      }
    }
  }

  function fixPerformanceCompositeText(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)) {
      return;
    }

    var scope = root.nodeType === 1 ? root : root.documentElement || root;
    var nodes = [];
    if (scope && scope.nodeType === 1) {
      nodes.push(scope);
    }
    if (scope && scope.querySelectorAll) {
      var found = scope.querySelectorAll("div,span,p,label,button,li,h1,h2,h3,h4,th,td,[role='menuitem'],[role='option'],[role='status'],[aria-live]");
      for (var i = 0; i < found.length; i += 1) {
        nodes.push(found[i]);
      }
    }

    function replacementFor(text) {
      var compact = normalize(text);
      if (!compact || compact.length > 260) {
        return null;
      }
      var direct = {
        "Total requests sent": "已发送请求总数",
        "请求总数 sent": "已发送请求总数",
        "Total 请求 sent": "已发送请求总数",
        "Requests/second": "每秒请求数",
        "请求数/秒econd": "每秒请求数",
        "请求数/second": "每秒请求数",
        "Requests/秒econd": "每秒请求数",
        "Performance details for total duration": "整个运行期间的性能详情",
        "性能 details for total duration": "整个运行期间的性能详情",
        "Fixed profile": "固定负载配置",
        "固定 profile": "固定负载配置",
        "Failure %": "失败率 %",
        "Resp. time (Avg. ms)": "响应时间（平均，毫秒）",
        "Min (ms)": "最小值（毫秒）",
        "Max (ms)": "最大值（毫秒）",
        "Peak CPU %": "CPU 峰值 %",
        "Peak Memory %": "内存峰值 %",
        "CPU %": "CPU 使用率 %",
        "Memory %": "内存使用率 %",
        "Export JSON": "导出 JSON",
        "Export PDF report": "导出 PDF 报告",
        "Export HTML report": "导出 HTML 报告",
        "Alpha": "Alpha 测试版",
        "Deprecated": "已弃用",
        "This run has no test assertions": "此次运行没有测试断言",
        "This run has no 测试 assertions": "此次运行没有测试断言",
        "Add test scripts to your requests to see test results here.": "向请求添加测试脚本，即可在此处查看测试结果。",
        "添加 测试脚本 to your 请求 to see test results here.": "向请求添加测试脚本，即可在此处查看测试结果。",
        "添加测试脚本 to your 请求 to see test results here.": "向请求添加测试脚本，即可在此处查看测试结果。"
        ,"Analytics Overview": "分析概览"
        ,"Analytics 概览": "分析概览"
        ,"Upgrade to Postman Enterprise": "升级到 Postman 企业版"
        ,"to view all Workspace Reports": "以查看所有工作区报告"
        ,"Current billing cycle": "当前计费周期"
        ,"Next billing date": "下次计费日期"
        ,"Not set up": "尚未设置"
        ,"Plan name": "套餐名称"
        ,"Public Workspaces": "公开工作区"
        ,"Requests to join team pending": "待处理的团队加入请求"
        ,"Single sign-on integration": "单点登录集成"
        ,"SSO provider": "SSO 提供商"
        ,"Team and plan related information": "团队和套餐相关信息"
        ,"Team created on": "团队创建时间"
        ,"Total Team members": "团队成员总数"
        ,"Upcoming renewal date": "即将到来的续订日期"
        ,"Usage reports": "用量报告"
        ,"Anyone on the internet": "互联网上的任何人"
        ,"Only invited partners": "仅受邀合作伙伴"
        ,"Organizations": "组织"
        ,"Our engineers are working on it. How about a fresh start?": "工程师正在处理中。请尝试重新开始。"
        ,"This wasn't supposed to happen": "出现了意外情况"
        ,"Time your team joined Postman": "你的团队加入 Postman 的时间"
        ,"to view Agent mode": "以查看智能代理模式"
      };
      if (Object.prototype.hasOwnProperty.call(direct, compact)) {
        return direct[compact];
      }
      var rate = compact.match(/^(\d+(?:\.\d+)?)\s*req\/s$/i);
      if (rate) {
        return rate[1] + " 请求/秒";
      }
      var workspaceCount = compact.match(/^(\d+)\s+workspaces?\s+selected$/i);
      if (workspaceCount) {
        return "已选择 " + workspaceCount[1] + " 个工作区";
      }
      var joined = compact.match(/^Time\s+(.+?)\s+joined Postman$/i);
      if (joined) {
        return joined[1] + " 加入 Postman 的时间";
      }
      var nextBilling = compact.match(/^Your next billing is on\s+(.+)$/i);
      if (nextBilling) {
        return "你的下次计费日期为 " + translate(nextBilling[1]);
      }
      return null;
    }

    function replaceTextNodes(el, replacement) {
      var walker;
      try {
        walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      } catch (e) {
        return;
      }
      var textNodes = [];
      while (walker.nextNode()) {
        var node = walker.currentNode;
        var parent = node.parentElement;
        if (!canTranslateTextNode(node) || !normalize(node.nodeValue || "")) {
          continue;
        }
        if (parent && parent.closest && parent.closest("svg,[role='tooltip'],[data-tippy-root],[aria-hidden='true']")) {
          continue;
        }
        textNodes.push(node);
      }
      if (!textNodes.length) {
        return;
      }
      textNodes[0].nodeValue = preserveOuter(textNodes[0].nodeValue, replacement);
      for (var i = 1; i < textNodes.length; i += 1) {
        textNodes[i].nodeValue = "";
      }
    }

    for (var j = 0; j < nodes.length; j += 1) {
      var el = nodes[j];
      if (!canRewriteCompositeText(el) || isVolatileDropdownElement(el)) {
        continue;
      }
      var current = normalize(el.innerText || el.textContent || "");
      var replacement = replacementFor(current);
      if (replacement && replacement !== current) {
        replaceTextNodes(el, replacement);
      }
    }
  }
