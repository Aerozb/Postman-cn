# 脚本目录

统一使用仓库根目录 `postman-zh.bat`，内部脚本不是另一套用户入口。源码按职责归档，公共 CDP 与离线词典读取位于 `lib/`。

## 菜单与 CLI

无参数显示中文 TUI，默认回车安装；选中任务只执行一次，末尾由 `Stop-WithCode` 等用户手动回车关闭。CLI `postman-zh.bat <命令>` 直接返回退出码，不等待、不倒计时。

| 序号 | 菜单操作 | 命令 |
|---:|---|---|
| 1 | 安装汉化 | `install -CleanOldVersions` |
| 2 | 验证汉化状态 | `verify` |
| 3 | 还原英文原版 | `restore` |
| 4 | 启动 Postman | `start` |
| 5 | 关闭 Postman | `stop` |
| 6 | 自动更新开关 | `updates [on/off]` |
| 7 | 修复浏览器链接 | `fix-browser` |
| 8 | 发布（维护者） | `publish` |
| 9 | 查看项目数据 | `stats` |
| d | 下载官方最新版 | `download` |
| h | 完整帮助 | `help` |
| 0 / q | 退出 | — |

`test`、`build`、`zh-updates`、`merge` 和 `compare` 是 CLI 专用命令，不增加菜单项。`merge` 只在补词条后并入 `_generated/trans-*.json`，`compare` 用于复核翻译改动，均属于维护流程。

所有涉及 Postman 目录的命令（`install`/`restore`/`start`/`verify`/`publish`）共用同一套探测：先看运行中的 Postman 进程，再依次扫 `%LOCALAPPDATA%\Postman`、`%LOCALAPPDATA%\Programs\Postman`、当前目录、本仓库及其上三层、桌面、下载目录；每个搜索根除了自身的 `app-*`，还会下降一层进入名字含 `postman` 的子目录（例如仓库与绿色版并列放在桌面时的 `Desktop\Postman\app-x.y.z`），命中多个版本取最高版本。`publish` 另有 `-PostmanRoot` 可显式指定安装根。

菜单选 1/3/4（`install`/`restore`/`start`）时若上述探测都没找到（例如整个 Postman 被移动到别处），菜单会提示把 Postman 目录拖进来再回车——既接受含 `Postman.exe` 的版本目录，也接受含 `app-*` 子目录的安装根目录（自动挑最高版本），直接回车则返回菜单不做改动。拖入成功的目录会记到 `%APPDATA%/Postman/postman-zh-postman-dir.json`（无 BOM），下次自动探测仍失败时直接复用，免去重复拖拽；该目录再次移动或删除后自动失效并重新提示，拖入新目录即覆盖记忆。CLI 下仍用 `-PostmanDir` 显式指定，且始终优先于记忆。探测与解析逻辑集中在 `lib/查找Postman.ps1`。

`verify` 需要运行中的 Postman/CDP。先执行 `start`；它会重启已运行实例，以确保随机调试端口生效。`test` 和 `merge` 不要求应用启动。

旧的 `collect`、`static-scan`、`probe`、`scan`、`audit` 及审计子菜单已移除，裸命令按未知命令返回 `2`。日常维护以当前官方 i18n 和用户截图反馈为主，不再后台收集漏翻或自动遍历界面。

## 下载官方最新版

已有 Windows x64 Postman 时，无需启动软件检查更新，菜单 **d** 或以下命令直接使用官方接口：

```powershell
.\postman-zh.bat download                         # 查询、下载、校验并准备最新版目录
.\postman-zh.bat download -CheckOnly              # 只查询版本，不下载或写文件
.\postman-zh.bat download -Install                # 下载后按当前词典汉化、启动并验证
.\postman-zh.bat download -Install -CleanOldVersions
.\postman-zh.bat download -PostmanDir C:\Path\To\Postman --details
```

| 参数 | 作用 |
|---|---|
| `-CheckOnly` | 只检查官方版本，与 `-Install` 互斥 |
| `-Install` | 下载准备完成后复用现有安装器；带运行验证及失败回滚 |
| `-PostmanDir <path>` | 已有版本目录或安装根目录，默认选已发现的最高版本 |
| `-CleanOldVersions` | 须与 `-Install` 同用，安装验证成功才清理旧版 |
| `-KeepUpdates` | 须与 `-Install` 同用，保留现有“不装官方更新守卫”语义 |
| `--details` / `-Details` | 展示递增版本链及产物路径 |

查询会沿官方递增链直到 HTTP 204/空正文，再从 Squirrel feed 选择同版本的 x64 full nupkg。下载校验大小、SHA1、ZIP 路径、nuspec、EXE 版本/架构/官方签名及 asar 版本；仅校验通过后准备 `app-<版本>` 并原子更新 `packages/RELEASES`。不使用网页 EXE 链接猜包名。同版本的有效下载和现有汉化可复用；冲突目录原样保留并报错，半包和本次暂存文件在失败时清理。

单独 `download` 不停止或启动应用、不注入汉化、不清理旧版，不更改两个更新偏好；`-Install` 才进入原有安装闭环。它是显式调用的下载操作，不是后台自动更新。首次安装仍从官网完成，以提供安装根目录的启动器和 `Update.exe`；当前仅支持 12.x，跨主版本需先核对兼容性。网络使用现有显式代理设置，缺失时可沿用已启用的 Windows 静态 HTTPS 代理，不改系统设置。

## 安装与进程

| 参数 | 作用 |
|---|---|
| `-PostmanDir <path>` | 指定包含 Postman.exe 和 resources 的版本目录，默认自动发现 |
| `-UserDataDir <path>` | 仅 `start`：指定独立 Postman 数据目录及其调试端口文件，默认位置不变 |
| `-KeepUpdates` | 不注入官方自动更新守卫 |
| `-NoVerify` | 跳过安装后的验证 |
| `-CleanOldVersions` | 成功后清理同一安装根目录的旧 app-*、旧 nupkg，并精简 RELEASES |
| `-NoRestart` | 安装后不启动，因此跳过运行时验证 |

菜单安装默认清理旧版本，CLI 普通 `install` 保留旧版本，显式加开关才清理。当前版本、英文备份、用户数据和偏好保留；安装失败跳过清理。

维护者执行版本升级时必须使用 `install -CleanOldVersions`（或 `download -Install -CleanOldVersions`），新版运行验证成功后清除旧目录和旧安装包；发布收尾还须核对只剩最新版本，并删除旧版提示验收的临时程序与隔离数据，见 [旧版本清理验收](../docs/升级与发布.md#6-旧版本清理验收)。这项升级收尾要求不改变普通 CLI 安装的参数语义。

`install -KeepUpdates` 刻意不装官方更新守卫，之后独立验证也使用 `verify -KeepUpdates`；普通 `verify` 默认要求守卫存在。

启动、停止和安装共用 `internal/进程工具.ps1`：完全停止后再启动，轮询新的端口文件及页面就绪，替代固定等待。`start -NoWait` 跳过就绪等待，`-TimeoutSec` 控制等待上限。

`-CleanOldVersions` 仅在本轮启动及运行验证成功后清理；`-NoRestart` 或 `-NoVerify` 会跳过清理。选中旧版本而安装根内存在更高版本时停止清理。目录、安装包与 RELEASES 按精确版本比较，未知条目保持原样。

旧版回归可用 `start -PostmanDir <旧版目录> -UserDataDir <临时目录>`，透传 Postman 的 `--user-data-path` 并从该目录读取 `DevToolsActivePort`，避免旧版打开日常数据。汉化偏好仍位于 `%APPDATA%/Postman`；完整隔离时，在测试命令进程内设置临时 `APPDATA`/`LOCALAPPDATA`，并令 `UserDataDir` 为该临时 `APPDATA/Postman`。不更改用户级或系统级环境变量；只调整 `APPDATA` 不等于已隔离 Electron 的数据目录。

## 离线回归

`test` 自动从 `payload/src/manifest.json` 组装源码；干净检出无需先生成文件。产物为 `payload/zh-localize.js`、`zh-native-menu.js`、`zh-update-guard.js`、`zh-external-url.js` 及 `zh-build.json`，不入 Git。构建不依赖 npm，语法校验全部通过后才原子替换产物，内容不变则不重写。

需要单独构建时用 `postman-zh.bat build`；`build --check` 不写文件，只检查已有产物，缺失或过期返回非零。`install` 在停止 Postman 前自动构建，失败即停止安装。`verify` 和发布直接从源码计算期望摘要并核对包内实际文件及补丁，不信任旁边遗留的解包目录。

```powershell
.\postman-zh.bat test
.\postman-zh.bat test --details
```

按顺序执行 Node 回归、PowerShell 入口/进程回归、官方下载回归和发布预检回归；任一阶段失败即返回非零。默认中文摘要，details 显示分组耗时和失败诊断。测试不连接真实 Postman/GitHub，不操作真实进程或偏好；下载的 ZIP/原子写入用例仅使用独立临时目录。

覆盖：JS/PowerShell 语法、文档链接、skill 元数据一致性、AGENTS 大小、最终词典计数/合并、固定翻译语料、数据保护与重试调度、CDP 生命周期/会话/预算、诊断脱敏与截断、版本检查、跨帧注入、命令出口、进程就绪与验证前的菜单汉化就绪轮询。存储回归确认翻译器不再读写历史漏翻记录。

`runtime/翻译回归样例.js` 同时供离线测试和 `verify` 的浏览器探针使用。实机验证仍需检查实际注入、界面布局和真实动态内容，不能由离线桩替代。

## 按需对比译文

```powershell
.\postman-zh.bat compare
.\postman-zh.bat compare --baseline HEAD~1 --corpus ..\_generated\expanded-inputs.json --report translation-comparison.json
```

通过共享沙箱分别运行 Git 基线（默认 `HEAD`）与当前工作区的真实 `translate()`，逐条比较两版最终 EXACT 键的并集、固定回归原文以及可选语料。旧提交读取单文件，新提交按该提交的清单在内存中组装源码。只读本地 Git，无网络、无需 Postman，不检出旧文件或改词典；报告经公共脱敏工具写到同级 `_generated`，默认只输出中文摘要。

| 参数 | 作用 |
|---|---|
| `--baseline <引用>` | 本地可解析的 Git 提交、分支或标签，默认 `HEAD` |
| `--corpus <JSON路径>` | 已展开的原文字符串数组；相对路径以仓库根目录为准，支持 UTF-8 BOM |
| `--report <文件名>` | `_generated` 下的报告文件名，默认 `translation-comparison.json` |
| `--details` | 显示脱敏后的前后译文及基线提交 SHA |

语料格式为 `["完整原文", "含 DemoName 的展开句子"]`，不接受官方嵌套 i18n 对象或译文映射；需要先按当前官方资源展开插值。工具不依赖任何历史 `_generated` 脚本。报告列出所有变化，并标记丢失中文、新增中文与新增疑似半译；后者复用当前运行时的半译判据，技术名称仍须人工复核。输出长于 600 字符时报告标记为部分结果，不宣称完整复核。

对比成功返回 `0`（有差异也不自动判错），执行失败返回 `1`，参数格式错误返回 `2`。它用于审查变化，不代替 `test`、本轮新取材或实机验证；当前分支已提交的改动须显式选择改动前的基线。

## 更新开关与项目数据

| 命令 | 含义 | 默认 |
|---|---|---|
| `updates [on/off]` | Postman 官方升级；偏好 `postman-zh-updates.json` | 关闭 |
| `zh-updates [on/off/check]` | 汉化包 Release 检查；偏好 `postman-zh-version-check.json` | 开启 |

偏好位于 `%APPDATA%/Postman`，与页面开关独立同步。汉化检查只提示、不下载或安装；立即/手动/小时检查、限额退避和状态含义见 [更新守卫](../docs/更新守卫.md)。

`stats` 通过 gh CLI 查询项目数据。Star/Fork/Release 下载量公开，流量和克隆数据需要仓库 push 权限，GitHub 仅保留最近 14 天。默认压缩显示，`--full` 展开明细；部分数据获取失败只跳过相应部分。重建同标签 Release 会重置旧资产的下载计数。

## 发布预检（PowerShell）

```powershell
.\postman-zh.bat publish -CheckOnly  # 真实账号/仓库/网络预检，无发布写操作
.\postman-zh.bat publish -TestOnly   # 仅内存桩回归，无网络和凭据读取
```

预检区分登录失效、权限、限额和网络故障。网络/5xx 只读查询最多尝试 3 次，限额和写操作不自动重试。仅在无显式代理环境变量时继承 Windows 静态 HTTP(S) 代理；已有环境变量及 NO_PROXY 优先，只作用于当前进程。PAC/SOCKS 场景通过适用的显式环境配置处理。

完整发布会提交、推送和上传，`-SkipRelease` 也不是只读模式。自动提交与推送要求当前在 `main`；其他分支需先合并，或用 `-SkipPush` 发布已上传的提交。删除旧 Release 前会向目标 GitHub 仓库确认当前提交存在。执行前核对工作区及产物，详见 [升级与发布](../docs/升级与发布.md)。

绿色版压缩包内的根目录固定叫 `Postman`（不带版本号），解压即得干净的 `Postman\` 文件夹，进去直接运行 `Postman.exe`；下载资产文件名仍保留版本号（`Postman-cn-<版本>-win64.zip`）。

仓库与 Postman 安装目录不在标准嵌套布局（`<安装根>\postman-zh-workspace\Postman-cn`）时，用 `-PostmanRoot <安装根>` 显式指定含 `Postman.exe`、`Update.exe`、`app-*` 的安装根目录；只传绝对路径的 `-AppDir <版本目录>` 也会自动反推其上级作为安装根。

同标签 Release 默认重建：同一个 Postman 版本多次补词条后重发是常态，`publish` 遇到已存在的标签会删除旧 Release 及其资产再重建，旧资产的下载计数随之重置。需要保住线上现有 Release 时传 `-NoReplaceRelease`，脚本遇到同标签即停止并保留原资产。该默认只作用于 Release；git 推送仍是普通 push，覆盖远端历史依旧要显式 `-Force`。删除前仍会询问一次，`-Yes` 跳过询问。

## 实现分工

| 文件 / 目录 | 职责 |
|---|---|
| `统一入口.ps1` | 菜单、参数分发、唯一结果与退出收尾 |
| `运行回归.js` | Node 回归总入口 |
| `lib/CDP客户端.js` | WebSocket 生命周期、会话、事件、超时与预算 |
| `lib/汉化沙箱.js` | 只读执行内存 payload，提供真实翻译和最终词典 |
| `lib/构建汉化.js` | 清单组装、测试内存钩子、确定性产物和构建摘要 |
| `lib/安装产物.js` | 从实际 asar 读取摘要、校验文件和主进程补丁 |
| `lib/系统代理.ps1`、`更新偏好.ps1` | 下载/发布代理解析、CLI 偏好原子保存 |
| `lib/诊断输出.js` | 定点诊断的路径约束、脱敏、报告与截图写入 |
| `lib/ASAR元数据.ps1` | 下载与发布共用的只读 asar 包元数据解析 |
| `lib/官方下载.ps1`、`internal/下载最新版.ps1` | 官方版本链、完整包下载校验及安装衔接 |
| `internal/安装汉化.ps1` | 原版校验、注入、打包、替换、回滚 |
| `internal/进程工具.ps1` | 停止、后台启动、端口/页面就绪 |
| `internal/启动程序.ps1`、`关闭程序.ps1` | 共用进程能力的命令封装 |
| `internal/修复浏览器链接.ps1` | 显式修复系统 URL 处理器引号 |
| `data/` | 合并译文、统计最终词条、离线对比真实译文 |
| `runtime/` | 共享翻译样例和离线回归 |
| `验证汉化.js` | 已安装实例的翻译、DOM、菜单与补丁验证 |
| `maintenance/` | 发布、GitHub 数据、入口进程与发布预检测试 |

## 按需定点诊断

截图反馈时可在同级 `_generated` 写临时脚本，复用 `lib/CDP客户端.js` 和 `lib/诊断输出.js`；无需恢复自动巡检入口。

报告用 `writeDiagnosticReport` 写入，摘要按最终脱敏后的返回值计算；条目裁剪或诊断超时应标明部分结果。截图显式调用 `writeDiagnosticScreenshot`，它验证路径和格式，但不脱敏 PNG 像素。

定点检查跳过原生文件选择器及 `data-postman-zh-audit-skip="true"`，避免发送、保存、删除用户数据。结束后清理自己的测试节点、弹窗和菜单。运行时 DOM 监听、延迟重试与跨帧注入仍保留，它们负责实时汉化，不是已移除的辅助探测。

本文件是菜单和支持参数的唯一 Markdown 清单；调整时同步入口 Show-Help 的用户可见帮助。
