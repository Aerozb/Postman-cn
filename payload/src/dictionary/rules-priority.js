  var RULES = [
    // 复制链接的名称兜底不应吞下后续的英文用途说明。未知整句留给原界面。
    [/^Copy link to (?:this )?[a-z][a-z -]{0,60} (?:for|with|from|and|to) [a-z][a-z -]{0,60}$/, function (text) { return text; }],
    /* === 12.28.6 ICU 单复数一致性修补（勿手改）=== */
    [/^([\d][\d,.]*)\s+Errors?$/, "$1 个错误"],
    [/^\+([\d][\d,.]*)\s+Args?$/, "+$1 个参数"],
    [/^([\d][\d,.]*)\s+rows?$/, "$1 行"],
    /* === 12.28.6 收尾批插值规则（勿手改）=== */
    [/^\((\d[\d,.]*) ms\)$/, "（$1 毫秒）"],
    [/^The ([A-Za-z][A-Za-z .\u2019'-]{0,40}?) will be moved to$/, function(){var a=arguments;var t1=i18nTerm(a[1]); if(!t1){return a[0];}return "该"+t1+"将被移动到";}],
    [/^Showing the first (.+?) rows$/, "仅显示前 $1 行"],
    [/^This view returns more rows than can be saved at once \((.+?) maximum\)\. Narrow the query and try again\.$/, "此视图返回的行数超过一次可保存的上限（最多 $1 行）。请缩小查询范围后重试。"],
    [/^(\d[\d,.]*) member\(s\) couldn't run locally \(no local source\): (.+)$/, "$1 位成员无法在本地运行（没有本地源）：$2"],
    [/^Showing (.+?) of (.+?) rows$/, "显示 $2 行中的 $1 行"],
    [/^(\d{1,2}(?::\d{2})?\s*(?:[AaPp][Mm])?): (\d[\d,.]*) credits consumed$/, "$1：已消耗 $2 个额度"],
    // 12.27.7 集合使用情况：官方 ICU 单复数展开后的完整标签。
    [/^Used as Fork \((\d+(?:,\d{3})*)\)$/, "作为派生使用（$1）"],
    [/^(\d+(?:,\d{3})*) uses?$/, "使用了 $1 次"],
    // 12.27.6 官方 i18n：导入文件、规范生成与关联请求。只保留实际插值，文件名和格式不翻译。
    [/^Selected file is over (\d+(?:\.\d+)?) MB\. Import it from the sidebar and select it above instead\.$/, "所选文件超过 $1 MB。请从侧边栏导入，然后在上方选择。"],
    [/^Selected file type cannot be imported\. Supported: ([.A-Za-z0-9_+-]+(?:,\s*[.A-Za-z0-9_+-]+)*)\.$/, "暂不支持导入所选文件类型。支持的格式：$1。"],
    [/^Checking ([^<>/\\\r\n]{1,230}\.[A-Za-z0-9_-]{1,24})…$/, "正在检查 $1…"],
    [/^Generating a collection from ([^<>\r\n]{1,160})$/, "正在从 $1 生成集合"],
    [/^(?:OVERRIDES|Overrides) \((\d+(?:,\d{3})*)\)$/, "覆盖项（$1）"],
    [/^LINKED \((\d+(?:,\d{3})*)\)$/, "关联项（$1）"],
    [/^This request has (\d+(?:,\d{3})*) linked requests?:$/, "此请求有 $1 个关联请求："],
    // 同一实际资源中的完整状态句：状态和实体均限定枚举，不扩大名称兜底。
    [/^Status: (healthy|unhealthy|paused)$/, function (text, status) {
      return "状态：" + { healthy: "健康", unhealthy: "不健康", paused: "已暂停" }[status];
    }],
    [/^This (monitor|schedule) is (paused|healthy|unhealthy)\.$/, function (text, kind, status) {
      return "此" + { monitor: "监视器", schedule: "计划" }[kind] + "的状态为" + { healthy: "健康", unhealthy: "不健康", paused: "已暂停" }[status] + "。";
    }],
    [/^Service is (up|down)\.$/, function (text, status) {
      return status === "up" ? "服务运行正常。" : "服务暂不可用。";
    }],
    [/^Service status is unknown\.$/, "服务状态未知。"],
    [/^Failed Percent: (\d+(?:\.\d+)?)%$/, "失败比例：$1%"],
    [/^Response Time: (\d+(?:\.\d+)?) seconds$/, "响应时间：$1 秒"],
    [/^Response Time: --$/, "响应时间：--"],
    [/^Run on data from ([^<>\r\n]{1,160})$/, "使用 $1 中的数据运行"],
    [/^(\d+(?:,\d{3})*) failed tests?, (\d+(?:,\d{3})*) errors?, across (\d+(?:,\d{3})*) (regions?|runners?), (\d+(?:,\d{3})*) total requests?$/, function (text, failed, errors, count, kind, requests) {
      return failed + " 个测试失败，" + errors + " 个错误，覆盖 " + count + " 个" + (/^region/.test(kind) ? "区域" : "运行器") + "，共 " + requests + " 个请求";
    }],
    [/^(\d+(?:,\d{3})*) failed tests?, (\d+(?:,\d{3})*) errors?, (\d+(?:,\d{3})*) total requests?$/, "$1 个测试失败，$2 个错误，共 $3 个请求"],
    // 12.27.0 新增云端模块校验：模块列表保留原样，动作仅接受推送/保存两种。
    [/^These modules can['’]t load in the cloud: (.+?)\. Use pm\.require\(\) for third-party libraries, remove blocked built-ins \(like fs\), then (push|save) again\.$/, function (text, modules, action) {
      return "以下模块不支持在云端加载：" + modules + "。请用 pm.require() 引入第三方库，并移除受限的内置模块（如 fs），然后重新" + (action === "push" ? "推送" : "保存") + "。";
    }],
    // ICU # 会按英文区域格式加入千位逗号，兼容批量删除弹窗中的实体计数。
    [/^(\d+(?:,\d{3})*)\s+(Folders?|Requests?|Examples?)$/i, function (text, count, kind) {
      return count + " 个" + { folder: "文件夹", request: "请求", example: "示例" }[kind.toLowerCase().replace(/s$/, "")];
    }],
  ];
