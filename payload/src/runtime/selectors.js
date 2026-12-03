  var ATTRS = [
    "title",
    "aria-label",
    "aria-description",
    "aria-placeholder",
    "placeholder",
    "data-placeholder",
    "alt",
    "label",
    "data-original-title",
    "data-tippy-content",
    "data-tooltip",
    "data-tooltip-content",
    "data-tooltip-title",
    "data-tooltip-text",
    "data-tooltip-label",
    "data-aether-tooltip",
    "data-tab-name",
    "aria-valuetext",
    "aria-roledescription"
  ];
  var ATTRIBUTE_SELECTOR = ATTRS.map(function (attr) { return "[" + attr + "]"; }).join(",");

  var SKIP_SELECTOR = [
    "script",
    "style",
    "noscript",
    "textarea",
    "input",
    "code",
    "pre",
    "kbd",
    "samp",
    "[contenteditable='true']",
    "[role='textbox']",
    ".CodeMirror",
    ".cm-editor",
    ".monaco-editor",
    ".ace_editor",
    ".pm-editor",
    ".pm-code-editor",
    ".pm-response-body",
    ".response-body"
  ].join(",");

  var TECHNICAL_EXACT = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE|CONNECT|JSON|XML|HTML|HTTP|HTTPS|URL|URI|JWT|OAuth|API|cURL|GraphQL|gRPC|WebSocket|Socket\.IO|SSE|TCP|TLS|SSL|SHA-?256|MD5|UTF-?8|base64|Cookie|Cookies|MCP|MQTT|RBAC|SDK|Git|AI|AWS|Postman)$/i;
  var LOOKS_LIKE_DATA = /^(https?:\/\/|wss?:\/\/|localhost\b|127\.0\.0\.1|::1|[A-Z0-9_]+=[^\s]+|[\w.-]+@[\w.-]+\.\w+|[\w.-]+\.(com|cn|net|org|io|dev|local)\b)/i;

  // RULES 预筛索引：1709 条规则全部 ^...$ 锚定、无反向引用、无命名组，
  // 因此可以按标志分组、组内按原序切桶，把每桶的 source 合并成一条交替正则先粗筛。
  // 桶内仍按原序线性测试，并在全部命中桶里取最小序号，保持「首个命中生效」语义不变。
  // 首次 translate() 时惰性构建，构建失败则回退全量线性扫，只会慢不会错。
