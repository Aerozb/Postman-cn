  var HALF_TRANSLATION_STOPWORDS = {};
  (function () {
    var words = ("the of and or to in on at for with from by as is are was were be been being am " +
      "has have had do does did will would can could should shall may might must " +
      "this that these those it its you your yours we our ours they their them us my me " +
      "his her him not no nor if when while where which who whom whose what how why " +
      "all any some each every both few more most other others such than then there here so " +
      "up out off about into over under after before during without within between through " +
      "across against along around because also only just very too already still yet again once " +
      "use using used make making makes made get getting gets got add adding adds added " +
      "set setting sets see seeing seen want wants need needs needed let lets take takes " +
      "give gives know knows find finds try trying tries wait waiting send sending sent " +
      "cannot dont doesnt wont isnt arent wasnt werent hasnt havent didnt couldnt shouldnt " +
      "wouldnt please sorry now later soon provide provided provides instead " +
      "required optional available enabled disabled allowed supported unsupported " +
      "failed failure success successful correctness details avatar").split(" ");
    for (var i = 0; i < words.length; i += 1) {
      HALF_TRANSLATION_STOPWORDS[words[i]] = true;
    }
  })();

  // 词级技术词表：这些词在成品中文译文里以英文出现是正常的。
  // 与整串匹配的 TECHNICAL_EXACT 不同，这里按单词判断。
  var TECHNICAL_WORDS = {};
  (function () {
    var words = ("api apis http https json xml yaml yml html css sql url uri urn id ids uid uuid " +
      "sdk cli ide cdn dns tcp udp tls ssl ssh ftp smtp oauth jwt saml sso rbac acl cors waf rum " +
      "rest restful grpc grpcurl graphql websocket websockets sse mqtt amqp mcp curl npm npx git " +
      "sha md5 base64 utf ascii csv tsv pem pfx wsdl soap openapi asyncapi swagger raml protobuf " +
      "proto smithy schema webhook webhooks regex cron node nodejs javascript typescript python " +
      "java ruby php golang rust markdown text hex bin blob env var vars pm mock mocks " +
      "postman postbot spechub newman interceptor flows monaco electron chrome firefox safari " +
      "windows macos linux wsl android ios aws azure gcp docker kubernetes terraform " +
      "get post put patch delete head options trace connect " +
      "ms mb kb gb tb px em rem vu vus rps qps tps utc iso").split(" ");
    for (var i = 0; i < words.length; i += 1) {
      TECHNICAL_WORDS[words[i]] = true;
    }
  })();

  // 剔除代码上下文，避免把标识符、引号字面量、带数字的 token 误判成残留英文。
  // 例如 "未通过 i18next.use 添加后端"、"可以是 'user'、'group' 或 'team'"、
  // "请勿提供 name、queryParams、body" 里的英文都是刻意保留的。
  function stripCodeSpans(text) {
    return String(text)
      .replace(/`[^`]*`/g, " ")                                  // 反引号代码段
      .replace(/'[^']*'/g, " ")                                  // 单引号字面量
      .replace(/"[^"]*"/g, " ")                                  // 双引号字面量
      .replace(/“[^”]*”/g, " ")                                  // 中文双引号（译文里包代码用的就是这个）
      .replace(/‘[^’]*’/g, " ")                                  // 中文单引号
      .replace(/「[^」]*」/g, " ")                                // 直角引号
      .replace(/『[^』]*』/g, " ")
      .replace(/[A-Za-z][\w-]*:[A-Za-z][\w-]*/g, " ")            // 命名空间字面量 read:org、scope:name
      .replace(/[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+/g, " ")  // 点号标识符 a.b.c
      .replace(/[a-z]+[A-Z][A-Za-z]*/g, " ")                     // camelCase 标识符
      .replace(/[:@#/\\][A-Za-z][\w-]*/g, " ")                   // :required、/path、@scope
      .replace(/[A-Za-z]*\d[\w]*/g, " ")                         // 含数字的 token
      .replace(/[A-Za-z_$][\w$]*\s*\(/g, " ");                   // 函数调用 foo(
  }

  // PHRASES 是子串替换，天生可能只换掉句中一两个词。整句没进 EXACT 时，
  // 结果就是中英混杂。这里做最后一道闸：混杂就整句退回英文。
  // 与 AGENTS.md 规则 1（动词兜底“翻不出中文则整句保留英文”）同一原则。
  function looksHalfTranslated(result) {
    if (!/[一-鿿]/.test(result)) {
      return false;
    }
    var words = stripCodeSpans(result).match(/[A-Za-z][A-Za-z'’]*/g);
    if (!words) {
      return false;
    }
    for (var i = 0; i < words.length; i += 1) {
      var bare = words[i].toLowerCase().replace(/['’]/g, "");
      if (!bare || TECHNICAL_WORDS[bare]) {
        continue;
      }
      // 单字母：只在原文本身是小写时才参与判定。小写的 "a"/"i" 基本只出现在
      // 没翻完的英文句子里（"Accepts a 请求"）；大写的 "A"/"Z" 常是正常译文的
      // 一部分（"文件夹优先，A 到 Z"），不能当成残留。
      if (bare.length < 2 && words[i] !== words[i].toLowerCase()) {
        continue;
      }
      // 英文虚词/高频动词：铁证
      if (HALF_TRANSLATION_STOPWORDS[bare]) {
        return true;
      }
      // 全小写的普通英文词（≥3 字母）在成品中文译文里基本不会出现
      if (bare.length >= 3 && words[i] === words[i].toLowerCase()) {
        return true;
      }
    }
    return false;
  }

  var localizedExactValues = null;
  function isExactTranslation(text) {
    if (!/[\u3400-\u9fff]/.test(text)) return false;
    if (!localizedExactValues) {
      localizedExactValues = new Set(Object.keys(EXACT).map(function (key) { return normalize(EXACT[key]); }));
    }
    return localizedExactValues.has(text);
  }

  function translate(text) {
    if (!text || typeof text !== "string") {
      return text;
    }

    var trimmed = normalize(text);
    if (!trimmed) {
      return text;
    }

    if (Object.prototype.hasOwnProperty.call(EXACT, trimmed)) {
      return preserveOuter(text, EXACT[trimmed]);
    }

    // Observer 会再次收到本工具写入的译文；人工译文保持稳定，也避免反复扫描规则。
    if (isExactTranslation(trimmed)) return text;

    if (!/[A-Za-z]/.test(trimmed)) {
      return text;
    }

    var workspaceTitleMatch = trimmed.match(/^(.+?)\s+-\s+(My Workspace|Team Workspace|Personal Workspace|我的工作区|团队工作区|个人工作区)$/i);
    if (workspaceTitleMatch) {
      return preserveOuter(text, normalize(translate(workspaceTitleMatch[1])) + " - " + normalize(translate(workspaceTitleMatch[2])));
    }

    // Fern 的登录提示以域名开头。仅识别这句完整 UI，域名及其他以域名开头的数据保持原样。
    if (trimmed.endsWith(" is private. Sign in with your Postman account to read it.")) {
      var docsHost = trimmed.match(/^((?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}) is private\. Sign in with your Postman account to read it\.$/);
      if (docsHost) return preserveOuter(text, docsHost[1] + " 是私有站点。请使用 Postman 账号登录后查看。");
    }
    if (TECHNICAL_EXACT.test(trimmed) || LOOKS_LIKE_DATA.test(trimmed)) {
      return text;
    }

    var ruleIndex = findRuleIndex(trimmed);
    if (ruleIndex >= 0) {
      return preserveOuter(text, trimmed.replace(RULES[ruleIndex][0], RULES[ruleIndex][1]));
    }

    var replaced = trimmed;
    if (hasAnyPhrase(replaced)) {
      for (var j = 0; j < PHRASES.length; j += 1) {
        var phrasePattern = PHRASES[j][0];
        var phraseReplacement = PHRASES[j][1];
        if (phrasePattern instanceof RegExp) {
          replaced = replaced.replace(phrasePattern, phraseReplacement);
        } else if (typeof phraseReplacement === "string") {
          replaced = replaceLiteralPhrase(replaced, phrasePattern, phraseReplacement);
        }
      }
    }
    replaced = cleanupMixedTranslation(replaced);
    replaced = cleanupEnterpriseTrialMixedTranslation(replaced);

    if (replaced !== trimmed && /[\u4e00-\u9fff]/.test(replaced)) {
      // \u53ea\u6362\u6389\u4e86\u4e2a\u522b\u8bcd\u3001\u6574\u53e5\u4ecd\u662f\u82f1\u6587 \u2192 \u9000\u56de\u82f1\u6587\u539f\u6587\u3002\u534a\u622a\u4e2d\u82f1\u6df7\u6742\u6bd4\u7eaf\u82f1\u6587\u66f4\u96be\u770b\uff0c
      // \u800c\u4e14\u9000\u56de\u540e\u8fd0\u884c\u65f6\u6536\u96c6\u5668\u4f1a\u628a\u5b83\u8bb0\u6210\u6f0f\u7ffb\uff0c\u6b63\u597d\u8fdb\u5165\u8865\u8bcd\u6761\u7684\u95ed\u73af\u3002
      if (looksHalfTranslated(replaced)) {
        return text;
      }
      return preserveOuter(text, replaced);
    }

    return text;
  }
