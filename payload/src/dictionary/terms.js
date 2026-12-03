  var I18N_TERMS = {
    "api": "API", "apis": "API",
    "collection": "集合", "collections": "集合",
    "environment": "环境", "environments": "环境",
    "workspace": "工作区", "workspaces": "工作区",
    "monitor": "监视器", "monitors": "监视器",
    "mock": "模拟服务器", "mocks": "模拟服务器",
    "mock server": "模拟服务器", "mock servers": "模拟服务器",
    "flow": "Flow", "flows": "Flow",
    "spec": "规范", "specs": "规范",
    "specification": "规范", "specifications": "规范",
    "request": "请求", "requests": "请求",
    "response": "响应", "responses": "响应",
    "folder": "文件夹", "folders": "文件夹",
    "example": "示例", "examples": "示例",
    "documentation": "文档", "docs": "文档", "doc": "文档",
    "package": "包", "packages": "包",
    "dataset": "数据集", "datasets": "数据集",
    "data file": "数据文件", "data files": "数据文件",
    "webhook": "Webhook", "webhooks": "Webhook",
    "runner": "运行器", "runners": "运行器",
    "namespace": "命名空间", "namespaces": "命名空间",
    "team": "团队", "teams": "团队",
    "organization": "组织", "organizations": "组织",
    "squad": "小队", "squads": "小队",
    "group": "组", "groups": "组",
    "user": "用户", "users": "用户",
    "member": "成员", "members": "成员",
    "partner": "合作伙伴", "partners": "合作伙伴",
    "guest": "访客", "guests": "访客",
    "secret": "密钥", "secrets": "密钥",
    "variable": "变量", "variables": "变量",
    "tag": "标签", "tags": "标签",
    "branch": "分支", "branches": "分支",
    "fork": "复刻", "forks": "复刻",
    "pull request": "拉取请求", "pull requests": "拉取请求",
    "comment": "评论", "comments": "评论",
    "script": "脚本", "scripts": "脚本",
    "test": "测试", "tests": "测试",
    "toolset": "工具集", "toolsets": "工具集",
    "tool": "工具", "tools": "工具",
    "agent": "Agent", "agents": "Agent",
    "integration": "集成", "integrations": "集成",
    "domain": "域名", "domains": "域名",
    "api key": "API 密钥", "api keys": "API 密钥",
    "sdk": "SDK", "sdks": "SDK",
    "report": "报告", "reports": "报告",
    "alert": "告警", "alerts": "告警",
    "scenario": "场景", "scenarios": "场景",
    "simulation": "模拟", "simulations": "模拟",
    "session": "会话", "sessions": "会话",
    "task": "任务", "tasks": "任务",
    "widget": "小组件", "widgets": "小组件",
    "element": "元素", "elements": "元素",
    "service account": "服务账号", "service accounts": "服务账号",
    "admin": "管理员", "super admin": "超级管理员",
    "editor": "编辑者", "viewer": "查看者", "developer": "开发者", "manager": "管理者",
    "owner": "所有者", "contributor": "贡献者", "reviewer": "评审人",
    "internal": "内部", "public": "公开", "private": "私有", "personal": "个人",
    "enabled": "已启用", "disabled": "已禁用",
    "active": "活跃", "inactive": "不活跃",
    "success": "成功", "failed": "失败", "error": "错误", "warning": "警告"
  };

  // 列名、视图名属于用户数据，只把官方 names_and_more 尾巴换成中文。
  function zhMoreNames(list) {
    return String(list).replace(/ and (\d+(?:,\d{3})*) more$/, " 及另外 $1 个");
  }

  // 12.34.3 内联导入错误提示的 ICU select 格式名；品牌与格式名保留英文。
  function zhImportFormat(format) {
    return { "a Postman collection": "Postman 集合", "an OpenAPI spec": "OpenAPI 规范", "a Swagger spec": "Swagger 规范" }[format];
  }

  // 12.34.4 本地模式“无法更新路径”的原因片段只在该句中拼接出现，按官方枚举整句映射，不单独入 EXACT。
  function zhPathFixReason(reason) {
    return {
      "no rename was found in git history.": "未在 git 历史中找到重命名记录。",
      "no rename was found in git history. It may have been deleted.": "未在 git 历史中找到重命名记录，它可能已被删除。",
      "its files were moved to more than one place.": "它的文件被移动到了多个位置。",
      "another entry has identical contents, so it is unclear which one was moved.": "另一个条目内容完全相同，无法确定移动的是哪一个。",
      "its new location is already listed in resources.yaml.": "它的新位置已列在 resources.yaml 中。",
      "its new location could not be read.": "无法读取它的新位置。",
      "it was moved outside the workspace.": "它被移到了工作区之外。",
      "it was renamed too many times to follow.": "它的重命名次数过多，无法追踪。",
      "its renames lead back to an earlier name.": "它的重命名又回到了之前的名称。",
      "searching git history took too long.": "搜索 git 历史耗时过长。",
      "git history is too large to search.": "git 历史过大，无法搜索。",
      "git history could not be read.": "无法读取 git 历史。",
      "uncommitted changes could not be read.": "无法读取未提交的更改。",
      "this path has not been committed yet. Commit it and run the fix again.": "此路径尚未提交。请提交后再次运行修复。",
      "the workspace is not in a git repository, so there is no history to search.": "工作区不在 git 仓库中，没有可搜索的历史。",
      "git history could not say where it went.": "无法从 git 历史中确定它的去向。"
    }[normalize(reason)];
  }

  function i18nTerm(value) {
    if (value === undefined || value === null) {
      return "";
    }
    var raw = normalize(value);
    if (!raw) {
      return "";
    }
    if (/[一-鿿]/.test(raw)) {
      return raw;
    }
    var key = raw.toLowerCase().replace(/[.。:：]+$/, "");
    if (Object.prototype.hasOwnProperty.call(I18N_TERMS, key)) {
      return I18N_TERMS[key];
    }
    var translated = normalize(translate(raw));
    return translated && translated !== raw && /[一-鿿]/.test(translated) ? translated : "";
  }
