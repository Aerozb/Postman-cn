  var RULE_BUCKET_SIZE = 100;
  var ruleBuckets = null;
  var ruleIndexFailed = false;

  function buildRuleBuckets() {
    var groups = [];
    var byFlags = {};
    var i;
    for (i = 0; i < RULES.length; i += 1) {
      var flags = RULES[i][0].flags.replace(/[gy]/g, "");
      if (!byFlags[flags]) {
        byFlags[flags] = [];
        groups.push(flags);
      }
      byFlags[flags].push(i);
    }
    var buckets = [];
    for (var g = 0; g < groups.length; g += 1) {
      var members = byFlags[groups[g]];
      for (var at = 0; at < members.length; at += RULE_BUCKET_SIZE) {
        var slice = members.slice(at, at + RULE_BUCKET_SIZE);
        var parts = [];
        for (var k = 0; k < slice.length; k += 1) {
          parts.push("(?:" + RULES[slice[k]][0].source + ")");
        }
        buckets.push({ probe: new RegExp(parts.join("|"), groups[g]), members: slice });
      }
    }
    return buckets;
  }

  function findRuleIndex(trimmed) {
    if (ruleBuckets === null && !ruleIndexFailed) {
      try {
        ruleBuckets = buildRuleBuckets();
      } catch (error) {
        ruleIndexFailed = true;
      }
    }
    if (!ruleBuckets) {
      for (var n = 0; n < RULES.length; n += 1) {
        if (RULES[n][0].test(trimmed)) {
          return n;
        }
      }
      return -1;
    }
    var best = -1;
    for (var b = 0; b < ruleBuckets.length; b += 1) {
      var bucket = ruleBuckets[b];
      // 该桶最小序号已经大于已知答案，桶内不可能给出更早的命中
      if (best >= 0 && bucket.members[0] > best) {
        continue;
      }
      if (!bucket.probe.test(trimmed)) {
        continue;
      }
      for (var m = 0; m < bucket.members.length; m += 1) {
        var index = bucket.members[m];
        if (best >= 0 && index > best) {
          break;
        }
        if (RULES[index][0].test(trimmed)) {
          if (best < 0 || index < best) {
            best = index;
          }
          break;
        }
      }
    }
    return best;
  }

  // PHRASES 预筛：947 条全是字面串，累加替换（每条都要跑）。
  // 合并成一条交替正则先判断「整串里有没有任何一条短语出现」，没有就整段跳过。
  // 只做存在性判断，不参与替换，因此不改变替换顺序与结果。
  var phraseProbe = null;
  var phraseProbeFailed = false;

  function hasAnyPhrase(text) {
    if (phraseProbe === null && !phraseProbeFailed) {
      try {
        var parts = [];
        for (var i = 0; i < PHRASES.length; i += 1) {
          var phrase = PHRASES[i][0];
          // 出现非字面串（例如以后新增正则型短语）就彻底放弃预筛，
          // 否则预筛会漏掉它、错误跳过整个替换循环。
          if (typeof phrase !== "string" || !phrase) {
            parts = null;
            break;
          }
          parts.push(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        }
        if (!parts || !parts.length) {
          phraseProbeFailed = true;
        } else {
          phraseProbe = new RegExp(parts.join("|"));
        }
      } catch (error) {
        phraseProbeFailed = true;
      }
    }
    if (!phraseProbe) {
      return true;
    }
    return phraseProbe.test(text);
  }

  function preserveOuter(original, replacement) {
    var lead = original.match(/^\s*/)[0];
    var tail = original.match(/\s*$/)[0];
    return lead + replacement + tail;
  }

  function normalize(text) {
    return String(text).replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  }

  function isFullyLocalizedRemainder(original, translated) {
    var source = normalize(original);
    var result = normalize(translated);
    if (!result || result === source || !/[\u3400-\u9fff]/.test(result)) {
      return false;
    }
    var words = result.match(/[A-Za-z][A-Za-z'’-]*/g) || [];
    return !words.some(function (word) {
      return !/^(API|APIs|URL|URI|HTTP|HTTPS|JSON|XML|OAuth|JWT|AWS|GraphQL|gRPC|WebSocket|Socket|IO|Cookie|Cookies|SDK|AI|Git|MCP|MQTT|RBAC|GET|POST|PUT|PATCH|DELETE|HTML|PDF|CPU|VU|P90|P95|P99|ms|Postman|Ctrl|Alt|Shift|Cmd|Meta|Win|Left|Right|Up|Down|Enter|Escape|Tab|TLS|SSL|CA|v\d+)$/i.test(word);
    });
  }

  function replaceLiteralPhrase(input, phrase, replacement) {
    if (!phrase || typeof replacement !== "string") {
      return input;
    }
    var needsLeftBoundary = /[A-Za-z0-9_]$/.test(phrase.charAt(0));
    var needsRightBoundary = /^[A-Za-z0-9_]/.test(phrase.charAt(phrase.length - 1));
    var result = "";
    var cursor = 0;
    var searchFrom = 0;
    var changed = false;
    var index;
    while ((index = input.indexOf(phrase, searchFrom)) !== -1) {
      var before = index > 0 ? input.charAt(index - 1) : "";
      var afterIndex = index + phrase.length;
      var after = afterIndex < input.length ? input.charAt(afterIndex) : "";
      var leftOk = !needsLeftBoundary || !/[A-Za-z0-9_]/.test(before);
      var rightOk = !needsRightBoundary || !/[A-Za-z0-9_]/.test(after);
      // 点号/路径内的词是文件名或标识符的一部分，不能把 resources.yaml 改成资源.yaml。
      if (needsLeftBoundary && /[./\\]/.test(before)) leftOk = false;
      if (needsRightBoundary && /[./\\]/.test(after) && /[A-Za-z0-9_]/.test(input.charAt(afterIndex + 1))) rightOk = false;
      if (leftOk && rightOk) {
        result += input.slice(cursor, index) + replacement;
        cursor = afterIndex;
        searchFrom = afterIndex;
        changed = true;
      } else {
        searchFrom = index + 1;
      }
    }
    return changed ? result + input.slice(cursor) : input;
  }

  function cleanupMixedTranslation(text) {
    return String(text)
      .replace(/请求s/g, "请求")
      .replace(/^No variables used yet\.\s*(?:Learn more about|了解更多[:：]?)\s*variables\.?$/i, "尚未使用变量。了解更多变量信息。")
      .replace(/^每行代表一条记录\s+键和值用\s*:\s*分隔\s+(?:Prepend|前置)\s*\/\/\s*to any row you want to add but\s+(?:keep disabled|保持禁用)$/i, "每行代表一条记录。键和值用 : 分隔。在要保留但暂不启用的行前加 //。")
      .replace(/^Timeout for (?:requests|请求) in milliseconds\. Setting this to 0 will disable the timeout\.$/i, "请求超时时间，单位为毫秒。设置为 0 将禁用超时。")
      .replace(/^The Host (?:request-header|请求-header) field specifies the Internet host and port number of the resource being (?:requested|请求ed), as obtained from the original URI\.$/i, "Host 请求头字段指定原始 URI 中资源的 Internet 主机和端口号。")
      .replace(/请求-header/gi, "请求头")
      .replace(/请求ed/gi, "requested")
      .replace(/^Save (?:request|请求) to share$/i, "保存请求以分享")
      .replace(/^Before sharing this (?:request|请求), you need to save it to a collection\.$/i, "分享此请求前，需要先将它保存到集合。")
      .replace(/\bPo\s+tman\b/g, "Postman")
      .replace(/\bvi\s+ibility\b/gi, "visibility")
      .replace(/^启用\s+Postman\s+Agent$/i, "启用 Postman 代理")
      .replace(/^启用\s+Postman\s+代理$/i, "启用 Postman 代理")
      .replace(/^按条件筛选\s+visibility$/i, "按可见性筛选")
      .replace(/^选择工作区\s+to continue$/i, "选择工作区后继续")
      .replace(/^Team Workspace\s+workspace$/i, "团队工作区")
      .replace(/^My Workspace\s+workspace$/i, "我的工作区")
      .replace(/^我的工作区\s+workspace$/i, "我的工作区")
      .replace(/handshake 请求/gi, "握手请求")
      .replace(/(\d+)\s+tabs have\s+未保存的更改/g, "$1 个标签页有未保存的更改")
      .replace(/(\d+)\s+tab has\s+未保存的更改/g, "$1 个标签页有未保存的更改")
      .replace(/你的更改将会丢失 if you 强制关闭 these tabs/g, "如果强制关闭这些标签页，你的更改将会丢失")
      .replace(/你的更改将会丢失 if you 强制关闭 this tab/g, "如果强制关闭此标签页，你的更改将会丢失")
      .replace(/确定吗\s+you want to 强制关闭\?/g, "确定要强制关闭吗？")
      .replace(/确定吗\s+要强制关闭吗？/g, "确定要强制关闭吗？");
  }

  function cleanupEnterpriseTrialMixedTranslation(text) {
    return String(text)
      .replace(/\u4f60\u7684\s+\u4f01\u4e1a\u8bd5\u7528\s+\u8fd8\u6709\s+(\d+)\s+\u5929\u7ed3\u675f/g, "你的企业试用还有 $1 天结束")
      .replace(/\u4f60\u7684\u56e2\u961f\u5df2\u589e\u957f\u5230\s+(\d+)\s+teammates?/gi, "你的团队已增长到 $1 位队友");
  }
