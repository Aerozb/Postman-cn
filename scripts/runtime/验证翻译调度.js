"use strict";

// 运行真实 payload；仅将最后的自动启动换成测试钩子。DOM、Observer 和时钟均在内存中，
// 不加载 Electron、不读用户数据、不注册真实计时器。公开 localizer 仅 run、translate、walk。
const assert = require("assert/strict");
const vm = require("vm");
const { assembleLocalizer } = require("../lib/构建汉化.js");

function fixture() {
  let now = 0;
  let serial = 0;
  let registrations = 0;
  const timers = new Map();
  const observers = new Set();
  const walks = [];
  const storage = new Map([
    ["postman-zh-misses-v1", '{"Previous untranslated label":{"count":3,"where":"button"}}'],
    ["fixture-preference", "keep-existing-value"]
  ]);
  const storageAccesses = [];
  const localStorage = {
    getItem(key) { storageAccesses.push({ method: "getItem", key }); return storage.get(key) ?? null; },
    setItem(key, value) { storageAccesses.push({ method: "setItem", key }); storage.set(key, String(value)); },
    removeItem(key) { storageAccesses.push({ method: "removeItem", key }); storage.delete(key); },
    clear() { storageAccesses.push({ method: "clear" }); storage.clear(); }
  };
  let document;

  function record(mutation) {
    for (const observer of observers) {
      const { root, options } = observer;
      if (!root || !(root === mutation.target || (options.subtree && root.contains(mutation.target)))) continue;
      if (!options[mutation.type]) continue;
      if (mutation.type === "attributes" && options.attributeFilter && !options.attributeFilter.includes(mutation.attributeName)) continue;
      observer.records.push(mutation);
    }
  }

  function matches(node, selector) {
    const clauses = selector.split(/,(?![^[]*\])/);
    return clauses.some(clause => {
      const pieces = clause.trim().split(/\s+(?![^[]*\])/);
      function compound(el, part) {
        if (!el || el.nodeType !== 1) return false;
        let ok = true;
        const rest = part.replace(/\[([\w-]+)(?:([*^$]?=)["']?([^\]"']*)["']?)?\]/g, (_m, name, op, value) => {
          const attr = el.getAttribute(name);
          if (attr === null || (op === "=" && attr !== value) || (op === "*=" && !attr.includes(value)) ||
              (op === "^=" && !attr.startsWith(value)) || (op === "$=" && !attr.endsWith(value))) ok = false;
          return "";
        });
        if (!ok) return false;
        const tag = rest.match(/^[A-Za-z][\w-]*/);
        if (tag && el.tagName !== tag[0].toUpperCase()) return false;
        for (const part of rest.matchAll(/([.#])([\w-]+)/g)) {
          if (part[1] === "#" ? el.id !== part[2] : !el.className.split(/\s+/).includes(part[2])) return false;
        }
        return true;
      }
      let current = node;
      if (!compound(current, pieces.pop())) return false;
      while (pieces.length) {
        const part = pieces.pop();
        current = current.parentElement;
        while (current && !compound(current, part)) current = current.parentElement;
        if (!current) return false;
      }
      return true;
    });
  }

  class Node {
    constructor(type) { this.nodeType = type; this.parentNode = null; this.childNodes = []; this.ownerDocument = document || null; }
    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
    get children() { return this.childNodes.filter(node => node.nodeType === 1); }
    get firstChild() { return this.childNodes[0] || null; }
    get previousSibling() { return this.parentNode ? this.parentNode.childNodes[this.parentNode.childNodes.indexOf(this) - 1] || null : null; }
    get nextSibling() { return this.parentNode ? this.parentNode.childNodes[this.parentNode.childNodes.indexOf(this) + 1] || null : null; }
    get isConnected() { return this.nodeType === 9 || !!((this.parentNode || this.host)?.isConnected); }
    get textContent() { return this.childNodes.map(child => child.textContent).join(""); }
    set textContent(value) {
      const removedNodes = this.childNodes.slice();
      for (const child of removedNodes) child.parentNode = null;
      this.childNodes = [];
      if (String(value)) { const child = new Text(String(value)); child.parentNode = this; child.ownerDocument = this.ownerDocument; this.childNodes.push(child); }
      record({ type: "childList", target: this, addedNodes: this.childNodes.slice(), removedNodes });
    }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      const adopt = node => { node.ownerDocument = this.nodeType === 9 ? this : this.ownerDocument; node.childNodes.forEach(adopt); };
      adopt(child);
      this.childNodes.push(child);
      record({ type: "childList", target: this, addedNodes: [child], removedNodes: [] });
      return child;
    }
    insertBefore(child, reference) {
      if (reference === null) return this.appendChild(child);
      assert.ok(this.childNodes.includes(reference));
      if (child.parentNode) child.parentNode.removeChild(child);
      this.appendChild(child);
      this.childNodes.splice(this.childNodes.indexOf(child), 1);
      this.childNodes.splice(this.childNodes.indexOf(reference), 0, child);
      return child;
    }
    removeChild(child) {
      const at = this.childNodes.indexOf(child); assert.ok(at >= 0);
      this.childNodes.splice(at, 1); child.parentNode = null;
      record({ type: "childList", target: this, addedNodes: [], removedNodes: [child] });
      return child;
    }
    contains(node) { for (; node; node = node.parentNode) if (node === this) return true; return false; }
    getRootNode() { let node = this; while (node.parentNode) node = node.parentNode; return node; }
    querySelectorAll(selector) {
      const nodes = [];
      const visit = node => { for (const child of node.childNodes) { if (matches(child, selector)) nodes.push(child); visit(child); } };
      visit(this); return nodes;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  }

  class Text extends Node {
    constructor(value) { super(3); this.value = value; }
    get nodeValue() { return this.value; }
    set nodeValue(value) { this.value = String(value); record({ type: "characterData", target: this }); }
    get textContent() { return this.value; }
    set textContent(value) { this.nodeValue = value; }
  }

  class Element extends Node {
    constructor(tag) { super(1); this.tagName = tag.toUpperCase(); this.attributes = new Map(); this.events = new Map(); this.style = {}; }
    get id() { return this.getAttribute("id") || ""; }
    set id(value) { this.setAttribute("id", value); }
    get className() { return this.getAttribute("class") || ""; }
    set className(value) { this.setAttribute("class", value); }
    get innerText() { return this.textContent; }
    get src() { return this.getAttribute("src") || ""; }
    set src(value) { this.setAttribute("src", value); }
    get placeholder() { return this.getAttribute("placeholder") || ""; }
    set placeholder(value) { this.setAttribute("placeholder", value); }
    get alt() { return this.getAttribute("alt") || ""; }
    set alt(value) { this.setAttribute("alt", value); }
    matches(selector) { return matches(this, selector); }
    closest(selector) { for (let node = this; node; node = node.parentElement) if (node.matches(selector)) return node; return null; }
    setAttribute(name, value) { this.attributes.set(name, String(value)); record({ type: "attributes", target: this, attributeName: name }); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    hasAttribute(name) { return this.attributes.has(name); }
    removeAttribute(name) { if (this.attributes.delete(name)) record({ type: "attributes", target: this, attributeName: name }); }
    addEventListener(name, fn) { if (!this.events.has(name)) this.events.set(name, []); this.events.get(name).push(fn); }
    dispatchEvent(event) { for (const fn of this.events.get(event.type) || []) fn(event); return true; }
    attachShadow(options) {
      const root = new Node(11); root.host = this; root.ownerDocument = this.ownerDocument;
      if (options.mode === "open") this.shadowRoot = root;
      return root;
    }
  }
  class Input extends Element { constructor() { super("input"); this._value = ""; } get value() { return this._value; } set value(value) { this._value = String(value); } }
  class Textarea extends Element { constructor() { super("textarea"); this._value = ""; } get value() { return this._value; } set value(value) { this._value = String(value); } }

  document = new Node(9);
  document.ownerDocument = document;
  document.defaultView = { frameElement: null };
  document.readyState = "loading";
  document.events = new Map();
  document.addEventListener = Element.prototype.addEventListener;
  document.dispatchEvent = Element.prototype.dispatchEvent;
  document.createElement = tag => tag.toLowerCase() === "input" ? new Input() : tag.toLowerCase() === "textarea" ? new Textarea() : new Element(tag);
  document.createTextNode = value => new Text(String(value));
  document.getElementById = id => document.querySelector("#" + id);
  document.documentElement = document.appendChild(new Element("html"));
  document.head = document.documentElement.appendChild(new Element("head"));
  document.body = document.documentElement.appendChild(new Element("body"));
  document.createTreeWalker = (root, mask, filter) => {
    walks.push({ root, mask });
    const nodes = [];
    const visit = node => {
      const shown = (mask & (node.nodeType === 3 ? 4 : node.nodeType === 1 ? 1 : 0)) !== 0;
      const decision = shown && filter ? filter.acceptNode(node) : 1;
      if (decision === 2) return;
      if (shown && decision === 1) nodes.push(node);
      for (const child of node.childNodes) visit(child);
    };
    for (const child of root.childNodes) visit(child);
    let index = 0;
    return { currentNode: root, nextNode() { this.currentNode = nodes[index++] || null; return this.currentNode; } };
  };

  class MutationObserver {
    constructor(callback) { this.callback = callback; this.records = []; }
    observe(root, options) { this.root = root; this.options = options; observers.add(this); }
    disconnect() { observers.delete(this); this.records = []; }
  }
  const setTimeout = (fn, delay) => { const id = ++serial; registrations++; timers.set(id, { fn, at: now + delay, delay }); return id; };
  const clearTimeout = id => timers.delete(id);
  class ClockDate extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
  const context = vm.createContext({
    window: { localStorage }, localStorage,
    document, Element, HTMLInputElement: Input, HTMLTextAreaElement: Textarea,
    Event: class Event { constructor(type) { this.type = type; } }, MutationObserver,
    NodeFilter: { SHOW_TEXT: 4, SHOW_ELEMENT: 1, FILTER_REJECT: 2, FILTER_ACCEPT: 1, FILTER_SKIP: 3 },
    Date: ClockDate, setTimeout, clearTimeout, navigator: {}, console
  });
  vm.runInContext(assembleLocalizer({ bootstrap: false, inspection: `
    globalThis.fixtureApi = {
      handleMutations, observe, forceGlobalSearchSpecialText, forceRequestTypeSpecialText,
      fixForceCloseConfirmParagraphs, fixCompositeTextBlocks, fixPerformanceCompositeText,
      canTranslateTextNode, canTranslateAttributes, canRewriteCompositeText,
      patchLocale, findUpdateToggleSlot, removeStrayUpdatePanels,
      translateEditableValues, patchEditableValueSetters, installEditableValueListeners, installShadowRootLocalization,
      scheduleEditableValueSweep, scheduleWalkRetries, createTranslationPhase, scheduleTranslationPhase,
      walkRetryPhases, editableValueSweepPhase
    };
  ` }), context, { filename: "zh-localize-runtime-fixture.js", timeout: 10000 });
  const api = context.fixtureApi;
  const localizer = context.window.__POSTMAN_ZH_LOCALIZER__;
  const flushMutations = () => {
    let rounds = 0;
    while ([...observers].some(observer => observer.records.length)) {
      assert.ok(++rounds < 100, "Observer 应在有限轮次内稳定");
      for (const observer of observers) {
        if (!observer.records.length) continue;
        const records = observer.records; observer.records = []; observer.callback(records);
      }
    }
    return rounds;
  };
  return {
    api, localizer, document, timers, walks, storage, storageAccesses, flushMutations,
    registrations: () => registrations,
    el(tag = "div", text = "", parent = document.body) {
      const el = document.createElement(tag); if (text) el.textContent = text;
      if (parent) parent.appendChild(el); return el;
    },
    advance(ms) {
      const until = now + ms; let steps = 0;
      for (;;) {
        const next = [...timers].sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!next || next[1].at > until) break;
        assert.ok(++steps < 10000, "阶段调度应在有限步数内完成");
        now = next[1].at; timers.delete(next[0]); next[1].fn(); flushMutations();
      }
      now = until; flushMutations();
    }
  };
}

async function runLocalizationRuntimeTests() {
  let passed = 0;
  const failures = [];
  const test = (name, fn) => { try { fn(fixture()); passed++; } catch (error) { failures.push({ name, error: error.message }); } };

  function downloadParagraph(r, variant, options = {}) {
    const paragraph = r.el("p", "", options.parent || r.document.body);
    const text = value => paragraph.appendChild(r.document.createTextNode(value));
    const inline = (tag, label) => {
      const element = r.el(tag, "", paragraph);
      const leafParent = options.nested ? r.el("span", "", element) : element;
      leafParent.appendChild(r.document.createTextNode(options.translated ? r.localizer.translate(label) : label));
      if (tag === "a") element.setAttribute("href", "https://example.test/download-" + paragraph.childNodes.length);
      return element;
    };
    if (variant === "agreement") {
      text("By downloading and using Postman, you agree to the ");
      inline("a", "Privacy Policy"); text(" and "); inline("a", "Terms"); text(".");
    } else {
      inline(options.boldTag || "strong", "Not your OS?");
      text(variant === "mac" ? " Download for Windows (" : " Download for Mac (");
      inline("a", variant === "mac" ? "x64" : "Apple Silicon Chip"); text(", ");
      inline("a", variant === "mac" ? "ARM64" : "Intel Chip");
      text(variant === "linux" ? ") or Windows (" : ") or Linux (");
      inline("a", "x64"); text(", "); inline("a", "ARM64"); text(")");
    }
    return paragraph;
  }

  test("公开接口仅保留 run、translate、walk", r => {
    assert.deepEqual(Object.keys(r.localizer).sort(), ["run", "translate", "walk"]);
  });
  test("新版更新按钮恢复面板定位，隐藏页签仍清理且不点击官方更新", r => {
    for (const modern of [false, true]) {
      const pane = r.el("div"); pane.className = "settings-tab-contents";
      const block = r.el("div", "", pane);
      const button = r.el("button", "安装更新", block);
      if (modern) button.setAttribute("data-testid", "settings-update-install-update-button");
      else button.className = "update-downloaded__button";
      button.offsetParent = block;
      button.getBoundingClientRect = () => ({ width: 100, height: 30 });
      let clicks = 0; button.addEventListener("click", () => { clicks++; });
      const slot = r.api.findUpdateToggleSlot(r.document);
      assert.equal(slot.parent, pane); assert.equal(slot.before, null);
      const controls = r.el("div", "", pane); controls.id = "postman-zh-update-controls";
      assert.equal(r.api.removeStrayUpdatePanels(), false);
      button.offsetParent = null;
      assert.equal(r.api.findUpdateToggleSlot(r.document), null);
      assert.equal(r.api.removeStrayUpdatePanels(), true);
      assert.equal(controls.parentNode, null); assert.equal(clicks, 0);
      pane.parentNode.removeChild(pane);
    }
  });
  test("漏翻正文、属性及异步更新不再读取或写入存储", r => {
    const before = [...r.storage];
    const label = r.el("div", "Uncatalogued guidance for repeated placeholder text.");
    label.setAttribute("title", "Another uncatalogued instruction for this fixture.");
    const translated = r.el("span", "Save");
    r.api.observe(); r.localizer.walk(r.document.body); r.flushMutations();
    label.textContent = "A newly rendered uncatalogued description.";
    label.setAttribute("title", "Another newly rendered uncatalogued description.");
    r.advance(2500);
    assert.equal(translated.textContent, "保存");
    assert.equal(label.textContent, "A newly rendered uncatalogued description.");
    assert.equal(label.getAttribute("title"), "Another newly rendered uncatalogued description.");
    assert.deepEqual(r.storageAccesses, []);
    assert.deepEqual([...r.storage], before);
    assert.equal(r.timers.size, 0);
  });
  test("保留区域设置写入，旧收集记录与其他存储逐字保持", r => {
    const before = [...r.storage];
    r.api.patchLocale();
    assert.deepEqual(r.storageAccesses, [
      { method: "setItem", key: "postman:locale" },
      { method: "setItem", key: "locale" },
      { method: "setItem", key: "language" }
    ]);
    for (const [key, value] of before) assert.equal(r.storage.get(key), value);
    for (const key of ["postman:locale", "locale", "language"]) assert.equal(r.storage.get(key), "zh-CN");
  });
  test("Selected 在键值数据区的文本和属性均保持原样", r => {
    const cell = r.el("div", "Selected"); cell.className = "key-value-cell"; cell.setAttribute("title", "Selected");
    r.localizer.walk(cell); r.advance(700);
    assert.equal(cell.textContent, "Selected"); assert.equal(cell.getAttribute("title"), "Selected");
  });
  test("普通界面的 Selected 与菜单 HTTP 继续翻译", r => {
    const label = r.el("span", "Selected"); label.setAttribute("title", "Selected");
    const menu = r.el("div", "HTTP"); menu.setAttribute("role", "menuitem");
    r.localizer.walk(r.document.body);
    assert.equal(label.textContent, "已选择"); assert.equal(label.getAttribute("title"), "已选择");
    assert.equal(menu.textContent, "HTTP 请求");
  });
  test("编辑器正文与 placeholder 属性采用不同保护规则", r => {
    const editor = r.el("div", "Selected"); editor.setAttribute("contenteditable", "true"); editor.setAttribute("data-placeholder", "Selected");
    const input = r.el("input"); input.setAttribute("placeholder", "Selected");
    r.localizer.walk(r.document.body);
    assert.equal(editor.textContent, "Selected"); assert.equal(editor.getAttribute("data-placeholder"), "已选择");
    assert.equal(input.getAttribute("placeholder"), "已选择");
  });
  test("默认文案白名单不越过数据边界，包括 Shadow DOM 和动态修改", r => {
    r.api.observe(); r.api.installShadowRootLocalization();
    for (const kind of ["code", "pre", "monaco-editor", "response-body", "key-value-cell", "contenteditable"]) {
      const parent = r.el(kind === "code" || kind === "pre" ? kind : "div");
      if (kind === "contenteditable") parent.setAttribute("contenteditable", "true");
      else if (!["code", "pre"].includes(kind)) parent.className = kind;
      for (const root of [parent, r.el("div", "", parent).attachShadow({ mode: "open" })]) {
        const text = r.el("span", "request", root);
        r.localizer.walk(root); r.advance(700);
        assert.equal(text.textContent, "request", kind);
        text.textContent = "New Environment"; r.advance(700);
        assert.equal(text.textContent, "New Environment", kind);
      }
    }
    const field = r.el("textarea", "New Environment"); field.value = "New Environment";
    r.localizer.walk(field); r.advance(700);
    assert.equal(field.value, "新建环境");
    assert.equal(field.textContent, "新建环境");
  });
  test("Observer 回流保留人工译文中的文件名和品牌", r => {
    r.api.observe();
    for (const [source, expected] of [
      ["Updated workspace ID in resources.yaml", "已更新 resources.yaml 中的工作区 ID"],
      ["Live Insights works only for REST APIs.", "Live Insights 仅支持 REST API。"]
    ]) {
      const label = r.el("p", source); label.setAttribute("title", source);
      r.localizer.walk(label); r.advance(700); r.localizer.walk(label); r.flushMutations();
      assert.equal(label.textContent, expected);
      assert.equal(label.getAttribute("title"), expected);
    }
    const dynamic = r.localizer.translate("Failed to read resources.yaml: ENOENT");
    assert.equal(r.localizer.translate(dynamic), dynamic);
  });
  test("所有组合修补都保留代码及响应正文", r => {
    for (const kind of ["code", "pre", "response"]) {
      const wrapper = r.el("div"); const code = r.el(kind === "response" ? "div" : kind, "Explore GraphQL with Postman", wrapper);
      if (kind === "response") code.className = "response-body";
      r.api.forceRequestTypeSpecialText(wrapper); r.api.forceGlobalSearchSpecialText(wrapper);
      assert.equal(code.textContent, "Explore GraphQL with Postman"); assert.equal(wrapper.firstChild, code);
      code.textContent = "Run all requests in your collections to efficiently test your endpoints.";
      r.api.fixCompositeTextBlocks(wrapper); r.api.fixPerformanceCompositeText(wrapper);
      assert.equal(wrapper.firstChild, code); assert.match(code.textContent, /^Run all requests/);
    }
  });
  test("集成密钥帮助和 CLI 安装说明保留链接与重复翻译结果", r => {
    r.api.observe();
    const prefixes = ["Enter your PagerDuty Integration Key or", "Enter the API Key provided by Datadog or",
      "Enter the API Key provided by New Relic or", "Enter your API key generated in Statuspage or",
      "Enter your Statuspage API key again to change this integration, or"];
    for (const prefix of prefixes) {
      const label = prefix.includes("PagerDuty") ? "create new one" : "generate one here";
      const p = r.el("p", prefix + " "); const link = r.el("a", label, p);
      p.appendChild(r.document.createTextNode(".")); link.setAttribute("href", "https://example.test/docs");
      let clicks = 0; link.addEventListener("click", () => { clicks++; });
      const original = p.textContent, parts = [...p.childNodes];
      r.localizer.walk(p); r.advance(700); r.localizer.walk(p);
      assert.equal(p.textContent, r.localizer.translate(original));
      assert.match(p.textContent, /[\u3400-\u9fff]/);
      assert.deepEqual(p.childNodes, parts); assert.equal(link.getAttribute("href"), "https://example.test/docs");
      link.dispatchEvent({ type: "click" }); assert.equal(clicks, 1);
    }
    for (const nested of [false, true]) {
      const p = r.el("p"); const link = r.el("a", nested ? "" : "Install the Postman CLI", p);
      if (nested) r.el("span", "Install the Postman CLI", link);
      p.appendChild(r.document.createTextNode(" on the machine that runs the command."));
      let clicks = 0; link.addEventListener("click", () => { clicks++; });
      r.localizer.walk(p); r.advance(700); r.localizer.walk(p);
      assert.equal(p.textContent, "在执行命令的计算机上安装 Postman CLI。");
      assert.equal(p.childNodes[1], link); link.dispatchEvent({ type: "click" }); assert.equal(clicks, 1);
    }
  });
  test("新增帮助段落修补仍保护代码、响应数据及不完整结构", r => {
    for (const kind of ["code", "pre", "response-body", "key-value-cell", "contenteditable"]) {
      const parent = r.el(["code", "pre"].includes(kind) ? kind : "div");
      if (kind === "contenteditable") parent.setAttribute("contenteditable", "true"); else parent.className = kind;
      const p = r.el("p", "Enter the API Key provided by Datadog or ", parent);
      r.el("a", "generate one here", p); p.appendChild(r.document.createTextNode("."));
      const cli = r.el("p", "", parent); r.el("a", "Install the Postman CLI", cli);
      cli.appendChild(r.document.createTextNode(" on the machine that runs the command."));
      const original = parent.textContent;
      r.localizer.walk(parent); r.advance(700); assert.equal(parent.textContent, original);
    }
    const p = r.el("p", "Enter the API Key provided by Datadog or ");
    r.el("code", "generate one here", p); p.appendChild(r.document.createTextNode("."));
    const original = p.textContent; r.api.fixCompositeTextBlocks(p); assert.equal(p.textContent, original);
  });
  function accountNotice(r, parts, parent = r.document.body, tag = "strong") {
    const p = r.el("p", "", parent);
    for (const part of parts) {
      if (typeof part === "string") p.appendChild(r.document.createTextNode(part));
      else r.el("span", part[0], r.el(tag, "", p));
    }
    return p;
  }
  const privateDocs = [["docs.example.org"], " is private. Sign in with your Postman account to read it."];
  const verifyEmail = ["We sent a 6-digit code to ", ["qa+1@example.invalid"], ". Enter it to change your email to ", ["qa+2@example.invalid"], "."];
  const changedEmail = ["Your account now uses ", ["qa+2@example.invalid"], ". For your security, we signed you out on every device."];
  test("登录和邮箱提示按完整句式翻译，保留域名、邮箱和强调节点", r => {
    r.api.observe();
    for (const parts of [privateDocs, verifyEmail, changedEmail]) {
      for (const tag of ["strong", "b", "span"]) {
        const p = accountNotice(r, parts, r.document.body, tag);
        const nodes = [...p.childNodes], source = p.textContent;
        const expected = r.localizer.translate(source);
        assert.notEqual(expected, source);
        r.localizer.walk(p); r.advance(700);
        assert.equal(p.textContent, expected);
        nodes.forEach((node, i) => {
          assert.equal(p.childNodes[i], node);
          if (node.nodeType === 1) assert.equal(node.textContent, parts[i][0]);
        });
        // React 局部恢复原文时只修复被恢复的文本。
        const i = parts.length - 1;
        nodes[i].nodeValue = parts[i]; r.flushMutations(); r.advance(700);
        assert.equal(p.textContent, expected);
        r.api.fixCompositeTextBlocks(p); assert.equal(r.flushMutations(), 0);
      }
    }
  });
  test("登录和邮箱提示不改写受保护区域、错误结构和非域名文本", r => {
    for (const kind of ["code", "pre", "pm-code-editor", "response-body", "key-value-cell", "contenteditable"]) {
      const parent = r.el(["code", "pre"].includes(kind) ? kind : "div");
      if (kind === "contenteditable") parent.setAttribute("contenteditable", "true"); else parent.className = kind;
      for (const parts of [privateDocs, verifyEmail, changedEmail]) {
        const p = accountNotice(r, parts, parent);
        const original = p.textContent;
        r.localizer.walk(p); r.advance(700); assert.equal(p.textContent, original, kind);
      }
    }
    const extra = accountNotice(r, [...verifyEmail, " Extra text"]);
    const link = accountNotice(r, changedEmail, r.document.body, "a");
    const wrongHost = accountNotice(r, [["not-a-host"], privateDocs[1]]);
    const invalid = accountNotice(r, [verifyEmail[0], ["name"], ...verifyEmail.slice(2)]);
    const protectedEmail = accountNotice(r, changedEmail);
    protectedEmail.childNodes[1].setAttribute("contenteditable", "true");
    for (const p of [extra, link, wrongHost, invalid, protectedEmail]) {
      const original = p.textContent; r.api.fixCompositeTextBlocks(p); assert.equal(p.textContent, original);
    }
  });
  test("帮助链接、工作区权限与问题标签保持事件和节点，局部回写后仍稳定", r => {
    r.api.observe();
    for (const [prefix, label, suffix, tag] of [
      ["", "Set up CI/CD", " to keep Postman Cloud in sync automatically.", "a"],
      ["Store this value securely in your ", "vault", " and use it through a variable.", "a"],
      ["Run this test on every build with the Postman CLI. ", "Read the setup guide", "", "a"],
      ["Run this on the machine that runs your pipeline, or see ", "other ways to install", ".", "a"],
      ["Making this workspace accessible to ", "Anyone on the internet", " will make all its content publicly viewable. You can change the workspace access at any time.", "strong"],
      ["You’ll become the ", "Partner Manager", " and can manage partner access.", "strong"],
      ["", "Anyone on the internet", " will lose access to this workspace. You can change the workspace access at any time.", "strong"],
      ["To make this workspace accessible to ", "anyone on the internet", ", you need approval from one of your Community Managers.", "strong"],
      ["To share this workspace with ", "invited partners", ", you need approval from one of your Partner Managers.", "strong"],
      ["Meanwhile, ", "everyone in your team", " will get access.", "strong"],
      ["To give ", "everyone in Platform", " access to this workspace, you need approval from one of your reviewers.", "strong"],
      ["Meanwhile, ", "everyone in QA", " will get access.", "strong"],
      ["", "2 partners", " have access to this workspace. Partners are removed before it moves inside your team, and lose access to it.", "strong"],
      ["To connect Wiz, ", "create a Service Account in Wiz", " and paste the credentials below.", "a"],
      ["The Workflow in Microsoft Teams that determines where the notification is posted. ", "Learn how to set up a workflow", "", "a"],
      ["If not, ", "copy link", " and paste it in.", "a"],
      ["", "What issue are you facing?", " (required)", "strong"],
      ["", "Describe your issue", " (required)", "strong"]
    ]) {
      const p = r.el("p");
      if (prefix) p.appendChild(r.document.createTextNode(prefix));
      const inline = r.el(tag, "", p), inner = r.el("span", label, inline);
      if (suffix) p.appendChild(r.document.createTextNode(suffix));
      const parts = [...p.childNodes], expected = r.localizer.translate(prefix + label + suffix);
      let clicks = 0; inline.addEventListener("click", () => clicks++);
      r.localizer.walk(p); r.advance(700);
      assert.equal(p.textContent, expected); assert.deepEqual(p.childNodes, parts);
      inline.dispatchEvent({ type: "click" }); assert.equal(clicks, 1);
      inner.firstChild.nodeValue = label; r.flushMutations(); r.advance(700);
      assert.equal(p.textContent, expected);
      r.api.fixCompositeTextBlocks(p); assert.equal(r.flushMutations(), 0);
    }
  });
  test("自动推送只翻译完整横幅，保留分支、链接及受保护数据", r => {
    r.api.observe();
    for (const [prefix, suffix, tail] of [
      ["Keep this workspace in sync with ", ", no CI needed. Postman pushes every merge for you through the Postman GitHub App, so you don’t need a workflow file or an API key."],
      ["One more step: install the Postman GitHub App on pm-lab. It lets Postman see merges to ", " and push them to this workspace."],
      ["Turn on auto-push and Postman pushes every merge to ", " here. No CI or API key needed."],
      ["Merges to ", " will push here. Waiting for the first one."],
      ["Merges to ", " aren’t pushing. Turn it off and on again from Get Started."],
      ["Auto-push is on. Every merge to ", " updates this workspace. Track each push in the ", " of the sidebar."],
      ["Auto-push is paused, so merges to ", " aren’t updating this workspace. Make sure you can still access the repo and this workspace, then turn auto-push off and on again."],
    ]) {
      for (const tag of ["code", "span"]) {
        const p = r.el("p", prefix), branch = r.el(tag, "Send", p);
        const after = p.appendChild(r.document.createTextNode(suffix));
        const link = tail && r.el("a", "Workspace section", p);
        if (tail) p.appendChild(r.document.createTextNode(tail));
        const expected = r.localizer.translate(p.textContent);
        assert.notEqual(expected, p.textContent);
        r.localizer.walk(p); r.advance(700);
        assert.equal(p.textContent, expected); assert.equal(branch.textContent, "Send");
        if (link) assert.equal(p.childNodes[3], link);
        after.nodeValue = suffix; r.flushMutations(); r.advance(700);
        assert.equal(p.textContent, expected);
        r.api.fixCompositeTextBlocks(p); assert.equal(r.flushMutations(), 0);
      }
    }
    for (const area of ["response-body", "key-value-cell", "pm-code-editor", "contenteditable"]) {
      const p = r.el("p", "Merges to ");
      if (area === "contenteditable") p.setAttribute(area, "true"); else p.className = area;
      r.el("span", "Send", p); p.appendChild(r.document.createTextNode(" will push here. Waiting for the first one."));
      const before = p.textContent; r.localizer.walk(p); r.advance(700);
      assert.equal(p.textContent, before);
    }
    const wrong = r.el("p", "Merges to "); r.el("code", "Send", wrong);
    wrong.appendChild(r.document.createTextNode(" elsewhere."));
    const before = wrong.textContent; r.localizer.walk(wrong); r.advance(700);
    assert.equal(wrong.textContent, before);
  });
  test("数据集空状态保留换行和创建按钮；仅对图片替代文本翻译标志后缀", r => {
    const p = r.el("p", "There are no views in this dataset yet.");
    const br = r.el("br", "", p), button = r.el("button", "Create one", p);
    p.appendChild(r.document.createTextNode(" now from a CSV or JSON."));
    const img = r.el("img"); img.setAttribute("alt", "Atlas logo");
    const data = r.el("div"); data.className = "response-body";
    const raw = r.el("img", "", data); raw.setAttribute("alt", "Atlas logo");
    r.localizer.walk(r.document.body); r.advance(700);
    assert.equal(p.textContent, "此数据集还没有视图。创建一个视图，使用 CSV 或 JSON 文件作为数据源。");
    assert.equal(p.childNodes[1], br); assert.equal(p.childNodes[2], button);
    assert.equal(img.getAttribute("alt"), "Atlas 标志"); assert.equal(raw.getAttribute("alt"), "Atlas logo");
  });
  test("集合升级保留与词典重名的集合名称，数字输入框仅修改两侧说明", r => {
    r.api.observe();
    const tail = ". After the upgrade, it can hold gRPC, GraphQL, WebSocket and other requests.";
    for (const parts of [["To confirm, type ", ["Send"]], ["You are about to upgrade ", ["Send"], tail]]) {
      const p = accountNotice(r, parts), expected = r.localizer.translate(p.textContent);
      r.localizer.walk(p); r.advance(700);
      assert.equal(p.textContent, expected); assert.equal(p.childNodes[1].textContent, "Send");
    }
    for (const protectedArea of [false, true]) {
      const p = r.el("label"); if (protectedArea) p.className = "response-body";
      p.appendChild(r.document.createTextNode("Stop notifications after "));
      const input = r.el("input", "", p); input.setAttribute("type", "number"); input.value = "7";
      p.appendChild(r.document.createTextNode(" consecutive failures"));
      const original = p.textContent;
      r.localizer.walk(p); r.advance(700);
      assert.equal(p.textContent, protectedArea ? original : "连续失败  次后停止通知");
      assert.equal(p.childNodes[1], input); assert.equal(input.value, "7");
      r.api.fixCompositeTextBlocks(p); assert.equal(r.flushMutations(), 0);
    }
  });
  test("选择密钥的未知名称仅处理复选框的无障碍标签", r => {
    for (const [type, protectedArea] of [["checkbox", false], ["checkbox", true], ["text", false]]) {
      const p = r.el("div"); if (protectedArea) p.className = "pm-code-editor";
      const input = r.el("input", "", p); input.setAttribute("type", type);
      input.setAttribute("aria-label", "Select orders-prod"); input.value = "orders-prod";
      r.localizer.walk(p);
      assert.equal(input.getAttribute("aria-label"), type === "checkbox" && !protectedArea ? "选择 orders-prod" : "Select orders-prod");
      assert.equal(input.value, "orders-prod");
    }
  });
  test("下载页协议和平台提示保留全部内联节点、链接及点击事件", r => {
    r.api.observe();
    const expected = {
      agreement: "下载并使用 Postman 即表示你同意隐私政策和条款。",
      mac: "不是你的操作系统？下载 Windows（x64、ARM64）或 Linux（x64、ARM64）版本。",
      windows: "不是你的操作系统？下载 Mac（Apple Silicon 芯片、Intel 芯片）或 Linux（x64、ARM64）版本。",
      linux: "不是你的操作系统？下载 Mac（Apple Silicon 芯片、Intel 芯片）或 Windows（x64、ARM64）版本。"
    };
    for (const variant of Object.keys(expected)) {
      for (const nested of [false, true]) {
        const p = downloadParagraph(r, variant, { nested, translated: nested, boldTag: nested ? "span" : "strong" });
        const parts = [...p.childNodes], links = [...p.querySelectorAll("a")], hrefs = links.map(link => link.getAttribute("href"));
        let clicks = 0; links.forEach(link => link.addEventListener("click", () => { clicks++; }));
        r.localizer.walk(p); r.advance(700);
        assert.equal(p.textContent, expected[variant]);
        assert.deepEqual(p.childNodes, parts); assert.deepEqual(p.querySelectorAll("a"), links);
        assert.deepEqual(links.map(link => link.getAttribute("href")), hrefs);
        links.forEach(link => link.dispatchEvent({ type: "click" })); assert.equal(clicks, links.length);
        r.api.fixCompositeTextBlocks(p); assert.equal(r.flushMutations(), 0, "已译节点不能反复写入");
        assert.equal(p.textContent, expected[variant]);
      }
    }
  });
  test("下载页提示在 React 局部还原后重新翻译并稳定", r => {
    const p = downloadParagraph(r, "agreement", { nested: true });
    r.api.observe(); r.localizer.walk(p); r.advance(700);
    p.firstChild.nodeValue = "By downloading and using Postman, you agree to the ";
    p.childNodes[1].firstChild.firstChild.nodeValue = "Privacy Policy";
    r.flushMutations(); r.advance(700);
    assert.equal(p.textContent, "下载并使用 Postman 即表示你同意隐私政策和条款。");
    r.api.fixCompositeTextBlocks(p); assert.equal(r.flushMutations(), 0);
  });
  test("下载页组合修补保留代码、请求响应、键值及可编辑内容", r => {
    for (const kind of ["code", "pre", "pm-code-editor", "response-body", "key-value-cell", "contenteditable"]) {
      const parent = r.el(["code", "pre"].includes(kind) ? kind : "div");
      if (kind === "contenteditable") parent.setAttribute("contenteditable", "true"); else parent.className = kind;
      for (const variant of ["agreement", "mac", "windows", "linux"]) {
        const p = downloadParagraph(r, variant, { parent, nested: true });
        const original = p.textContent, parts = [...p.childNodes];
        r.localizer.walk(p); r.advance(700);
        assert.equal(p.textContent, original, kind); assert.deepEqual(p.childNodes, parts);
      }
    }
  });
  test("下载页组合修补拒绝额外文本、非链接节点和受保护后代", r => {
    const extra = downloadParagraph(r, "agreement"); extra.appendChild(r.document.createTextNode(" Extra content."));
    const wrong = downloadParagraph(r, "mac"); wrong.childNodes[2].tagName = "BUTTON";
    const protectedLink = downloadParagraph(r, "windows"); protectedLink.childNodes[2].setAttribute("contenteditable", "true");
    const changedArchitecture = downloadParagraph(r, "linux"); changedArchitecture.childNodes[6].firstChild.nodeValue = "x86";
    const deep = downloadParagraph(r, "agreement", { nested: true });
    const span = deep.childNodes[1].firstChild; span.textContent = ""; r.el("code", "Privacy Policy", span);
    for (const p of [extra, wrong, protectedLink, changedArchitecture, deep]) {
      const original = p.textContent, parts = [...p.childNodes];
      r.api.fixCompositeTextBlocks(p);
      assert.equal(p.textContent, original); assert.deepEqual(p.childNodes, parts);
    }
  });
  test("工作区同步说明保留分支和密钥链接及事件", r => {
    for (const target of ["repository secrets", "CI secrets", "仓库密钥", "CI 密钥"]) {
      const p = r.el("p", "Add your ");
      const key = r.el("a", "Postman API Key", p);
      p.appendChild(r.document.createTextNode(" to your "));
      const secrets = r.el("a", target, p);
      p.appendChild(r.document.createTextNode(" as POSTMAN_API_KEY."));
      key.setAttribute("href", "https://example.test/key");
      secrets.setAttribute("href", "https://example.test/secrets");
      let clicked = 0; key.addEventListener("click", () => { clicked++; });
      const source = p.textContent, parts = [...p.childNodes];
      r.localizer.walk(p); r.advance(700);
      assert.equal(p.textContent, r.localizer.translate(source));
      assert.deepEqual(p.childNodes, parts);
      assert.equal(key.getAttribute("href"), "https://example.test/key");
      assert.equal(secrets.getAttribute("href"), "https://example.test/secrets");
      key.dispatchEvent({ type: "click" }); assert.equal(clicked, 1);
    }
    const p = r.el("p", "Automatically update your cloud workspace when ");
    const link = r.el("a", "feature/sync", p);
    p.appendChild(r.document.createTextNode(" is merged."));
    const parts = [...p.childNodes];
    r.localizer.walk(p); r.advance(700);
    assert.equal(p.textContent, "合并 feature/sync 时自动更新云端工作区。");
    assert.equal(p.childNodes[1], link); assert.deepEqual(p.childNodes, parts);
  });
  test("新版同步提示和邀请文案仍保护数据及不完整结构", r => {
    for (const kind of ["code", "pre", "response-body", "key-value-cell", "contenteditable"]) {
      const parent = r.el(kind === "code" || kind === "pre" ? kind : "div");
      if (kind === "response-body" || kind === "key-value-cell") parent.className = kind;
      if (kind === "contenteditable") parent.setAttribute("contenteditable", "true");
      const p = r.el("p", "Automatically update your cloud workspace when ", parent);
      r.el("a", "main", p); p.appendChild(r.document.createTextNode(" is merged."));
      const invitation = r.el("p", "Type or paste emails", parent);
      const original = p.textContent;
      r.localizer.walk(parent); r.advance(700);
      assert.equal(p.textContent, original); assert.equal(invitation.textContent, "Type or paste emails");
    }
    const p = r.el("p", "Automatically update your cloud workspace when ");
    r.el("code", "main", p); p.appendChild(r.document.createTextNode(" is merged."));
    const original = p.textContent;
    r.api.fixCompositeTextBlocks(p); assert.equal(p.textContent, original);
    const partial = r.el("p", "Add your "); r.el("a", "Postman API Key", partial);
    partial.appendChild(r.document.createTextNode(" to your "));
    const before = partial.textContent;
    r.api.fixCompositeTextBlocks(partial); assert.equal(partial.textContent, before);
  });
  function integrationsReleaseNote(r, parent, title = "Integrations", gap = " ") {
    const paragraph = r.el("p", "", parent);
    paragraph.appendChild(r.document.createTextNode("You can now browse, connect, and manage all Postman integrations from the" + gap));
    const strong = r.el("strong", title, paragraph);
    paragraph.appendChild(r.document.createTextNode(gap + "page. The Integrations directory covers native integrations (Slack, Teams, Jira, GitHub), agent connectors (New Relic, Wiz), and legacy notification integrations (Datadog, PagerDuty, Splunk, Statuspage, webhooks) on the same page. Each integration has a full listing of features, links to documentation, and a media gallery. Existing integrations carry over automatically, nothing needs to be reconnected."));
    return { paragraph, strong };
  }
  test("发行说明长段落兼容英文及已译粗体并保留文档链接", r => {
    for (const title of ["Integrations", "集成"]) {
      for (const gap of [" ", "\u00a0"]) {
        const container = r.el("div");
        const { paragraph, strong } = integrationsReleaseNote(r, container, title, gap);
        const parts = [...paragraph.childNodes];
        const strongText = strong.firstChild;
        const docs = r.el("p", "了解更多请参阅 ", container);
        const link = r.el("a", "Integrate Postman with third-party solutions", docs);
        link.setAttribute("href", "https://learning.postman.com/docs/integrations/");
        docs.appendChild(r.document.createTextNode("."));
        r.localizer.walk(container);
        assert.equal(paragraph.textContent, "现在，你可以在集成页面浏览、连接和管理所有 Postman 集成。集成目录在同一页面汇集了原生集成（Slack、Teams、Jira、GitHub）、代理连接器（New Relic、Wiz）以及旧版通知集成（Datadog、PagerDuty、Splunk、Statuspage、Webhook）。每项集成都提供完整的功能列表、文档链接和媒体展示。现有集成会自动保留，无需重新连接。");
        assert.deepEqual(paragraph.childNodes, parts);
        assert.equal(strong.firstChild, strongText);
        assert.equal(strong.textContent, "集成");
        assert.equal(docs.querySelector("a"), link);
        assert.equal(link.getAttribute("href"), "https://learning.postman.com/docs/integrations/");
        assert.equal(link.textContent, "将 Postman 与第三方解决方案集成");
        const translated = paragraph.textContent;
        r.localizer.walk(container);
        assert.equal(paragraph.textContent, translated);
      }
    }
  });
  test("发行说明长段落修补保留数据区和不完整原文", r => {
    for (const kind of ["code", "pre", "response-body", "key-value-cell"]) {
      const parent = r.el(kind === "code" || kind === "pre" ? kind : "div");
      if (kind === "response-body" || kind === "key-value-cell") parent.className = kind;
      const { paragraph, strong } = integrationsReleaseNote(r, parent);
      const original = paragraph.textContent;
      r.api.fixCompositeTextBlocks(parent);
      r.localizer.walk(parent);
      assert.equal(paragraph.textContent, original, kind);
      assert.equal(paragraph.childNodes[1], strong);
    }
    const parent = r.el("div");
    const { paragraph, strong } = integrationsReleaseNote(r, parent);
    paragraph.childNodes[2].nodeValue += " Additional release note.";
    const original = paragraph.textContent;
    r.api.fixCompositeTextBlocks(parent);
    assert.equal(paragraph.textContent, original);
    assert.equal(paragraph.childNodes[1], strong);
  });
  test("Flows 额度发行说明保留粗体并保护响应和编辑数据", r => {
    const source = "Flows Analytics now includes a Credits report button that shows exactly how your credits are being used. Reports surface total credits, total executions, and active users, plus a Credits by Flow table you can filter by trigger type (HTTP, Triggers, Cloud Runs, Local Runs) and a per-user breakdown you can expand for more detail. Reports default to last month but can be switched to month-to-date, and can be downloaded as HTML or PDF. Available on all plans.";
    for (const kind of ["normal", "translated", "response-body", "key-value-cell", "contenteditable"]) {
      const parent = r.el("div");
      if (kind === "response-body" || kind === "key-value-cell") parent.className = kind;
      if (kind === "contenteditable") parent.setAttribute("contenteditable", "true");
      const paragraph = r.el("p", "Flows Analytics now includes a ", parent);
      const strong = r.el("strong", kind === "translated" ? "额度报告" : "Credits report", paragraph);
      paragraph.appendChild(r.document.createTextNode(source.slice("Flows Analytics now includes a Credits report".length)));
      const original = paragraph.textContent;
      const parts = [...paragraph.childNodes];
      r.localizer.walk(parent); r.advance(700);
      assert.equal(paragraph.textContent, kind === "normal" || kind === "translated" ? r.localizer.translate(source) : original, kind);
      assert.deepEqual(paragraph.childNodes, parts);
      assert.equal(paragraph.childNodes[1], strong);
    }
  });
  test("集成落地页的完整句子保留链接、点击事件与重试稳定性", r => {
    for (const kind of ["jira", "home", "translated-home"]) {
      const jira = kind === "jira";
      const paragraph = r.el("p", jira ? "Now you can " : "Lost? Try using the search to find what you’re looking for or\u00a0");
      const link = r.el("a", jira ? "create Jira issues directly from Postman" : kind === "home" ? "go to Home" : "前往主页", paragraph);
      link.setAttribute("href", "https://example.invalid/integration-help");
      let clicks = 0;
      link.addEventListener("click", () => { clicks++; });
      paragraph.appendChild(r.document.createTextNode(jira ? " requests, collection runs, and collections via the ellipsis in the top right." : "."));
      const nodes = [...paragraph.childNodes];
      const linkText = link.firstChild;
      const expected = jira ? "现在，你可以通过请求、集合运行和集合右上角的省略号菜单，直接在 Postman 中创建 Jira 问题。" : "找不到页面？请试着搜索所需内容，或前往主页。";
      for (let pass = 0; pass < 2; pass++) {
        r.localizer.walk(paragraph); r.advance(700);
        assert.equal(paragraph.textContent, expected, kind);
        assert.deepEqual(paragraph.childNodes, nodes);
        assert.equal(link.firstChild, linkText);
        assert.equal(link.getAttribute("href"), "https://example.invalid/integration-help");
        link.dispatchEvent({ type: "click" });
        assert.equal(clicks, pass + 1);
      }
    }
  });
  test("文档授权来源保留动态名称、链接和事件且不重复添加后缀", r => {
    for (const kind of ["request", "folder"]) {
      for (const sourceKind of ["collection", "folder"]) {
        for (const tag of ["a", "span"]) {
          const paragraph = r.el("p", "This " + kind + " is using an authorization helper from " + sourceKind + " ");
          const link = r.el(tag, "Payments API", paragraph);
          link.setAttribute("href", "https://example.invalid/auth-source");
          let clicks = 0;
          link.addEventListener("click", () => { clicks++; });
          const prefix = paragraph.firstChild;
          const linkText = link.firstChild;
          const expected = "此" + (kind === "request" ? "请求" : "文件夹") + "使用了" +
            (sourceKind === "collection" ? "集合" : "文件夹") + " Payments API 的授权辅助工具";
          for (let pass = 0; pass < 2; pass++) {
            r.localizer.walk(paragraph); r.advance(700);
            assert.equal(paragraph.textContent, expected);
            assert.equal(paragraph.childNodes.length, 3);
            assert.equal(paragraph.firstChild, prefix);
            assert.equal(paragraph.childNodes[1], link);
            assert.equal(link.firstChild, linkText);
            assert.equal(link.textContent, "Payments API");
            assert.equal(link.getAttribute("href"), "https://example.invalid/auth-source");
            link.dispatchEvent({ type: "click" });
            assert.equal(clicks, pass + 1);
          }
        }
      }
    }
  });
  test("集成和授权组合文案仍保留代码、请求数据和可编辑内容", r => {
    for (const kind of ["pre", "code", "monaco-editor", "pm-editor", "response-body", "key-value-cell", "contenteditable"]) {
      for (const example of ["jira", "home", "auth"]) {
        const parent = r.el(kind === "pre" || kind === "code" ? kind : "div");
        if (kind === "contenteditable") parent.setAttribute("contenteditable", "true");
        else if (kind !== "pre" && kind !== "code") parent.className = kind;
        const paragraph = r.el("p", example === "jira" ? "Now you can " : example === "home" ? "Lost? Try using the search to find what you’re looking for or " :
          "This request is using an authorization helper from folder ", parent);
        r.el("a", example === "jira" ? "create Jira issues directly from Postman" : example === "home" ? "go to Home" : "Payments API", paragraph);
        if (example !== "auth") paragraph.appendChild(r.document.createTextNode(example === "jira" ?
          " requests, collection runs, and collections via the ellipsis in the top right." : "."));
        const original = paragraph.textContent;
        const nodes = [...paragraph.childNodes];
        r.api.fixCompositeTextBlocks(parent);
        r.localizer.walk(parent); r.advance(700);
        assert.equal(paragraph.textContent, original, kind + "/" + example);
        assert.deepEqual(paragraph.childNodes, nodes);
      }
    }
  });
  test("集成组合修补拒绝不完整、嵌套及受保护链接", r => {
    for (const kind of ["wrong-suffix", "nested-link", "protected-link", "wrong-element"]) {
      const paragraph = r.el("p", "Now you can ");
      const link = r.el(kind === "wrong-element" ? "strong" : "a", kind === "nested-link" ? "" : "create Jira issues directly from Postman", paragraph);
      if (kind === "nested-link") r.el("span", "create Jira issues directly from Postman", link);
      if (kind === "protected-link") link.setAttribute("contenteditable", "true");
      paragraph.appendChild(r.document.createTextNode(kind === "wrong-suffix" ? " requests." :
        " requests, collection runs, and collections via the ellipsis in the top right."));
      const original = paragraph.textContent;
      const nodes = [...paragraph.childNodes];
      r.api.fixCompositeTextBlocks(paragraph);
      assert.equal(paragraph.textContent, original, kind);
      assert.deepEqual(paragraph.childNodes, nodes);
    }
  });
  test("动态展开无障碍标签只在原生展开控件中翻译并保留名称", r => {
    for (const [action, expected, state] of [["Expand", "展开 ", "false"], ["Collapse", "折叠 ", "true"]]) {
      const button = r.el("button");
      button.setAttribute("aria-expanded", state);
      button.setAttribute("aria-label", action + " get_orders.json");
      button.addEventListener("click", () => { button.setAttribute("data-clicked", "yes"); });
      r.localizer.walk(button); r.advance(700);
      assert.equal(button.getAttribute("aria-label"), expected + "get_orders.json");
      assert.equal(button.getAttribute("aria-expanded"), state);
      button.dispatchEvent({ type: "click" });
      assert.equal(button.getAttribute("data-clicked"), "yes");
      r.localizer.walk(button); r.advance(700);
      assert.equal(button.getAttribute("aria-label"), expected + "get_orders.json");
      const plain = r.el("span", action + " get_orders.json");
      plain.setAttribute("aria-label", action + " get_orders.json");
      r.localizer.walk(plain); r.advance(700);
      assert.equal(plain.textContent, action + " get_orders.json");
      assert.equal(plain.getAttribute("aria-label"), action + " get_orders.json");
    }
  });
  test("展开标签保持受保护数据区和未知状态原样", r => {
    for (const kind of ["pre", "code", "monaco-editor", "response-body", "key-value-cell", "contenteditable", "invalid-state"]) {
      const parent = r.el(kind === "pre" || kind === "code" ? kind : "div");
      if (kind === "contenteditable") parent.setAttribute("contenteditable", "true");
      else if (!["pre", "code", "invalid-state"].includes(kind)) parent.className = kind;
      const button = r.el("button", "", parent);
      button.setAttribute("aria-expanded", kind === "invalid-state" ? "unknown" : "false");
      button.setAttribute("aria-label", "Expand get_orders.json");
      r.localizer.walk(parent); r.advance(700);
      assert.equal(button.getAttribute("aria-label"), "Expand get_orders.json", kind);
    }
  });
  test("Teams 登录组合提示保留链接、事件及重复遍历稳定性", r => {
    for (const [kind, translatedKind] of [["channels", "频道"], ["teams", "团队"], ["group chats", "群聊"]]) {
      for (const tag of ["p", "div", "span"]) {
        for (const label of ["sign in", "登录"]) {
          const paragraph = r.el(tag, "Couldn’t load " + kind + ". Please ");
          const link = r.el("a", label, paragraph);
          link.setAttribute("href", "https://example.invalid/teams-sign-in");
          let clicks = 0;
          link.addEventListener("click", () => { clicks++; });
          paragraph.appendChild(r.document.createTextNode("."));
          const parts = [...paragraph.childNodes];
          const linkText = link.firstChild;
          const expected = "无法加载" + translatedKind + "，请登录。";
          r.localizer.walk(paragraph); r.advance(700);
          assert.equal(paragraph.textContent, expected, kind + "/" + tag + "/" + label);
          assert.deepEqual(paragraph.childNodes, parts);
          assert.equal(link.firstChild, linkText);
          assert.equal(link.getAttribute("href"), "https://example.invalid/teams-sign-in");
          link.dispatchEvent({ type: "click" });
          assert.equal(clicks, 1);
          r.localizer.walk(paragraph); r.advance(700);
          assert.equal(paragraph.textContent, expected);
          assert.deepEqual(paragraph.childNodes, parts);
          assert.equal(link.firstChild, linkText);
          link.dispatchEvent({ type: "click" });
          assert.equal(clicks, 2);
        }
      }
    }
  });
  test("Teams 登录组合修补保留代码、请求数据及可编辑内容", r => {
    for (const kind of ["pre", "code", "monaco-editor", "pm-editor", "response-body", "key-value-cell", "contenteditable"]) {
      for (const subject of ["channels", "teams", "group chats"]) {
        const parent = r.el(kind === "pre" || kind === "code" ? kind : "div");
        if (kind === "contenteditable") parent.setAttribute("contenteditable", "true");
        else if (kind !== "pre" && kind !== "code") parent.className = kind;
        const paragraph = r.el("p", "Couldn’t load " + subject + ". Please ", parent);
        const link = r.el("a", "sign in", paragraph);
        paragraph.appendChild(r.document.createTextNode("."));
        const original = paragraph.textContent;
        const parts = [...paragraph.childNodes];
        r.api.fixCompositeTextBlocks(parent);
        r.localizer.walk(parent); r.advance(700);
        assert.equal(paragraph.textContent, original, kind + "/" + subject);
        assert.deepEqual(paragraph.childNodes, parts);
        assert.equal(link.textContent, "sign in");
      }
    }
  });
  test("Teams 登录组合修补仅接受完整的正文链接句号三节点结构", r => {
    for (const kind of ["span-link", "nested-link", "split-prefix", "extra-content", "wrong-prefix", "protected-link"]) {
      const paragraph = r.el("p", kind === "wrong-prefix" ? "Couldn’t load channels.Please " : "Couldn’t load channels. Please ");
      if (kind === "split-prefix") {
        paragraph.firstChild.nodeValue = "Couldn’t load channels. ";
        paragraph.appendChild(r.document.createTextNode("Please "));
      }
      const link = r.el(kind === "span-link" ? "span" : "a", kind === "nested-link" ? "" : "sign in", paragraph);
      if (kind === "nested-link") r.el("span", "sign in", link);
      if (kind === "protected-link") link.setAttribute("contenteditable", "true");
      paragraph.appendChild(r.document.createTextNode(kind === "extra-content" ? ". More details." : "."));
      const original = paragraph.textContent;
      const parts = [...paragraph.childNodes];
      r.api.fixCompositeTextBlocks(paragraph);
      assert.equal(paragraph.textContent, original, kind);
      assert.deepEqual(paragraph.childNodes, parts);
    }
  });
  test("Passport 完整提示保留品牌链接、粗体及重复运行稳定性", r => {
    const original = "Passport by Postman lets you grant granular, time-bound API access to any developer or AI agent. Secrets never leave your cloud, every call is audited, and access can be revoked in one click.";
    for (const tag of ["a", "strong", "span"]) {
      const paragraph = r.el("p");
      const brand = r.el(tag, "Passport by Postman", paragraph);
      brand.setAttribute("href", "https://www.postman.com/passport/");
      const tail = r.document.createTextNode(original.slice("Passport by Postman".length));
      paragraph.appendChild(tail);
      r.localizer.walk(paragraph);
      assert.equal(paragraph.textContent, r.localizer.translate(original));
      assert.equal(paragraph.firstChild, brand);
      assert.equal(paragraph.childNodes[1], tail);
      assert.equal(brand.getAttribute("href"), "https://www.postman.com/passport/");
      r.localizer.walk(paragraph); r.advance(700);
      assert.equal(paragraph.textContent, r.localizer.translate(original));
    }
  });
  test("数据集浏览提示保留按钮身份并兼容已译标签", r => {
    for (const label of ["browse", "浏览"]) {
      const paragraph = r.el("p", "Drop a CSV or JSON file, or ");
      const browse = r.el("button", label, paragraph);
      browse.setAttribute("data-testid", "fixture-browse");
      const parts = [...paragraph.childNodes];
      r.localizer.walk(paragraph); r.advance(700);
      assert.equal(paragraph.textContent, "拖放 CSV 或 JSON 文件，或浏览");
      assert.deepEqual(paragraph.childNodes, parts);
      assert.equal(browse.getAttribute("data-testid"), "fixture-browse");
    }
  });
  test("Passport 与数据集组合修补保留数据区及可编辑内容", r => {
    const suffix = " lets you call APIs using a reference instead, the real value is never held on this machine.";
    for (const kind of ["pre", "code", "response-body", "key-value-cell", "contenteditable"]) {
      const parent = r.el(kind === "pre" || kind === "code" ? kind : "div");
      if (kind === "contenteditable") parent.setAttribute("contenteditable", "true");
      else if (kind !== "pre" && kind !== "code") parent.className = kind;
      const paragraph = r.el("p", "", parent);
      const brand = r.el("strong", "Passport by Postman", paragraph);
      paragraph.appendChild(r.document.createTextNode(suffix));
      const drop = r.el("p", "Drop a CSV or JSON file, or ", parent);
      const browse = r.el("button", "browse", drop);
      r.api.fixCompositeTextBlocks(parent);
      assert.equal(paragraph.textContent, "Passport by Postman" + suffix, kind);
      assert.equal(paragraph.firstChild, brand);
      assert.equal(drop.textContent, "Drop a CSV or JSON file, or browse", kind);
      assert.equal(drop.childNodes[1], browse);
    }
    const incomplete = r.el("p");
    r.el("strong", "Passport by Postman", incomplete);
    incomplete.appendChild(r.document.createTextNode(suffix + " Extra content."));
    const original = incomplete.textContent;
    r.api.fixCompositeTextBlocks(incomplete);
    assert.equal(incomplete.textContent, original);
  });
  test("强制关闭和性能组合文案同样保护键值数据区", r => {
    const cell = r.el("div"); cell.className = "key-value-cell";
    const p = r.el("p", "2 tabs have unsaved changes which will be lost if you force close these tabs.", cell);
    r.api.fixForceCloseConfirmParagraphs(cell); assert.match(p.textContent, /^2 tabs have/);
    p.textContent = "Total requests sent"; r.api.fixPerformanceCompositeText(cell); assert.equal(p.textContent, "Total requests sent");
    p.textContent = "Run all requests in your collections to efficiently test your endpoints.";
    r.api.fixCompositeTextBlocks(cell); assert.match(p.textContent, /^Run all requests/);
  });
  test("键值表头与菜单仍属于界面而非用户数据", r => {
    const row = r.el("div"); row.className = "key-value-form-row";
    const header = r.el("div", "Key", row); header.className = "header-row";
    const hint = r.el("div", "Value", row); hint.className = "key-value-cell__placeholder";
    r.localizer.walk(row);
    assert.equal(header.textContent, "键"); assert.equal(hint.textContent, "值");
  });
  test("输入值扫描和原型 setter 均保留键值数据", r => {
    const cell = r.el("div"); cell.className = "key-value-cell";
    const data = r.el("input", "", cell); const name = r.el("input");
    data.value = "New Environment"; name.value = "New Environment";
    r.api.translateEditableValues(r.document.body);
    assert.equal(data.value, "New Environment"); assert.equal(name.value, "新建环境");
    r.api.patchEditableValueSetters();
    data.value = "Lab's fork"; name.value = "Lab's fork";
    assert.equal(data.value, "Lab's fork"); assert.equal(name.value, "Lab 的派生");
  });
  test("先设置 value 后挂载的 React 输入框按落位后的上下文判断", r => {
    r.api.patchEditableValueSetters();
    const cell = r.el("div"); cell.className = "key-value-cell";
    const data = r.el("input", "", null); const name = r.el("input", "", null);
    data.value = name.value = "New Environment";
    assert.equal(data.value, "New Environment"); assert.equal(name.value, "New Environment");
    cell.appendChild(data); r.document.body.appendChild(name); r.localizer.walk(r.document.body);
    assert.equal(data.value, "New Environment"); assert.equal(name.value, "新建环境");
  });
  test("编辑器 value 扫描与 textarea 默认正文保留，placeholder 仍翻译", r => {
    for (const className of ["monaco-editor", "CodeMirror", "response-body"]) {
      const editor = r.el("div"); editor.className = className;
      const field = r.el("textarea", "New Environment", editor); field.value = "New Environment";
      field.setAttribute("placeholder", "Selected"); field.setAttribute("data-placeholder", "Selected");
      r.api.translateEditableValues(editor); r.localizer.walk(editor); r.advance(700);
      assert.equal(field.value, "New Environment"); assert.equal(field.textContent, "New Environment");
      assert.equal(field.getAttribute("placeholder"), "已选择"); assert.equal(field.getAttribute("data-placeholder"), "已选择");
    }
  });
  test("编辑器内 input 与 textarea 的原型 setter 保留用户 value", r => {
    r.api.patchEditableValueSetters(); const editor = r.el("div"); editor.className = "monaco-editor";
    for (const tag of ["input", "textarea"]) {
      const data = r.el(tag, "", editor); const name = r.el(tag);
      data.value = name.value = "New Environment";
      assert.equal(data.value, "New Environment"); assert.equal(name.value, "新建环境");
      data.value = name.value = "Lab's fork";
      assert.equal(data.value, "Lab's fork"); assert.equal(name.value, "Lab 的派生");
    }
  });
  test("编辑器 Shadow 宿主同时保护 value 扫描及原型 setter", r => {
    const editor = r.el("div"); editor.className = "monaco-editor";
    const shadow = editor.attachShadow({ mode: "open" });
    const field = r.el("textarea", "New Environment", shadow); field.value = "New Environment"; field.setAttribute("placeholder", "Selected");
    r.api.translateEditableValues(shadow); r.localizer.walk(shadow);
    assert.equal(field.value, "New Environment"); assert.equal(field.textContent, "New Environment");
    assert.equal(field.getAttribute("placeholder"), "已选择");
    r.api.patchEditableValueSetters(); field.value = "Lab's fork"; assert.equal(field.value, "Lab's fork");
    r.advance(700); assert.equal(field.value, "Lab's fork");
  });
  test("旧版误翻的运行时占位仍可恢复英文", r => {
    const cell = r.el("div", "<运行时计算>"); cell.className = "key-value-cell";
    r.localizer.walk(cell); assert.equal(cell.textContent, "<calculated at runtime>");
  });
  test("一批 100 个新增节点只注册 8 个阶段计时器", r => {
    const nodes = Array.from({ length: 100 }, () => r.el("div", "Save"));
    r.api.handleMutations([{ type: "childList", target: r.document.body, addedNodes: nodes }]);
    assert.equal(r.timers.size, 8); assert.equal(r.registrations(), 8);
    assert.ok(nodes.every(node => node.textContent === "保存"));
    r.advance(700); assert.equal(r.timers.size, 0);
  });
  test("同批父子新增与重复属性记录只完整遍历父节点一次", r => {
    const parent = r.el("div"); const child = r.el("span", "Save", parent); child.setAttribute("title", "Selected");
    r.api.handleMutations([
      { type: "childList", target: r.document.body, addedNodes: [parent] },
      { type: "childList", target: parent, addedNodes: [child] },
      { type: "attributes", target: child, attributeName: "title" },
      { type: "attributes", target: child, attributeName: "title" }
    ]);
    assert.deepEqual(r.walks.filter(walk => walk.mask === 5).map(walk => walk.root), [parent]);
    assert.equal(child.textContent, "保存"); assert.equal(child.getAttribute("title"), "已选择");
    assert.equal(r.timers.size, 8);
  });
  test("延迟任务跳过已脱离文档的节点", r => {
    const root = r.el("div"); r.localizer.walk(root); r.document.body.removeChild(root);
    root.textContent = "Total requests sent"; r.advance(700);
    assert.equal(root.textContent, "Total requests sent"); assert.equal(r.timers.size, 0);
  });
  test("晚加入的兄弟输入框保留自己的 60 毫秒重试窗口", r => {
    const first = r.el("input"); const later = r.el("input"); first.value = later.value = "New Environment";
    r.api.scheduleEditableValueSweep(first); r.advance(50); r.api.scheduleEditableValueSweep(later);
    assert.equal(r.timers.size, 1); r.advance(10);
    assert.equal(first.value, "新建环境"); assert.equal(later.value, "New Environment");
    r.advance(50); assert.equal(later.value, "新建环境"); assert.equal(r.timers.size, 0);
  });
  test("同一根重复排队既按首次期限执行也保留末次重试", r => {
    const field = r.el("input"); field.value = "New Environment";
    r.api.scheduleEditableValueSweep(field); r.advance(50); r.api.scheduleEditableValueSweep(field);
    r.advance(10); assert.equal(field.value, "新建环境");
    field.value = "New Environment"; r.advance(49); assert.equal(field.value, "New Environment");
    r.advance(1); assert.equal(field.value, "新建环境"); assert.equal(r.timers.size, 0);
  });
  test("延迟父节点合并子节点时保留前后两个期限", r => {
    const parent = r.el("div"); const child = r.el("span", "", parent); const calls = [];
    const phase = r.api.createTranslationPhase(60, root => calls.push(root));
    r.api.scheduleTranslationPhase(phase, child); r.advance(50); r.api.scheduleTranslationPhase(phase, parent);
    assert.equal(phase.roots.size, 1); assert.equal(r.timers.size, 1);
    r.advance(10); assert.deepEqual(calls, [parent]); r.advance(50); assert.deepEqual(calls, [parent, parent]);
  });
  test("阶段执行期间再次排队不会丢失或叠加计时器", r => {
    const root = r.el("div"); let calls = 0;
    const phase = r.api.createTranslationPhase(20, () => { if (++calls === 1) r.api.scheduleTranslationPhase(phase, root); });
    r.api.scheduleTranslationPhase(phase, root); r.advance(20);
    assert.equal(calls, 1); assert.equal(r.timers.size, 1); r.advance(20);
    assert.equal(calls, 2); assert.equal(r.timers.size, 0);
  });
  test("连续点击与输入事件复用阶段而非按次数创建计时器", r => {
    const input = r.el("input"); input.value = "New Environment"; r.document.activeElement = input;
    r.api.installEditableValueListeners();
    for (let i = 0; i < 100; i++) {
      r.document.dispatchEvent({ type: "click" }); r.document.dispatchEvent({ type: "input" });
    }
    assert.equal(r.timers.size, 5); assert.equal(r.registrations(), 5);
    assert.equal(input.value, "新建环境"); r.advance(1000); assert.equal(r.timers.size, 0);
  });
  test("性能分片文案保留 80 和 260 毫秒 React 重试", r => {
    const root = r.el("div"); r.localizer.walk(root); r.advance(50);
    root.appendChild(r.document.createTextNode("Total requests ")); root.appendChild(r.document.createTextNode("sent"));
    r.advance(30); assert.equal(root.textContent.trim(), "已发送请求总数");
    root.textContent = "Total requests sent"; r.advance(179); assert.equal(root.textContent, "Total requests sent");
    r.advance(1); assert.equal(root.textContent, "已发送请求总数");
  });
  test("输入占位的晚渲染仍由 180 毫秒特殊修补覆盖", r => {
    const input = r.el("input"); r.localizer.walk(input); r.advance(100);
    input.setAttribute("placeholder", "Search Postman (append > to see and run commands)");
    r.advance(80); assert.equal(input.getAttribute("placeholder"), "搜索 Postman（输入 > 查看并运行命令）");
  });
  test("预加载早于 html 创建或页面替换根元素时，继续翻译新增节点和后续属性", r => {
    const doc = r.document;
    doc.removeChild(doc.documentElement); doc.documentElement = null;
    r.api.observe();
    for (let i = 0; i < 2; i++) {
      if (doc.documentElement) doc.removeChild(doc.documentElement);
      doc.documentElement = r.el("html", "", doc);
      doc.body = r.el("body", "", doc.documentElement);
      r.flushMutations();
      const label = r.el("span", "Download chart (PNG)");
      r.flushMutations(); assert.equal(label.textContent, "下载图表（PNG）");
      label.firstChild.nodeValue = "Export chart or data";
      label.setAttribute("title", "Download data (CSV)");
      r.flushMutations(); assert.equal(label.textContent, "导出图表或数据");
      assert.equal(label.getAttribute("title"), "下载数据（CSV）");
    }
  });
  test("真实 Observer 处理异步属性并在自身写入后稳定", r => {
    const input = r.el("input"); r.api.observe(); input.setAttribute("placeholder", "Selected");
    assert.ok(r.flushMutations() <= 3); assert.equal(input.getAttribute("placeholder"), "已选择");
    r.advance(700); assert.equal(r.timers.size, 0);
  });
  test("异步分片组合文案在一批文字变动后完成整句拼装", r => {
    const root = r.el("p"); r.api.observe();
    root.appendChild(r.document.createTextNode("Team Members"));
    root.appendChild(r.document.createTextNode(" are part of "));
    root.appendChild(r.document.createTextNode("Runtime team"));
    r.flushMutations(); assert.equal(root.textContent, "团队成员属于 Runtime 团队");
  });
  test("open ShadowRoot 初始与异步文本属性均被翻译", r => {
    r.api.installShadowRootLocalization(); const host = r.el("div"); const shadow = host.attachShadow({ mode: "open" });
    const label = r.el("span", "Selected", shadow); label.setAttribute("title", "Selected"); r.advance(0);
    assert.equal(label.textContent, "已选择"); assert.equal(label.getAttribute("title"), "已选择");
    const later = r.el("span", "Save", shadow); r.flushMutations(); assert.equal(later.textContent, "保存");
  });
  test("ShadowRoot 的保护判断继承键值区宿主", r => {
    r.api.installShadowRootLocalization(); const host = r.el("div"); host.className = "key-value-cell";
    const shadow = host.attachShadow({ mode: "open" });
    shadow.appendChild(r.document.createTextNode("Selected"));
    const label = r.el("span", "Selected", shadow); label.setAttribute("title", "Selected");
    r.advance(700); assert.equal(shadow.textContent, "SelectedSelected"); assert.equal(label.getAttribute("title"), "Selected");
  });
  test("closed ShadowRoot 队列不被宿主父节点错误吞并", r => {
    const host = r.el("div"); const shadow = host.attachShadow({ mode: "closed" }); const calls = [];
    const phase = r.api.createTranslationPhase(20, root => calls.push(root));
    r.api.scheduleTranslationPhase(phase, shadow); r.api.scheduleTranslationPhase(phase, r.document.body);
    assert.equal(phase.roots.size, 2); assert.equal(r.timers.size, 1); r.advance(20);
    assert.deepEqual(calls, [shadow, r.document.body]);
  });
  test("动态占位与半译闸门不因调度重构而变化", r => {
    assert.equal(r.localizer.translate("  Save\n"), "  保存\n");
    assert.equal(r.localizer.translate("Uncatalogued guidance for repeated placeholder text."), "Uncatalogued guidance for repeated placeholder text.");
    assert.equal(r.localizer.translate("Add an unrecognized custom widget"), "Add an unrecognized custom widget");
  });

  if (failures.length) throw new Error("翻译运行时回归失败：" + failures.map(item => item.name + "（" + item.error + "）").join("；"));
  return { passed, failures };
}

module.exports = { runLocalizationRuntimeTests };
