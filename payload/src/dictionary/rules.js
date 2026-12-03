  RULES = RULES.concat([


    // 团队名后缀：设置菜单里「团队成员 属于 <团队名> team」由三个相邻 span 拼出，
    // 前两段已翻，只剩这一段带团队名。团队名限定成 Postman 自动生成的
    // 全小写连字符 slug（如 speeding-water-181381），这样 "Sales team"、
    // "The whole team"、"Postman team" 这类英文短语不会被误命中变成半截。
    // 用户改过名、带空格或大写的团队名不匹配，宁可漏翻也不半截（同规则 1/14）。
    [/^([a-z0-9]+(?:-[a-z0-9]+)+) team$/, "$1 团队"],

    // 成员列表里的"当前用户"标记：保留用户名原样，只翻译 (you) 部分
    [/^(.+?)\s+\(you\)$/i, function (_match, who) { return who + "（你）"; }],
    // 分享权限提示中的 entity 会在运行时插值，不能把 {entity} 当作字面量键。
    [/^Only this\s+(.+?)\s+will be shared\.$/i, function (_match, entity) {
      var key = normalize(entity).toLowerCase();
      var map = {
        "api": "API",
        "collection": "集合",
        "environment": "环境",
        "folder": "文件夹",
        "flow": "Flow",
        "mock": "模拟服务器",
        "mock server": "模拟服务器",
        "monitor": "监视器",
        "request": "请求",
        "spec": "规范",
        "specification": "规范",
        "workspace": "工作区"
      };
      var translated = map[key] || normalize(translate(entity));
      return translated && translated !== normalize(entity)
        ? "只会共享此" + translated + "。"
        : "只会共享此项内容。";
    }],
    [/^Requested access\s*\(\s*(\d+)\s*\)$/i, "已申请的访问权限（$1）"],
    // pm.state 删除确认文案由多个 React children 拼接；按最终可见文本整体翻译。
    [/^This will permanently delete\s+(.+?)\s+from pm\.state\. This cannot be undone\.$/i, function (_match, key) {
      return "这将从 pm.state 中永久删除 " + normalize(key) + "。此操作无法撤销。";
    }],
    [/^This will permanently delete all keys in\s+(.+?)\s+and can[’']t be undone\.$/i, function (_match, scope) {
      return "这将永久删除 " + normalize(scope) + " 中的所有键，且此操作无法撤销。";
    }],
    [/^This will permanently delete\s+(.+?), including all its logs and data, and can[’']t be undone\.$/i, function (_match, target) {
      return "这将永久删除 " + normalize(target) + "，包括其所有日志和数据，且此操作无法撤销。";
    }],
    [/^Are you sure you want to delete\s+(\d+)\s+collections?\?$/i, "确定要删除 $1 个集合吗？"],
    [/^Are you sure you want to delete\s+(\d+)\s+requests?\?$/i, "确定要删除 $1 个请求吗？"],
    [/^Are you sure you want to delete\s+(\d+)\s+environments?\?$/i, "确定要删除 $1 个环境吗？"],
    [/^Are you sure you want to delete\s+(\d+)\s+folders?\?$/i, "确定要删除 $1 个文件夹吗？"],
    [/^Are you sure you want to delete\s+(\d+)\s+items?\?$/i, "确定要删除 $1 个项目吗？"],
    [/^Hi there(?:!|!\s*👋)?(?:\s+.*)?$/i, function (_match) {
      return normalize(_match).length <= 12 ? "你好！" : "你好！👋 告诉我你正在处理什么，我会帮助你开始使用 Postman。我可以协助创建请求、调试调用、生成测试等。";
    }],
    [/^Hi there!\s*👋\s*Tell me what you're working on and I'll help you get started with Postman\.\s*I can help create.*$/i, "你好！👋 告诉我你正在处理什么，我会帮助你开始使用 Postman。我可以协助创建请求、调试调用、生成测试等。"],
    [/^(.+?),\s+how would you like to use Postman today\?$/i, "$1，你今天想如何使用 Postman？"],
    [/^Import from\s+(.+)$/i, "从 $1 导入"],
    [/^We're reading\s+(\d+)\s+files?\.\.\.$/i, "正在读取 $1 个文件..."],
    [/^Selected files are not valid\s+(.+?)\s+files\. Try again with valid files\.$/i, "所选文件不是有效的 $1 文件。请使用有效文件重试。"],
    [/^(?:Performance Test Runner|性能 Test 运行器)\s*-\s*(.+)$/i, function (_match, workspace) {
      return "性能测试运行器 - " + translate(workspace);
    }],
    [/^(.+?)\s*\|\s*Private API Network$/i, function (_match, workspace) {
      return normalize(workspace) + " | 私有 API 网络";
    }],
    [/^(\d+)\s+workspaces?\s+selected$/i, "已选择 $1 个工作区"],
    [/^Time\s+(.+?)\s+joined Postman$/i, "$1 加入 Postman 的时间"],
    [/^(\d+(?:\.\d+)?)k\s+views$/i, "$1k 次查看"],
    [/^[·]\s*(?:Updated on|更新于)\s+(.+)$/i, function (_match, updatedAt) {
      return "· 更新于 " + translate(updatedAt);
    }],
    [/^Created on\s+(.+?)(?:\s+[·]\s+Updated on\s+(.+))?$/i, function (_match, createdAt, updatedAt) {
      return "创建于 " + translate(createdAt) + (updatedAt ? " · 更新于 " + translate(updatedAt) : "");
    }],
    [/^创建时间\s+(.+?)\s+[·]\s+Updated on\s+(.+)$/i, function (_match, createdAt, updatedAt) {
      return "创建于 " + translate(createdAt) + " · 更新于 " + translate(updatedAt);
    }],
    [/^Created by\s+(.+?)\s+on\s+(.+?)(?:\s+[·]\s+Updated on\s+(.+))?$/i, function (_match, creator, createdAt, updatedAt) {
      return "由 " + creator + " 创建于 " + translate(createdAt) + (updatedAt ? " · 更新于 " + translate(updatedAt) : "");
    }],
    [/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2}),\s+(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)\s*\((\d+)\s+mins?\)$/i, function (_match, month, day, year, hour, minute, second, meridiem, minutes) {
      return year + "年" + SHORT_MONTHS[month.toLowerCase()] + "月" + Number(day) + "日 " + (meridiem.toUpperCase() === "AM" ? "上午" : "下午") + Number(hour) + ":" + minute + (second ? ":" + second : "") + "（" + minutes + " 分钟）";
    }],
    [/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2}),\s+(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i, function (_match, month, day, year, hour, minute, second, meridiem) {
      return year + "年" + SHORT_MONTHS[month.toLowerCase()] + "月" + Number(day) + "日 " + (meridiem.toUpperCase() === "AM" ? "上午" : "下午") + Number(hour) + ":" + minute + (second ? ":" + second : "");
    }],
    [/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2}),\s+(\d{4})\s+at\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i, function (_match, month, day, year, hour, minute, second, meridiem) {
      return year + "年" + SHORT_MONTHS[month.toLowerCase()] + "月" + Number(day) + "日 " + (meridiem.toUpperCase() === "AM" ? "上午" : "下午") + Number(hour) + ":" + minute + (second ? ":" + second : "");
    }],
    [/^(?:Last updated|最后更新)\s*[:：]\s*(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{4}),\s+(\d{1,2}):(\d{2})\s*[•·]\s*(\d+)\s+(minutes?|mins?|hours?|hrs?|days?)\s+ago$/i, function (_match, day, month, year, hour, minute, amount, unit) {
      var unitZh = /^(?:minute|min)/i.test(unit) ? "分钟" : (/^(?:hour|hr)/i.test(unit) ? "小时" : "天");
      return "最后更新：" + year + "年" + SHORT_MONTHS[month.toLowerCase()] + "月" + Number(day) + "日 " + hour + ":" + minute + " · " + amount + " " + unitZh + "前";
    }],
    [/^(\d+)\s+mins?\s+left$/i, "$1 分钟后结束"],
    [/^(\d+)\s+minutes?\s+left$/i, "$1 分钟后结束"],
    [/^(\d+)\s+secs?\s+left$/i, "$1 秒后结束"],
    [/^(\d+)\s+seconds?\s+left$/i, "$1 秒后结束"],
    [/^\((\d+)\s+mins?\)$/i, "（$1 分钟）"],
    [/^(\d+)\s+mins?$/i, "$1 分钟"],
    [/^(\d+(?:\.\d+)?)\s*req\/s$/i, "$1 请求/秒"],
    [/^Elapsed time:\s*(\d+)\s+seconds?$/i, "已用时间：$1 秒"],
    [/^Elapsed time:\s*(\d+)\s+minutes?$/i, "已用时间：$1 分钟"],
    [/^option\s+(.+?),?\s+selected\.?$/i, function (_match, option) {
      return "选项 " + normalize(translate(option)) + " 已选中。";
    }],
    [/^Download\s+(.+?)\s+SDK$/i, function (_match, language) {
      return "下载 " + language + " SDK";
    }],
    [/^Welcome to the (.+?) CLI documentation\. This guide will help you get started with installing and using the (.+?) CLI\.$/i, function (_match, name1, name2) {
      return "欢迎阅读 " + name1 + " CLI 文档。本指南将帮助你开始安装并使用 " + name2 + " CLI。";
    }],
    [/^(?:Search|搜索)\s+(?:for\s+)?(.+?)\s+on\s+(?:the\s+)?(?:Public API Network|公开 API 网络)$/i, function (_match, scope) {
      return "在公开 API 网络中搜索" + translatePublicApiNetworkSearchScope(scope);
    }],
    [/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{4}),\s+(\d{1,2}):(\d{2})\s*(AM|PM)$/i, function (_match, day, month, year, hour, minute, meridiem) {
      return year + "年" + SHORT_MONTHS[month.toLowerCase()] + "月" + Number(day) + "日 " + (meridiem.toUpperCase() === "AM" ? "上午" : "下午") + hour + ":" + minute;
    }],
    [/^(\d{1,2}):(\d{2})\s*(AM|PM),\s*(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})$/i, function (_match, hour, minute, meridiem, month, day, year) {
      return year + "年" + MONTHS[month.toLowerCase()] + "月" + Number(day) + "日 " + (meridiem.toUpperCase() === "AM" ? "上午" : "下午") + hour + ":" + minute;
    }],
    [/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})\s+at\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i, function (_match, month, day, year, hour, minute, second, meridiem) {
      return year + "年" + MONTHS[month.toLowerCase()] + "月" + Number(day) + "日 " + (meridiem.toUpperCase() === "AM" ? "上午" : "下午") + hour + ":" + minute + (second ? ":" + second : "");
    }],
    [/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})$/i, function (_match, month, day) {
      return MONTHS[month.toLowerCase()] + "月" + Number(day) + "日";
    }],
    [/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2})$/i, function (_match, month, day) {
      return SHORT_MONTHS[month.toLowerCase()] + "月" + Number(day) + "日";
    }],
    [/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})$/i, function (_match, month, day, year) {
      return year + "年" + MONTHS[month.toLowerCase()] + "月" + Number(day) + "日";
    }],
    [/^Last checked on (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2}),\s+(\d{4})\s+at\s+(\d{1,2}):(\d{2})\s*(AM|PM)\.$/i, function (_match, month, day, year, hour, minute, meridiem) {
      return "上次检查时间：" + year + "年" + SHORT_MONTHS[month.toLowerCase()] + "月" + Number(day) + "日 " + (meridiem.toUpperCase() === "AM" ? "上午" : "下午") + hour + ":" + minute + "。";
    }],
    [/^Last checked on (January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})\s+at\s+(\d{1,2}):(\d{2})\s*(AM|PM)\.$/i, function (_match, month, day, year, hour, minute, meridiem) {
      return "上次检查时间：" + year + "年" + MONTHS[month.toLowerCase()] + "月" + Number(day) + "日 " + (meridiem.toUpperCase() === "AM" ? "上午" : "下午") + hour + ":" + minute + "。";
    }],
    [/^Usage Trends Over Time \((Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s*-\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{4})\)$/i, function (_match, startMonth, endMonth, year) {
      return "使用趋势（" + year + "年" + SHORT_MONTHS[startMonth.toLowerCase()] + "月至" + SHORT_MONTHS[endMonth.toLowerCase()] + "月）";
    }],
    [/^Postman v([\d.]+) is the latest version\.$/i, "Postman v$1 已是最新版本。"],
    [/^Your Enterprise Trial ends in (\d+) days?$/i, "你的企业试用还有 $1 天结束"],
    [/^ends in (\d+) days?$/i, "还有 $1 天结束"],
    [/^Your team grew to (\d+) teammates?$/i, "你的团队已增长到 $1 位队友"],
    [/^Your team grew to (\d+)$/i, "你的团队已增长到 $1"],
    [/^(\d+)\s+teammates?$/i, "$1 位队友"],
    [/^(?:Team Members|团队成员)\s+(?:are part of|属于)\s+(.+?)\s+(?:team|团队)$/i, "团队成员属于 $1 团队"],
    [/^Enterprise Trial ending in (\d+) days?$/i, "企业试用还有 $1 天结束"],
    [/^Enterprise Trial Guide(?:\s*-\s*(.+))?$/i, function (_match, workspace) {
      return workspace ? "企业试用指南 - " + normalize(translate(workspace)) : "企业试用指南";
    }],
    [/^Keep shared workspaces, collaboration, and access for your (\d+) teammates?$/i, "为你的 $1 位队友保留共享工作区、协作和访问权限"],
    [/^Team Members are part of (.+?) team$/i, "团队成员属于 $1 团队"],
    [/^(.+?) team logo$/i, "$1 团队标志"],
    [/^(.+?) profile picture$/i, "$1 的头像"],
    [/^(.+?) \(You\)$/i, "$1（你）"],
    [/^Private Network \((\d+)\)$/i, "私有网络 ($1)"],
    [/^Add workspaces? to the Private API Network$/i, "将工作区添加到私有 API 网络"],
    [/^添加 workspaces? to the Private API Network$/i, "将工作区添加到私有 API 网络"],
    [/^添加 workspaces? to the 私有 API 网络$/i, "将工作区添加到私有 API 网络"],
    [/^Welcome to the Private API\s+Network$/i, "欢迎使用私有 API 网络"],
    [/^Make workspaces? easily discoverable for your team by adding them to the network\.$/i, "将工作区添加到网络，让你的团队可以轻松发现它们。"],
    [/^Request workspaces? from where you build$/i, "从构建位置请求工作区"],
    [/^Request 工作区 from where you build$/i, "从构建位置请求工作区"],
    [/^Add workspaces? directly from where you create and manage them\.$/i, "直接从创建和管理工作区的位置添加工作区。"],
    [/^添加 workspaces? directly from where you create and manage them\.$/i, "直接从创建和管理工作区的位置添加工作区。"],
    [/^Get quick approvals from designated managers$/i, "从指定管理员快速获得审批"],
    [/^Add comments and let Team Managers and Network Managers help review and curate workspaces? with intent\.$/i, "添加评论，让团队管理员和网络管理员帮助审核并有目的地整理工作区。"],
    [/^添加 comments and let Team Managers and Network Managers help review and curate workspaces? with intent\.$/i, "添加评论，让团队管理员和网络管理员帮助审核并有目的地整理工作区。"],
    [/^添加 comments and let Team Managers and Network Managers help review and curate 工作区 with intent\.$/i, "添加评论，让团队管理员和网络管理员帮助审核并有目的地整理工作区。"],
    [/^Added workspaces?$/i, "已添加的工作区"],
    [/^Choose how to run your collection$/i, "选择如何运行你的集合"],
    [/^Choose how to run your performance test$/i, "选择如何运行性能测试"],
    [/^In the app$/i, "在应用中"],
    [/^Via the CLI$/i, "通过 CLI"],
    [/^Select from computer$/i, "从电脑选择"],
    [/^Files uploaded to this workspace$/i, "已上传到此工作区的文件"],
    [/^No files uploaded yet\. Upload files to this workspace to share and reuse test data\.$/i, "尚未上传文件。上传文件到此工作区即可共享并复用测试数据。"],
    [/^Runs triggered for this collection via Collection Runner and Postman CLI\.$/i, "此集合通过集合运行器和 Postman CLI 触发运行。"],
    [/^Runs triggered for this collection via 集合运行器 and Postman CLI\.$/i, "此集合通过集合运行器和 Postman CLI 触发运行。"],
    [/^Runs triggered for this collection via$/i, "此集合通过"],
    [/^and Postman CLI\.$/i, "和 Postman CLI 触发运行。"],
    [/^Your collection has not been run yet$/i, "你的集合还没有运行过"],
    [/^No performance runs for this collection$/i, "此集合暂无性能运行"],
    [/^No scheduled runs for this collection$/i, "此集合暂无计划运行"],
    [/^No 计划运行 for this collection$/i, "此集合暂无计划运行"],
    [/^Loading runs$/i, "正在加载运行记录"],
    [/^Periodic runs scheduled on the Postman Cloud\.$/i, "在 Postman 云端计划的定时运行。"],
    [/^Upcoming run$/i, "即将运行"],
    [/^Simulate real-world traffic from your local machine and observe the performance of your APIs\.$/i, "从本地计算机模拟真实流量，并观察你的 API 性能。"],
    [/^You can schedule runs for this collection to periodically run it at a certain time or frequency on the Postman Cloud\.$/i, "你可以为此集合计划运行，使其按指定时间或频率在 Postman 云端定期运行。"],
    [/^Performance test runs for this collection\.$/i, "此集合的性能测试运行。"],
    [/^性能 test runs for this collection\.$/i, "此集合的性能测试运行。"],
    [/^Result$/i, "结果"],
    [/^Total requests$/i, "请求总数"],
    [/^Requests\/s$/i, "请求数/秒"],
    [/^Resp\. time \(Avg ms\)$/i, "响应时间（平均毫秒）"],
    [/^createdBy$/i, "创建者"],
    [/^Run options$/i, "运行选项"],
    [/^Run 性能 Test$/i, "运行性能测试"],
    [/^Run performance Test$/i, "运行性能测试"],
    [/^Share all$/i, "全部分享"],
    [/^Reset all$/i, "全部重置"],
    [/^Show as column$/i, "显示为列"],
    [/^Shared Value$/i, "共享值"],
    [/^Mark all as sensitive$/i, "全部标记为敏感"],
    [/^Mark as sensitive$/i, "标记为敏感"],
    [/^Unshare$/i, "取消共享"],
    [/^Unsharing this value may break workflows that depend on it\.$/i, "取消共享此值可能会影响依赖它的工作流。"],
    [/^Completed$/i, "已完成"],
    [/^Aborted$/i, "已中止"],
    [/^SDKS$/i, "SDK"],
    [/^SDKs$/i, "SDK"],
    [/^Create Fork$/i, "创建派生"],
    [/^创建 Fork$/i, "创建派生"],
    [/^This authorization method will be used for every request in this collection\. You can override this by specifying one in the request\.$/i, "此授权方式将用于此集合中的每个请求。你可以在请求中指定其他授权方式来覆盖它。"],
    [/^This collection does not use any authorization\.$/i, "此集合不使用任何授权。"],
    [/^This collection 不使用任何授权\.$/i, "此集合不使用任何授权。"],
    [/^Use JavaScript to write tests, visualize responses, and more\.$/i, "使用 JavaScript 编写测试、可视化响应等。"],
    [/^You need to be online to access all features in this workspace\.$/i, "你需要联网才能访问此工作区的所有功能。"],
    [/^aether-table-Table Body$/i, "表格正文"],
    [/^scheduled-collection-runs-table-Table Body$/i, "定时运行表格正文"],
    [/^performance-runs-runs-table-Table Body$/i, "性能运行表格正文"],
    [/^No variables defined in this collection\.$/i, "此集合中未定义变量。"],
    [/^No variables defined in this environment\.$/i, "此环境中未定义变量。"],
    [/^This variable is overwritten by a duplicated key$/i, "此变量被重复键覆盖"],
    [/^Share value with teammates and use it with monitors and (?:scheduled runs|计划运行)\.$/i, "与队友共享该值，并在监视器和计划运行中使用。"],
    [/^Search Variables$/i, "搜索变量"],
    [/^Write description$/i, "填写描述"],
    [/^Use JavaScript to configure requests dynamically\.$/i, "使用 JavaScript 动态配置请求。"],
    [/^Folder is empty$/i, "文件夹为空"],
    [/^(?:Add|添加)\s+(?:a\s+)?(?:request|请求),?\s+(?:a\s+)?(?:folder|文件夹),?\s+or drag items here to group them together\.$/i, "添加请求或文件夹，或将项目拖到此处进行分组。"],
    [/^Add a request$/i, "添加请求"],
    [/^Add a folder$/i, "添加文件夹"],
    [/^设置 vault$/i, "设置保险库"],
    [/^vault$/i, "保险库"],
    [/^There are no forks$/i, "暂无派生"],
    [/^All forks created from this collection will appear here\. (?:Learn more|了解更多)[:：]?$/i, "从此集合创建的所有派生都会显示在这里。了解更多："],
    [/^forks$/i, "派生"],
    [/^Source collection$/i, "源集合"],
    [/^Source (?:environment|环境)$/i, "源环境"],
    [/^Fork (?:environment|环境)$/i, "派生环境"],
    [/^Forking creates a copy of the collection and enables you to perform changes without affecting the original\. (?:Learn more|了解更多)[:：]?$/i, "派生会创建集合副本，让你在不影响原集合的情况下进行更改。了解更多："],
    [/^Forking creates a copy of the (?:environment|环境) and enables you to perform changes without affecting the original\.?(?:\s+(?:Learn more|了解更多)[:：]?)?$/i, "派生会创建环境副本，让你在不影响原环境的情况下进行更改。了解更多："],
    [/^Fork label$/i, "派生标签"],
    [/^Specify a label to distinguish this fork from the original collection\.$/i, "指定一个标签，用于区分此派生和原集合。"],
    [/^Specify a label to distinguish this fork from the original (?:environment|环境)\.$/i, "指定一个标签，用于区分此派生和原环境。"],
    [/^The fork will be created in the selected workspace\.$/i, "派生将在所选工作区中创建。"],
    [/^(.{1,80})['’]s fork$/i, function (_match, owner) {
      return normalize(owner) + " 的派生";
    }],
    [/^(?:Environment|环境) to fork$/i, "要派生的环境"],
    [/^\(optional\)$/i, "（可选）"],
    [/^Selected environments will be forked and pinned for this collection\.$/i, "所选环境将被派生并固定到此集合。"],
    [/^(?:Select environments|选择环境s)$/i, "选择环境"],
    [/^Auto-pull changes$/i, "自动拉取更改"],
    [/^Auto-pull changes from source collection$/i, "从源集合自动拉取更改"],
    [/^Watch source collection to get notified of updates$/i, "关注源集合以接收更新通知"],
    [/^Watch forked collection to get notified of updates$/i, "关注派生集合以接收更新通知"],
    [/^You['’]ll be notified about changes made to the original collection\.$/i, "原集合发生更改时你会收到通知。"],
    [/^press Space or Enter to open$/i, "按空格键或 Enter 打开"],
    [/^Fork Collection$/i, "派生集合"],
    [/^Fork Environment$/i, "派生环境"],
    [/^No watchers$/i, "暂无关注者"],
    [/^People who watch this collection will show up here\.$/i, "关注此集合的人员会显示在这里。"],
    [/^Pull requests$/i, "拉取请求"],
    [/^pull requests$/i, "拉取请求"],
    [/^There are no pull requests$/i, "暂无拉取请求"],
    [/^Once a pull request is created for this collection, you will be able to manage it from here\. (?:Learn more|了解更多)[:：]?$/i, "为此集合创建拉取请求后，你就可以在这里管理它。了解更多："],
    [/^Ask questions or provide feedback\. Use @mention to notify people\.$/i, "提问或提供反馈。使用 @ 提及来通知他人。"],
    [/^Filter comments$/i, "筛选评论"],
    [/^Reload Changelog$/i, "重新加载变更日志"],
    [/^Collapse changelog for (.+)$/i, function (_match, dateText) {
      return "折叠 " + normalize(dateText) + " 的变更日志";
    }],
    [/^Nested changelog entries$/i, "嵌套变更日志条目"],
    [/^查看 user information \((\d+) users?\)$/i, function (_match, count) {
      return "查看用户信息（" + count + " 位用户）";
    }],
    [/^(\d+)\s+changes?\s+made:\s*(.*)$/i, function (_match, count, details) {
      var text = normalize(details)
        .replace(/\brequest\b/ig, "请求")
        .replace(/\bcollection\b/ig, "集合");
      return count + " 项变更：" + text;
    }],
    [/^Branded, customizable developer docs$/i, "品牌化、可自定义的开发者文档"],
    [/^Write guides in markdown \(docs-as-code\)$/i, "用 Markdown 编写指南（文档即代码）"],
    [/^Consumable by AI agents$/i, "可供 AI 代理使用"],
    [/^Fern is a Postman company\.$/i, "Fern 是 Postman 旗下公司。"],
    [/^(\d+)\s+results?\s+available\.?\s*Use Up and Down to choose options, press Enter to select the currently focused option, press Escape to exit the menu, press Tab to select the option and exit the menu\.$/i, function (_match, count) {
      return "有 " + count + " 个结果。使用上下方向键选择选项，按 Enter 选择当前聚焦的选项，按 Escape 退出菜单，按 Tab 选择该选项并退出菜单。";
    }],
    [/^(.+?),\s*press Space or Enter to open$/i, function (_match, label) {
      return normalize(label) + "，按空格键或 Enter 打开";
    }],
    [/^option\s*(.*?),?\s*selected\.?\s*(\d+)\s+results?\s+available\.?\s*Use Up and Down to choose options, press Enter to select the currently focused option, press Escape to exit the menu, press Tab to select the option and exit the menu\.$/i, function (_match, option, count) {
      var selected = normalize(option);
      return (selected ? "选项 " + selected + " 已选中。" : "选项已选中。") + "有 " + count + " 个结果。使用上下方向键选择选项，按 Enter 选择当前聚焦的选项，按 Escape 退出菜单，按 Tab 选择该选项并退出菜单。";
    }],
    [/^User\s+(.+)$/i, "用户 $1"],
    [/^(.+)\s+\(You\)$/i, "$1（你）"],
    [/^Everyone in\s+(.+)$/i, "$1 中的所有成员"],
    [/^(?:View|查看)\s+profile\s+for\s+(.+)$/i, "查看 $1 的个人资料"],
    [/^Star workspace\s+(.+)$/i, "收藏工作区 $1"],
    [/^(.+?)\s+-\s+Run results$/i, function (_match, name) {
      return normalize(translate(name)) + " - 运行结果";
    }],
    [/^Ran today at\s+(.+)$/i, function (_match, time) {
      return "今天运行于 " + normalize(translate(time));
    }],
    [/^Ran yesterday at\s+(.+)$/i, function (_match, time) {
      return "昨天运行于 " + normalize(translate(time));
    }],
    [/^今天运行于\s+(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM))$/i, function (_match, time) {
      return "今天运行于 " + normalize(translate(time));
    }],
    [/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i, function (_match, hour, minute, second, meridiem) {
      return (meridiem.toUpperCase() === "AM" ? "上午 " : "下午 ") + hour + ":" + minute + (second ? ":" + second : "");
    }],
    [/^Ran yesterday at\s+(.+)$/i, "昨天运行于 $1"],
    [/^Ran on\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})$/i, function (_match, month, day, year) {
      var months = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
      var normalizedMonth = month.charAt(0).toUpperCase() + month.slice(1).toLowerCase();
      return "运行于 " + year + "年" + months[normalizedMonth] + "月" + Number(day) + "日";
    }],
    [/^Ran on\s+(.+)$/i, function (_match, dateText) {
      var translated = normalize(translate(dateText));
      return translated !== normalize(dateText) ? "运行于 " + translated : _match;
    }],
    [/^查看\s+all runs$/i, "查看所有运行"],
    [/^Iteration\s+(\d+)$/i, "迭代 $1"],
    [/^Empty\s+(?:request|请求)\s+URL$/i, "空请求 URL"],
    [/^No tests found$/i, "未找到测试"],
    [/^(\d+)\s+requests?$/i, "$1 个请求"],
    [/^(\d+)\s+collections?$/i, "$1 个集合"],
    [/^(\d+)\s+environments?$/i, "$1 个环境"],
    [/^(\d+)\s+examples?$/i, "$1 个示例"],
    [/^(\d+)\s+folders?$/i, "$1 个文件夹"],
    [/^(\d+)\s+items?$/i, "$1 个项目"],
    [/^(\d+)\s+results?$/i, "$1 个结果"],
    [/^Properties\s+\((\d+)\)$/i, "属性（$1）"],
    [/^属性\s+\((\d+)\)$/i, "属性（$1）"],
    [/^(\d+)\s+comments?$/i, "$1 条评论"],
    [/^(\d+)\s+hidden$/i, "$1 个隐藏"],
    [/^(\d+)\s+variables?$/i, "$1 个变量"],
    [/^(\d+)\s+headers?$/i, "$1 个请求头"],
    [/^(\d+)\s+cookies?$/i, "$1 个 Cookie"],
    [/^(\d+)\s+tests?$/i, "$1 个测试"],
    [/^(\d+)\s+users?$/i, "$1 个用户"],
    [/^(\d+)\s+members?$/i, "$1 个成员"],
    [/^(\d+)\s+contributors?$/i, "$1 位贡献者"],
    [/^(\d+)\s+teams?$/i, "$1 个团队"],
    [/^Team\s+\((\d+)\)$/i, "团队 ($1)"],
    [/^View\s+(\d+)\s+members?$/i, "查看 $1 位成员"],
    [/^查看\s+(\d+)\s+members?$/i, "查看 $1 位成员"],
    [/^View\s+(\d+)\s+members?\s+→$/i, "查看 $1 位成员 →"],
    [/^查看\s+(\d+)\s+members?\s+→$/i, "查看 $1 位成员 →"],
    [/^收藏工作区\s+Team Workspace$/i, "收藏工作区团队工作区"],
    [/^View\s+team$/i, "查看团队"],
    [/^查看\s+team$/i, "查看团队"],
    [/^Invite people to "(.+)" team$/i, "邀请成员加入“$1”团队"],
    [/^Selected:\s*(\d+)$/i, "已选择：$1"],
    [/^(.+)\s+·\s+Internal\s+(.+)\s+RECENTLY VIEWED$/i, "$1 · 内部 $2 最近查看"],
    [/^(.+)\s+·\s+内部\s+(.+)\s+RECENTLY VIEWED$/i, "$1 · 内部 $2 最近查看"],
    [/^(\d+)\s+workspaces?$/i, "$1 个工作区"],
    [/^(\d+)\s+views?$/i, "$1 次浏览"],
    [/^(\d+)\s+APIs?$/i, "$1 个 API"],
    [/^(\d+)\s+forks?$/i, "$1 个派生"],
    [/^(\d+)\s+monitors?$/i, "$1 个监视器"],
    [/^(\d+)\s+mock servers?$/i, "$1 个模拟服务器"],
    [/^(\d+)\s+more tabs?$/i, "另外 $1 个标签页"],
    [/^Delete\s+"(.+)"\?$/i, "删除“$1”？"],
    [/^just now$/i, "刚刚"],
    [/^an?\s+few\s+seconds?\s+ago$/i, "几秒前"],
    [/^an?\s+(second|minute|hour|day|week|month|year)\s+ago$/i, function (_match, unit) {
      var map = { second: "1 秒前", minute: "1 分钟前", hour: "1 小时前", day: "1 天前", week: "1 周前", month: "1 个月前", year: "1 年前" };
      return map[unit.toLowerCase()] || _match;
    }],
    [/^(\d+)\s+seconds?\s+ago$/i, "$1 秒前"],
    [/^(\d+)\s+minutes?\s+ago$/i, "$1 分钟前"],
    [/^(\d+)\s+hours?\s+ago$/i, "$1 小时前"],
    [/^(\d+)\s+days?\s+ago$/i, "$1 天前"],
    [/^(\d+)\s+weeks?\s+ago$/i, "$1 周前"],
    [/^(\d+)\s+months?\s+ago$/i, "$1 个月前"],
    [/^(\d+)\s+years?\s+ago$/i, "$1 年前"],
    // 紧凑写法的相对时间（活动流、通知列表里用的是 "49m ago"、"3h ago" 这种）
    [/^(\d+)s\s+ago$/, "$1 秒前"],
    [/^(\d+)m\s+ago$/, "$1 分钟前"],
    [/^(\d+)h\s+ago$/, "$1 小时前"],
    [/^(\d+)d\s+ago$/, "$1 天前"],
    [/^(\d+)w\s+ago$/, "$1 周前"],
    [/^(\d+)mo\s+ago$/, "$1 个月前"],
    [/^(\d+)y\s+ago$/, "$1 年前"],
    // 同样的紧凑写法也会单独出现在时间轴刻度上（不带 ago）
    [/^(\d+)mo$/, "$1 个月"],
    [/^Current version:\s*v?([\d.]+)\s*(?:→|->)\s*New version:\s*v?([\d.]+)$/i, "当前版本：v$1 → 新版本：v$2"],
    [/^Current version:\s*v?([\d.]+)$/i, "当前版本：v$1"],
    [/^New version:\s*v?([\d.]+)$/i, "新版本：v$1"],
    [/^\.?\s*(\d+)\s+items? hidden due to space constraints$/i, "因空间不足隐藏了 $1 项"],
    [/^New notifications \((\d+)\)$/i, "新通知（$1）"],
    [/^Successfully updated to version ([\d.]+)$/i, "已成功更新到版本 $1"],
    [/^(\d+) entities modified\s*,\s*(\d+) entities added,\s*(\d+) entities removed,\s*(\d+) entities moved\.$/i,
      "修改 $1 个实体，新增 $2 个，删除 $3 个，移动 $4 个。"],
    [/^in\s+(\d+)\s+seconds?$/i, "$1 秒后"],
    [/^in\s+(\d+)\s+minutes?$/i, "$1 分钟后"],
    [/^in\s+(\d+)\s+hours?$/i, "$1 小时后"],
    [/^in\s+(\d+)\s+days?$/i, "$1 天后"],
    [/^Page\s+(\d+)\s+of\s+(\d+)$/i, "第 $1 页，共 $2 页"],
    [/^(\d+)\s+results?\s+available\.Use Up and Down to choose options, press Enter to select the currently focused option, press Escape to exit the menu, press Tab to select the option and exit the menu\.$/i, "$1 个结果可用。按上下方向键选择选项，按 Enter 选择当前聚焦的选项，按 Escape 退出菜单，按 Tab 选择选项并退出菜单。"],
    [/^Showing\s+(\d+)\s+of\s+(\d+)$/i, "显示 $1 / $2"],
    [/^Status:\s*(.+)$/i, function (_match, status) {
      var translated = normalize(translate(status));
      return translated !== normalize(status) ? "状态：" + translated : _match;
    }],
    [/^Time:\s*(.+)$/i, "耗时：$1"],
    [/^Size:\s*(.+)$/i, "大小：$1"],
    [/^(\d+)\s+VUs$/i, "$1 个虚拟用户"],
    [/^(\d+)\s+mins$/i, "$1 分钟"],
    [/^Collaborate on files used in (?:requests|请求s) by sharing your working directory\.?(?:\s+(?:Learn how|了解如何))?$/i, "通过共享工作目录协作处理请求中使用的文件。"],
    [/^Expand connection configuration$/i, "展开连接配置"],
    [/^You can take this action when you['’]re back online\.$/i, "恢复在线后即可执行此操作。"],
    [/^You do not have permission to add items\.?$/i, "你没有添加项目的权限。"],
    [/^You cannot create (?:a|an)\s+(.+?)\s+when you['’]re offline\.$/i, function (_match, item) {
      var map = {
        "collection": "集合",
        "environment": "环境",
        "flow": "流程",
        "monitor": "监视器",
        "insights project": "洞察项目",
        "webhook": "网络钩子"
      };
      var key = normalize(item).toLowerCase();
      return "离线时无法创建" + (map[key] || normalize(translate(item))) + "。";
    }],
    [/^You need to be online to create (?:a|an)\s+(.+?)\.$/i, function (_match, item) {
      var map = {
        "collection": "集合",
        "environment": "环境",
        "flow": "流程",
        "monitor": "监视器",
        "insights project": "洞察项目",
        "webhook": "网络钩子"
      };
      var key = normalize(item).toLowerCase();
      return "你需要联网才能创建" + (map[key] || normalize(translate(item))) + "。";
    }],
    [/^You cannot generate (?:a|an)?\s*(.+?)\s+when you['’]re offline\.$/i, function (_match, item) {
      var key = normalize(item).toLowerCase();
      var map = { "sdk": "SDK" };
      return "离线时无法生成" + (map[key] || normalize(translate(item))) + "。";
    }],
    [/^option\s+(.+),\s*selected\.Auth Type is focused\s*,\s*press Down to open the menu,?$/i, function (_match, option) {
      return "选项 " + normalize(translate(option)) + "，已选中。授权类型已聚焦，按向下键打开菜单。";
    }],
    [/^(\d+)\s+virtual users run for\s+(\d+)\s+minutes?, each executing all requests sequentially\.$/i, "$1 个虚拟用户运行 $2 分钟，每个虚拟用户都会按顺序执行所有请求。"],
    [/^(\d+)\s+virtual users run for\s+(\d+)\s+mins?, each executing all requests sequentially\.$/i, "$1 个虚拟用户运行 $2 分钟，每个虚拟用户都会按顺序执行所有请求。"],
    [/^Port\s*:\s*(.+)$/i, "端口：$1"],
    [/^has\s+(?:unsaved changes|未保存的更改)\s+which will be lost if you choose to close it\. Save these changes to avoid losing your work\.$/i, "有未保存的更改。如果选择关闭，这些更改将会丢失。保存这些更改可避免丢失你的工作。"],
    [/^有未保存的更改\s+如果选择关闭，这些更改将会丢失。\s+保存这些更改\s+to avoid losing your work\.?$/i, "有未保存的更改。如果选择关闭，这些更改将会丢失。保存这些更改可避免丢失你的工作。"],
    [/^This tab\s+(.+?)\s+has\s+(?:unsaved changes|未保存的更改)\s+which will be lost if you choose to close it\. Save these changes to avoid losing your work\.$/i, function (_match, tabName) {
      return "此标签页“" + normalize(translate(tabName)) + "”有未保存的更改。如果选择关闭，这些更改将会丢失。保存这些更改可避免丢失你的工作。";
    }],
    [/^This tab\s+(.+?)\s+有未保存的更改\s+如果选择关闭，这些更改将会丢失。\s+保存这些更改\s+to avoid losing your work\.?$/i, function (_match, tabName) {
      return "此标签页“" + normalize(translate(tabName)) + "”有未保存的更改。如果选择关闭，这些更改将会丢失。保存这些更改可避免丢失你的工作。";
    }],
    [/^This tab\s+(.+?)\s+有未保存的更改\s+如果选择关闭，这些更改将会丢失。\s+保存这些更改可避免丢失你的工作。?$/i, function (_match, tabName) {
      return "此标签页“" + normalize(translate(tabName)) + "”有未保存的更改。如果选择关闭，这些更改将会丢失。保存这些更改可避免丢失你的工作。";
    }],
    [/^This tab has\s+(?:unsaved changes|未保存的更改)\s+which will be lost if you choose to close it\. Save these changes to avoid losing your work\.$/i, "此标签页有未保存的更改。如果选择关闭，这些更改将会丢失。保存这些更改可避免丢失你的工作。"],
    [/^Always discard\s+(?:unsaved changes|未保存的更改)\s+when closing a tab$/i, "关闭标签页时始终放弃未保存的更改"],
    [/^You'll no longer be prompted to save changes when closing a tab\. You can change this anytime from your Settings\.$/i, "关闭标签页时将不再提示你保存更改。你可以随时在设置中更改此选项。"],
    [/^You’ll no longer be prompted to save changes when closing a tab\. You can change this anytime from your Settings\.$/i, "关闭标签页时将不再提示你保存更改。你可以随时在设置中更改此选项。"],
    [/^(\d+)\s+tab has unsaved changes\. Your changes will be lost if you force close this tab\. Are you sure you want to force close\?$/i, "$1 个标签页有未保存的更改。如果强制关闭此标签页，你的更改将会丢失。确定要强制关闭吗？"],
    [/^(\d+)\s+tabs have unsaved changes\. Your changes will be lost if you force close these tabs\. Are you sure you want to force close\?$/i, "$1 个标签页有未保存的更改。如果强制关闭这些标签页，你的更改将会丢失。确定要强制关闭吗？"],
    [/^(\d+)\s+tab has unsaved changes\. Your changes will be lost if you force close this tab\. 确定吗 you want to force close\?$/i, "$1 个标签页有未保存的更改。如果强制关闭此标签页，你的更改将会丢失。确定要强制关闭吗？"],
    [/^(\d+)\s+tabs have unsaved changes\. Your changes will be lost if you force close these tabs\. 确定吗 you want to force close\?$/i, "$1 个标签页有未保存的更改。如果强制关闭这些标签页，你的更改将会丢失。确定要强制关闭吗？"],
    [/^(\d+)\s+tab has 未保存的更改\. 你的更改将会丢失 if you 强制关闭 this tab\. 确定吗 you want to 强制关闭\?$/i, "$1 个标签页有未保存的更改。如果强制关闭此标签页，你的更改将会丢失。确定要强制关闭吗？"],
    [/^(\d+)\s+tabs have 未保存的更改\. 你的更改将会丢失 if you 强制关闭 these tabs\. 确定吗 you want to 强制关闭\?$/i, "$1 个标签页有未保存的更改。如果强制关闭这些标签页，你的更改将会丢失。确定要强制关闭吗？"],
    [/^(\d+)\s+tab has unsaved changes\.$/i, "$1 个标签页有未保存的更改。"],
    [/^(\d+)\s+tabs have unsaved changes\.$/i, "$1 个标签页有未保存的更改。"],
    [/^You're on Postman v(.+)$/i, "当前使用 Postman v$1"],
    [/^You’re on Postman v(.+)$/i, "当前使用 Postman v$1"],
    [/^Postman v(.+) is the latest version\.$/i, "Postman v$1 已是最新版本。"],
    [/^Create Monitor(?:\s*-\s*(.+))?$/i, function (_match, workspace) {
      return workspace ? "创建监视器 - " + workspace : "创建监视器";
    }],
    [/^Create Mock Server(?:\s*-\s*(.+))?$/i, function (_match, workspace) {
      return workspace ? "创建模拟服务器 - " + workspace : "创建模拟服务器";
    }],
    [/^Create mock server(?:\s*-\s*(.+))?$/i, function (_match, workspace) {
      return workspace ? "创建模拟服务器 - " + workspace : "创建模拟服务器";
    }],
    [/^Field cannot be empty$/i, "字段不能为空"],
    [/^Timeout for (?:requests|请求s|请求) in milliseconds\. Setting this to 0 will disable the timeout\.$/i, "请求超时时间，单位为毫秒。设置为 0 将禁用超时。"],
    [/^Save (?:request|请求) to share$/i, "保存请求以分享"],
    [/^Before sharing this (?:request|请求), you need to save it to a collection\.$/i, "分享此请求前，需要先将它保存到集合。"],
    [/^Verify server certificate when connecting over a secure connection\.$/i, "通过安全连接连接时验证服务器证书。"],
    [/^(?:Choose client version that should be used|Client version that will be used) for connecting with the server\.$/i, "连接服务器时将使用的客户端版本。"],
    [/^(?:Set the server path that should be used|Server path that will be used) during the handshake (?:request|请求)\.$/i, "设置握手请求期间使用的服务器路径。"],
    [/^Set how long the handshake (?:request|请求) should wait before timing out in milliseconds\. To never time out, set to 0\.$/i, "设置握手请求超时前等待的时间，单位为毫秒。若永不超时，请设置为 0。"],
    [/^Maximum reconnection attempts when the connection closes abruptly\.$/i, "连接意外关闭时允许的最大重连次数。"],
    [/^Interval between each reconnection attempt in milliseconds\.$/i, "每次重连尝试之间的间隔，单位为毫秒。"],
    [/^No variables used yet\. (?:Learn more about|了解更多[:：]?)\s*variables\.$/i, "尚未使用变量。了解更多变量信息。"],
    [/^每行代表一条记录\s+键和值用\s*:\s*分隔\s+(?:Prepend|前置)\s*\/\/\s*to any row you want to add but\s+(?:keep disabled|保持禁用)$/i, "每行代表一条记录。键和值用 : 分隔。在要保留但暂不启用的行前加 //。"],
    [/^Welcome to the (.+?) SDK documentation\. This guide will help you get started with integrating and using the (.+?) SDK in your project\.$/i, function (_match, name1, name2) {
      return "欢迎阅读 " + name1 + " SDK 文档。本指南将帮助你开始在项目中集成并使用 " + name2 + " SDK。";
    }],
    [/^SDK version:\s*(.*)$/i, function (_match, version) {
      return "SDK 版本：" + (version ? " " + normalize(version) : "");
    }],
    [/^This SDK is compatible with the following versions:\s*(.*)$/i, function (_match, versions) {
      return "此 SDK 兼容以下版本：" + (versions ? " " + normalize(versions) : "");
    }],
    [/^To get started with the SDK, we recommend installing using\s*(.*)$/i, function (_match, tool) {
      return "要开始使用此 SDK，建议使用" + (tool ? " " + normalize(tool) : "");
    }],
    [/^If you are using Python 3, you can use\s*(.*)$/i, function (_match, tool) {
      return "如果使用 Python 3，也可以使用" + (tool ? " " + normalize(tool) : "");
    }],
    [/^You can set a custom timeout for the SDK['’]s HTTP (?:requests?|请求) as follows:$/i, "可以按如下方式为 SDK 的 HTTP 请求设置自定义超时时间："],
    [/^The SDK includes an Async Client for making asynchronous API (?:requests?|请求)\. This is useful for applications that need non-blocking operations, like web servers or apps with a graphical user interface\.$/i, "此 SDK 包含用于发起异步 API 请求的异步客户端。它适用于需要非阻塞操作的应用，例如 Web 服务器或带图形界面的应用。"],
    [/^If you use Maven, place the following within the\s*(.*)$/i, function (_match, target) {
      return "如果使用 Maven，请将以下内容放在" + (target ? " " + normalize(target) : "");
    }],
    [/^If you use Gradle, paste the next line inside the\s*(.*)$/i, function (_match, target) {
      return "如果使用 Gradle，请将下一行粘贴到" + (target ? " " + normalize(target) : "");
    }],
    [/^If you use JAR files, package the SDK by running the following command:$/i, "如果使用 JAR 文件，请运行以下命令打包 SDK："],
    [/^Then, add the JAR file to your project['’]s classpath\.$/i, "然后，将 JAR 文件添加到项目的 classpath 中。"],
    [/^Redirecting\.\.\.(?:\s*-\s*(.+))?$/i, function (_match, workspace) {
      return workspace ? "正在重定向... - " + normalize(translate(workspace)) : "正在重定向...";
    }],
    [/^Globals(?:\s*-\s*(.+))?$/i, function (_match, workspace) {
      return workspace ? "全局变量 - " + normalize(translate(workspace)) : "全局变量";
    }],
    [/^Local Vault(?:\s*-\s*(.+))?$/i, function (_match, workspace) {
      return workspace ? "本地保险库 - " + normalize(translate(workspace)) : "本地保险库";
    }],
    [/^Welcome to Insights(?:\s*-\s*(.+))?$/i, function (_match, workspace) {
      return workspace ? "欢迎使用洞察 - " + workspace : "欢迎使用洞察";
    }],
    [/^Select row (\d+)$/i, "选择第 $1 行"],
    [/^(\d+(?:\.\d+)?)% complete$/i, "已完成 $1%"],
    [/^Saved\s+(.+)$/i, function (_match, rest) {
      var t = normalize(translate(rest));
      return isFullyLocalizedRemainder(rest, t) ? "已保存 " + t : _match;
    }],
    [/^Delete\s+(.+)$/i, function (_match, rest) {
      var t = normalize(translate(rest));
      return isFullyLocalizedRemainder(rest, t) ? "删除 " + t : _match;
    }],
    [/^Remove\s+(.+)$/i, function (_match, rest) {
      var t = normalize(translate(rest));
      return isFullyLocalizedRemainder(rest, t) ? "移除 " + t : _match;
    }],
    [/^Rename\s+(.+)$/i, function (_match, rest) {
      var t = normalize(translate(rest));
      return isFullyLocalizedRemainder(rest, t) ? "重命名 " + t : _match;
    }],
    [/^Create\s+(.+)$/i, function (_match, rest) {
      var t = normalize(translate(rest));
      return isFullyLocalizedRemainder(rest, t) ? "创建 " + t : _match;
    }],
    [/^Add\s+(.+)$/i, function (_match, rest) {
      var t = normalize(translate(rest));
      return isFullyLocalizedRemainder(rest, t) ? "添加 " + t : _match;
    }],
    [/^Open\s+(.+)$/i, function (_match, rest) {
      var t = normalize(translate(rest));
      return isFullyLocalizedRemainder(rest, t) ? "打开 " + t : _match;
    }],
    [/^Copy\s+(.+)$/i, function (_match, rest) {
      var t = normalize(translate(rest));
      return isFullyLocalizedRemainder(rest, t) ? "复制 " + t : _match;
    }],
    [/^View\s+(.+)$/i, function (_match, rest) {
      var t = normalize(translate(rest));
      return isFullyLocalizedRemainder(rest, t) ? "查看 " + t : _match;
    }],
    [/^(\d+)\s+results?\s+available\.?$/i, "$1 个结果可用。"],
    [/^option\s+(.+?)\s+selected\.?$/i, function (_match, option) {
      var translated = normalize(translate(option));
      return isFullyLocalizedRemainder(option, translated) ? "选项 " + translated + " 已选中。" : _match;
    }],
    [/^Explore\s+(GraphQL|WebSocket|Socket\.IO)\s+with\s+Postman\s+的回显服务$/i, function (_match, protocol) {
      return "使用 Postman 探索 " + protocol + " 的回显服务";
    }],
    [/^Currently using an unsecured connection\s*Enable TLS to invoke the method over a secured connection\.?$/i, "当前使用非安全连接。启用 TLS 后通过安全连接调用方法。"],
    [/^Enable TLS\s+Currently using an unsecured connection\s+Enable TLS to invoke the method over a secured connection\.\s+Configure additional CA and client certificates$/i, "启用 TLS。当前使用非安全连接。启用 TLS 后通过安全连接调用方法。配置其他 CA 和客户端证书。"],
    [/^选择集合\s+to generate an MCP server\.?$/i, "选择集合以生成 MCP 服务器。"],
    [/^添加\s+JWT\s+token\s+to$/i, "将 JWT 令牌添加到"],
    [/^查看\s+response fields with default values\. Turning this OFF will omit such fields from the response\.?$/i, "查看包含默认值的响应字段。关闭后，响应中将省略这些字段。"],
    [/^作为基本认证请求头发送\s+Send client credentials in body$/i, "作为基本认证请求头发送 在正文中发送客户端凭据"],
    [/^公开\s+(\d+)\s+查看\s+MCP Catalog$/i, "公开 $1 查看 MCP 目录"],
    [/^Your MCPs\s*(\d+)$/i, "你的 MCP $1"],
    [/^Your MCPs\s*(\d+)\s+Generate Server$/i, "你的 MCP $1 生成服务器"]
  ]);
