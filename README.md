# LarpCity Launcher

参考 [VODKA 启动器](https://github.com/skuza-oss/vodka)（`launcher/`，Tauri + 原生 TS/CSS）的视觉与交互，为 [LarpCity](https://git.larpcity.xyz/larpcity/larp) 做的桌面可视化启动器（非官方）：把官方命令行启动方式做成图形界面，集中提供运行配置、运行时下载、存档备份、Mod 管理、系统工具与日志查看。

- **实现**：Python 后端 + 原生 WinForms 窗口 + WebView2（自定义宿主，不依赖 pywebview / Electron）
- **界面**：无边框窗口、左侧导航栏、底部操作栏、VODKA 同款 14 个主题令牌（默认 ember 橙）+ 8 套预设主题（含烟蓝 / 雾灰）+ Palette Studio 调色抽屉；切换主题带圆形水波纹过渡
- **语言**：简体中文 / English 即时切换
- **发布**：v1.3.0，单文件 `LarpCityLauncher.exe`（约 12.2 MB，内嵌多尺寸图标），见本仓库 Releases
- **许可**：[GPL-3.0-or-later](LICENSE)

> **免责声明**：本项目与 Rockstar Games / Take-Two、LarpCity（`larpcity/larp`）、VODKA（`skuza-oss/vodka`）官方均无关联；不提供、不包含任何游戏文件、游戏资源或绕过授权的内容，游戏本体需自备。使用前请遵守所在地区法律与相关许可。

## 界面预览

| 启动页 | 主题（烟蓝） |
|---|---|
| ![启动页](screenshots/play-setup.png) | ![烟蓝主题](screenshots/theme-slate.png) |

## 功能特性

- **启动配置**：选好 Larp 运行时目录与游戏目录后，配置主机预设（Series S / Series X）、输入方式（键鼠 / Xbox / PlayStation）、跳过开场、安全模式、自动打包日志与附加参数，一键启动。
- **环境检查与自动下载**：检测 `bin\larp.exe`、`bin\shader-replace`、`bin\dlss`、`bin\fsr`、`bin\D3D12` 等是否齐全；缺文件时可直接从官方发布源 `git.larpcity.xyz` 下载最新 FULL 包（按显卡 NVIDIA / AMD / Intel Arc 自动选包），校验 `SHA256SUMS.txt` 后覆盖解压，保留存档 / 配置 / Mod，支持取消与实时进度。
- **版本检测与更新**：设置页「版本与更新」显示启动器自身版本，并读取 `Larp\BUILD.txt` 检测已装 LarpCity 运行时版本；支持更新启动器（GitHub Release + SHA-256 校验，自动替换重启）和更新运行时（官方发布源，覆盖解压保留数据）。
- **便携缓存与下载代理**：缓存默认放在 exe 同级 `LarpCityLauncher-data\`（`WebView2\` + `downloads\`）；支持自定义缓存目录并一键重启生效；GitHub 下载可走可配置的加速代理（默认 `https://gh-proxy.com/`，支持 `{url}` 占位符）。
- **主题与动效**：8 套预设主题 + Palette Studio 自定义令牌；切换主题时从点击位置扩散圆形水波纹揭示动画，`prefers-reduced-motion` 下自动退化为立即切换。
- **存档备份**：把 `Larp\data\<title>\saves` 与 `storage` 打包为 zip 存入 `Larp\backups\`，恢复前自动保存 `pre-restore-*.zip`。
- **Mod 管理**：列出 `Larp\mods\` 文件，开关即重命名 `*.disabled`。
- **系统维护工具**：硬件信息、环境检查、`config` / `zip-logs` / `startup-report` / `nv-profile`（管理员 1024 / 2048）等 `larp.exe` 自带子命令；运行「NVIDIA 着色器堆状态」时在原始输出下按当前界面语言逐行解释。
- **日志查看**：实时查看 `Larp\logs\play.log`（回退最近启动器输出），支持错误 / 警告筛选、搜索与复制。

## 使用

1. 从 Releases 下载 `LarpCityLauncher.exe`（或按下方「开发 / 打包 / 自测」从源码打包），放到任意位置；放进 `Larp\` 目录即为绿色便携版。
2. 首次打开在 **启动** 页：
   - 已有 Larp 运行时：选 `bin\larp.exe` 所在的 `Larp\` 文件夹；缺文件时直接点 **自动下载并解压运行时**。
   - 选 **游戏目录**（含 `game_scarlett_master.exe`，选择后同步写入 `Larp\game-dir.txt`）。游戏文件不提供下载。
3. 选主机配置（Series S / Series X）、输入方式（键鼠 / Xbox / PlayStation）与开关，点右下角 **开始游戏**。

### 页面

| 页面 | 内容 |
|---|---|
| 启动 Play | 首次设置向导；启动配置；环境检查 + 缺失文件自动下载/进度/取消 + 代理状态；硬件信息条 |
| 设置 Settings | 路径与目录、启动选项、附加参数、**缓存与下载**（缓存目录/重启生效/立即重启、GitHub 代理开关与前缀）、8 套主题（余烬/黑曜石/纸白/锌灰/粉笔/墨黑/烟蓝/雾灰）、Palette Studio、语言、**版本与更新** |
| 存档 Saves | 备份/恢复 `Larp\data\<title>\saves` 与 `storage` 为 zip（`Larp\backups\`）；恢复前自动 `pre-restore-*.zip` |
| Mods | 列出 `Larp\mods\` 文件，开关即重命名 `*.disabled` |
| 系统 System | 硬件信息；环境检查 + 自动下载；`config` / `zip-logs` / `startup-report` / `nv-profile`（管理员 1024/2048）；着色器堆输出翻译层 |
| 日志 Logs | 实时查看 `Larp\logs\play.log`（回退最近启动器输出），错误/警告筛选、搜索、复制 |

快捷键：`Ctrl+K` 打开设置，`Esc` 关闭调色抽屉。标题栏右侧：项目说明。

### 启动链路（与 LarpCity 官方 `docs/launchers/*.bat` 一致）

```
<Larp>\bin\larp.exe run "<game>\game_scarlett_master.exe" --console series-s|series-x --execute [附加参数] [-- -skipToIIS]
工作目录 = <Larp>，stdout/stderr 同时写入 Larp\logs\launcher-YYYYMMDD-HHMMSS.log
```

环境变量：`LARP_ROOT`、`LARP_DATA_DIR`（默认 `<Larp>\data`）、`LARP_DLSS_PATH`、`LARP_FSR_PATH`、`LARP_SHADER_REPLACE`、`LARP_DISPLAY_MODE=borderless`、`LARP_PRELOAD_THREADS=high`，以及按输入方式设置
`LARP_CONTROLS` / `LARP_PROMPTS` / `LARP_MOUSE_CAMERA` / `LARP_KEYBOARD_DRIVING` / `LARP_VEHICLE_AUTO_CENTER` / `LARP_CONTROLS_INI` / `LARP_DS_TRIGGERS`；安全模式设置 `LARP_SAFE_MODE=1`。`LARP_CACHE_DIR` 保持未设置，由 `larp.exe` 自行决定缓存位置。

游戏以非零代码退出且开启「自动打包日志」时，执行 `bin\larp.exe zip-logs` 并在界面提示日志包路径。游戏运行中关闭窗口会被拦截（最小化并提示先停止游戏）。

### 配置项（`launcher-config.json`）

| 键 | 默认 | 说明 |
|---|---|---|
| `cacheDir` | `""` | 缓存数据根目录（其下生成 `WebView2\` 与 `downloads\`）；留空=exe 同级 `LarpCityLauncher-data` |
| `proxyEnabled` | `false` | 是否启用 GitHub 加速代理（作用于 GitHub API 与 Release 资源） |
| `proxyPrefix` | `https://gh-proxy.com/` | 代理前缀；直接拼在原地址前，含 `{url}` 时替换为原地址 |
| `updateRepo` | `suckbus/larpcity-launcher` | 启动器自更新的 GitHub 仓库（`owner/repo`），Release 附件为新的 `LarpCityLauncher.exe` |
| 其他键 | — | `lang`、`theme`、`customTokens`、`larpRoot`、`gameDir`、`profile`、`inputMode`、`skipIntro`、`safeMode`、`autoZipLogs`、`extraArgs` |

配置保存在 exe 同级目录（不可写时退到 `%LOCALAPPDATA%` / 临时目录）。

环境变量：`LARPCITY_CACHE_DIR`（缓存根目录，优先级最高，覆盖 `cacheDir`）、`LARPCITY_WEBVIEW_COMPAT=1`、`LARPCITY_HOST_LOG`、`LARPCITY_SMOKE_OUT`；测试/镜像用 `LARPCITY_GITHUB_API`、`LARPCITY_GITHUB_WEB`、`LARPCITY_LARP_ORIGIN`（LarpCity 官方发布源，默认 `https://git.larpcity.xyz`）。自更新仓库也可用 `LARPCITY_UPDATE_REPO` 覆盖。

### 缓存解析顺序（`resolve_cache_dirs`）

1. `LARPCITY_CACHE_DIR` 环境变量 → `<dir>\WebView2`
2. `cacheDir` 自定义目录 → `<dir>\WebView2`
3. 便携默认 `<exe 同级>\LarpCityLauncher-data\WebView2`
4. 兼容回退 `%LOCALAPPDATA%\LarpCityLauncher\WebView2`（exe 目录不可写时复用系统级缓存）
5. `%TEMP%\LarpCityLauncher`（最后兜底）

设置中修改缓存目录后不会立即切换，界面显示「重启后生效」与 **立即重启** 按钮（游戏运行或下载中禁用重启）。系统级回退目录里的缓存不会自动删除，可手动清理。

### 自动下载细节

- 元数据：`GET {LARP_ORIGIN}/api/v1/repos/larpcity/larp/releases?limit=12`（默认 `LARP_ORIGIN=https://git.larpcity.xyz`，官方 Forgejo API，返回 GitHub 兼容的 release 对象）；优先最新非预发布版本（没有稳定版时退回最新测试版），资产匹配规则：Windows + FULL + 非 UPDATE + 非 linux，并按显卡选 `amd` / `arc` / 默认 NVIDIA 通道。
- 运行时发布源为官方 `git.larpcity.xyz`，资产本身是直链，不经 `gh-proxy`；代理只包裹 GitHub URL。
- 校验：若该版本带 `SHA256SUMS.txt`，下载后核对 SHA-256（不一致则报错并删除 `.part`）。
- 解压：只取压缩包内 `bin\larp.exe` 所在前缀下的内容（通常是 `Larp\`），带路径穿越防护，覆盖解压到当前 `larpRoot`；`larpRoot` 为空时解压到 `<exe 同级>\Larp`（若 exe 位于名为 `Larp` 的目录或同级已有 `bin\`，则直接解压到 exe 目录），成功后自动写入 `larpRoot` 并刷新检查。
- 压缩包保留在 `downloads\`；取消/失败会清理 `.part`。
- 代理只包裹 GitHub URL（如 `https://gh-proxy.com/https://github.com/suckbus/larpcity-launcher/releases/download/.../LarpCityLauncher.exe`）；GitHub API 直连失败时也会自动尝试 `gh-proxy.com` / `ghfast.top` 兜底；非 GitHub 地址（`git.larpcity.xyz`）原样直连。

### 版本检测与更新

- **启动器版本**：`APP_VERSION`（当前 `1.3.0`）；`check_updates()` 请求 `GET {API}/repos/{updateRepo}/releases/latest`，选择名称含 `LarpCityLauncher` 的 `.exe` 附件（否则取第一个 exe），按语义化版本（含 `rc` 等预发布后缀，`1.4 > 1.4-rc.2`）比较。
- **运行时版本**：读取 `<Larp>\BUILD.txt` 首行 `LarpCity vX.Y[-rc.N] …` 与 `Commit:`；最新版本从官方发布源 Release 资产名 `larp-vX.Y[-rc.N]-windows-FULL.zip`（或 `larp-vX.Y-amd-…` / `-arc-…`）解析，并按本机显卡（NVIDIA / AMD / Intel Arc）选包；优先 `tag_name` 兜底版本号。
- **更新运行时**：复用同一套下载与解压逻辑：`select_release_asset` 选最新稳定 FULL 包（无稳定版取最新测试版）→ 覆盖解压到 Larp 目录（存档 / 配置 / 模组保留），完成后刷新已装版本。
- **更新启动器**：`start_self_update()` 下载 Release 附件并校验 `sha256:`（优先资产 `digest`，否则同 Release 的 `SHA256SUMS.txt`）；仅冻结的 exe 会替换自身（`os.replace` 改名正在运行的 exe 后写入新文件、启动新进程、关闭旧窗口），源码运行只下载到 `<downloads>\updates\`。
- **接口**：`check_updates()`、`get_update_check()`、`start_self_update()`、`get_update_status()`、`cancel_self_update()`；运行时更新使用 `start_runtime_download()` / `get_download_status()`（设置页按钮与启动页下载框状态同步）。

## 目录结构

```
larpcity-launcher/
├─ app.py              后端与 JS API（配置、路径检查、缓存解析、启动管理、下载管理、备份、Mods、工具、日志）
├─ host.py             自定义宿主：STA 线程 WinForms 无边框窗口 + WebView2 + JSON 消息桥
├─ web/
│  ├─ index.html
│  ├─ style.css        VODKA 风格界面样式 + 动效 + 下载/翻译层样式
│  ├─ app.js           渲染、i18n、状态/下载轮询、交互（含 ?mock=1 浏览器预览模式）
│  ├─ host-bridge.js   把 window.pywebview.api 桥接到 WebView2 postMessage
│  ├─ assets/          应用图标（larpcity.ico / larpcity-source.ico）
│  └─ fonts/           Archivo 字体（SIL OFL 1.1，见 OFL.txt）
├─ libs/webview2/      Microsoft.Web.WebView2.Core/WinForms.dll + WebView2Loader.dll（来自 NuGet 包 Microsoft.Web.WebView2）
├─ tools/make_icon.py  把 PNG-in-ICO 源图标重建为标准多尺寸 larpcity.ico
├─ _test/              后端自测（fake_larp.py + selftest.py）与版本/更新测试（selftest_updates.py）
├─ screenshots/        界面截图
├─ build.py            PyInstaller 打包脚本
└─ requirements.txt
```

> `dist/`、`build/`、`LarpCityLauncher-data/`、`launcher-config.json` 等本机产物已写入 `.gitignore`，不进仓库；打包好的 exe 走 Releases。

## 开发 / 打包 / 自测

```bash
pip install -r requirements.txt   # 运行源码：pythonnet；打包/自测：额外需要 pyinstaller

python app.py --debug              # 源码启动窗口（普通桌面不需要 --compat-webview）
python build.py                    # 打包 dist/LarpCityLauncher.exe

# 1) 后端自测：77 项（启动/环境/备份/Mods/工具 + 缓存解析 + 假发布源下载/校验/解压 + 代理 URL 规则）
python -m PyInstaller --noconfirm --onefile --console --distpath _test/Larp/bin --workpath _test/build --specpath _test/build --name larp _test/fake_larp.py -y
python _test/selftest.py
python _test/selftest_updates.py   # 10 项：版本比较、BUILD.txt 检测、自更新下载、运行时更新、镜像 API

# 2) 打包并端到端冒烟（真实 WebView2 窗口，遍历六页并回传 DOM 状态）
python build.py
dist/LarpCityLauncher.exe --smoke --compat-webview   # 报告见 [smoke] 或 LARPCITY_SMOKE_OUT 文件

# 3) 便携缓存验证：把 exe 复制到空目录运行（不设 LARPCITY_CACHE_DIR），观察同目录生成
#    LarpCityLauncher-data\WebView2 与 launcher-config.json

# 4) 前端纯浏览器预览（mock 数据，无需后端）
cd web && python -m http.server 8765
# http://127.0.0.1:8765/index.html?mock=1&tab=Play&setup=1                          缺文件下载卡片
# http://127.0.0.1:8765/index.html?mock=1&tab=Settings&customcache=1&pending=1     缓存待重启
# http://127.0.0.1:8765/index.html?mock=1&tab=System&nvtool=1&lang=en              着色器堆翻译层
# http://127.0.0.1:8765/index.html?mock=1&tab=Settings&upd=1&bottom=1              版本与更新卡片（模拟有新版本）
```

### 验证用参数

- `--smoke`：启动真实窗口后自动遍历六个页面并通过 JS API 上报结果（含版本、缓存来源、分段滑块数量），然后退出
- `--compat-webview`（或 `LARPCITY_WEBVIEW_COMPAT=1`）：给 WebView2 追加 `--disable-gpu --no-sandbox`，仅用于虚拟机/嵌套沙箱等 WebView2 无法启动渲染进程的环境；正常桌面不要使用
- 环境变量 `LARPCITY_HOST_LOG=<文件>` / `LARPCITY_SMOKE_OUT=<文件>`：窗口版 exe 的宿主日志与冒烟结果输出

## 性能（实测参考）

测试环境：Windows 11 x64，沙箱内用 `--compat-webview` 启动完整 exe；统计整棵进程树（PyInstaller 引导进程 + Python/.NET 窗口宿主 + WebView2 的 browser / GPU / renderer / 2 utility / crashpad 共 8 个进程）。不同机器差异较大，仅供参考。

| 指标 | 实测 |
|---|---|
| Private（提交私有内存） | 约 275.7 MB |
| Working Set（合计） | 约 516.8 MB |
| 主题切换动画 | 仅新画面快照 `clip-path: circle()`（600ms 缓出），无滤镜 / 缩放 / 透明度动画 |
| 空闲轮询唤醒（约） | 状态 0.71 次/秒 + 下载 0.625 次/秒（最小化时更低） |
| 单测 / 冒烟 | 77/77 后端自测；exe 冒烟 8/8 主题，`vt=true` |

内存构成（约 276 MB Private）：WebView2 约 **207 MB**（browser ~64、GPU ~78、renderer ~40、utility ~21、crashpad ~5）+ Python/.NET/WinForms 宿主约 **64.5 MB** + PyInstaller 引导进程约 3.7 MB。主要开销来自 WebView2/Chromium 多进程内核与 Python 宿主的 CPython + .NET CLR/WinForms 运行时。

## 已知限制

- 无边框窗口：标题栏可拖拽移动、双击最大化；边缘拖拽缩放的命中测试已实现但未做自动化交互验证，建议用最大化按钮；界面在 1040×700 及最小 880×600 下做了适配
- 自动下载/更新运行时需要能访问官方发布源 `git.larpcity.xyz`（直连、不走代理）；启动器自更新元数据访问 `api.github.com`（直连失败时自动尝试镜像）
- 仅支持 Windows 10/11 x64；需要系统已安装 WebView2 Runtime（Win11 自带）
- 单文件 exe 首次启动需解压运行时（约 1–2 秒），WebView2 初始化约 1 秒
- 全部数据都在本机：游戏存档 / Mod / 运行日志只做本地读写；联网只用于访问 GitHub 与 LarpCity 官方发布源下载运行时、查询版本与检查更新，不向任何服务器上传数据

### 故障排查：任务栏图标显示成白色文档

- **原因**：exe 内嵌图标本身没问题（10 个尺寸：16–128 px 为 BMP/DIB、256 px 为 PNG，启动时还会用 `WM_SETICON` 直接写入 `ICON_SMALL/ICON_BIG`）。白色文档是 Windows 对**该 exe 路径**的图标缓存（或旧的固定快捷方式）失效后的默认回退图标，通常发生在同名 exe 被覆盖替换 / 正在运行或已固定在任务栏时更新文件之后。
- **处理**：
  1. 用新版 `LarpCityLauncher.exe` 覆盖旧文件（文件大小/时间变化后资源管理器通常会自动刷新图标）；
  2. 若仍是白页：把启动器改名（如 `LarpCity.exe`）或换目录，再重新固定；或重启「Windows 资源管理器」/ 注销重登刷新图标缓存；也可在命令提示符执行 `ie4uinit.exe -show`。
- 相关工具：`python tools/make_icon.py` 可把任意 PNG-in-ICO 的源图标（默认读 `web/assets/larpcity-source.ico`）重建为标准多尺寸 `web/assets/larpcity.ico`。

## 第三方组件与许可

| 组件 | 来源 | 许可 |
|---|---|---|
| Archivo 字体（`web/fonts/`、随 exe 内嵌） | [skuza-oss/vodka](https://github.com/skuza-oss/vodka) / Omnibus-Type | SIL OFL 1.1，见 `web/fonts/OFL.txt` |
| `libs/webview2/*.dll` | NuGet 包 `Microsoft.Web.WebView2` | Microsoft 软件许可条款（随应用分发） |
| WebView2 Runtime | 系统自带 / Microsoft 分发 | 不随本项目分发 |
| 界面布局与配色令牌设计 | 参考 [skuza-oss/vodka](https://github.com/skuza-oss/vodka) `launcher/`（GPL-3.0-or-later） | 本项目整体按 GPL-3.0-or-later 发布 |

其他第三方组件与完整声明见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。

## 致谢

- [skuza-oss/vodka](https://github.com/skuza-oss/vodka)：启动器布局、配色令牌、Palette Studio 与交互范本（`launcher/`），Archivo 字体来自该仓库
- [larpcity/larp](https://git.larpcity.xyz/larpcity/larp)：启动参数、环境变量、目录约定与 Release 资产命名（`docs/launchers/*.bat`、`docs/setup-and-quickstart.md`）
- Archivo 字体由 Omnibus-Type 提供，SIL Open Font License 1.1

## 许可

[GPL-3.0-or-later](LICENSE)。界面视觉与交互参考了 GPL-3.0 的 VODKA 启动器，为保持许可兼容，本项目整体采用同一许可；转载/分发请保留本仓库署名与许可声明。

---

### English summary

Unofficial desktop launcher for [LarpCity](https://git.larpcity.xyz/larpcity/larp): turns the official command-line launch flow into a GUI with launch profiles, runtime auto-download (from the official release origin), version checks and updates, portable cache, save backups, mod toggles, maintenance tools, live logs and 8 themes with a ripple transition. Simplified Chinese / English UI. Built with Python, WinForms and WebView2; single-file `LarpCityLauncher.exe` attached to Releases. GPL-3.0-or-later. Not affiliated with Rockstar Games, Take-Two, LarpCity or VODKA.
