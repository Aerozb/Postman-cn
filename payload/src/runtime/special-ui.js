  function forceRequestTypeSpecialText(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)) {
      return;
    }

    var replacements = [
      ["探索 HTTP，使用Postman 的回显服务", "探索 HTTP，使用 Postman 的回显服务"],
      ["探索 HTTP with", "探索 HTTP，使用 "],
      ["Explore GraphQL with Postman", "使用 Postman 探索 GraphQL"],
      ["Explore WebSocket with Postman", "使用 Postman 探索 WebSocket"],
      ["Explore Socket.IO with Postman", "使用 Postman 探索 Socket.IO"],
      ["使用 Postman 探索 GraphQL's 回显服务", "使用 Postman 探索 GraphQL 的回显服务"],
      ["使用 Postman 探索 WebSocket's 回显服务", "使用 Postman 探索 WebSocket 的回显服务"],
      ["使用 Postman 探索 Socket.IO's 回显服务", "使用 Postman 探索 Socket.IO 的回显服务"],
      ["GraphQL's 回显服务", "GraphQL 的回显服务"],
      ["WebSocket's 回显服务", "WebSocket 的回显服务"],
      ["Socket.IO's 回显服务", "Socket.IO 的回显服务"],
      ["Please use the markdown editor while we fix the problem.", "请暂时使用 Markdown 编辑器，我们正在修复该问题。"]
    ];

    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      var node = walker.currentNode;
      if (!canTranslateTextNode(node)) {
        continue;
      }
      var value = node.nodeValue || "";
      var nextValue = value;
      for (var i = 0; i < replacements.length; i += 1) {
        if (nextValue.indexOf(replacements[i][0]) !== -1) {
          nextValue = nextValue.split(replacements[i][0]).join(replacements[i][1]);
        }
      }
      if (nextValue !== value) {
        node.nodeValue = nextValue;
      }
    }

    if (!root.querySelectorAll) {
      return;
    }
    var elements = root.querySelectorAll("div,span,button,[role='tooltip'],[role='option'],[role='menuitem']");
    for (var j = 0; j < elements.length; j += 1) {
      var el = elements[j];
      if (!canRewriteCompositeText(el)) {
        continue;
      }
      var text = normalize(el.textContent || el.innerText || "");
      if (!text || text.length > 220) {
        continue;
      }
      var nextText = text;
      for (var k = 0; k < replacements.length; k += 1) {
        if (nextText.indexOf(replacements[k][0]) !== -1) {
          nextText = nextText.split(replacements[k][0]).join(replacements[k][1]);
        }
      }
      if (nextText === text) {
        continue;
      }
      var childHasSameText = false;
      for (var m = 0; m < el.children.length; m += 1) {
        if (normalize(el.children[m].textContent || el.children[m].innerText || "").indexOf(text) !== -1) {
          childHasSameText = true;
          break;
        }
      }
      if (!childHasSameText) {
        el.textContent = nextText;
      }
    }
  }

  function forceGlobalSearchSpecialText(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)) {
      return;
    }

    var replacements = [
      ["Search Postman (append > to see and run commands)", "搜索 Postman（输入 > 查看并运行命令）"],
      ["in:Team Workspace", "在：团队工作区"],
      ["in: Team Workspace", "在：团队工作区"],
      ["in:团队工作区", "在：团队工作区"],
      ["Selected", "已选择"],
      ["Showing workspaces only. Deselect to filter by collection.", "当前仅显示工作区。取消选择即可按集合筛选。"],
      ["Showing workspaces only. Deselect to filter by collection", "当前仅显示工作区。取消选择即可按集合筛选"]
    ];

    function replaceValue(value) {
      var normalized = normalize(value);
      if (!normalized) {
        return value;
      }
      for (var i = 0; i < replacements.length; i += 1) {
        if (normalized === replacements[i][0]) {
          return preserveOuter(value, replacements[i][1]);
        }
      }
      return value;
    }

    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      var node = walker.currentNode;
      if (!canTranslateTextNode(node)) {
        continue;
      }
      var nextValue = replaceValue(node.nodeValue || "");
      if (nextValue !== node.nodeValue) {
        node.nodeValue = nextValue;
      }
    }

    if (!root.querySelectorAll) {
      return;
    }

    // 这里只处理属性；额外枚举 input/textarea 会让带 placeholder 的节点重复进入队列。
    var nodes = Array.prototype.slice.call(root.querySelectorAll(ATTRIBUTE_SELECTOR));
    if (root.nodeType === 1) {
      nodes.push(root);
    }

    for (var j = 0; j < nodes.length; j += 1) {
      var el = nodes[j];
      if (!canTranslateAttributes(el) || !el.getAttribute) {
        continue;
      }
      for (var k = 0; k < ATTRS.length; k += 1) {
        var attr = ATTRS[k];
        if (!el.hasAttribute || !el.hasAttribute(attr)) {
          continue;
        }
        var value = el.getAttribute(attr);
        var translated = replaceValue(value);
        if (translated !== value) {
          el.setAttribute(attr, translated);
          if (attr === "placeholder") {
            try { el.placeholder = translated; } catch (e) {}
          }
        }
      }
    }
  }

  function translateAttributeTree(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)) {
      return;
    }

    if (root.nodeType === 1) {
      translateAttributes(root);
    }

    if (!root.querySelectorAll) {
      return;
    }

    var nodes = root.querySelectorAll(ATTRIBUTE_SELECTOR);
    for (var i = 0; i < nodes.length; i += 1) {
      translateAttributes(nodes[i]);
    }
  }

  function getLocalizedPreviewImage() {
    var svg = [
      "<svg xmlns='http://www.w3.org/2000/svg' width='1126' height='820' viewBox='0 0 1126 820'>",
      "<rect width='1126' height='820' rx='12' fill='#f7f8fa'/>",
      "<rect x='1' y='1' width='1124' height='818' rx='12' fill='none' stroke='#d8dce3'/>",
      "<rect x='0' y='0' width='1126' height='58' rx='12' fill='#ffffff'/>",
      "<text x='32' y='37' font-size='18' font-family='Microsoft YaHei,Arial' fill='#202124'>主页</text>",
      "<text x='112' y='37' font-size='18' font-family='Microsoft YaHei,Arial' fill='#202124'>工作区</text>",
      "<text x='220' y='37' font-size='18' font-family='Microsoft YaHei,Arial' fill='#202124'>API 网络</text>",
      "<rect x='420' y='13' width='260' height='34' rx='7' fill='#f5f6f8' stroke='#dde1e7'/>",
      "<text x='462' y='36' font-size='16' font-family='Microsoft YaHei,Arial' fill='#6b7280'>搜索 Postman</text>",
      "<rect x='920' y='12' width='72' height='36' rx='6' fill='#097bed'/>",
      "<text x='942' y='35' font-size='16' font-family='Microsoft YaHei,Arial' fill='#fff'>邀请</text>",
      "<rect x='0' y='58' width='300' height='762' fill='#ffffff'/>",
      "<rect x='300' y='58' width='826' height='762' fill='#ffffff'/>",
      "<line x1='300' y1='58' x2='300' y2='820' stroke='#e5e7eb'/>",
      "<text x='28' y='100' font-size='17' font-family='Microsoft YaHei,Arial' font-weight='600' fill='#202124'>Postman</text>",
      "<rect x='180' y='78' width='58' height='34' rx='6' fill='#f2f3f5'/>",
      "<text x='194' y='101' font-size='16' font-family='Microsoft YaHei,Arial' fill='#202124'>新建</text>",
      "<rect x='246' y='78' width='58' height='34' rx='6' fill='#f2f3f5'/>",
      "<text x='260' y='101' font-size='16' font-family='Microsoft YaHei,Arial' fill='#202124'>导入</text>",
      "<rect x='10' y='125' width='106' height='72' rx='6' fill='#f1f2f4'/>",
      "<text x='38' y='167' font-size='15' font-family='Microsoft YaHei,Arial' fill='#202124'>集合</text>",
      "<text x='38' y='238' font-size='15' font-family='Microsoft YaHei,Arial' fill='#6b7280'>环境</text>",
      "<text x='38' y='310' font-size='15' font-family='Microsoft YaHei,Arial' fill='#6b7280'>流程</text>",
      "<text x='38' y='382' font-size='15' font-family='Microsoft YaHei,Arial' fill='#6b7280'>历史</text>",
      "<text x='138' y='156' font-size='16' font-family='Microsoft YaHei,Arial' fill='#202124'>Postman Echo</text>",
      "<text x='164' y='200' font-size='15' font-family='Microsoft YaHei,Arial' fill='#202124'>请求方法</text>",
      "<rect x='122' y='220' width='178' height='38' fill='#f5f6f8'/>",
      "<text x='164' y='244' font-size='14' font-family='Microsoft YaHei,Arial' fill='#202124'>GET 请求</text>",
      "<text x='164' y='292' font-size='14' font-family='Microsoft YaHei,Arial' fill='#202124'>POST 原始文本</text>",
      "<text x='164' y='340' font-size='14' font-family='Microsoft YaHei,Arial' fill='#202124'>PATCH 请求</text>",
      "<text x='330' y='100' font-size='14' font-family='Microsoft YaHei,Arial' fill='#6b7280'>Postman Echo / 请求方法 /</text>",
      "<text x='540' y='100' font-size='16' font-family='Microsoft YaHei,Arial' font-weight='600' fill='#202124'>检索数据库</text>",
      "<rect x='330' y='132' width='630' height='56' rx='6' fill='#ffffff' stroke='#b9bec8'/>",
      "<text x='352' y='166' font-size='18' font-family='Microsoft YaHei,Arial' fill='#00985b'>GET</text>",
      "<line x1='430' y1='144' x2='430' y2='176' stroke='#e5e7eb'/>",
      "<text x='456' y='166' font-size='18' font-family='Microsoft YaHei,Arial' fill='#202124'>https://postman-echo.com/get</text>",
      "<rect x='978' y='132' width='94' height='56' rx='6' fill='#097bed'/>",
      "<text x='1006' y='166' font-size='18' font-family='Microsoft YaHei,Arial' fill='#fff'>发送</text>",
      "<text x='330' y='232' font-size='17' font-family='Microsoft YaHei,Arial' fill='#f26b3a'>参数</text>",
      "<text x='412' y='232' font-size='17' font-family='Microsoft YaHei,Arial' fill='#6b7280'>授权</text>",
      "<text x='508' y='232' font-size='17' font-family='Microsoft YaHei,Arial' fill='#6b7280'>请求头 (9)</text>",
      "<text x='622' y='232' font-size='17' font-family='Microsoft YaHei,Arial' fill='#6b7280'>正文</text>",
      "<text x='700' y='232' font-size='17' font-family='Microsoft YaHei,Arial' fill='#6b7280'>脚本</text>",
      "<text x='780' y='232' font-size='17' font-family='Microsoft YaHei,Arial' fill='#6b7280'>设置</text>",
      "<rect x='330' y='260' width='742' height='104' fill='#ffffff' stroke='#e5e7eb'/>",
      "<line x1='330' y1='312' x2='1072' y2='312' stroke='#e5e7eb'/>",
      "<line x1='526' y1='260' x2='526' y2='364' stroke='#e5e7eb'/>",
      "<line x1='760' y1='260' x2='760' y2='364' stroke='#e5e7eb'/>",
      "<text x='368' y='294' font-size='15' font-family='Microsoft YaHei,Arial' font-weight='600' fill='#6b7280'>键</text>",
      "<text x='568' y='294' font-size='15' font-family='Microsoft YaHei,Arial' font-weight='600' fill='#6b7280'>值</text>",
      "<text x='802' y='294' font-size='15' font-family='Microsoft YaHei,Arial' font-weight='600' fill='#6b7280'>描述</text>",
      "<text x='368' y='344' font-size='15' font-family='Microsoft YaHei,Arial' fill='#9aa0a6'>键</text>",
      "<text x='568' y='344' font-size='15' font-family='Microsoft YaHei,Arial' fill='#9aa0a6'>值</text>",
      "<text x='802' y='344' font-size='15' font-family='Microsoft YaHei,Arial' fill='#9aa0a6'>描述</text>",
      "</svg>"
    ].join("");
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function localizeImages(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)) {
      return;
    }

    var images = [];
    if (root.nodeType === 1 && root.tagName === "IMG") {
      images.push(root);
    }
    if (root.querySelectorAll) {
      images = images.concat(Array.prototype.slice.call(root.querySelectorAll("img")));
    }

    for (var i = 0; i < images.length; i += 1) {
      var img = images[i];
      if (!canTranslateAttributes(img) || shouldSkipElement(img) || !img.src || img.src.indexOf("runtime-assets.pstmn.io/onboarding/postman-screenshot.png") === -1) {
        continue;
      }
      img.removeAttribute("srcset");
      img.src = getLocalizedPreviewImage();
      img.alt = "Postman 中文界面预览";
    }
  }
