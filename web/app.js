/* LarpCity Launcher - frontend (vanilla JS, no build step)
 * Shell layout follows VODKA's launcher: frameless title bar, left rail,
 * page canvas, persistent footer action bar, Palette Studio drawer.
 */
'use strict';

/* --------------------------------------------------------------------------
 * Theme tokens (from VODKA's launcher/src/theme.css)
 * ------------------------------------------------------------------------ */

const THEMES = {
  ember: { bg: '#0c0b0a', 'bg-elevated': '#141210', surface: '#1c1917', 'surface-hover': '#26221f', border: '#2a2522', 'border-strong': '#433b35', fg: '#f5f2ee', 'fg-muted': '#a89f96', 'fg-subtle': '#736a62', accent: '#f97316', 'accent-fg': '#140900', ok: '#4ade80', warn: '#fbbf24', danger: '#f87171' },
  obsidian: { bg: '#0c0c0c', 'bg-elevated': '#121212', surface: '#181818', 'surface-hover': '#222222', border: '#262626', 'border-strong': '#3e3e3e', fg: '#f2f2f2', 'fg-muted': '#a3a3a3', 'fg-subtle': '#6e6e6e', accent: '#f5f5f5', 'accent-fg': '#0c0c0c', ok: '#7fa68a', warn: '#bfa06c', danger: '#bf7575' },
  paper: { bg: '#f7f6f3', 'bg-elevated': '#fdfdfc', surface: '#efede8', 'surface-hover': '#e5e2db', border: '#dedbd4', 'border-strong': '#b5b0a6', fg: '#141413', 'fg-muted': '#52504c', 'fg-subtle': '#827f78', accent: '#141413', 'accent-fg': '#fdfdfc', ok: '#3f6b4b', warn: '#7e5b20', danger: '#943d3d' },
  zinc: { bg: '#18181b', 'bg-elevated': '#1f1f23', surface: '#27272c', 'surface-hover': '#313138', border: '#32323a', 'border-strong': '#4d4d59', fg: '#f4f4f6', 'fg-muted': '#a1a1aa', 'fg-subtle': '#71717a', accent: '#f4f4f6', 'accent-fg': '#18181b', ok: '#7ea68d', warn: '#c2a46e', danger: '#c67d81' },
  chalk: { bg: '#e6e6e4', 'bg-elevated': '#f0f0ee', surface: '#dcdcd9', 'surface-hover': '#d0d0cc', border: '#c4c4c0', 'border-strong': '#92928d', fg: '#171717', 'fg-muted': '#4a4a48', 'fg-subtle': '#72726f', accent: '#1a1a1a', 'accent-fg': '#f5f5f3', ok: '#386144', warn: '#755318', danger: '#8c3838' },
  ink: { bg: '#000000', 'bg-elevated': '#080808', surface: '#111111', 'surface-hover': '#1d1d1d', border: '#2c2c2c', 'border-strong': '#686868', fg: '#ffffff', 'fg-muted': '#c2c2c2', 'fg-subtle': '#808080', accent: '#ffffff', 'accent-fg': '#000000', ok: '#ffffff', warn: '#b8b8b8', danger: '#ffffff' },
  slate: { bg: '#141922', 'bg-elevated': '#1a202b', surface: '#212936', 'surface-hover': '#2a3342', border: '#2b3545', 'border-strong': '#404e63', fg: '#c7d0dd', 'fg-muted': '#8e99ab', 'fg-subtle': '#6b778a', accent: '#6eacc2', 'accent-fg': '#0d161d', ok: '#83b49a', warn: '#c4a66e', danger: '#c67f84' },
  mist: { bg: '#d2d6d8', 'bg-elevated': '#d9dde0', surface: '#e2e5e7', 'surface-hover': '#cbd0d3', border: '#bfc5c9', 'border-strong': '#959ea5', fg: '#33393e', 'fg-muted': '#586168', 'fg-subtle': '#6a737a', accent: '#446373', 'accent-fg': '#f2f5f7', ok: '#436a5b', warn: '#775f2f', danger: '#8c5357' },
};
const THEME_IDS = ['ember', 'obsidian', 'paper', 'zinc', 'chalk', 'ink', 'slate', 'mist'];
const TOKEN_DEFS = [
  ['bg', '窗口底色', 'Window canvas'],
  ['bg-elevated', '抬升面板', 'Elevated panels'],
  ['surface', '控件表面', 'Controls & inputs'],
  ['surface-hover', '悬停表面', 'Hover surface'],
  ['border', '分隔线', 'Hairline borders'],
  ['border-strong', '强调边框', 'Strong borders'],
  ['fg', '主文字', 'Primary ink'],
  ['fg-muted', '次级文字', 'Muted ink'],
  ['fg-subtle', '辅助文字', 'Subtle ink'],
  ['accent', '强调色', 'Accent'],
  ['accent-fg', '强调色前景', 'Ink on accent'],
  ['ok', '正常状态', 'OK / ready'],
  ['warn', '警告状态', 'Warning'],
  ['danger', '危险状态', 'Error / danger'],
];
const LIGHT_THEMES = new Set(['paper', 'chalk', 'mist']);

/* --------------------------------------------------------------------------
 * i18n
 * ------------------------------------------------------------------------ */

const I18N = {
  zh: {
    app_sub: 'larpcity/larp 启动器',
    nav_Play: '启动', nav_Settings: '设置', nav_Saves: '存档', nav_Mods: 'Mods', nav_System: '系统', nav_Logs: '日志',
    title_Play: '开始游戏 <b>LarpCity</b>', title_Settings: '设置', title_Saves: '存档', title_Mods: 'Mods', title_System: '系统', title_Logs: '日志',
    meta_Settings: '路径、启动选项、主题与语言；修改会自动保存。',
    meta_Saves: '备份与恢复 Larp 的存档和 storage，避免升级或重装时丢失进度。',
    meta_Mods: '管理 Larp\\mods 下的 Mod 文件；更改在下次启动游戏时生效。',
    meta_System: '硬件信息、Larp 环境检查与维护工具。',
    meta_Logs: '查看 larp 的运行日志，支持筛选、搜索与复制。',
    link_github_sub: 'larpcity/larp', link_releases_sub: '下载最新版', link_fluxer_sub: '玩家社区',
    tb_about: '项目说明', about_title: '关于本工具',
    about_p1: '本工具是 LarpCity 的可视化设置启动器：把官方命令行启动方式做成图形界面，支持运行时自动下载、存档备份、Mod 管理、系统维护工具与日志查看，开箱即用。',
    about_p2: '界面参考 VODKA 启动器，使用 Python + WebView2 制作，DeepSeek V4.1 Flash 1214 辅助开发。',
    about_p3: '作者：DDBirds',
    foot_hint: '建议放置到启动器根目录',
    foot_hint_tip: '把 LarpCityLauncher.exe 放进 Larp 根目录（含 bin\\larp.exe 的文件夹），即自动识别运行时并生成便携缓存。',
    palette_title: 'Palette Studio', palette_sub: '配色与主题令牌',
    win_min: '最小化', win_max: '最大化', win_close: '关闭',
    st_ready: '就绪', st_not_ready: '等待设置：请选择 Larp 运行时与游戏目录', st_starting: '正在启动…', st_running: '运行中 · {0}', st_stopping: '正在停止…', st_zipping: '正在打包日志…',
    btn_play: '开始游戏', btn_stop: '停止游戏', btn_starting: '正在启动…',
    btn_refresh: '刷新', btn_cancel: '取消', btn_choose: '选择文件夹', btn_change: '更改', btn_clear: '清除', btn_browse: '浏览', btn_open: '打开', btn_copy: '复制',

    n_larp_ok: '已设置 Larp 运行时目录。', n_game_ok: '已设置游戏目录，并同步写入 Larp\\game-dir.txt。',
    n_larp_invalid: '该目录下没有 bin\\larp.exe，请选择解压后的 Larp\\ 运行时目录（FULL 包）。',
    n_game_invalid: '该目录下没有 game_scarlett_master.exe，请选择已解包的游戏目录。',
    n_launch_larp: '无法启动：未找到 bin\\larp.exe，请先选择 Larp 运行时目录。',
    n_launch_game: '无法启动：未找到 game_scarlett_master.exe，请先选择游戏目录。',
    n_launch_fail: '启动失败：{0}',
    n_exit_ok: '游戏已正常退出。',
    n_exit_bad: '游戏异常退出（代码 {0}）。{1}',
    n_zip_ready: '日志包：{0}',
    n_backup_ok: '已备份 {0} 个文件 → {1}（{2}）',
    n_backup_none: '没有找到可备份的存档（Larp\\data\\<title>\\saves 或 storage），请先启动一次游戏。',
    n_backup_running: '游戏运行中，无法备份或恢复存档。',
    n_restore_ok: '已恢复备份 {0}；恢复前的存档已另存为 {1}。',
    n_restore_fail: '操作失败：{0}',
    n_mods_running: '游戏运行中：Mod 更改将在下次启动游戏时生效。',
    n_copied: '已复制到剪贴板。',
    n_nv_elevated: '已请求管理员权限执行 nv-profile --mb {0}，请在 UAC 弹窗中确认，完成后点击“NVIDIA 着色器堆状态”验证。',
    n_open_fail: '无法打开：{0}',
    n_palette_saved: '已应用自定义配色。',
    n_close_running: '游戏正在运行：请先点击“停止游戏”，再关闭启动器。',

    setup_title: '首次设置', setup_desc: '开始前需要指定两个文件夹：解压后的 Larp 运行时（FULL 包）和你的游戏目录。',
    step1_title: 'Larp 运行时目录', step1_desc: '包含 <code>bin\\larp.exe</code> 的 <code>Larp\\</code> 文件夹（Releases 中 <code>-FULL.zip</code> 解压后得到）。',
    step2_title: '游戏目录', step2_desc: '包含 <code>game_scarlett_master.exe</code> 的已解包游戏目录；选择后会同步写入 <code>Larp\\game-dir.txt</code>。',
    step3_title: '主机配置与输入方式', step3_desc: '默认 Series S + 键鼠；之后可在设置中随时修改。',
    not_set: '未设置',
    quick_title: '启动配置', quick_all: '全部设置',
    cfg_profile: '主机配置', cfg_input: '输入方式',
    in_kbm: '键鼠', in_xbox: 'Xbox 手柄', in_ps: 'PlayStation 手柄',
    in_kbm_short: '键鼠', in_xbox_short: 'Xbox 手柄', in_ps_short: 'PS 手柄',
    h_profile_s: 'Series S · 更低的显存 / 内存预算（8 GB 档）。',
    h_profile_x: 'Series X · 更高的画质与显存 / 内存预算（12 GB+ 档）。',
    h_input_kbm: '键鼠直控：PC 按键提示、1:1 鼠标镜头、键盘驾驶，并读取 controls.ini。',
    h_input_xbox: 'Xbox 按键提示（A/B/X/Y），纯手柄模式，鼠标光标保持自由。',
    h_input_ps: 'PlayStation 提示（×○□△），原生 DualSense / DS4，启用自适应扳机。',
    opt_skip: '跳过开场动画', opt_skip_desc: '在启动命令末尾追加 -- -skipToIIS。',
    opt_safe: '安全模式', opt_safe_desc: '设置 LARP_SAFE_MODE=1：禁用 Mod 与 MFG Unlocker、关闭帧生成、窗口化，并使用独立的管线缓存。',
    opt_zip: '非零退出时自动打包日志', opt_zip_desc: '游戏异常退出后自动运行 bin\\larp.exe zip-logs，方便把日志包附在问题反馈里。',
    env_title: '环境检查', env_all_ok: '全部通过，可以开始游戏', env_some: '有项目缺失，可能影响运行', env_recheck: '重新检查',
    sub_skip: '跳过开场', sub_intro: '保留开场', sub_safe: '安全模式',
    play_meta_setup: '先选好 Larp 运行时目录与游戏目录，就可以开始游戏了。',
    fact_gpu: 'GPU', fact_vram: '显存', fact_ram: '内存', fact_profile: '配置', fact_input: '输入',

    chk_larp_exe: 'Larp 可执行文件 bin\\larp.exe', chk_game_exe: '游戏程序 game_scarlett_master.exe', chk_shader: '替换着色器 bin\\shader-replace',
    chk_dlss: 'DLSS 运行库 bin\\dlss', chk_fsr: 'FSR 运行库 bin\\fsr', chk_d3d12: 'Agility SDK bin\\D3D12', chk_streamline: 'Streamline bin\\streamline',
    chk_controls: 'controls.ini', chk_dirs: 'data / logs / mods 目录', chk_gamedir_txt: 'game-dir.txt',
    chk_ok: '已找到', chk_missing: '缺失', chk_optional: '可选', chk_auto: '启动时自动创建',

    set_paths: '游戏与路径',
    set_larp_label: 'Larp 运行时目录', set_larp_desc: '包含 <code>bin\\larp.exe</code>、<code>bin\\shader-replace</code> 的 Larp 文件夹。',
    set_game_label: '游戏目录', set_game_desc: '包含 <code>game_scarlett_master.exe</code> 的目录；修改后会同步更新 <code>Larp\\game-dir.txt</code>。',
    set_data_label: '数据目录', set_data_desc: '默认使用 <code>Larp\\data</code>（通过 <code>LARP_DATA_DIR</code> 传入）。存档位于 <code>data\\&lt;title&gt;\\saves</code> 与 <code>storage</code>。',
    set_cfg_label: '启动器配置文件', set_cfg_desc: '设置保存在这里（便携模式下位于 exe 同目录，否则在 %APPDATA%\\LarpCityLauncher）。',
    ph_larp: '例如 D:\\Games\\Larp', ph_game: '例如 D:\\Games\\GTAVI',
    state_ok: '有效', state_bad: '无效', state_none: '未设置',

    set_launch: '启动选项', set_extra: '附加启动参数', set_extra_desc: '追加到 larp.exe 命令末尾，例如 <code>--stream-budget 3000</code>；不熟悉含义时请留空。', ph_extra: '留空即可',

    set_appearance: '外观', set_appearance_desc: '选择预设主题，或打开 Palette Studio 逐个调整 14 个颜色令牌；所有修改即时生效。',
    theme_ember: '余烬', theme_ember_t: '深色 + 橙色强调（VODKA 风格）',
    theme_obsidian: '黑曜石', theme_obsidian_t: '近黑 + 中性白',
    theme_paper: '纸白', theme_paper_t: '浅色暖白',
    theme_zinc: '锌灰', theme_zinc_t: '冷调深灰',
    theme_chalk: '粉笔', theme_chalk_t: '浅灰中性',
    theme_ink: '墨黑', theme_ink_t: '纯黑高对比',
    theme_slate: '烟蓝', theme_slate_t: '深蓝灰 + 低饱和青蓝',
    theme_mist: '雾灰', theme_mist_t: '低亮度冷灰 + 钢青',
    btn_palette: '打开 Palette Studio',

    set_language: '语言', lang_label: '界面语言', lang_desc: '中文 / English 即时切换。',

    saves_title: '存档备份', saves_desc: '把 <code>Larp\\data\\&lt;title&gt;\\saves</code> 与 <code>storage</code> 打包成 zip 放在 <code>Larp\\backups\\</code>。恢复前会自动把当前存档另存为 <code>pre-restore-*.zip</code>。',
    saves_create: '立即备份', saves_open: '打开备份文件夹', saves_list_title: '备份列表', saves_empty: '还没有备份，点击“立即备份”创建第一份。',
    saves_restore: '恢复', saves_confirm: '确认恢复', saves_running: '游戏运行中：备份与恢复已禁用。',
    saves_confirm_text: '确认用这份备份覆盖当前存档？当前存档会先自动备份。',
    saves_sub: '{0} · {1}',
    saves_need_data: '还没有找到 Larp 数据目录：先选择运行时目录并启动一次游戏。',

    mods_title: 'Mods', mods_desc: '把 Mod 文件（.dll / .asi 等）放进 <code>Larp\\mods\\</code>。停用会把文件重命名为 <code>*.disabled</code>，再次启用即还原。',
    mods_open: '打开 mods 文件夹', mods_empty: 'Larp\\mods 里还没有 Mod 文件。', mods_enabled: '已启用', mods_disabled: '已停用',
    mods_note: '外部 MFG Unlocker（<code>winmm.dll</code> / <code>MFGUnlocker.dll</code>）放在 <code>Larp\\mfg\\</code> 或 <code>Larp\\bin\\mfg\\</code>，需要 <code>LARP_MFG_UNLOCKER=1</code>（F10 菜单里也可开启）。',

    sys_hw_title: '硬件与系统', sys_gpu: '显卡', sys_vram: '显存', sys_ram: '内存', sys_cpu: '处理器', sys_os: '操作系统', sys_wv2: 'WebView2 运行时', sys_unknown: '未知',
    sys_env_title: 'Larp 环境检查', sys_tools: '维护工具', sys_tools_desc: '直接调用 Larp 运行时自带的子命令，输出显示在下方。',
    tool_config: '查看 larp.exe config', tool_zip: '打包日志 zip-logs', tool_report: '启动报告 startup-report', tool_nv: 'NVIDIA 着色器堆状态',
    tool_nv2048: '着色器堆 2048 MiB（管理员）', tool_nv1024: '着色器堆 1024 MiB（管理员）',
    tool_running: '正在运行…', tool_out_empty: '点击上面的按钮运行工具，输出会显示在这里。',
    sys_nv_note: 'NVIDIA 显卡若在加载后报 <code>-2005270523</code>，说明默认 512 MiB 的着色器堆（驱动缓存已编译着色器的显存配额）被占满，需要一次性以管理员身份调大：12 GB+ 显存选 2048，8–10 GB 选 1024。下方运行“NVIDIA 着色器堆状态”会附逐行中文说明。',

    logs_title: '运行日志', logs_desc: '实时显示 <code>Larp\\logs\\play.log</code>；不存在时显示最近一次启动器捕获的输出。',
    logs_all: '全部', logs_err: '错误', logs_warn: '警告', logs_info: '信息',
    logs_search: '搜索日志…', logs_auto: '自动刷新', logs_copy: '复制日志', logs_open: '打开日志目录',
    logs_empty: '还没有日志。启动一次游戏后这里会出现输出。', logs_live_title: '本次启动实时输出',

    pal_presets: '预设主题', pal_tokens: '颜色令牌', pal_reset: '重置', pal_copy: '复制 CSS 令牌',
    tok_bg: '窗口底色', tok_bg_elevated: '抬升面板', tok_surface: '控件表面', tok_surface_hover: '悬停表面',
    tok_border: '分隔线', tok_border_strong: '强调边框', tok_fg: '主文字', tok_fg_muted: '次级文字', tok_fg_subtle: '辅助文字',
    tok_accent: '强调色', tok_accent_fg: '强调色前景', tok_ok: '正常状态', tok_warn: '警告状态', tok_danger: '危险状态',

    set_cache_section: '缓存与下载',
    set_cache_label: '缓存目录（WebView2 与下载）',
    set_cache_desc: '存放 WebView2 数据与下载的运行时包。留空则默认生成在 exe 同级 <code>LarpCityLauncher-data</code>；exe 目录不可写时自动回退到旧的 <code>%LOCALAPPDATA%\\LarpCityLauncher</code>。修改后需重启启动器生效。',
    ph_cache: '留空 = exe 同级 LarpCityLauncher-data',
    cache_effective: '当前生效：{0}',
    cache_src_custom: '自定义目录', cache_src_env: '环境变量 LARPCITY_CACHE_DIR', cache_src_portable: '便携默认（exe 同级）',
    cache_src_legacy: '旧版兼容回退（AppData）', cache_src_fallback: '临时目录回退',
    cache_pending: '已更改，重启后生效：{0}',
    cache_open: '打开缓存目录',
    n_cache_ok: '缓存目录已更新；重启启动器后生效。',
    n_cache_invalid: '该缓存目录不可写，请换一个位置。',
    btn_restart_now: '立即重启',
    n_restart_busy: '游戏运行或下载进行中，暂不能重启。',
    set_dl_proxy: 'GitHub 下载加速代理',
    opt_proxy: '启用加速代理',
    opt_proxy_desc: '作用于 GitHub API 与 Release 资源下载（如运行时 FULL 包、更新安装包）；直连失败时会自动尝试备用镜像。',
    set_update_section: '版本与更新', upd_desc: '检测启动器自身与 LarpCity 运行时的当前版本；下载走上方配置的 GitHub 加速代理（未启用时直连）。',
    upd_self_label: '启动器 LarpCityLauncher', upd_runtime_label: 'LarpCity 运行时',
    upd_check: '检查更新', upd_checking: '正在检查更新…', upd_never: '尚未检查',
    upd_current: '当前 {0}', upd_latest: '最新 {0}', upd_uptodate: '已是最新', upd_available: '发现新版本 {0}',
    upd_self_btn: '更新启动器', upd_self_busy: '正在更新启动器…',
    upd_runtime_btn: '更新运行时', upd_runtime_busy: '正在更新运行时…',
    upd_repo_label: '启动器更新源（GitHub owner/repo）', upd_repo_hint: '默认 suckbus/larpcity-launcher；Release 里的 exe 会替换当前启动器并自动重启，配置与缓存不受影响。',
    upd_not_installed: '未检测到 BUILD.txt', upd_no_root: '未设置 Larp 目录',
    upd_self_done: '启动器已更新到 {0}，正在重启…', upd_self_downloaded: '新版本已下载到 {0}（源码运行不替换自身）。',
    upd_err_repo_not_found: '未找到仓库或 Release（404），请检查更新源。', upd_cancel: '取消',
    upd_runtime_confirm_hint: '更新会下载最新 FULL 运行时并覆盖到 Larp 目录，存档与配置保留。',
    proxy_prefix_label: '代理前缀',
    proxy_prefix_ph: '例如 https://gh-proxy.com/ 或 https://mirror.example/{url}',
    proxy_prefix_hint: '前缀直接拼在原地址前（gh-proxy 风格：<code>https://gh-proxy.com/https://github.com/...</code>）；若包含 <code>{url}</code> 则替换为原地址。',
    proxy_on: '代理已启用：{0}',
    proxy_off: '未启用代理（直连 GitHub）',

    dl_missing_title: '缺少运行时文件：{0}',
    dl_missing_ok: '核心运行时文件齐全。',
    dl_btn: '自动下载并解压运行时',
    dl_btn_retry: '重新下载',
    dl_target: '来源：GitHub larpcity/larp 最新 FULL 包（按显卡适配）→ 解压到 <code>{0}</code>',
    dl_target_note_game: '游戏文件不提供下载，仍需自行选择游戏目录。',
    dl_phase_meta: '正在获取最新版本信息…',
    dl_phase_download: '正在下载 {0}',
    dl_phase_verify: '正在校验 SHA-256…',
    dl_phase_extract: '正在解压 {0}',
    dl_phase_done: '下载并解压完成',
    dl_phase_error: '下载失败',
    dl_phase_cancelled: '已取消下载',
    dl_cancel: '取消下载',
    dl_release: '版本 {0}',
    dl_via_proxy: '经代理', dl_direct: '直连',
    dl_extracted_to: '已解压到 {0}；已自动设为 Larp 运行时目录。',
    dl_error_hint: '请检查网络，或在“设置 → 缓存与下载”中切换或关闭 GitHub 加速代理后重试。',
    st_downloading: '正在下载运行时 · {0}%',
    st_downloading_meta: '正在获取版本信息…',
    st_extracting: '正在解压运行时 · {0}%',
    st_verifying: '正在校验下载文件…',
    n_dl_done: '运行时已下载并解压到 {0}。',
    n_dl_fail: '下载失败：{0}',
    n_dl_cancelled: '已取消下载。',
    n_dl_busy: '已有下载任务进行中。',
    n_dl_game_running: '游戏运行中，暂不能下载。',

    nvx_title: '着色器堆输出 · 中文说明',
    nvx_global_cap: '全局 NVIDIA 着色器磁盘缓存上限：{0} MiB（驱动默认，100 GiB）',
    nvx_profile: 'larp.exe 专属驱动配置：{0}',
    nvx_match: '匹配到的程序：{0}（查找路径 {1}）',
    nvx_heap: '着色器堆大小：{0} MiB（已生效）',
    nvx_dx_default: 'DX 缓存目录：未自定义，使用驱动默认位置（通常在 %LOCALAPPDATA%\\NVIDIA\\DXCache）',
    nvx_dx_dir: 'DX 缓存目录：{0}',
    nvx_dx_cap: 'DX 缓存上限：{0} MiB',
    nvx_raw_title: '原始输出逐行对照',
    nvx_note: '说明：着色器堆是 NVIDIA 驱动在显存中缓存已编译着色器的配额（默认 512 MiB，占满会触发 0x887A0005 / -2005270523）。12 GB+ 显存选 2048 MiB，8–10 GB 显存建议 1024 MiB。',
    nvx_other: '其他输出：{0}',
  },
  en: {
    app_sub: 'launcher for larpcity/larp',
    nav_Play: 'Play', nav_Settings: 'Settings', nav_Saves: 'Saves', nav_Mods: 'Mods', nav_System: 'System', nav_Logs: 'Logs',
    title_Play: 'Play <b>LarpCity</b>', title_Settings: 'Settings', title_Saves: 'Saves', title_Mods: 'Mods', title_System: 'System', title_Logs: 'Logs',
    meta_Settings: 'Paths, launch options, theme and language. Changes save automatically.',
    meta_Saves: 'Back up and restore Larp saves and storage before updates or reinstalls.',
    meta_Mods: 'Manage mod files in Larp\\mods. Changes apply the next time you play.',
    meta_System: 'Hardware facts, Larp environment checks and maintenance tools.',
    meta_Logs: 'Read larp run logs with filters, search and copy.',
    link_github_sub: 'larpcity/larp', link_releases_sub: 'Latest builds', link_fluxer_sub: 'Community',
    tb_about: 'About', about_title: 'About this tool',
    about_p1: 'A visual settings launcher for LarpCity: it wraps the official command-line launch flow in a GUI with runtime auto-download, save backups, mod management, maintenance tools and log viewing.',
    about_p2: 'UI inspired by the VODKA launcher. Built with Python + WebView2, developed with help from DeepSeek V4.1 Flash 1214.',
    about_p3: 'Author: DDBirds',
    foot_hint: 'Best placed in the launcher root folder',
    foot_hint_tip: 'Put LarpCityLauncher.exe inside the Larp folder (the one containing bin\\larp.exe) for automatic portable mode.',
    palette_title: 'Palette Studio', palette_sub: 'Theme tokens & colours',
    win_min: 'Minimize', win_max: 'Maximize', win_close: 'Close',
    st_ready: 'Ready', st_not_ready: 'Setup needed: choose the Larp runtime and game folder', st_starting: 'Starting…', st_running: 'Running · {0}', st_stopping: 'Stopping…', st_zipping: 'Bundling logs…',
    btn_play: 'Play', btn_stop: 'Stop game', btn_starting: 'Starting…',
    btn_refresh: 'Refresh', btn_cancel: 'Cancel', btn_choose: 'Choose folder', btn_change: 'Change', btn_clear: 'Clear', btn_browse: 'Browse', btn_open: 'Open', btn_copy: 'Copy',

    n_larp_ok: 'Larp runtime folder set.',
    n_game_ok: 'Game folder set and written to Larp\\game-dir.txt.',
    n_larp_invalid: 'No bin\\larp.exe in that folder. Pick the extracted Larp\\ runtime folder (FULL package).',
    n_game_invalid: 'No game_scarlett_master.exe in that folder. Pick your unpacked game folder.',
    n_launch_larp: 'Cannot launch: bin\\larp.exe not found. Choose the Larp runtime folder first.',
    n_launch_game: 'Cannot launch: game_scarlett_master.exe not found. Choose the game folder first.',
    n_launch_fail: 'Launch failed: {0}',
    n_exit_ok: 'The game exited normally.',
    n_exit_bad: 'The game exited with code {0}. {1}',
    n_zip_ready: 'Log bundle: {0}',
    n_backup_ok: 'Backed up {0} files → {1} ({2})',
    n_backup_none: 'Nothing to back up yet (Larp\\data\\<title>\\saves or storage). Launch the game once first.',
    n_backup_running: 'Backups and restores are disabled while the game is running.',
    n_restore_ok: 'Restored {0}; the previous saves were kept as {1}.',
    n_restore_fail: 'Operation failed: {0}',
    n_mods_running: 'Game is running: mod changes apply on the next launch.',
    n_copied: 'Copied to clipboard.',
    n_nv_elevated: 'Requested elevation for nv-profile --mb {0}. Confirm the UAC prompt, then check "NVIDIA shader heap status".',
    n_open_fail: 'Could not open: {0}',
    n_close_running: 'The game is running: stop it before closing the launcher.',

    setup_title: 'First-time setup', setup_desc: 'Point the launcher at two folders: your extracted Larp runtime (FULL package) and your unpacked game folder.',
    step1_title: 'Larp runtime folder', step1_desc: 'The <code>Larp\\</code> folder containing <code>bin\\larp.exe</code> (from the <code>-FULL.zip</code> release).',
    step2_title: 'Game folder', step2_desc: 'The unpacked game folder containing <code>game_scarlett_master.exe</code>. Choosing it also writes <code>Larp\\game-dir.txt</code>.',
    step3_title: 'Console profile & input', step3_desc: 'Defaults to Series S + keyboard/mouse. You can change this later in Settings.',
    not_set: 'Not set',
    quick_title: 'Launch configuration', quick_all: 'All settings',
    cfg_profile: 'Console profile', cfg_input: 'Input mode',
    in_kbm: 'Keyboard + mouse', in_xbox: 'Xbox gamepad', in_ps: 'PlayStation gamepad',
    in_kbm_short: 'KB+M', in_xbox_short: 'Xbox pad', in_ps_short: 'PS pad',
    h_profile_s: 'Series S · tighter VRAM and memory budgets (8 GB class).',
    h_profile_x: 'Series X · higher quality and memory budgets (12 GB+ class).',
    h_input_kbm: 'Direct input: PC key prompts, 1:1 mouse camera, keyboard driving, uses controls.ini.',
    h_input_xbox: 'Xbox prompts (A/B/X/Y), pure gamepad mode, the mouse cursor stays free.',
    h_input_ps: 'PlayStation prompts, native DualSense / DS4, adaptive triggers enabled.',
    opt_skip: 'Skip intro movies', opt_skip_desc: 'Appends -- -skipToIIS to the launch command.',
    opt_safe: 'Safe Mode', opt_safe_desc: 'Sets LARP_SAFE_MODE=1: no mods, no MFG Unlocker, no frame generation, windowed, separate pipeline cache.',
    opt_zip: 'Bundle logs on non-zero exit', opt_zip_desc: 'Runs bin\\larp.exe zip-logs automatically when the game exits with an error.',
    env_title: 'Environment check', env_all_ok: 'All good — ready to play', env_some: 'Some items are missing', env_recheck: 'Recheck',
    sub_skip: 'skip intro', sub_intro: 'keep intro', sub_safe: 'Safe Mode',
    play_meta_setup: 'Choose the Larp runtime folder and your game folder to enable Play.',
    fact_gpu: 'GPU', fact_vram: 'VRAM', fact_ram: 'RAM', fact_profile: 'Profile', fact_input: 'Input',

    chk_larp_exe: 'Larp executable bin\\larp.exe', chk_game_exe: 'Game executable game_scarlett_master.exe', chk_shader: 'Replacement shaders bin\\shader-replace',
    chk_dlss: 'DLSS runtime bin\\dlss', chk_fsr: 'FSR runtime bin\\fsr', chk_d3d12: 'Agility SDK bin\\D3D12', chk_streamline: 'Streamline bin\\streamline',
    chk_controls: 'controls.ini', chk_dirs: 'data / logs / mods folders', chk_gamedir_txt: 'game-dir.txt',
    chk_ok: 'Found', chk_missing: 'Missing', chk_optional: 'Optional', chk_auto: 'Created on launch',

    set_paths: 'Game & paths',
    set_larp_label: 'Larp runtime folder', set_larp_desc: 'The Larp folder with <code>bin\\larp.exe</code> and <code>bin\\shader-replace</code>.',
    set_game_label: 'Game folder', set_game_desc: 'Folder containing <code>game_scarlett_master.exe</code>. Also updates <code>Larp\\game-dir.txt</code>.',
    set_data_label: 'Data folder', set_data_desc: 'Defaults to <code>Larp\\data</code> (passed via <code>LARP_DATA_DIR</code>). Saves live in <code>data\\&lt;title&gt;\\saves</code> and <code>storage</code>.',
    set_cfg_label: 'Launcher config file', set_cfg_desc: 'Settings are stored here (next to the exe in portable mode, otherwise %APPDATA%\\LarpCityLauncher).',
    ph_larp: 'e.g. D:\\Games\\Larp', ph_game: 'e.g. D:\\Games\\GTAVI',
    state_ok: 'Valid', state_bad: 'Invalid', state_none: 'Not set',

    set_launch: 'Launch options', set_extra: 'Extra launch arguments', set_extra_desc: 'Appended to the larp.exe command line, e.g. <code>--stream-budget 3000</code>. Leave empty unless you know what you need.', ph_extra: 'Leave empty',

    set_appearance: 'Appearance', set_appearance_desc: 'Pick a preset theme or open Palette Studio to tune the 14 colour tokens. Everything applies live.',
    theme_ember: 'Ember', theme_ember_t: 'Dark + ember orange (VODKA style)',
    theme_obsidian: 'Obsidian', theme_obsidian_t: 'Near-black + neutral white',
    theme_paper: 'Paper', theme_paper_t: 'Warm light paper',
    theme_zinc: 'Zinc', theme_zinc_t: 'Cool dark grey',
    theme_chalk: 'Chalk', theme_chalk_t: 'Soft neutral light',
    theme_ink: 'Ink', theme_ink_t: 'Pure black, high contrast',
    theme_slate: 'Slate', theme_slate_t: 'Deep slate blue + muted cyan',
    theme_mist: 'Mist', theme_mist_t: 'Low-glare cool grey + steel blue',
    btn_palette: 'Open Palette Studio',

    set_language: 'Language', lang_label: 'Interface language', lang_desc: 'Switch between 中文 and English instantly.',

    saves_title: 'Save backups', saves_desc: 'Zips <code>Larp\\data\\&lt;title&gt;\\saves</code> and <code>storage</code> into <code>Larp\\backups\\</code>. Before a restore, current saves are saved as <code>pre-restore-*.zip</code>.',
    saves_create: 'Back up now', saves_open: 'Open backups folder', saves_list_title: 'Backups', saves_empty: 'No backups yet. Click "Back up now" to create the first one.',
    saves_restore: 'Restore', saves_confirm: 'Restore', saves_running: 'Game is running: backups and restores are disabled.',
    saves_confirm_text: 'Overwrite current saves with this backup? Current saves are backed up first.',
    saves_sub: '{0} · {1}',
    saves_need_data: 'No Larp data folder yet: choose the runtime folder and launch the game once.',

    mods_title: 'Mods', mods_desc: 'Drop mod files (.dll / .asi etc.) into <code>Larp\\mods\\</code>. Disabling renames a file to <code>*.disabled</code>; enabling renames it back.',
    mods_open: 'Open mods folder', mods_empty: 'No mod files in Larp\\mods yet.', mods_enabled: 'Enabled', mods_disabled: 'Disabled',
    mods_note: 'External MFG Unlocker (<code>winmm.dll</code> / <code>MFGUnlocker.dll</code>) goes into <code>Larp\\mfg\\</code> or <code>Larp\\bin\\mfg\\</code> and needs <code>LARP_MFG_UNLOCKER=1</code> (also available from the F10 menu).',

    sys_hw_title: 'Hardware & system', sys_gpu: 'GPU', sys_vram: 'VRAM', sys_ram: 'RAM', sys_cpu: 'CPU', sys_os: 'OS', sys_wv2: 'WebView2 runtime', sys_unknown: 'Unknown',
    sys_env_title: 'Larp environment check', sys_tools: 'Maintenance tools', sys_tools_desc: 'Calls larp.exe subcommands directly; output appears below.',
    tool_config: 'larp.exe config', tool_zip: 'Bundle logs (zip-logs)', tool_report: 'Startup report', tool_nv: 'NVIDIA shader heap status',
    tool_nv2048: 'Shader heap 2048 MiB (admin)', tool_nv1024: 'Shader heap 1024 MiB (admin)',
    tool_running: 'Running…', tool_out_empty: 'Run a tool above; its output appears here.',
    sys_nv_note: 'If an NVIDIA card exits with <code>-2005270523</code> after loading, the default 512 MiB shader heap (the driver\'s VRAM quota for compiled shaders) filled up. Raise it once as Administrator: 2048 for 12 GB+ VRAM, 1024 for 8–10 GB. Running "NVIDIA shader heap status" below adds a line-by-line explanation in your language.',

    logs_title: 'Run logs', logs_desc: 'Live view of <code>Larp\\logs\\play.log</code>, falling back to the latest launcher-captured output.',
    logs_all: 'All', logs_err: 'Errors', logs_warn: 'Warnings', logs_info: 'Info',
    logs_search: 'Search logs…', logs_auto: 'Auto refresh', logs_copy: 'Copy logs', logs_open: 'Open logs folder',
    logs_empty: 'No logs yet. Launch the game once and output will appear here.', logs_live_title: 'Live output (this launch)',

    pal_presets: 'Theme presets', pal_tokens: 'Colour tokens', pal_reset: 'Reset', pal_copy: 'Copy CSS tokens',
    tok_bg: 'Window canvas', tok_bg_elevated: 'Elevated panels', tok_surface: 'Controls & inputs', tok_surface_hover: 'Hover surface',
    tok_border: 'Hairline borders', tok_border_strong: 'Strong borders', tok_fg: 'Primary ink', tok_fg_muted: 'Muted ink', tok_fg_subtle: 'Subtle ink',
    tok_accent: 'Accent', tok_accent_fg: 'Ink on accent', tok_ok: 'OK / ready', tok_warn: 'Warning', tok_danger: 'Error / danger',

    set_cache_section: 'Cache & downloads',
    set_cache_label: 'Cache folder (WebView2 & downloads)',
    set_cache_desc: 'Stores WebView2 data and downloaded runtime packages. Leave empty to use <code>LarpCityLauncher-data</code> beside the exe; if the exe folder is read-only it falls back to the legacy <code>%LOCALAPPDATA%\\LarpCityLauncher</code>. Restart the launcher to apply changes.',
    ph_cache: 'Empty = LarpCityLauncher-data beside the exe',
    cache_effective: 'In use: {0}',
    cache_src_custom: 'Custom folder', cache_src_env: 'Env LARPCITY_CACHE_DIR', cache_src_portable: 'Portable default (beside exe)',
    cache_src_legacy: 'Legacy fallback (AppData)', cache_src_fallback: 'Temp fallback',
    cache_pending: 'Changed — applies after restart: {0}',
    cache_open: 'Open cache folder',
    n_cache_ok: 'Cache folder updated; restart the launcher to apply.',
    n_cache_invalid: 'That cache folder is not writable — pick another location.',
    btn_restart_now: 'Restart now',
    n_restart_busy: 'Cannot restart while the game or a download is running.',
    set_dl_proxy: 'GitHub download acceleration',
    opt_proxy: 'Enable acceleration proxy',
    opt_proxy_desc: 'Applies to GitHub API calls and release asset downloads (e.g. the FULL runtime package, update installers); falls back to built-in mirrors when direct access fails.',
    set_update_section: 'Version & updates', upd_desc: 'Detect the installed launcher / LarpCity runtime versions. Downloads use the GitHub acceleration proxy above (direct when disabled).',
    upd_self_label: 'Launcher (LarpCityLauncher)', upd_runtime_label: 'LarpCity runtime',
    upd_check: 'Check for updates', upd_checking: 'Checking for updates…', upd_never: 'Not checked yet',
    upd_current: 'Current {0}', upd_latest: 'Latest {0}', upd_uptodate: 'Up to date', upd_available: 'New version {0} available',
    upd_self_btn: 'Update launcher', upd_self_busy: 'Updating launcher…',
    upd_runtime_btn: 'Update runtime', upd_runtime_busy: 'Updating runtime…',
    upd_repo_label: 'Launcher update source (GitHub owner/repo)', upd_repo_hint: 'Defaults to suckbus/larpcity-launcher; the release exe replaces this launcher and restarts it. Settings and cache are kept.',
    upd_not_installed: 'BUILD.txt not found', upd_no_root: 'Larp folder not set',
    upd_self_done: 'Launcher updated to {0}, restarting…', upd_self_downloaded: 'New version downloaded to {0} (source mode does not replace itself).',
    upd_err_repo_not_found: 'Repository or release not found (404); check the update source.', upd_cancel: 'Cancel',
    upd_runtime_confirm_hint: 'The update downloads the latest FULL runtime and overlays it onto the Larp folder; saves and settings are kept.',
    proxy_prefix_label: 'Proxy prefix',
    proxy_prefix_ph: 'e.g. https://gh-proxy.com/ or https://mirror.example/{url}',
    proxy_prefix_hint: 'The prefix is prepended to the original URL (gh-proxy style: <code>https://gh-proxy.com/https://github.com/...</code>); if it contains <code>{url}</code> that token is replaced with the original URL.',
    proxy_on: 'Proxy on: {0}',
    proxy_off: 'Proxy off (direct GitHub)',

    dl_missing_title: 'Missing runtime files: {0}',
    dl_missing_ok: 'Core runtime files are complete.',
    dl_btn: 'Download & extract runtime',
    dl_btn_retry: 'Retry download',
    dl_target: 'Source: latest GitHub larpcity/larp FULL package (GPU-matched) → extract to <code>{0}</code>',
    dl_target_note_game: 'Game files are not downloadable — choose your game folder manually.',
    dl_phase_meta: 'Fetching the latest release…',
    dl_phase_download: 'Downloading {0}',
    dl_phase_verify: 'Verifying SHA-256…',
    dl_phase_extract: 'Extracting {0}',
    dl_phase_done: 'Downloaded and extracted',
    dl_phase_error: 'Download failed',
    dl_phase_cancelled: 'Download cancelled',
    dl_cancel: 'Cancel download',
    dl_release: 'Release {0}',
    dl_via_proxy: 'via proxy', dl_direct: 'direct',
    dl_extracted_to: 'Extracted to {0}; set as the Larp runtime folder.',
    dl_error_hint: 'Check your connection, or toggle the GitHub proxy in Settings → Cache & downloads and retry.',
    st_downloading: 'Downloading runtime · {0}%',
    st_downloading_meta: 'Fetching release info…',
    st_extracting: 'Extracting runtime · {0}%',
    st_verifying: 'Verifying download…',
    n_dl_done: 'Runtime downloaded and extracted to {0}.',
    n_dl_fail: 'Download failed: {0}',
    n_dl_cancelled: 'Download cancelled.',
    n_dl_busy: 'A download is already running.',
    n_dl_game_running: 'Cannot download while the game is running.',

    nvx_title: 'Shader heap output · explained',
    nvx_global_cap: 'Global NVIDIA shader disk cache cap: {0} MiB (driver default, 100 GiB)',
    nvx_profile: 'Per-app driver profile for larp.exe: {0}',
    nvx_match: 'Matched application: {0} (lookup path {1})',
    nvx_heap: 'Shader heap size: {0} MiB (active)',
    nvx_dx_default: 'DX cache folder: not customised, driver default (usually %LOCALAPPDATA%\\NVIDIA\\DXCache)',
    nvx_dx_dir: 'DX cache folder: {0}',
    nvx_dx_cap: 'DX cache cap: {0} MiB',
    nvx_raw_title: 'Raw output · line by line',
    nvx_note: 'Note: the shader heap is the NVIDIA driver quota for compiled shaders cached in VRAM (512 MiB default; overflow causes 0x887A0005 / -2005270523). Use 2048 MiB for 12 GB+ VRAM and 1024 MiB for 8–10 GB.',
    nvx_other: 'Other output: {0}',
  },
};
const TOKEN_KEYS = TOKEN_DEFS.map(d => d[0]);

/* --------------------------------------------------------------------------
 * Icons
 * ------------------------------------------------------------------------ */

const S = (inner, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${extra}>${inner}</svg>`;
const I = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.6v14.8a1 1 0 0 0 1.52.85l11.9-7.4a1 1 0 0 0 0-1.7L8.52 3.75A1 1 0 0 0 7 4.6Z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="5.5" width="13" height="13" rx="2.2"/></svg>',
  settings: S('<path d="M4 7h9M17 7h3M4 17h3M11 17h9M4 12h3M11 12h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/><circle cx="9" cy="12" r="2.2"/>'),
  saves: S('<path d="M3.5 7.2 5.3 4h13.4l1.8 3.2V19a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1Z"/><path d="M3.5 8h17"/><path d="M9.5 12.5h5"/>'),
  mods: S('<path d="M12 3 4 7.5v9L12 21l8-4.5v-9Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>'),
  system: S('<rect x="6.5" y="6.5" width="11" height="11" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="0.8"/><path d="M9 3.5v3M15 3.5v3M9 17.5v3M15 17.5v3M3.5 9h3M3.5 15h3M17.5 9h3M17.5 15h3"/>'),
  logs: S('<rect x="3" y="4.5" width="18" height="15" rx="2.2"/><path d="m7.5 9.5 3 2.5-3 2.5M12.5 15h4"/>'),
  palette: S('<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.9 0-1.2-.9-1.6-.9-2.6 0-1 .8-1.5 1.9-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8Z"/><circle cx="7.8" cy="11" r="1"/><circle cx="10.2" cy="7.3" r="1"/><circle cx="14.6" cy="7.5" r="1"/><circle cx="17" cy="11" r="1"/>'),
  refresh: S('<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>'),
  folder: S('<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l1.8 2H19.5A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5Z"/>'),
  external: S('<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>'),
  chevron: S('<path d="m9 6 6 6-6 6"/>'),
  check: S('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  close: S('<path d="M5 5l14 14M19 5 5 19"/>'),
  alert: S('<path d="M12 4 2.8 19.2a1 1 0 0 0 .87 1.5h16.66a1 1 0 0 0 .87-1.5Z"/><path d="M12 10v4.2"/><circle cx="12" cy="17.2" r="0.6" fill="currentColor"/>'),
  info: S('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.6" r="0.6" fill="currentColor"/>'),
  copy: S('<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>'),
  download: S('<path d="M12 4v11"/><path d="m7.5 11 4.5 4.5L16.5 11"/><path d="M5 19.5h14"/>'),
  code: S('<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>'),
  chat: S('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/>'),
  archive: S('<rect x="3.5" y="4.5" width="17" height="5" rx="1.5"/><path d="M5 9.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M10 13.5h4"/>'),
  restore: S('<path d="M4 11a8 8 0 1 1 2.4 6"/><path d="M4 5v6h6"/>'),
  winMin: '<svg viewBox="0 0 12 12"><path d="M2 6h8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
  winMax: '<svg viewBox="0 0 12 12"><rect x="2.2" y="2.2" width="7.6" height="7.6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  winClose: '<svg viewBox="0 0 12 12"><path d="m2.5 2.5 7 7m0-7-7 7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  bili: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.8 4.6l2-2.1c.4-.4.4-1 0-1.4-.4-.4-1-.4-1.4 0l-2.6 2.7H8.2L5.6 1.1c-.4-.4-1-.4-1.4 0-.4.4-.4 1 0 1.4l2 2.1C3.6 4.9 1.5 7.2 1.5 10v7c0 2.5 2 4.5 4.5 4.5h12c2.5 0 4.5-2 4.5-4.5v-7c0-2.8-2.1-5.1-4.7-5.4zM19.5 17c0 .8-.7 1.5-1.5 1.5H6c-.8 0-1.5-.7-1.5-1.5v-7c0-1.4 1.1-2.5 2.5-2.5h10c1.4 0 2.5 1.1 2.5 2.5v7zM8 10.5c-.6 0-1 .4-1 1v2c0 .6.4 1 1 1s1-.4 1-1v-2c0-.6-.4-1-1-1zm8 0c-.6 0-1 .4-1 1v2c0 .6.4 1 1 1s1-.4 1-1v-2c0-.6-.4-1-1-1z"/></svg>',
  user: S('<circle cx="12" cy="8" r="3.5"/><path d="M4.5 19.5a7.5 7.5 0 0 1 15 0"/>'),
  info: S('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>'),
  chev: '<svg viewBox="0 0 12 12"><path d="m3 4.5 3 3 3-3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
};

function aboutPopHtml() {
  return `
    <div class="author-pop about-pop${state.aboutOpen ? ' is-open' : ''}" id="about-pop" role="dialog" aria-hidden="${!state.aboutOpen}" aria-label="${esc(t('about_title'))}">
      <div class="ap-head">${esc(t('about_title'))}<span class="about-ver">v${esc(state.version)}</span></div>
      <div class="about-body">
        <p>${esc(t('about_p1'))}</p>
        <p>${esc(t('about_p2'))}</p>
        <p class="about-note">${esc(t('about_p3'))}</p>
      </div>
    </div>`;
}

function setAboutOpen(open) {
  state.aboutOpen = !!open;
  const pop = el('about-pop'), tag = el('about-tag');
  pop?.classList.toggle('is-open', state.aboutOpen);
  pop?.setAttribute('aria-hidden', String(!state.aboutOpen));
  tag?.classList.toggle('is-open', state.aboutOpen);
  tag?.setAttribute('aria-expanded', String(state.aboutOpen));
  if (state.aboutOpen) positionAboutPop();
}

function positionAboutPop() {
  const pop = el('about-pop'), tag = el('about-tag'), frame = el('app-frame');
  if (!pop || !tag || !frame) return;
  const left = tag.getBoundingClientRect().left - frame.getBoundingClientRect().left;
  const width = pop.offsetWidth || 380;
  pop.style.left = Math.max(6, Math.min(Math.round(left), window.innerWidth - width - 8)) + 'px';
}

/* --------------------------------------------------------------------------
 * State
 * ------------------------------------------------------------------------ */

const DEFAULT_CONFIG = {
  lang: '', theme: 'ember', customTokens: {}, larpRoot: '', gameDir: '',
  profile: 'series-s', inputMode: 'kbm', skipIntro: true, safeMode: false, autoZipLogs: true, extraArgs: '',
  cacheDir: '', proxyEnabled: false, proxyPrefix: 'https://gh-proxy.com/',
  updateRepo: 'suckbus/larpcity-launcher',
};

const state = {
  mock: false, booted: false, mockTab: null,
  lang: 'zh', tab: 'Play',
  config: { ...DEFAULT_CONFIG },
  checks: {}, hardware: {}, ready: false, configPath: '', version: '1.3.0', appName: 'LarpCity Launcher',
  aboutOpen: false,
  cache: { effective: '', dataRoot: '', downloads: '', source: '', defaultPortable: '', legacy: '', custom: '', desired: '', desiredSource: '', pendingRestart: false, envOverride: '' },
  downloadTarget: '',
  download: { id: 0, busy: false, phase: 'idle', asset: '', url: '', viaProxy: false, received: 0, total: 0, percent: 0, speed: 0, message: '', error: '', target: '', zip: '', release: '', vendor: '', prerelease: false, extractDone: 0, extractTotal: 0, doneAt: 0, startedAt: 0 },
  updateCheck: null, updateChecking: false, lastUpdEvent: '',
  updateSelf: { id: 0, busy: false, phase: 'idle', percent: 0, received: 0, total: 0, speed: 0, version: '', asset: '', message: '', error: '', target: '', doneAt: 0 },
  dlBusyLocal: false, lastDlEvent: '', lastDlPhase: 'idle', lastDlBusy: false,
  theme: 'ember', customTokens: {},
  status: { running: false, starting: false, stopping: false, phase: 'idle', pid: null, startedAt: null, exitCode: null, endedAt: null, zip: '' },
  lastSeq: 0, lastExitAt: null, liveLines: [],
  startingBusy: false, stoppingBusy: false,
  notice: null, noticeTimer: null,
  backups: { loaded: false, dir: '', items: [] },
  mods: { loaded: false, dir: '', exists: false, items: [] },
  toolOutput: null, toolBusy: null,
  logs: { loaded: false, exists: false, path: '', mtime: 0, text: '' },
  logFilter: 'all', logSearch: '', logAuto: true, logFetching: false,
  logHtmlCache: '', logLiveCache: '',
  paletteOpen: false, pendingRestore: null, maxed: false, mockPalette: false, mockNvTool: false, mockNvText: '',
};

const app = document.getElementById('app');

/* --------------------------------------------------------------------------
 * Small helpers
 * ------------------------------------------------------------------------ */

function t(key, ...args) {
  const dict = I18N[state.lang] || I18N.zh;
  let s = dict[key];
  if (s === undefined) s = I18N.zh[key] ?? key;
  args.forEach((a, i) => { s = s.replaceAll(`{${i}}`, String(a)); });
  return s;
}
function tokenLabel(key) {
  const def = TOKEN_DEFS.find(d => d[0] === key);
  return def ? (state.lang === 'zh' ? def[1] : def[2]) : key;
}
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function el(id) { return document.getElementById(id); }
function basename(p) { return String(p || '').split(/[\\/]/).pop() || ''; }
function fmtBytes(n) {
  n = Number(n) || 0;
  if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB';
  if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
  if (n >= 1024) return (n / 1024).toFixed(0) + ' KB';
  return n + ' B';
}
function fmtGb(mb) {
  if (!mb) return '';
  const g = mb / 1024;
  return (Math.round(g * 10) / 10).toString().replace(/\.0$/, '');
}
function pad2(n) { return String(n).padStart(2, '0'); }
function fmtDateTime(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}
function fmtClock(ms) {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}
function fmtDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
}
function hexOk(v) { return /^#[0-9a-fA-F]{6}$/.test(v); }
function profileLabel() { return state.config.profile === 'series-x' ? 'Series X' : 'Series S'; }
function inputLabel() { return t('in_' + (state.config.inputMode || 'kbm') + '_short'); }
function profileHint() { return state.config.profile === 'series-x' ? t('h_profile_x') : t('h_profile_s'); }
function inputModeHint() { return t('h_input_' + (state.config.inputMode || 'kbm')); }
function cacheSourceLabel(src) {
  const map = { custom: 'cache_src_custom', env: 'cache_src_env', portable: 'cache_src_portable', legacy: 'cache_src_legacy', fallback: 'cache_src_fallback' };
  return t(map[src] || 'cache_src_portable');
}

/* --------------------------------------------------------------------------
 * Auto-download of missing runtime files
 * ------------------------------------------------------------------------ */

function missingRuntimeItems() {
  // Core runtime pieces that ship inside the LarpCity FULL package.
  return checkDefs(false).filter(it => ['larpExe', 'shaderReplace', 'dlss', 'fsr', 'd3d12'].includes(it.key) && !it.ok);
}

function dlPhaseText(dl) {
  switch (dl.phase) {
    case 'meta': return t('dl_phase_meta');
    case 'download': return t('dl_phase_download', dl.asset || '…');
    case 'verify': return t('dl_phase_verify');
    case 'extract': return t('dl_phase_extract', dl.asset || '…');
    case 'done': return t('dl_phase_done');
    case 'error': return t('dl_phase_error');
    case 'cancelled': return t('dl_phase_cancelled');
    default: return '';
  }
}

function downloadBoxInner() {
  const dl = state.download || {};
  const missing = missingRuntimeItems();
  const proxyOn = !!state.config.proxyEnabled;
  const prefix = String(state.config.proxyPrefix || '').trim();
  const target = state.downloadTarget || state.config.larpRoot || '';

  if (dl.busy) {
    const determinate = dl.phase === 'download' || dl.phase === 'extract';
    const pct = dl.total ? Math.min(100, Math.round((dl.received || 0) * 100 / dl.total)) : (dl.percent || 0);
    const bytes = dl.total ? `${fmtBytes(dl.received || 0)} / ${fmtBytes(dl.total)}` : fmtBytes(dl.received || 0);
    const speed = dl.phase === 'download' && dl.speed ? ` · ${fmtBytes(dl.speed)}/s` : '';
    return `<div class="dl-box is-busy">
      <div class="dl-head">
        <span class="dl-spin" aria-hidden="true"></span>
        <div class="dl-copy">
          <strong>${esc(dlPhaseText(dl))}</strong>
          <small>${dl.release ? esc(t('dl_release', dl.release)) + ' · ' : ''}${esc(dl.viaProxy ? t('dl_via_proxy') : t('dl_direct'))}${dl.phase === 'download' || dl.phase === 'extract' ? ` · ${esc(bytes)}${esc(speed)}` : ''}</small>
        </div>
        <span class="dl-pct">${determinate ? pct + '%' : '…'}</span>
      </div>
      <div class="progress-track ${determinate ? '' : 'indeterminate'}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${determinate ? pct : 0}">
        <div class="progress-fill" style="width:${determinate ? pct : 100}%"></div>
      </div>
      <div class="dl-foot">
        <span class="dl-note">${esc(dl.url ? basename(dl.url) : '')}</span>
        <button type="button" class="btn sm ghost" data-action="dl-cancel">${esc(t('dl_cancel'))}</button>
      </div>
    </div>`;
  }

  if (!missing.length) {
    return `<div class="dl-box is-ok"><span class="state ok"><span class="dot"></span>${esc(t('dl_missing_ok'))}</span></div>`;
  }

  const names = missing.map(it => t('chk_' + (CHECK_KEYS[it.key] || it.key))).join('、');
  const lastError = dl.phase === 'error' ? String(dl.error || '') : '';
  const lastCancelled = dl.phase === 'cancelled';
  return `<div class="dl-box ${lastError ? 'has-error' : ''}">
    <div class="dl-head">
      <span class="dl-icon">${I.download}</span>
      <div class="dl-copy">
        <strong>${esc(t('dl_missing_title', names))}</strong>
        <small>${t('dl_target', esc(target || '—'))} · ${esc(t('dl_target_note_game'))}</small>
      </div>
      <button type="button" class="btn primary dl-btn" data-action="dl-start">${I.download}<span>${esc(lastError || lastCancelled ? t('dl_btn_retry') : t('dl_btn'))}</span></button>
    </div>
    <div class="dl-chips">
      <span class="dl-chip ${proxyOn ? 'on' : ''}">${I.chat}${esc(proxyOn ? t('proxy_on', prefix || '—') : t('proxy_off'))}</span>
      ${state.hardware && state.hardware.gpuVendor ? `<span class="dl-chip">${esc(t('fact_gpu'))} ${esc(state.hardware.gpuVendor)}</span>` : ''}
    </div>
    ${lastError ? `<div class="dl-error"><strong>${esc(lastError)}</strong><span>${esc(t('dl_error_hint'))}</span></div>` : ''}
  </div>`;
}

function downloadBoxHtml() {
  return `<div id="dl-box" class="dl-wrap">${downloadBoxInner()}</div>`;
}

function updateDownloadBox() {
  const box = el('dl-box');
  if (!box) return;
  const html = downloadBoxInner();
  if (box.dataset.html !== html) {
    box.dataset.html = html;
    box.innerHTML = html;
  }
}

/* --------------------------------------------------------------------------
 * API bridge
 * ------------------------------------------------------------------------ */

async function api(method, ...args) {
  if (window.pywebview && window.pywebview.api && typeof window.pywebview.api[method] === 'function') {
    return await window.pywebview.api[method](...args);
  }
  throw new Error(`pywebview API unavailable (${method})`);
}

/* --------------------------------------------------------------------------
 * Theme
 * ------------------------------------------------------------------------ */

function effectiveTokens() {
  const base = THEMES[state.theme] || THEMES.ember;
  const out = { ...base };
  for (const k of TOKEN_KEYS) {
    const v = state.customTokens && state.customTokens[k];
    if (typeof v === 'string' && hexOk(v)) out[k] = v.toLowerCase();
  }
  return out;
}
function hasCustomTokens() {
  return TOKEN_KEYS.some(k => state.customTokens && hexOk(state.customTokens[k] || ''));
}
function applyTheme() {
  const tokens = effectiveTokens();
  const root = document.documentElement;
  root.dataset.theme = state.theme || 'ember';
  for (const k of TOKEN_KEYS) root.style.setProperty(`--${k}`, tokens[k]);
  root.style.colorScheme = LIGHT_THEMES.has(root.dataset.theme) ? 'light' : 'dark';
  document.body.style.background = tokens.bg;
}

function reduceMotion() {
  return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Switch palettes with a cheap circular "water ripple" wash from the clicked
 * control. The palette swap itself is instant (CSS variables only); the ripple
 * is a single composited overlay animating transform + opacity — no View
 * Transition snapshots of the whole page, so rapid repeated switches stay
 * smooth even in WebView2. Falls back to a bare swap under reduced motion.
 */
function runThemeTransition(origin, update) {
  if (typeof update !== 'function') return;
  update();
  if (reduceMotion()) return;
  const rect = origin && typeof origin.getBoundingClientRect === 'function'
    ? origin.getBoundingClientRect()
    : null;
  const x = rect && rect.width ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect && rect.height ? rect.top + rect.height / 2 : window.innerHeight / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)) + 24;
  let fx = el('theme-ripple-fx');
  if (!fx) {
    fx = document.createElement('div');
    fx.id = 'theme-ripple-fx';
    document.body.appendChild(fx);
  }
  // Reuse the same element so rapid switches restart the ripple instead of
  // stacking concurrent full-page animations.
  fx.className = 'theme-ripple';
  fx.style.left = x + 'px';
  fx.style.top = y + 'px';
  fx.style.setProperty('--ripple-r', Math.ceil(radius) + 'px');
  fx.style.background = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#000';
  fx.getAnimations().forEach((a) => a.cancel());
  const anim = fx.animate(
    {
      transform: ['translate(-50%, -50%) scale(0)', 'translate(-50%, -50%) scale(1)'],
      opacity: [0.9, 0.72, 0],
    },
    { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
  );
  anim.onfinish = () => { fx.className = ''; fx.removeAttribute('style'); };
}

let tokenSaveTimer = null;
function scheduleTokenSave() {
  if (state.mock) return;
  clearTimeout(tokenSaveTimer);
  tokenSaveTimer = setTimeout(() => {
    api('save_config', { customTokens: { ...state.customTokens } }).catch(() => {});
  }, 350);
}
function applyToken(key, value) {
  if (!TOKEN_KEYS.includes(key) || !hexOk(value)) return;
  state.customTokens[key] = value.toLowerCase();
  state.config.customTokens = { ...state.customTokens };
  applyTheme();
  scheduleTokenSave();
}
function refreshThemeSelection() {
  const custom = hasCustomTokens();
  document.querySelectorAll('.theme-card[data-theme-preset]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.themePreset === state.theme && !custom));
  });
  if (state.paletteOpen) drawDrawer();
}
function setThemePreset(id, origin) {
  if (!THEMES[id]) return;
  if (state.theme === id && !hasCustomTokens()) return;
  runThemeTransition(origin, () => {
    state.theme = id;
    state.customTokens = {};
    state.config.theme = id;
    state.config.customTokens = {};
    if (!state.mock) api('save_config', { theme: id, customTokens: {} }).catch(() => {});
    applyTheme();
    refreshThemeSelection();
  });
}
function setCustomTokensAll(clear, origin) {
  if (clear) {
    runThemeTransition(origin, () => {
      state.customTokens = {};
      state.config.customTokens = {};
      if (!state.mock) api('save_config', { customTokens: {} }).catch(() => {});
      applyTheme();
      refreshThemeSelection();
    });
  }
}

/* --------------------------------------------------------------------------
 * Notice
 * ------------------------------------------------------------------------ */

function setNotice(text, error = false) {
  clearTimeout(state.noticeTimer);
  state.notice = text ? { text, error } : null;
  renderNotice();
  if (text && !error) {
    state.noticeTimer = setTimeout(() => { state.notice = null; renderNotice(); }, 5200);
  }
}
function renderNotice() {
  const box = el('notice');
  if (!box) return;
  if (!state.notice) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.className = 'notice' + (state.notice.error ? ' error' : '');
  box.innerHTML = `${state.notice.error ? I.alert : I.info}<span class="notice-text">${esc(state.notice.text)}</span>
    <button type="button" class="notice-close" data-action="dismiss-notice" aria-label="${esc(t('win_close'))}">${I.close}</button>`;
}

/* --------------------------------------------------------------------------
 * Checks & derived info
 * ------------------------------------------------------------------------ */

function checkDefs(full) {
  const c = state.checks || {};
  const items = [
    { key: 'larpExe', ok: !!c.larpExe, level: 'bad' },
    { key: 'gameExe', ok: !!c.gameExe, level: 'bad' },
    { key: 'shaderReplace', ok: !!c.shaderReplace, level: 'warn' },
    { key: 'dlss', ok: !!c.dlss, level: 'warn' },
    { key: 'fsr', ok: !!c.fsr, level: 'warn' },
    { key: 'd3d12', ok: !!c.d3d12, level: 'warn' },
  ];
  if (full) {
    items.push(
      { key: 'streamline', ok: !!c.streamline, optional: true },
      { key: 'controls', ok: !!c.controlsIni, optional: true },
      { key: 'gamedirTxt', ok: !!c.gameDirTxt, optional: true },
    );
  }
  items.push({ key: 'dirs', ok: !!(c.dataDir && c.logsDir && c.modsDir), auto: true });
  return items;
}
function envProblemCount() {
  return checkDefs(false).filter(it => !it.ok && !it.auto).length;
}
function pathState(kind) {
  const c = state.checks || {};
  if (kind === 'larp') {
    if (!c.larpRootSet) return { cls: '', text: t('state_none') };
    return c.larpExe ? { cls: 'ok', text: t('state_ok') } : { cls: 'bad', text: t('state_bad') };
  }
  if (!c.gameDirSet) return { cls: '', text: t('state_none') };
  return c.gameExe ? { cls: 'ok', text: t('state_ok') } : { cls: 'bad', text: t('state_bad') };
}

/* --------------------------------------------------------------------------
 * Shell
 * ------------------------------------------------------------------------ */

const PAGES = [
  ['Play', 'play'], ['Settings', 'settings'], ['Saves', 'saves'],
  ['Mods', 'mods'], ['System', 'system'], ['Logs', 'logs'],
];

function heading() {
  switch (state.tab) {
    case 'Play': {
      const meta = state.ready
        ? `${profileLabel()} · ${inputLabel()} · ${state.config.skipIntro ? t('sub_skip') : t('sub_intro')}${state.config.safeMode ? ' · ' + t('sub_safe') : ''}`
        : t('play_meta_setup');
      return { title: t('title_Play'), meta };
    }
    case 'Settings': return { title: t('title_Settings'), meta: t('meta_Settings') };
    case 'Saves': return { title: t('title_Saves'), meta: t('meta_Saves') };
    case 'Mods': return { title: t('title_Mods'), meta: t('meta_Mods') };
    case 'System': return { title: t('title_System'), meta: t('meta_System') };
    case 'Logs': return { title: t('title_Logs'), meta: t('meta_Logs') };
    default: return { title: '', meta: '' };
  }
}

function factsChips() {
  if (state.tab !== 'Play') return '';
  const hw = state.hardware || {};
  const chips = [];
  if (hw.gpu) chips.push(`<span class="fact-chip" title="${esc(hw.gpu)}">${I.system}<b>${esc(t('fact_gpu'))}</b> ${esc(hw.gpu)}</span>`);
  if (hw.vramMb) chips.push(`<span class="fact-chip"><b>${esc(t('fact_vram'))}</b> ${esc(fmtGb(hw.vramMb))} GB</span>`);
  if (hw.ramMb) chips.push(`<span class="fact-chip"><b>${esc(t('fact_ram'))}</b> ${esc(fmtGb(hw.ramMb))} GB</span>`);
  chips.push(`<span class="fact-chip"><b>${esc(t('fact_profile'))}</b> ${esc(profileLabel())}</span>`);
  chips.push(`<span class="fact-chip"><b>${esc(t('fact_input'))}</b> ${esc(inputLabel())}</span>`);
  return chips.join('');
}

function shellHtml() {
  const h = heading();
  const issues = envProblemCount();
  const links = [
    ['https://github.com/larpcity/larp', 'code', 'GitHub', t('link_github_sub')],
    ['https://github.com/larpcity/larp/releases', 'download', 'Releases', t('link_releases_sub')],
    ['https://fluxer.gg/AIsq2bg7', 'chat', 'Fluxer', t('link_fluxer_sub')],
  ];
  return `
  <div class="app-frame${state.maxed ? ' is-maximized' : ''}" id="app-frame">
    <div class="titlebar pywebview-drag-region">
      <div class="titlebar-left pywebview-drag-region">
        <img class="titlebar-icon pywebview-drag-region" src="assets/larpcity.ico" alt="" draggable="false">
        <span class="titlebar-name pywebview-drag-region">${esc(state.appName)}</span>
        <span class="titlebar-ver">v${esc(state.version)}</span>
        <button type="button" class="tb-tag tb-about${state.aboutOpen ? ' is-open' : ''}" id="about-tag" data-action="about-toggle" title="${esc(t('tb_about'))}" aria-haspopup="dialog" aria-expanded="${!!state.aboutOpen}">${I.info}<span>${esc(t('tb_about'))}</span></button>
      </div>
      <div class="win-controls">
        <button type="button" class="win-btn" data-win="min" title="${esc(t('win_min'))}" aria-label="${esc(t('win_min'))}">${I.winMin}</button>
        <button type="button" class="win-btn" data-win="max" title="${esc(t('win_max'))}" aria-label="${esc(t('win_max'))}">${I.winMax}</button>
        <button type="button" class="win-btn close" data-win="close" title="${esc(t('win_close'))}" aria-label="${esc(t('win_close'))}">${I.winClose}</button>
      </div>
    </div>
    ${aboutPopHtml()}
    <div class="shell">
      <aside class="rail">
        <div class="wordmark pywebview-drag-region">
          <span class="wordmark-name pywebview-drag-region">LARPCITY</span>          <span class="wordmark-by pywebview-drag-region">launcher</span>
        </div>
        <nav class="rail-nav" role="tablist" aria-orientation="vertical">
          ${PAGES.map(([id, icon]) => `
            <button type="button" class="nav-item" id="tab-${id}" role="tab" data-tab="${id}"
              aria-selected="${state.tab === id}" aria-controls="pane">
              ${I[icon]}<span class="nav-label">${esc(t('nav_' + id))}</span>
              <span class="nav-meta">
                ${id === 'System' ? `<span class="nav-pill" id="nav-badge-system" ${issues ? '' : 'hidden'}>${issues}</span>` : ''}
                ${id === 'Logs' ? `<span class="dot live" id="nav-dot-logs" ${state.status.running ? '' : 'hidden'}></span>` : ''}
              </span>
            </button>`).join('')}
        </nav>
        <div class="rail-footer">
          <div class="rail-links">
            ${links.map(([url, icon, title, sub]) => `
              <button type="button" class="rail-link" data-url="${url}" title="${esc(title)}">
                <span class="rail-link-icon">${I[icon]}</span>
                <span class="rail-link-text"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>
              </button>`).join('')}
          </div>
          <button type="button" class="rail-link palette-link" data-action="open-palette">
            <span class="rail-link-icon">${I.palette}</span>
            <span class="rail-link-text"><strong>${esc(t('palette_title'))}</strong><small>${esc(t('palette_sub'))}</small></span>
          </button>
        </div>
      </aside>
      <div class="workspace">
        <main class="canvas" id="canvas">
          <div class="canvas-inner">
            <header class="page-head">
              <h1 class="page-title">${h.title}</h1>
              <p class="page-meta" id="page-meta">${esc(h.meta)}</p>
              <div class="facts-bar" id="facts-bar">${factsChips()}</div>
            </header>
            <div class="notice" id="notice" role="status" hidden></div>
            <div id="pane" role="tabpanel"></div>
          </div>
        </main>
      </div>
    </div>
    <footer class="actionbar">
      <div class="foot-status" id="foot-status"><span class="dot" id="status-dot"></span><span class="status-text" id="status-text"></span><span class="foot-hint" title="${esc(t('foot_hint_tip'))}">${I.info}<span>${esc(t('foot_hint'))}</span></span></div>
      <div class="launch-group">
        <button type="button" class="btn primary btn-launch" id="btn-launch" data-action="launch-toggle"></button>
      </div>
    </footer>
  </div>`;
}

function render() {
  applyTheme();
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  app.innerHTML = shellHtml();
  renderPane(true);
  updateChrome();
  renderNotice();
  syncDrawer();
  if (state.tab === 'Logs') { updateLogMeta(); updateLogView(true); }
  initSegIndicators(app);
}

function renderPane(animate = true) {
  const pane = el('pane');
  if (!pane) return;
  const renderers = { Play: renderPlay, Settings: renderSettings, Saves: renderSaves, Mods: renderMods, System: renderSystem, Logs: renderLogs };
  pane.classList.toggle('no-anim', !animate);
  pane.innerHTML = (renderers[state.tab] || renderPlay)();
  if (!animate) {
    // let entrance animations settle without replaying; static cards stay put
    pane.classList.add('no-anim');
  }
  updateChrome();
  if (state.tab === 'Logs') { updateLogMeta(); updateLogView(true); }
  initSegIndicators(pane);
}

/* Keep the page sub-title and hardware/profile chips in sync without re-rendering. */
function updateHeaderTexts() {
  const h = heading();
  const meta = el('page-meta');
  if (meta) meta.textContent = h.meta;
  const facts = el('facts-bar');
  if (facts) facts.innerHTML = factsChips();
}

/* Sliding thumb for .segmented controls (keeps clicks instant, no re-render). */
let segGlobalBound = false;
function initSegIndicators(root) {
  const scope = root || document;
  scope.querySelectorAll('.segmented').forEach(seg => moveSegThumb(seg, false));
  if (!segGlobalBound) {
    segGlobalBound = true;
    window.addEventListener('resize', () => {
      document.querySelectorAll('.segmented').forEach(seg => moveSegThumb(seg, false));
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => document.querySelectorAll('.segmented').forEach(seg => moveSegThumb(seg, false))).catch(() => {});
    }
  }
}
function moveSegThumb(seg, animate = true) {
  if (!seg || !seg.isConnected) return;
  let thumb = seg.querySelector(':scope > .seg-thumb');
  const active = seg.querySelector('.seg-btn[aria-checked="true"]');
  if (!thumb) {
    thumb = document.createElement('span');
    thumb.className = 'seg-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    seg.prepend(thumb);
  }
  if (!active) { thumb.style.opacity = '0'; return; }
  if (!animate) thumb.style.transition = 'none';
  thumb.style.opacity = '1';
  thumb.style.width = active.offsetWidth + 'px';
  thumb.style.height = active.offsetHeight + 'px';
  thumb.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
  if (!animate) { void thumb.offsetWidth; thumb.style.transition = ''; }
}

function spawnRipple(target, e) {
  if (!(target instanceof Element) || !e) return;
  const btn = target.closest('.btn, .seg-btn, .chip-btn');
  if (!btn || btn.disabled) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = btn.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 1.7;
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.width = dot.style.height = size + 'px';
  dot.style.left = (e.clientX - r.left - size / 2) + 'px';
  dot.style.top = (e.clientY - r.top - size / 2) + 'px';
  btn.appendChild(dot);
  setTimeout(() => dot.remove(), 560);
}

function updateChrome() {
  const issues = envProblemCount();
  const badge = el('nav-badge-system');
  if (badge) { badge.hidden = issues === 0; badge.textContent = String(issues); }
  const dot = el('nav-dot-logs');
  if (dot) dot.hidden = !(state.status.running || state.status.starting);
  updateFooter();
}

function updateFooter() {
  const btn = el('btn-launch'), st = el('status-text'), dot = el('status-dot'), wrap = el('foot-status');
  if (!btn || !st || !dot) return;
  const s = state.status;
  const dl = state.download || {};
  const running = !!s.running, starting = !!s.starting, stopping = !!s.stopping;
  const downloading = !!dl.busy;
  let text = '', live = false, warn = false;
  if (dl.busy) {
    live = true;
    if (dl.phase === 'download') text = t('st_downloading', dl.total ? Math.min(100, Math.round((dl.received || 0) * 100 / dl.total)) : (dl.percent || 0));
    else if (dl.phase === 'extract') text = t('st_extracting', dl.percent || 0);
    else if (dl.phase === 'verify') text = t('st_verifying');
    else text = t('st_downloading_meta');
  } else if (stopping) { text = t('st_stopping'); live = true; }
  else if (starting || state.startingBusy) { text = t('st_starting'); live = true; }
  else if (running) { text = t('st_running', fmtDuration(Date.now() - (s.startedAt || Date.now()))); live = true; }
  else if (s.phase === 'zipping') { text = t('st_zipping'); live = true; }
  else if (!state.ready) { text = t('st_not_ready'); warn = true; }
  else { text = t('st_ready'); }
  dot.className = 'dot' + (live ? ' live' : warn ? ' warn' : '');
  if (st.textContent !== text) {
    st.textContent = text;
    st.classList.remove('swap');
    void st.offsetWidth;
    st.classList.add('swap');
  }
  if (wrap) wrap.classList.toggle('is-live', live);
  const active = running || stopping;
  btn.classList.toggle('is-running', active);
  btn.classList.toggle('is-downloading', downloading && !active);
  btn.disabled = stopping || starting || state.startingBusy || state.stoppingBusy || downloading || (!active && !state.ready);
  const label = active ? t('btn_stop') : (starting || state.startingBusy) ? t('btn_starting') : t('btn_play');
  if (btn.dataset.label !== label) {
    btn.dataset.label = label;
    btn.innerHTML = `${active ? I.stop : I.play}<span>${esc(label)}</span>`;
  }
}

/* --------------------------------------------------------------------------
 * Page: Play
 * ------------------------------------------------------------------------ */

function segBtn(group, value, label) {
  if (group === 'lang') {
    return `<button type="button" class="seg-btn" role="radio" data-seg="lang" data-value="${value}" aria-checked="${state.lang === value}">${esc(label)}</button>`;
  }
  const current = state.config[group];
  return `<button type="button" class="seg-btn" role="radio" data-seg="${group}" data-value="${value}" aria-checked="${current === value}">${esc(label)}</button>`;
}

function switchRow(key, label, desc) {
  return `<div class="setting-row">
    <div class="setting-info"><span class="setting-label">${esc(label)}</span><span class="setting-desc">${desc}</span></div>
    <label class="switch"><input type="checkbox" data-switch="${key}" ${state.config[key] ? 'checked' : ''}><span class="switch-track"></span></label>
  </div>`;
}

const CHECK_KEYS = {
  larpExe: 'larp_exe', gameExe: 'game_exe', shaderReplace: 'shader', dlss: 'dlss', fsr: 'fsr', d3d12: 'd3d12',
  streamline: 'streamline', controls: 'controls', gamedirTxt: 'gamedir_txt', dirs: 'dirs',
};
function checkItemHtml(it) {
  const label = t('chk_' + (CHECK_KEYS[it.key] || it.key));
  const dotColor = it.ok ? 'var(--ok)' : it.auto ? 'var(--fg-subtle)' : it.optional ? 'var(--fg-subtle)' : 'var(--warn)';
  const valCls = it.ok ? 'ok' : (it.auto || it.optional) ? '' : 'bad';
  const val = it.ok ? t('chk_ok') : it.auto ? t('chk_auto') : it.optional ? t('chk_optional') : t('chk_missing');
  return `<div class="check-item">
    <span class="dot" style="background:${dotColor}"></span>
    <span class="check-name" title="${esc(label)}">${esc(label)}</span>
    <span class="check-val ${valCls}">${esc(val)}</span>
  </div>`;
}

function renderPlay() {
  const c = state.checks || {};
  let html = '';
  if (!state.ready) html += setupCard();
  html += quickLaunchCard();
  html += envCheckCard();
  return `<div class="play-stack">${html}</div>`;
}

function setupCard() {
  const c = state.checks || {};
  const step1Done = !!c.larpExe, step2Done = !!c.gameExe;
  const p1 = state.config.larpRoot, p2 = state.config.gameDir;
  return `<section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('setup_title'))}</h2></div>
    <p class="card-desc">${esc(t('setup_desc'))}</p>
    <div class="setup-steps">
      <div class="step ${step1Done ? 'is-done' : ''}">
        <span class="step-num">${step1Done ? I.check : '1'}</span>
        <div class="step-copy">
          <strong>${esc(t('step1_title'))}</strong>
          <small>${t('step1_desc')}${p1 ? ` · <code>${esc(p1)}</code>` : ''}</small>
        </div>
        <div class="step-actions">
          <button type="button" class="btn sm ${step1Done ? '' : 'primary'}" data-pick="larp">${esc(step1Done ? t('btn_change') : t('btn_choose'))}</button>
        </div>
      </div>
      <div class="step ${step2Done ? 'is-done' : ''}">
        <span class="step-num">${step2Done ? I.check : '2'}</span>
        <div class="step-copy">
          <strong>${esc(t('step2_title'))}</strong>
          <small>${t('step2_desc')}${p2 ? ` · <code>${esc(p2)}</code>` : ''}</small>
        </div>
        <div class="step-actions">
          <button type="button" class="btn sm ${step2Done ? '' : 'primary'}" data-pick="game">${esc(step2Done ? t('btn_change') : t('btn_choose'))}</button>
        </div>
      </div>
      <div class="step is-done">
        <span class="step-num">3</span>
        <div class="step-copy">
          <strong>${esc(t('step3_title'))}</strong>
          <small>${esc(t('step3_desc'))}</small>
        </div>
        <div class="step-actions">
          <div class="segmented" role="radiogroup" aria-label="${esc(t('cfg_profile'))}">
            ${segBtn('profile', 'series-s', 'Series S')}${segBtn('profile', 'series-x', 'Series X')}
          </div>
          <div class="segmented" role="radiogroup" aria-label="${esc(t('cfg_input'))}">
            ${segBtn('inputMode', 'kbm', t('in_kbm_short'))}${segBtn('inputMode', 'xbox', 'Xbox')}${segBtn('inputMode', 'ps', 'PS')}
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

function quickLaunchCard() {
  return `<section class="card">
    <div class="section-head">
      <h2 class="section-title">${esc(t('quick_title'))}</h2>
      <button type="button" class="link-btn" data-tab="Settings"><span>${esc(t('quick_all'))}</span>${I.chevron}</button>
    </div>
    <div class="quick-grid">
      <div class="quick-item">
        <span class="quick-label">${esc(t('cfg_profile'))}</span>
        <div class="segmented" role="radiogroup" aria-label="${esc(t('cfg_profile'))}">
          ${segBtn('profile', 'series-s', 'Series S')}${segBtn('profile', 'series-x', 'Series X')}
        </div>
        <span class="quick-hint" data-hint="profile">${esc(profileHint())}</span>
      </div>
      <div class="quick-item">
        <span class="quick-label">${esc(t('cfg_input'))}</span>
        <div class="segmented" role="radiogroup" aria-label="${esc(t('cfg_input'))}">
          ${segBtn('inputMode', 'kbm', t('in_kbm'))}${segBtn('inputMode', 'xbox', t('in_xbox'))}${segBtn('inputMode', 'ps', t('in_ps'))}
        </div>
        <span class="quick-hint" data-hint="inputMode">${esc(inputModeHint())}</span>
      </div>
    </div>
    <div class="mt12">
      ${switchRow('skipIntro', t('opt_skip'), esc(t('opt_skip_desc')))}
      ${switchRow('safeMode', t('opt_safe'), esc(t('opt_safe_desc')))}
      ${switchRow('autoZipLogs', t('opt_zip'), esc(t('opt_zip_desc')))}
    </div>
  </section>`;
}

function envCheckCard() {
  const items = checkDefs(false);
  const bad = items.filter(it => !it.ok && !it.auto).length;
  return `<section class="card">
    <div class="section-head">
      <h2 class="section-title">${esc(t('env_title'))}</h2>
      <span class="state ${bad ? 'warn' : 'ok'}"><span class="dot"></span>${esc(bad ? t('env_some') : t('env_all_ok'))}</span>
      <button type="button" class="link-btn" data-action="recheck">${I.refresh}<span>${esc(t('env_recheck'))}</span></button>
    </div>
    <div class="check-grid">${items.map(checkItemHtml).join('')}</div>
    ${downloadBoxHtml()}
  </section>`;
}

/* --------------------------------------------------------------------------
 * Page: Settings
 * ------------------------------------------------------------------------ */

function pathField(kind, label, desc, value) {
  const st = pathState(kind);
  const ph = kind === 'larp' ? t('ph_larp') : t('ph_game');
  return `<div class="setting-row col">
    <div class="row-between">
      <div class="setting-info"><span class="setting-label">${esc(label)}</span><span class="setting-desc">${desc}</span></div>
      <span class="state ${st.cls}"><span class="dot"></span>${esc(st.text)}</span>
    </div>
    <div class="path-row">
      <input class="input mono path" type="text" spellcheck="false" autocomplete="off" data-path-input="${kind}" value="${esc(value)}" placeholder="${esc(ph)}">
      <button type="button" class="btn sm" data-pick="${kind}">${esc(t('btn_browse'))}</button>
      ${value ? `<button type="button" class="btn sm ghost icon" data-path-clear="${kind}" title="${esc(t('btn_clear'))}" aria-label="${esc(t('btn_clear'))}">${I.close}</button>` : ''}
    </div>
  </div>`;
}

function cacheField() {
  const cache = state.cache || {};
  const src = cacheSourceLabel(cache.pendingRestart ? cache.desiredSource : cache.source);
  return `<div class="setting-row col">
    <div class="row-between">
      <div class="setting-info"><span class="setting-label">${esc(t('set_cache_label'))}</span><span class="setting-desc">${t('set_cache_desc')}</span></div>
      <span class="state ${cache.pendingRestart ? 'warn' : 'ok'}"><span class="dot"></span>${esc(src)}</span>
    </div>
    <div class="path-row">
      <input class="input mono path" type="text" spellcheck="false" autocomplete="off" data-path-input="cache" value="${esc(state.config.cacheDir || '')}" placeholder="${esc(t('ph_cache'))}">
      <button type="button" class="btn sm" data-pick="cache">${esc(t('btn_browse'))}</button>
      ${state.config.cacheDir ? `<button type="button" class="btn sm ghost icon" data-path-clear="cache" title="${esc(t('btn_clear'))}" aria-label="${esc(t('btn_clear'))}">${I.close}</button>` : ''}
    </div>
    <div class="cache-meta">
      <span class="cache-line mono" title="${esc(cache.effective || '')}">${esc(t('cache_effective', cache.effective || '—'))}${cache.envOverride ? ' · ' + esc(cacheSourceLabel('env')) : ''}</span>
      ${cache.pendingRestart ? `<span class="cache-pending">${I.alert}<span class="mono">${esc(t('cache_pending', cache.desired || ''))}</span>
        <button type="button" class="btn sm primary" data-action="restart-app">${I.refresh}<span>${esc(t('btn_restart_now'))}</span></button></span>` : ''}
    </div>
    <div class="btn-row"><button type="button" class="btn sm ghost" data-open="cache">${I.folder}<span>${esc(t('cache_open'))}</span></button></div>
  </div>`;
}

/* --------------------------------------------------------------------------
 * Version checks & self-update (Settings → 版本与更新)
 * ------------------------------------------------------------------------ */

function updateStatusInfo() {
  const u = state.updateCheck;
  const s = (u && u.self) || null;
  const r = (u && u.runtime) || null;
  const us = state.updateSelf || {};
  const dl = state.download || {};
  const selfBusy = !!us.busy;
  const dlBusy = !!dl.busy;
  const errText = (e) => (e === 'repo-not-found' ? t('upd_err_repo_not_found') : String(e || ''));
  let selfText;
  if (selfBusy) {
    if (us.phase === 'download') selfText = `${t('upd_self_busy')} ${us.percent || 0}%` + (us.speed ? ` · ${fmtBytes(us.speed)}/s` : '');
    else if (us.phase === 'verify') selfText = `${t('upd_self_busy')} · SHA-256`;
    else if (us.phase === 'apply') selfText = `${t('upd_self_busy')} · exe`;
    else selfText = t('upd_self_busy');
  } else if (!u) selfText = state.updateChecking ? t('upd_checking') : t('upd_never');
  else if (s && s.error) selfText = errText(s.error);
  else if (s && s.latest) selfText = s.hasUpdate ? t('upd_available', s.latest) : `${t('upd_uptodate')} · ${t('upd_latest', s.latest)}`;
  else selfText = t('upd_never');

  let rtText;
  if (dlBusy) {
    const pct = dl.total ? Math.min(100, Math.round((dl.received || 0) * 100 / dl.total)) : (dl.percent || 0);
    rtText = dl.phase === 'extract' ? `${t('upd_runtime_busy')} · ${t('st_extracting', dl.percent || 0)}` : `${t('upd_runtime_busy')} ${pct}%`;
  } else if (!u) rtText = state.updateChecking ? t('upd_checking') : t('upd_never');
  else if (r && r.error) rtText = errText(r.error);
  else if (r && !r.installed) rtText = r.root ? t('upd_not_installed') : t('upd_no_root');
  else if (r && r.latest) rtText = r.hasUpdate ? t('upd_available', r.latest) : `${t('upd_uptodate')} · ${t('upd_latest', r.latest)}`;
  else rtText = t('upd_never');
  return { u, s, r, us, dl, selfBusy, dlBusy, selfText, rtText, errText };
}

function updateCardHtml() {
  const { u, s, r, selfBusy, dlBusy, selfText, rtText } = updateStatusInfo();
  const running = !!(state.status && state.status.running);
  const checking = !!state.updateChecking;
  const cur = 'v' + (state.version || '');
  const rtCur = r && r.installed ? 'v' + r.installed : '—';
  const selfPct = Math.max(0, Math.min(100, Number(state.updateSelf.percent) || 0));
  const dlPct = Math.max(0, Math.min(100, Number((state.download || {}).percent) || 0));
  const selfPhaseIndet = selfBusy && !(state.updateSelf.phase === 'download');
  const dlIndet = dlBusy && (state.download.phase !== 'download' && state.download.phase !== 'extract');
  return `
  <section class="card" id="update-card">
    <div class="section-head">
      <h2 class="section-title">${esc(t('set_update_section'))}</h2>
      <button type="button" class="btn sm outline" data-action="check-updates" ${(checking || selfBusy || dlBusy) ? 'disabled' : ''}>${I.restore}<span>${esc(checking ? t('upd_checking') : t('upd_check'))}</span></button>
    </div>
    <p class="card-desc">${esc(t('upd_desc'))}</p>
    <div class="setting-row">
      <div class="setting-info">
        <span class="setting-label">${esc(t('upd_self_label'))}</span>
        <span class="setting-desc" id="upd-self-state">${esc(selfText)}</span>
        ${selfBusy ? `<div class="progress-track ${selfPhaseIndet ? 'indeterminate' : ''}" id="upd-self-track" style="margin-top:8px"><div class="progress-fill" style="width:${selfPct}%"></div></div>` : ''}
      </div>
      <div class="setting-control">
        <span class="tb-tag" style="font-family:var(--mono)">${esc(cur)}</span>
        ${s && s.hasUpdate && !selfBusy ? `<button type="button" class="btn sm primary" data-action="self-update" ${(dlBusy || running) ? 'disabled' : ''}>${I.download}<span>${esc(t('upd_self_btn'))}</span></button>` : ''}
        ${selfBusy ? `<button type="button" class="btn sm outline" data-action="self-update-cancel">${esc(t('upd_cancel'))}</button>` : ''}
      </div>
    </div>
    <div class="setting-row">
      <div class="setting-info">
        <span class="setting-label">${esc(t('upd_runtime_label'))}</span>
        <span class="setting-desc" id="upd-rt-state">${esc(rtText)}</span>
        ${dlBusy ? `<div class="progress-track ${dlIndet ? 'indeterminate' : ''}" id="upd-rt-track" style="margin-top:8px"><div class="progress-fill" style="width:${dlPct}%"></div></div>` : ''}
      </div>
      <div class="setting-control">
        <span class="tb-tag" style="font-family:var(--mono)">${esc(rtCur)}</span>
        ${r && r.hasUpdate && !dlBusy ? `<button type="button" class="btn sm primary" data-action="dl-start" ${running ? 'disabled' : ''}>${I.download}<span>${esc(t('upd_runtime_btn'))}</span></button>` : ''}
      </div>
    </div>
    <p class="card-desc" style="margin-top:8px">${esc(t('upd_runtime_confirm_hint'))}</p>
    <div class="setting-row col">
      <div class="setting-info"><span class="setting-label">${esc(t('upd_repo_label'))}</span><span class="setting-desc">${esc(t('upd_repo_hint'))}</span></div>
      <input class="input mono" type="text" spellcheck="false" autocomplete="off" data-text-key="updateRepo" value="${esc(state.config.updateRepo || 'suckbus/larpcity-launcher')}" placeholder="suckbus/larpcity-launcher">
    </div>
  </section>`;
}

function refreshUpdateUI() {
  if (state.tab !== 'Settings') return;
  const info = updateStatusInfo();
  const selfNode = el('upd-self-state');
  if (selfNode) selfNode.textContent = info.selfText;
  const rtNode = el('upd-rt-state');
  if (rtNode) rtNode.textContent = info.rtText;
  const st = el('upd-self-track');
  if (st) st.querySelector('.progress-fill')?.style.setProperty('width', Math.max(0, Math.min(100, Number(info.us.percent) || 0)) + '%');
  const rt = el('upd-rt-track');
  if (rt) rt.querySelector('.progress-fill')?.style.setProperty('width', Math.max(0, Math.min(100, Number(info.dl.percent) || 0)) + '%');
}

let updateCheckBusy = false;
async function checkUpdates(manual = false) {
  if (state.mock || updateCheckBusy) return;
  updateCheckBusy = true;
  state.updateChecking = true;
  if (state.tab === 'Settings') renderPane(false);
  try {
    const res = await api('check_updates');
    if (res && typeof res === 'object') state.updateCheck = res;
  } catch (e) {
    const msg = String(e && e.message || e);
    state.updateCheck = { ok: false, checkedAt: Date.now(), current: state.version, self: { error: msg }, runtime: { error: msg } };
  }
  state.updateChecking = false;
  updateCheckBusy = false;
  if (state.tab === 'Settings') renderPane(false);
  if (manual && state.updateCheck) {
    const info = updateStatusInfo();
    const hasAny = !!(info.s && info.s.hasUpdate) || !!(info.r && info.r.hasUpdate);
    if (hasAny) setNotice(t('upd_available', (info.s && info.s.hasUpdate ? info.s.latest : '') || (info.r && info.r.latest) || ''));
    else if (info.s && info.s.error) setNotice(info.s.error, true);
    else setNotice(t('upd_uptodate'));
  }
}

function applyUpdateState(us) {
  if (!us) return;
  state.updateSelf = { ...state.updateSelf, ...us };
  if (state.updateSelf.busy) {
    refreshUpdateUI();
    return;
  }
  const key = `${state.updateSelf.id}:${state.updateSelf.phase}:${state.updateSelf.message || ''}:${state.updateSelf.doneAt || ''}`;
  if (key === state.lastUpdEvent) {
    refreshUpdateUI();
    return;
  }
  state.lastUpdEvent = key;
  const msg = state.updateSelf.message;
  if (state.updateSelf.phase === 'done' && msg === 'updated') {
    setNotice(t('upd_self_done', state.updateSelf.version || ''));
  } else if (state.updateSelf.phase === 'done' && msg === 'downloaded') {
    setNotice(t('upd_self_downloaded', state.updateSelf.target || ''));
  } else if (state.updateSelf.phase === 'done' && msg === 'already-latest') {
    setNotice(t('upd_uptodate'));
  } else if (state.updateSelf.phase === 'error') {
    setNotice(t('n_dl_fail', state.updateSelf.error || 'error'), true);
  } else if (state.updateSelf.phase === 'cancelled') {
    setNotice(t('n_dl_cancelled'));
  }
  if (state.updateSelf.phase !== 'idle') checkUpdates(false);
  else if (state.tab === 'Settings') renderPane(false);
}

let updPollBusy = false;
async function pollUpdateSelf() {
  if (state.mock || updPollBusy) return;
  updPollBusy = true;
  try {
    const st = await api('get_update_status');
    applyUpdateState(st);
  } catch (e) { /* ignore */ }
  updPollBusy = false;
}

async function startSelfUpdate() {
  if (state.mock) return;
  try {
    const res = await api('start_self_update');
    if (!res || !res.ok) {
      const err = (res && res.error) || 'failed';
      if (err === 'already-busy') setNotice(t('n_dl_busy'), true);
      else if (err === 'game-running') setNotice(t('n_dl_game_running'), true);
      else setNotice(t('n_dl_fail', err), true);
      return;
    }
    state.updateSelf = { ...state.updateSelf, busy: true, phase: 'meta', percent: 0, received: 0, total: 0, speed: 0, error: '', id: res.id || 0, doneAt: 0 };
    state.lastUpdEvent = '';
    if (state.tab === 'Settings') renderPane(false);
    scheduleStatusPoll();
  } catch (e) {
    setNotice(t('n_dl_fail', String(e && e.message || e)), true);
  }
}

function renderSettings() {
  const profHint = profileHint();
  const inputHint = inputModeHint();
  const themeCards = THEME_IDS.map(id => {
    const th = THEMES[id];
    const active = state.theme === id && !hasCustomTokens();
    return `<button type="button" class="theme-card" data-theme-preset="${id}" aria-pressed="${active}">
      <span class="theme-swatches"><span style="background:${th.bg}"></span><span style="background:${th.surface}"></span><span style="background:${th.accent}"></span></span>
      <span class="theme-meta"><span class="theme-name">${esc(t('theme_' + id))}</span><span class="theme-tag">${esc(t('theme_' + id + '_t'))}</span></span>
    </button>`;
  }).join('');

  return `
  <section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('set_paths'))}</h2></div>
    ${pathField('larp', t('set_larp_label'), t('set_larp_desc'), state.config.larpRoot || '')}
    ${pathField('game', t('set_game_label'), t('set_game_desc'), state.config.gameDir || '')}
    <div class="setting-row">
      <div class="setting-info"><span class="setting-label">${esc(t('set_data_label'))}</span><span class="setting-desc">${t('set_data_desc')}</span></div>
      <div class="setting-control"><button type="button" class="btn sm outline" data-open="data">${I.folder}<span>${esc(t('btn_open'))}</span></button></div>
    </div>
    <div class="setting-row">
      <div class="setting-info"><span class="setting-label">${esc(t('set_cfg_label'))}</span><span class="setting-desc">${esc(t('set_cfg_desc'))} · <code class="mono">${esc(state.configPath || '—')}</code></span></div>
      <div class="setting-control"><button type="button" class="btn sm outline" data-open="config">${I.folder}<span>${esc(t('btn_open'))}</span></button></div>
    </div>
  </section>

  <section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('set_launch'))}</h2></div>
    <div class="setting-row">
      <div class="setting-info"><span class="setting-label">${esc(t('cfg_profile'))}</span><span class="setting-desc" data-hint="profile">${esc(profHint)}</span></div>
      <div class="setting-control"><div class="segmented" role="radiogroup" aria-label="${esc(t('cfg_profile'))}">${segBtn('profile', 'series-s', 'Series S')}${segBtn('profile', 'series-x', 'Series X')}</div></div>
    </div>
    <div class="setting-row">
      <div class="setting-info"><span class="setting-label">${esc(t('cfg_input'))}</span><span class="setting-desc" data-hint="inputMode">${esc(inputHint)}</span></div>
      <div class="setting-control"><div class="segmented" role="radiogroup" aria-label="${esc(t('cfg_input'))}">${segBtn('inputMode', 'kbm', t('in_kbm_short'))}${segBtn('inputMode', 'xbox', 'Xbox')}${segBtn('inputMode', 'ps', 'PS')}</div></div>
    </div>
    ${switchRow('skipIntro', t('opt_skip'), esc(t('opt_skip_desc')))}
    ${switchRow('safeMode', t('opt_safe'), esc(t('opt_safe_desc')))}
    ${switchRow('autoZipLogs', t('opt_zip'), esc(t('opt_zip_desc')))}
    <div class="setting-row col">
      <div class="setting-info"><span class="setting-label">${esc(t('set_extra'))}</span><span class="setting-desc">${t('set_extra_desc')}</span></div>
      <input class="input mono" type="text" spellcheck="false" autocomplete="off" data-text-key="extraArgs" value="${esc(state.config.extraArgs || '')}" placeholder="${esc(t('ph_extra'))}">
    </div>
  </section>

  <section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('set_cache_section'))}</h2></div>
    ${cacheField()}
    ${switchRow('proxyEnabled', t('opt_proxy'), esc(t('opt_proxy_desc')))}
    <div class="setting-row col">
      <div class="setting-info"><span class="setting-label">${esc(t('proxy_prefix_label'))}</span><span class="setting-desc">${t('proxy_prefix_hint')}</span></div>
      <input class="input mono" type="text" spellcheck="false" autocomplete="off" data-text-key="proxyPrefix" value="${esc(state.config.proxyPrefix || '')}" placeholder="${esc(t('proxy_prefix_ph'))}">
    </div>
  </section>

  <section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('set_appearance'))}</h2></div>
    <p class="card-desc">${esc(t('set_appearance_desc'))}</p>
    <div class="theme-grid">${themeCards}</div>
    <div class="btn-row mt12">
      <button type="button" class="btn sm outline" data-action="open-palette">${I.palette}<span>${esc(t('btn_palette'))}</span></button>
    </div>
  </section>

  <section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('set_language'))}</h2></div>
    <div class="setting-row">
      <div class="setting-info"><span class="setting-label">${esc(t('lang_label'))}</span><span class="setting-desc">${esc(t('lang_desc'))}</span></div>
      <div class="setting-control"><div class="segmented" role="radiogroup" aria-label="${esc(t('lang_label'))}">
        <button type="button" class="seg-btn" role="radio" data-seg="lang" data-value="zh" aria-checked="${state.lang === 'zh'}">简体中文</button>
        <button type="button" class="seg-btn" role="radio" data-seg="lang" data-value="en" aria-checked="${state.lang === 'en'}">English</button>
      </div></div>
    </div>
  </section>

  ${updateCardHtml()}`;
}

/* --------------------------------------------------------------------------
 * Page: Saves
 * ------------------------------------------------------------------------ */

function renderSaves() {
  const running = state.status.running;
  const b = state.backups;
  const c = state.checks || {};
  const rows = b.items.length ? b.items.map(item => {
    const confirming = state.pendingRestore === item.name;
    return `<div class="list-row">
      <span class="list-icon">${I.archive}</span>
      <div class="list-main">
        <span class="list-name">${esc(item.name)}</span>
        <span class="list-sub">${esc(fmtDateTime(item.mtime))} · ${esc(fmtBytes(item.size))}</span>
      </div>
      <div class="list-actions">
        ${confirming
          ? `<span class="setting-desc" style="max-width:34ch">${esc(t('saves_confirm_text'))}</span>
             <button type="button" class="btn sm danger" data-action="backup-confirm" data-name="${esc(item.name)}" ${running ? 'disabled' : ''}>${esc(t('saves_confirm'))}</button>
             <button type="button" class="btn sm ghost" data-action="backup-cancel">${esc(t('btn_cancel'))}</button>`
          : `<button type="button" class="btn sm outline" data-action="backup-restore" data-name="${esc(item.name)}" ${running ? 'disabled' : ''}>${I.restore}<span>${esc(t('saves_restore'))}</span></button>`}
      </div>
    </div>`;
  }).join('') : `<div class="empty">${esc(t('saves_empty'))}</div>`;

  return `
  <section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('saves_title'))}</h2></div>
    <p class="card-desc">${t('saves_desc')}</p>
    ${!c.dataDir ? `<div class="callout">${I.info}<span>${esc(t('saves_need_data'))}</span></div>` : ''}
    ${running ? `<div class="callout">${I.alert}<span>${esc(t('saves_running'))}</span></div>` : ''}
    <div class="btn-row mt12">
      <button type="button" class="btn primary" data-action="backup-create" ${running ? 'disabled' : ''}>${I.archive}<span>${esc(t('saves_create'))}</span></button>
      <button type="button" class="btn outline" data-open="backups">${I.folder}<span>${esc(t('saves_open'))}</span></button>
      <button type="button" class="btn ghost" data-action="saves-refresh">${I.refresh}<span>${esc(t('btn_refresh'))}</span></button>
    </div>
  </section>
  <section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('saves_list_title'))}</h2></div>
    <div class="list">${rows}</div>
  </section>`;
}

/* --------------------------------------------------------------------------
 * Page: Mods
 * ------------------------------------------------------------------------ */

function renderMods() {
  const m = state.mods;
  const rows = m.items.length ? m.items.map(item => `<div class="list-row">
      <span class="list-icon">${I.mods}</span>
      <div class="list-main">
        <span class="list-name" title="${esc(item.file)}">${esc(item.name)}</span>
        <span class="list-sub">${esc((item.ext || 'file').toUpperCase())} · ${esc(fmtBytes(item.size))} · ${esc(item.enabled ? t('mods_enabled') : t('mods_disabled'))}</span>
      </div>
      <div class="list-actions">
        <label class="switch" title="${esc(item.enabled ? t('mods_enabled') : t('mods_disabled'))}">
          <input type="checkbox" data-mod-toggle="${esc(item.file)}" ${item.enabled ? 'checked' : ''}>
          <span class="switch-track"></span>
        </label>
      </div>
    </div>`).join('') : `<div class="empty">${esc(t('mods_empty'))}</div>`;

  return `<section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('mods_title'))}</h2></div>
    <p class="card-desc">${t('mods_desc')}</p>
    ${state.status.running ? `<div class="callout">${I.alert}<span>${esc(t('n_mods_running'))}</span></div>` : ''}
    <div class="btn-row mt12">
      <button type="button" class="btn outline" data-open="mods">${I.folder}<span>${esc(t('mods_open'))}</span></button>
      <button type="button" class="btn ghost" data-action="mods-refresh">${I.refresh}<span>${esc(t('btn_refresh'))}</span></button>
    </div>
    <div class="list mt12">${rows}</div>
    <div class="callout">${I.info}<span>${t('mods_note')}</span></div>
  </section>`;
}

/* --------------------------------------------------------------------------
 * Page: System
 * ------------------------------------------------------------------------ */

const TOOL_TITLES = {
  config: 'tool_config', 'zip-logs': 'tool_zip', 'startup-report': 'tool_report', 'nv-profile': 'tool_nv',
  'nv-profile-2048': 'tool_nv2048', 'nv-profile-1024': 'tool_nv1024',
};

/* Localized "translation layer" for larp.exe nv-profile output.
 * The tool prints English driver lines; we explain every line in the UI language. */
function nvExplanationRows(text) {
  const out = [];
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    let m;
    const texts = [];
    if ((m = line.match(/^global NVIDIA shader disk cache:\s*cap\s*(\d+)\s*MiB/i))) {
      texts.push(t('nvx_global_cap', m[1]));
    } else if ((m = line.match(/^larp\.exe:\s*profile\s*"([^"]+)"/i))) {
      texts.push(t('nvx_profile', m[1]));
      if ((m = line.match(/matched application\s*"([^"]+)"\s*\(lookup\s*"([^"]+)"\)/i))) texts.push(t('nvx_match', m[1], m[2]));
      if ((m = line.match(/shader heap\s*(\d+)\s*MiB/i))) texts.push(t('nvx_heap', m[1]));
      if (/dxcache dir not set/i.test(line)) texts.push(t('nvx_dx_default'));
      else if ((m = line.match(/dxcache dir\s+("?[^,]+"?)/i))) texts.push(t('nvx_dx_dir', String(m[1]).replace(/"/g, '')));
      if ((m = line.match(/dxcache cap\s*(\d+)\s*MiB/i))) texts.push(t('nvx_dx_cap', m[1]));
    } else {
      texts.push(t('nvx_other', line));
    }
    if (texts.length) out.push({ raw: line, texts });
  }
  return out;
}
function nvExplanationHtml(text) {
  const rows = nvExplanationRows(text);
  if (!rows.length) return '';
  return `<div class="nv-explain">
    <div class="nv-explain-head">${I.info}<span>${esc(t('nvx_title'))}</span></div>
    <ul class="nv-explain-list">${rows.map(r => `<li>
      <div class="nv-explain-texts">${r.texts.map(s => `<span class="nv-explain-text">${esc(s)}</span>`).join('')}</div>
      <code class="nv-explain-raw">${esc(r.raw)}</code>
    </li>`).join('')}</ul>
    <p class="nv-explain-note">${esc(t('nvx_note'))}</p>
  </div>`;
}

function renderSystem() {
  const hw = state.hardware || {};
  const c = state.checks || {};
  const cell = (label, value, title) => `<div class="fact-cell"><span>${esc(label)}</span><strong title="${esc(title || value || '')}">${esc(value || t('sys_unknown'))}</strong></div>`;
  const hwGrid = [
    cell(t('sys_gpu'), hw.gpu || ''),
    cell(t('sys_vram'), hw.vramMb ? `${fmtGb(hw.vramMb)} GB` : ''),
    cell(t('sys_ram'), hw.ramMb ? `${fmtGb(hw.ramMb)} GB` : ''),
    cell(t('sys_cpu'), hw.cpu || ''),
    cell(t('sys_os'), hw.os || ''),
    cell(t('sys_wv2'), hw.webview2 || ''),
  ].join('');

  const items = checkDefs(true);
  const bad = items.filter(it => !it.ok && !it.auto && !it.optional).length;
  const canRun = !!c.larpExe;
  const toolBtn = (tool, cls = 'outline', icon = '') => `<button type="button" class="btn sm ${cls}" data-tool="${tool}" ${(!canRun || state.toolBusy) ? 'disabled' : ''}>${icon}<span>${esc(t(TOOL_TITLES[tool]))}</span></button>`;

  let consoleHtml = '';
  if (state.toolBusy) {
    consoleHtml = `<div class="console"><div class="console-head"><span class="console-title">${esc(t(TOOL_TITLES[state.toolBusy] || state.toolBusy))}</span></div><pre class="console-body">${esc(t('tool_running'))}</pre></div>`;
  } else if (state.toolOutput) {
    consoleHtml = `<div class="console">
      <div class="console-head"><span class="console-title">${esc(state.toolOutput.title)}</span>
        <button type="button" class="btn sm ghost" data-action="tool-copy">${I.copy}<span>${esc(t('btn_copy'))}</span></button></div>
      <pre class="console-body">${esc(state.toolOutput.text)}</pre>
    </div>`;
    const kind = String(state.toolOutput.kind || '');
    if (kind === 'nv-profile' || kind === 'nv-profile-2048' || kind === 'nv-profile-1024') {
      consoleHtml += nvExplanationHtml(state.toolOutput.text);
    }
  } else {
    consoleHtml = `<div class="console"><pre class="console-body" data-empty="${esc(t('tool_out_empty'))}"></pre></div>`;
  }

  return `
  <section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('sys_hw_title'))}</h2></div>
    <div class="facts-grid">${hwGrid}</div>
  </section>
  <section class="card">
    <div class="section-head">
      <h2 class="section-title">${esc(t('sys_env_title'))}</h2>
      <span class="state ${bad ? 'warn' : 'ok'}"><span class="dot"></span>${esc(bad ? t('env_some') : t('env_all_ok'))}</span>
      <button type="button" class="link-btn" data-action="recheck">${I.refresh}<span>${esc(t('env_recheck'))}</span></button>
    </div>
    <div class="check-grid">${items.map(checkItemHtml).join('')}</div>
    ${downloadBoxHtml()}
  </section>
  <section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('sys_tools'))}</h2></div>
    <p class="card-desc">${esc(t('sys_tools_desc'))}</p>
    <div class="btn-row">
      ${toolBtn('config', 'outline', I.logs)}
      ${toolBtn('zip-logs', 'outline', I.archive)}
      ${toolBtn('startup-report', 'outline', I.info)}
      ${toolBtn('nv-profile', 'outline', I.system)}
    </div>
    <div class="btn-row mt8">
      ${toolBtn('nv-profile-2048', 'outline')}
      ${toolBtn('nv-profile-1024', 'outline')}
    </div>
    <div class="callout">${I.info}<span>${t('sys_nv_note')}</span></div>
    ${consoleHtml}
  </section>`;
}

/* --------------------------------------------------------------------------
 * Page: Logs
 * ------------------------------------------------------------------------ */

function classifyLine(line) {
  if (!line) return 'dim';
  if (/^\s*#/.test(line)) return 'dim';
  if (/(^|[^a-z])(error|err|fail(ed|ure)?|fatal|exception|crash(ed)?|denied|panic|0x[0-9a-f]{6,})([^a-z]|$)/i.test(line)) return 'err';
  if (/warn(ing)?/i.test(line)) return 'warn';
  return 'info';
}
function filterLogLines(text, limit) {
  const raw = String(text || '').split(/\r?\n/);
  if (limit && raw.length > limit) raw.splice(0, raw.length - limit);
  const q = state.logSearch.trim().toLowerCase();
  const out = [];
  for (const line of raw) {
    if (line === '' && raw.length > 1) continue;
    const cls = classifyLine(line);
    if (state.logFilter === 'err' && cls !== 'err') continue;
    if (state.logFilter === 'warn' && cls !== 'warn') continue;
    if (state.logFilter === 'info' && (cls === 'err' || cls === 'warn')) continue;
    if (q && !line.toLowerCase().includes(q)) continue;
    out.push(`<span class="log-line ${cls === 'info' ? '' : cls}">${esc(line) || ' '}</span>`);
  }
  return out.join('');
}

function renderLogs() {
  const filterBtn = (f) => `<button type="button" class="chip-btn" data-log-filter="${f}" aria-checked="${state.logFilter === f}">${esc(t('logs_' + f))}</button>`;
  return `<section class="card">
    <div class="section-head"><h2 class="section-title">${esc(t('logs_title'))}</h2></div>
    <p class="card-desc">${t('logs_desc')}</p>
    <div class="toolbar">
      ${filterBtn('all')}${filterBtn('err')}${filterBtn('warn')}${filterBtn('info')}
      <input class="input" id="log-search" type="text" spellcheck="false" autocomplete="off" placeholder="${esc(t('logs_search'))}" value="${esc(state.logSearch)}">
      <span class="spacer"></span>
      <label style="display:inline-flex;align-items:center;gap:7px;font-size:12.5px;color:var(--fg-muted)">
        <span>${esc(t('logs_auto'))}</span>
        <span class="switch"><input type="checkbox" id="log-auto" ${state.logAuto ? 'checked' : ''}><span class="switch-track"></span></span>
      </label>
      <button type="button" class="btn sm ghost" data-action="logs-refresh">${I.refresh}<span>${esc(t('btn_refresh'))}</span></button>
      <button type="button" class="btn sm ghost" data-action="logs-copy">${I.copy}<span>${esc(t('logs_copy'))}</span></button>
      <button type="button" class="btn sm ghost" data-open="logs">${I.folder}<span>${esc(t('logs_open'))}</span></button>
    </div>
    <p class="mono muted" id="log-meta" style="margin:0 0 8px;overflow-wrap:anywhere"></p>
    <div class="console" style="margin-top:0"><pre class="console-body" id="log-file-body" data-empty="${esc(t('logs_empty'))}"></pre></div>
    ${state.liveLines.length ? `<div class="console">
      <div class="console-head"><span class="console-title">${esc(t('logs_live_title'))}</span></div>
      <pre class="console-body" id="log-live-body"></pre>
    </div>` : ''}
  </section>`;
}

function updateLogMeta() {
  const meta = el('log-meta');
  if (!meta) return;
  const lg = state.logs;
  if (!lg.loaded) { meta.textContent = '…'; return; }
  if (!lg.exists) { meta.textContent = `${lg.path || ''}`; return; }
  meta.textContent = `${lg.path} · ${fmtClock(lg.mtime)}`;
}

function updateLogView(force = false) {
  const fileBody = el('log-file-body');
  if (fileBody) {
    const html = filterLogLines(state.logs.text, 500) || `<span class="log-line dim">${esc(t('logs_empty'))}</span>`;
    if (force || state.logHtmlCache !== html) {
      const nearBottom = fileBody.scrollHeight - fileBody.scrollTop - fileBody.clientHeight < 40;
      state.logHtmlCache = html;
      fileBody.innerHTML = html;
      if (nearBottom) fileBody.scrollTop = fileBody.scrollHeight;
    }
  }
  const liveBody = el('log-live-body');
  if (liveBody) {
    const html = filterLogLines(state.liveLines.join('\n'), 300) || `<span class="log-line dim">—</span>`;
    if (force || state.logLiveCache !== html) {
      const nearBottom = liveBody.scrollHeight - liveBody.scrollTop - liveBody.clientHeight < 40;
      state.logLiveCache = html;
      liveBody.innerHTML = html;
      if (nearBottom) liveBody.scrollTop = liveBody.scrollHeight;
    }
  }
}

/* --------------------------------------------------------------------------
 * Palette Studio drawer
 * ------------------------------------------------------------------------ */

function drawDrawer() {
  const drawer = el('palette-drawer');
  if (!drawer) return;
  const tokens = effectiveTokens();
  const presets = THEME_IDS.map(id => {
    const th = THEMES[id];
    const active = state.theme === id && !hasCustomTokens();
    return `<button type="button" class="chip-btn" data-theme-preset="${id}" aria-checked="${active}">
      <span style="display:inline-flex"><span style="width:9px;height:9px;border-radius:50%;background:${th.bg};box-shadow:0 0 0 1px ${th.border}"></span></span>${esc(t('theme_' + id))}
    </button>`;
  }).join('');
  const rows = TOKEN_DEFS.map(([key]) => {
    const v = tokens[key];
    return `<div class="token-row">
      <span class="token-swatch" data-swatch="${key}" style="background:${v}">
        <input type="color" data-token-picker="${key}" value="${v}" aria-label="${esc(tokenLabel(key))}">
      </span>
      <span class="token-copy"><span class="token-name">${esc(tokenLabel(key))}</span><span class="token-var">--${key}</span></span>
      <input class="token-hex" type="text" spellcheck="false" maxlength="7" autocomplete="off" data-token-hex="${key}" value="${v}" aria-label="${esc(tokenLabel(key))}">
    </div>`;
  }).join('');
  drawer.innerHTML = `
    <div class="drawer-head">
      <span class="drawer-head-title">${I.palette}<span>${esc(t('palette_title'))}</span></span>
      <button type="button" class="btn sm ghost icon" data-action="close-palette" aria-label="${esc(t('win_close'))}">${I.close}</button>
    </div>
    <div class="drawer-body">
      <p class="drawer-label">${esc(t('pal_presets'))}</p>
      <div class="drawer-presets">${presets}</div>
      <p class="drawer-label">${esc(t('pal_tokens'))}</p>
      <div>${rows}</div>
    </div>
    <div class="drawer-foot">
      <button type="button" class="btn sm" data-action="palette-reset">${I.refresh}<span>${esc(t('pal_reset'))}</span></button>
      <button type="button" class="btn sm primary" data-action="palette-copy">${I.copy}<span>${esc(t('pal_copy'))}</span></button>
    </div>`;
}
function syncDrawer() {
  const drawer = el('palette-drawer');
  const backdrop = el('drawer-backdrop');
  if (drawer) {
    drawer.classList.toggle('open', state.paletteOpen);
    drawer.setAttribute('aria-hidden', String(!state.paletteOpen));
  }
  if (backdrop) backdrop.classList.toggle('open', state.paletteOpen);
  const frame = el('app-frame');
  if (frame) frame.inert = state.paletteOpen;
  if (state.paletteOpen) drawDrawer();
}
function openPalette() {
  state.paletteOpen = true;
  syncDrawer();
  el('palette-drawer')?.querySelector('button, input')?.focus();
}
function closePalette() {
  state.paletteOpen = false;
  syncDrawer();
}

/* --------------------------------------------------------------------------
 * Data loaders
 * ------------------------------------------------------------------------ */

function applyPayload(res) {
  if (!res) return;
  if (res.config) state.config = { ...DEFAULT_CONFIG, ...res.config };
  if (res.checks) state.checks = res.checks;
  if (typeof res.ready === 'boolean') state.ready = res.ready;
  if (res.hardware) state.hardware = res.hardware;
  if (res.configPath) state.configPath = res.configPath;
  if (res.cache) state.cache = res.cache;
  if (res.downloadTarget) state.downloadTarget = res.downloadTarget;
  if (res.theme) state.theme = res.theme;
  if (res.customTokens) state.customTokens = res.customTokens;
}

async function loadBackups(showSpinner = false) {
  try {
    const res = await api('list_backups');
    state.backups = { loaded: true, dir: res.dir || '', items: res.items || [] };
    if (state.tab === 'Saves') renderPane(false);
  } catch (e) { /* ignore */ }
}
async function loadMods() {
  try {
    const res = await api('list_mods');
    state.mods = { loaded: true, dir: res.dir || '', exists: !!res.exists, items: res.items || [] };
    if (state.tab === 'Mods') renderPane(false);
  } catch (e) { /* ignore */ }
}
async function fetchLog(force = false) {
  if (state.logFetching) return;
  if (!force && !state.logAuto) return;
  state.logFetching = true;
  try {
    const res = await api('read_log');
    const changed = state.logs.text !== (res.text || '') || state.logs.mtime !== (res.mtime || 0);
    state.logs = { loaded: true, exists: !!res.exists, path: res.path || '', mtime: res.mtime || 0, text: res.text || '' };
    if (state.tab === 'Logs' && (changed || force)) { updateLogMeta(); updateLogView(force && changed === false); }
  } catch (e) { /* ignore */ } finally {
    state.logFetching = false;
  }
}

/* --------------------------------------------------------------------------
 * Actions
 * ------------------------------------------------------------------------ */

function switchTab(tab) {
  if (!PAGES.some(p => p[0] === tab)) return;
  state.tab = tab;
  state.pendingRestore = null;
  state.logHtmlCache = '';
  state.logLiveCache = '';
  setNotice(null);
  render();
  el('canvas')?.scrollTo(0, 0);
  if (tab === 'Saves') loadBackups();
  if (tab === 'Mods') loadMods();
  if (tab === 'Logs') { fetchLog(true); }
  if (tab === 'System') refreshChecks(false);
}

/* Re-sync texts, chips, thumbs and download UI in place (no page re-render). */
function refreshDynamicUI() {
  updateHeaderTexts();
  document.querySelectorAll('[data-hint="profile"]').forEach(n => { n.textContent = profileHint(); });
  document.querySelectorAll('[data-hint="inputMode"]').forEach(n => { n.textContent = inputModeHint(); });
  document.querySelectorAll('.segmented').forEach(seg => moveSegThumb(seg, true));
  updateDownloadBox();
  updateChrome();
}

async function refreshChecks(rerender = true) {
  if (state.mock) return;
  try {
    const res = await api('bootstrap');
    applyPayload(res);
    if (state.tab === 'Play' || state.tab === 'System' || state.tab === 'Settings') {
      updateHeaderTexts();
      renderPane(false);
    } else {
      updateChrome();
    }
  } catch (e) { /* ignore */ }
}

async function pickFolder(kind) {
  try {
    const res = await api('pick_folder', kind);
    if (!res || res.error === 'cancelled') return;
    if (!res.ok) {
      const msg = kind === 'cache' ? t('n_cache_invalid') : t(kind === 'larp' ? 'n_larp_invalid' : 'n_game_invalid');
      setNotice(msg, true);
      return;
    }
    applyPayload(res);
    if (kind === 'cache') setNotice(t('n_cache_ok'));
    else setNotice(t(kind === 'larp' ? 'n_larp_ok' : 'n_game_ok'));
    render();
  } catch (e) {
    setNotice(String(e && e.message || e), true);
  }
}

async function setPath(kind, value) {
  try {
    const res = await api('set_path', kind, value);
    if (!res || !res.ok) {
      const msg = kind === 'cache' ? t('n_cache_invalid') : t(kind === 'larp' ? 'n_larp_invalid' : 'n_game_invalid');
      setNotice(msg, true);
      render();
      return;
    }
    applyPayload(res);
    if (kind === 'cache') setNotice(t('n_cache_ok'));
    else setNotice(t(kind === 'larp' ? 'n_larp_ok' : 'n_game_ok'));
    render();
  } catch (e) {
    setNotice(String(e && e.message || e), true);
    render();
  }
}

async function clearPath(kind) {
  try {
    const res = await api('clear_path', kind);
    if (res && res.ok) {
      applyPayload(res);
      setNotice(kind === 'cache' ? t('n_cache_ok') : null);
      render();
    }
  } catch (e) { setNotice(String(e && e.message || e), true); }
}

async function setSetting(key, value) {
  if (state.config[key] === value) return;
  state.config[key] = value;
  // Instant in-place update: no page re-render, no focus loss, no replayed animations.
  document.querySelectorAll(`[data-seg="${key}"]`).forEach(btn => {
    btn.setAttribute('aria-checked', String(btn.dataset.value === value));
  });
  if (!state.mock) { try { await api('save_config', { [key]: value }); } catch (e) { /* ignore */ } }
  refreshDynamicUI();
}

async function setLang(lang) {
  if (lang !== 'zh' && lang !== 'en') return;
  if (state.lang === lang) return;
  state.lang = lang;
  state.config.lang = lang;
  if (!state.mock) { try { await api('save_config', { lang }); } catch (e) { /* ignore */ } }
  state.logHtmlCache = '';
  state.logLiveCache = '';
  render();
}

async function toggleLaunch() {
  const s = state.status;
  if (s.running || s.stopping) {
    if (state.stoppingBusy) return;
    state.stoppingBusy = true;
    state.status.stopping = true;
    updateFooter();
    try {
      const res = await api('stop');
      if (!res.ok && res.error !== 'not-running') setNotice(t('n_launch_fail', res.error || 'stop failed'), true);
    } catch (e) { setNotice(t('n_launch_fail', String(e)), true); }
    state.stoppingBusy = false;
    updateFooter();
    return;
  }
  if (state.startingBusy) return;
  state.startingBusy = true;
  updateFooter();
  try {
    const res = await api('launch');
    if (!res || !res.ok) {
      const err = (res && res.error) || 'unknown';
      if (err === 'larp-exe-missing') setNotice(t('n_launch_larp'), true);
      else if (err === 'game-exe-missing') setNotice(t('n_launch_game'), true);
      else if (err === 'already-running' || err === 'already-starting') { /* ignore */ }
      else setNotice(t('n_launch_fail', err), true);
    } else {
      state.lastExitAt = null;
      state.lastSeq = 0;
      state.liveLines = [];
      state.status = { ...state.status, running: true, starting: false, stopping: false, phase: 'running', startedAt: Date.now(), exitCode: null, endedAt: null, zip: '' };
      if (state.tab === 'Logs') renderPane();
    }
  } catch (e) {
    setNotice(t('n_launch_fail', String(e && e.message || e)), true);
  }
  state.startingBusy = false;
  updateChrome();
}

function onProcessExit(s) {
  state.lastExitAt = s.endedAt;
  const code = s.exitCode;
  if (code === 0) {
    setNotice(t('n_exit_ok'));
  } else {
    const zip = s.zip ? basename(s.zip) : '';
    setNotice(t('n_exit_bad', code, zip ? t('n_zip_ready', zip) : ''), true);
  }
  if (state.tab === 'Logs') fetchLog(true);
  if (state.tab === 'Saves') loadBackups();
  if (state.tab === 'Mods') loadMods();
  refreshChecks(false);
  updateChrome();
}

async function createBackup() {
  try {
    const res = await api('create_backup');
    if (!res || !res.ok) {
      const err = (res && res.error) || 'failed';
      if (err === 'no-saves') setNotice(t('n_backup_none'), true);
      else if (err === 'game-running') setNotice(t('n_backup_running'), true);
      else setNotice(t('n_restore_fail', err), true);
      return;
    }
    if (res.list) state.backups = { loaded: true, dir: res.list.dir || '', items: res.list.items || [] };
    setNotice(t('n_backup_ok', res.files, res.name, fmtBytes(res.size)));
    if (state.tab === 'Saves') renderPane(false);
  } catch (e) { setNotice(t('n_restore_fail', String(e && e.message || e)), true); }
}

async function confirmRestore(name) {
  state.pendingRestore = null;
  try {
    const res = await api('restore_backup', name);
    if (!res || !res.ok) { setNotice(t('n_restore_fail', (res && res.error) || 'failed'), true); renderPane(false); return; }
    if (res.list) state.backups = { loaded: true, dir: res.list.dir || '', items: res.list.items || [] };
    setNotice(t('n_restore_ok', name, res.preBackup || '—'));
    if (state.tab === 'Saves') renderPane(false);
  } catch (e) { setNotice(t('n_restore_fail', String(e && e.message || e)), true); }
}

async function toggleMod(file) {
  try {
    const res = await api('toggle_mod', file);
    if (!res || !res.ok) {
      setNotice(t('n_restore_fail', (res && res.error) || 'failed'), true);
      if (state.tab === 'Mods') renderPane(false);
      return;
    }
    state.mods = { loaded: true, dir: (res.list && res.list.dir) || state.mods.dir, exists: true, items: (res.list && res.list.items) || [] };
    if (state.status.running) setNotice(t('n_mods_running'));
    if (state.tab === 'Mods') renderPane(false);
  } catch (e) { setNotice(t('n_restore_fail', String(e && e.message || e)), true); }
}

async function runTool(tool) {
  if (state.toolBusy) return;
  state.toolBusy = tool;
  state.toolOutput = null;
  renderPane(false);
  try {
    const res = await api('run_tool', tool);
    state.toolBusy = null;
    const text = String((res && res.output) || '').trim() || (res && res.ok ? '(ok)' : '(no output)');
    state.toolOutput = { kind: tool, title: t(TOOL_TITLES[tool] || tool), text };
    if (res && res.zip) setNotice(t('n_zip_ready', res.zip));
    else if (/^nv-profile-(1024|2048)$/.test(tool) && res && res.elevated && res.ok) setNotice(t('n_nv_elevated', tool.endsWith('1024') ? '1024' : '2048'));
    if (state.tab === 'System') renderPane(false);
  } catch (e) {
    state.toolBusy = null;
    state.toolOutput = { kind: tool, title: t(TOOL_TITLES[tool] || tool), text: String(e && e.message || e) };
    if (state.tab === 'System') renderPane(false);
  }
}

/* --------------------------------------------------------------------------
 * Runtime auto-download (polled while active)
 * ------------------------------------------------------------------------ */

async function startDownload() {
  if (state.dlBusyLocal || (state.download && state.download.busy)) return;
  if (state.status.running) { setNotice(t('n_dl_game_running'), true); return; }
  state.dlBusyLocal = true;
  try {
    const res = await api('start_runtime_download');
    if (!res || !res.ok) {
      const err = (res && res.error) || 'failed';
      if (err === 'game-running') setNotice(t('n_dl_game_running'), true);
      else if (err === 'already-busy') setNotice(t('n_dl_busy'), true);
      else setNotice(t('n_dl_fail', err), true);
    } else {
      state.download = { ...state.download, busy: true, phase: 'meta', error: '', id: res.id || 0 };
      scheduleDownloadPoll();
      state.lastDlPhase = 'meta';
      state.lastDlBusy = true;
      state.lastDlEvent = '';
    }
  } catch (e) {
    setNotice(t('n_dl_fail', String(e && e.message || e)), true);
  }
  state.dlBusyLocal = false;
  updateDownloadBox();
  updateChrome();
}

async function cancelDownload() {
  try { await api('cancel_download'); } catch (e) { /* ignore */ }
}

function applyDownloadState(dl) {
  if (!dl) return;
  const prevPhase = state.lastDlPhase;
  const prevBusy = state.lastDlBusy;
  const prevId = state.download.id;
  state.download = { ...state.download, ...dl };
  state.lastDlPhase = dl.phase;
  state.lastDlBusy = !!dl.busy;

  if (dl.busy) {
    updateDownloadBox();
    updateFooter();
    refreshUpdateUI();
    return;
  }
  // one-shot terminal transitions
  const eventKey = `${dl.id}:${dl.phase}:${dl.doneAt || dl.error || ''}`;
  if (eventKey !== state.lastDlEvent) {
    state.lastDlEvent = eventKey;
    if (dl.phase === 'done' && (prevBusy || prevPhase === 'extract' || prevPhase === 'verify' || dl.id !== prevId)) {
      setNotice(t('n_dl_done', dl.target || state.downloadTarget || ''));
      refreshChecks(false);
      checkUpdates(false);
    } else if (dl.phase === 'error') {
      setNotice(t('n_dl_fail', dl.error || 'error'), true);
    } else if (dl.phase === 'cancelled' && prevBusy) {
      setNotice(t('n_dl_cancelled'));
    }
  }
  updateDownloadBox();
  updateFooter();
}

let dlPollBusy = false;
let dlPollTimer = 0;
async function pollDownload() {
  if (state.mock || dlPollBusy) return;
  const watch = (state.download && (state.download.busy || state.download.phase === 'done' || state.download.phase === 'error' || state.download.phase === 'cancelled')) || state.lastDlBusy;
  if (!watch) return;
  dlPollBusy = true;
  try {
    const dl = await api('get_download_status');
    applyDownloadState(dl);
  } catch (e) { /* ignore */ }
  dlPollBusy = false;
}

async function copyText(text, okMsg) {
  let ok = false;
  try {
    const res = await api('copy_text', text);
    ok = !!(res && res.ok);
  } catch (e) { ok = false; }
  if (!ok && navigator.clipboard) {
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { /* ignore */ }
  }
  if (ok) setNotice(okMsg || t('n_copied'));
  return ok;
}

async function openPath(kind) {
  try {
    const res = await api('open_path', kind);
    if (!res || !res.ok) setNotice(t('n_open_fail', (res && (res.path || res.error)) || kind), true);
  } catch (e) { setNotice(t('n_open_fail', String(e && e.message || e)), true); }
}

async function openUrl(url) {
  try { await api('open_url', url); } catch (e) { setNotice(t('n_open_fail', String(e && e.message || e)), true); }
}

function exportTokensCss() {
  const tokens = effectiveTokens();
  const lines = TOKEN_DEFS.map(([k]) => `  --${k}: ${tokens[k]};`).join('\n');
  return `:root {\n${lines}\n}`;
}

/* --------------------------------------------------------------------------
 * Events
 * ------------------------------------------------------------------------ */

async function onClick(e) {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  spawnRipple(target, e);

  const winBtn = target.closest('[data-win]');
  if (winBtn) {
    const mode = winBtn.dataset.win;
    try {
      if (mode === 'min') await api('win_minimize');
      else if (mode === 'max') {
        const maxed = await api('win_max');
        state.maxed = !!maxed;
        el('app-frame')?.classList.toggle('is-maximized', state.maxed);
      } else if (mode === 'close') await api('win_close');
    } catch (err) { /* ignore */ }
    return;
  }

  const urlBtn = target.closest('[data-url]');
  if (urlBtn) { openUrl(urlBtn.dataset.url); return; }

  if (state.aboutOpen && !target.closest('#about-pop') && !target.closest('#about-tag')) { setAboutOpen(false); }

  const tabBtn = target.closest('[data-tab]');
  if (tabBtn) { switchTab(tabBtn.dataset.tab); return; }

  const pickBtn = target.closest('[data-pick]');
  if (pickBtn) { pickFolder(pickBtn.dataset.pick); return; }

  const clearBtn = target.closest('[data-path-clear]');
  if (clearBtn) { clearPath(clearBtn.dataset.pathClear); return; }

  const openBtn = target.closest('[data-open]');
  if (openBtn) { openPath(openBtn.dataset.open); return; }

  const seg = target.closest('[data-seg]');
  if (seg) {
    const group = seg.dataset.seg, value = seg.dataset.value;
    if (group === 'lang') setLang(value);
    else setSetting(group, value);
    return;
  }

  const themeBtn = target.closest('[data-theme-preset]');
  if (themeBtn) { setThemePreset(themeBtn.dataset.themePreset, themeBtn); return; }

  const filterBtn = target.closest('[data-log-filter]');
  if (filterBtn) {
    state.logFilter = filterBtn.dataset.logFilter;
    document.querySelectorAll('[data-log-filter]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.logFilter === state.logFilter)));
    updateLogView(true);
    return;
  }

  const toolBtn = target.closest('[data-tool]');
  if (toolBtn && !toolBtn.disabled) { runTool(toolBtn.dataset.tool); return; }

  const actionBtn = target.closest('[data-action]');
  if (!actionBtn) return;
  const action = actionBtn.dataset.action;
  try {
    if (action === 'dismiss-notice') { setNotice(null); }
    else if (action === 'launch-toggle') { await toggleLaunch(); }
    else if (action === 'open-palette') { openPalette(); }
    else if (action === 'about-toggle') { setAboutOpen(!state.aboutOpen); }
    else if (action === 'close-palette') { closePalette(); }
    else if (action === 'palette-reset') { setCustomTokensAll(true, actionBtn); setNotice(t('n_palette_saved')); }
    else if (action === 'palette-copy') { await copyText(exportTokensCss(), t('n_copied')); }
    else if (action === 'recheck') { await refreshChecks(true); }
    else if (action === 'saves-refresh') { await loadBackups(); }
    else if (action === 'backup-create') { await createBackup(); }
    else if (action === 'backup-restore') { state.pendingRestore = actionBtn.dataset.name || null; renderPane(false); }
    else if (action === 'backup-cancel') { state.pendingRestore = null; renderPane(false); }
    else if (action === 'backup-confirm') { await confirmRestore(actionBtn.dataset.name || ''); }
    else if (action === 'dl-start') { await startDownload(); }
    else if (action === 'dl-cancel') { await cancelDownload(); }
    else if (action === 'check-updates') { await checkUpdates(true); }
    else if (action === 'self-update') { await startSelfUpdate(); }
    else if (action === 'self-update-cancel') { try { await api('cancel_self_update'); } catch (err) { /* ignore */ } }
    else if (action === 'restart-app') {
      const res = await api('restart_app');
      if (!res || !res.ok) setNotice(t('n_restart_busy'), true);
    }
    else if (action === 'mods-refresh') { await loadMods(); }
    else if (action === 'logs-refresh') { await fetchLog(true); }
    else if (action === 'logs-copy') {
      const live = state.liveLines.join('\n');
      const text = live || state.logs.text || '';
      await copyText(text, t('n_copied'));
    }
    else if (action === 'tool-copy') {
      if (state.toolOutput) await copyText(state.toolOutput.text, t('n_copied'));
    }
  } catch (err) {
    setNotice(String(err && err.message || err), true);
  }
}

async function onChange(e) {
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;

  if (target.dataset.switch) {
    const key = target.dataset.switch;
    const value = !!target.checked;
    state.config[key] = value;
    if (!state.mock) { try { await api('save_config', { [key]: value }); } catch (err) { /* ignore */ } }
    // Update labels, chips and download box in place; no re-render, no focus loss.
    refreshDynamicUI();
    return;
  }
  if (target.dataset.pathInput) {
    await setPath(target.dataset.pathInput, target.value);
    return;
  }
  if (target.dataset.textKey) {
    const key = target.dataset.textKey;
    state.config[key] = target.value;
    if (!state.mock) { try { await api('save_config', { [key]: target.value }); } catch (err) { /* ignore */ } }
    return;
  }
  if (target.dataset.modToggle) {
    await toggleMod(target.dataset.modToggle);
    return;
  }
  if (target.dataset.tokenHex) {
    const key = target.dataset.tokenHex;
    const v = target.value.trim();
    if (!hexOk(v)) target.setAttribute('aria-invalid', 'true');
    else {
      target.removeAttribute('aria-invalid');
      target.value = v.toLowerCase();
      applyToken(key, v.toLowerCase());
      syncTokenInputs(key, v.toLowerCase());
    }
    return;
  }
  if (target.id === 'log-auto') {
    state.logAuto = !!target.checked;
    if (state.logAuto) fetchLog(true);
    return;
  }
  if (target.dataset.tokenPicker) {
    const key = target.dataset.tokenPicker;
    const v = target.value.toLowerCase();
    applyToken(key, v);
    syncTokenInputs(key, v);
    return;
  }
}

function syncTokenInputs(key, value) {
  document.querySelectorAll(`[data-token-hex="${key}"]`).forEach(inp => { if (inp.value.toLowerCase() !== value) inp.value = value; });
  document.querySelectorAll(`[data-token-picker="${key}"]`).forEach(inp => { if (inp.value.toLowerCase() !== value) inp.value = value; });
  document.querySelectorAll(`[data-swatch="${key}"]`).forEach(sw => { sw.style.background = value; });
}

function onInput(e) {
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;

  if (target.dataset.tokenPicker) {
    const key = target.dataset.tokenPicker;
    const v = target.value.toLowerCase();
    applyToken(key, v);
    syncTokenInputs(key, v);
    return;
  }
  if (target.dataset.tokenHex) {
    const key = target.dataset.tokenHex;
    const v = target.value.trim();
    if (hexOk(v)) {
      target.removeAttribute('aria-invalid');
      applyToken(key, v.toLowerCase());
      syncTokenInputs(key, v.toLowerCase());
    }
    return;
  }
  if (target.id === 'log-search') {
    state.logSearch = target.value;
    updateLogView(true);
    return;
  }
}

function bindGlobalEvents() {
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  window.addEventListener('host-notice', (e) => {
    const key = e && e.detail ? String(e.detail) : '';
    if (key) setNotice(t(key), true);
  });
  document.addEventListener('dblclick', (e) => {
    const tgt = e.target instanceof Element ? e.target : null;
    if (!tgt || !tgt.closest('.titlebar') || tgt.closest('.win-btn')) return;
    api('win_max').then(maxed => {
      state.maxed = !!maxed;
      el('app-frame')?.classList.toggle('is-maximized', state.maxed);
    }).catch(() => {});
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.aboutOpen) { setAboutOpen(false); return; }
    if (e.key === 'Escape' && state.paletteOpen) { closePalette(); return; }
    if (state.paletteOpen) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      switchTab('Settings');
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
      if (e.target.dataset.pathInput) e.target.blur();
      if (e.target.id === 'log-search') e.target.blur();
    }
  });
}

/* --------------------------------------------------------------------------
 * Status polling (adaptive timers: slow when idle/minimised, fast when busy)
 * ------------------------------------------------------------------------ */

let pollBusy = false;
let lastLogPoll = 0;
let statusPollTimer = 0;

async function pollStatus() {
  if (state.mock || pollBusy || !state.booted) return;
  pollBusy = true;
  try {
    const s = await api('get_status', state.lastSeq);
    if (s.lines && s.lines.length) {
      for (const ln of s.lines) {
        if (typeof ln.seq === 'number' && ln.seq > state.lastSeq) state.lastSeq = ln.seq;
        state.liveLines.push(ln.text);
      }
      if (state.liveLines.length > 600) state.liveLines.splice(0, state.liveLines.length - 600);
      if (state.tab === 'Logs') updateLogView();
    }
    const prevRunning = state.status.running;
    state.status = s;
    if (s.exitCode !== null && s.exitCode !== undefined && s.endedAt && s.endedAt !== state.lastExitAt) {
      state.lastExitAt = s.endedAt;
      onProcessExit(s);
    } else if (prevRunning !== !!s.running) {
      updateChrome();
      if (state.tab === 'Play' || state.tab === 'Mods' || state.tab === 'Saves') renderPane(false);
    } else {
      updateFooter();
    }
    if (state.tab === 'Logs' && state.logAuto && Date.now() - lastLogPoll > 1300) {
      lastLogPoll = Date.now();
      fetchLog(true);
    }
  } catch (e) {
    // backend not ready yet or shutting down
  }
  if (state.updateSelf && state.updateSelf.busy) await pollUpdateSelf();
  pollBusy = false;
}

function scheduleStatusPoll() {
  clearTimeout(statusPollTimer);
  const s = state.status || {};
  const busy = !!(s.running || s.starting || s.stopping || s.phase === 'zipping' || (state.updateSelf && state.updateSelf.busy));
  const hidden = typeof document.hidden === 'boolean' && document.hidden;
  const delay = hidden ? 2800 : busy ? 450 : 1400;
  statusPollTimer = setTimeout(async () => {
    await pollStatus();
    scheduleStatusPoll();
  }, delay);
}

function scheduleDownloadPoll() {
  clearTimeout(dlPollTimer);
  const busy = !!(state.download && state.download.busy);
  const delay = busy ? 320 : 1600;
  dlPollTimer = setTimeout(async () => {
    await pollDownload();
    scheduleDownloadPoll();
  }, delay);
}

/* --------------------------------------------------------------------------
 * Mock mode (frontend preview in a plain browser: index.html?mock=1&tab=Logs)
 * ------------------------------------------------------------------------ */

function installMock(params) {
  state.mock = true;
  state.mockTab = params.get('tab');
  state.mockPalette = params.has('palette');
  state.mockNvTool = params.has('nvtool');
  state.aboutOpen = params.has('about');
  const showUpd = params.has('upd');
  state.updateCheck = {
    ok: true, checkedAt: Date.now(), current: '1.3.0',
    self: { repo: 'suckbus/larpcity-launcher', current: '1.3.0', latest: showUpd ? '1.4.0' : '1.3.0', hasUpdate: showUpd, asset: 'LarpCityLauncher.exe', size: 12780004, publishedAt: '', error: '' },
    runtime: { root: 'D:\\Games\\Larp', installed: '1.4-rc.2', latest: showUpd ? '1.4' : '1.4-rc.2', hasUpdate: showUpd, asset: 'larp-v1.4-windows-FULL-nvidia.zip', size: 0, publishedAt: '', error: '' },
  };
  const mockCfg = {
    ...DEFAULT_CONFIG, larpRoot: 'D:\\Games\\Larp', gameDir: 'D:\\Games\\GTAVI',
    theme: params.get('theme') || 'ember', lang: params.get('lang') || '',
  };
  state.theme = THEMES[mockCfg.theme] ? mockCfg.theme : 'ember';
  const setup = params.has('setup');
  let checks = {
    larpRootSet: true, larpRootExists: true, larpExe: true, gameDirSet: true, gameDirExists: true, gameExe: true,
    shaderReplace: true, dlss: true, fsr: true, d3d12: true, streamline: false, controlsIni: true,
    dataDir: true, logsDir: true, modsDir: true, gameDirTxt: true,
  };
  if (setup) {
    checks = {
      larpRootSet: false, larpRootExists: false, larpExe: false, gameDirSet: false, gameDirExists: false, gameExe: false,
      shaderReplace: false, dlss: false, fsr: false, d3d12: false, streamline: false, controlsIni: false,
      dataDir: false, logsDir: false, modsDir: false, gameDirTxt: false,
    };
    mockCfg.larpRoot = '';
    mockCfg.gameDir = '';
  }
  const hardware = {
    cpu: 'AMD Ryzen 7 7800X3D 8-Core Processor', gpu: 'NVIDIA GeForce RTX 4070 SUPER', gpuVendor: 'NVIDIA',
    vramMb: 12288, ramMb: 32768, os: 'Windows 11 Pro 24H2 (build 26100)', webview2: '157.0.4341.60',
  };
  const sampleLog = [
    '[12:04:01.221] LarpCity v1.3.1 larp build start (profile: series-s, controls: mnk)',
    '[12:04:01.480] LARP_ROOT = D:\\Games\\Larp | data: D:\\Games\\Larp\\data',
    '[12:04:02.015] D3D12 runtime: Agility SDK 1.620.2 (bin\\D3D12)',
    '[12:04:02.507] replacement shaders: bin\\shader-replace (compiled: 41, cached: 39)',
    '[12:04:03.104] upscaler: DLSS 4.0 (bin\\dlss), Frame Generation: off',
    '[12:04:05.912] game: C:\\Games\\GTAVI\\game_scarlett_master.exe',
    '[12:04:29.338] streaming: loaded 21034 / 21034 blocks',
    '[12:04:30.002] warning: streaming budget lowered from 4000 MB to 2800 MB for this GPU',
    '[12:04:31.516] pipelines: 100% (4132 compiled, 51218 cached)',
    '[12:04:31.998] ready: waiting for input',
  ].join('\n');
  const backups = [
    { name: 'saves-backup-20261215-193212.zip', size: 1284012, mtime: Date.now() - 3600_000 },
    { name: 'pre-restore-20261214-221005.zip', size: 920111, mtime: Date.now() - 86400_000 },
  ];
  const mods = [
    { file: 'SkipIntro.asi', name: 'SkipIntro.asi', enabled: true, size: 84211, mtime: Date.now(), ext: 'asi' },
    { file: 'LiveryToolkit.dll', name: 'LiveryToolkit.dll', enabled: true, size: 1304222, mtime: Date.now(), ext: 'dll' },
    { file: 'OldTrainer.asi', name: 'OldTrainer.asi', enabled: false, size: 51200, mtime: Date.now(), ext: 'asi' },
  ];
  let status = { running: false, starting: false, stopping: false, phase: 'idle', pid: null, startedAt: null, exitCode: null, endedAt: null, lines: [], logPath: '', zip: '', command: '' };
  const mockCache = {
    effective: 'D:\\Games\\Larp\\LarpCityLauncher-data\\WebView2', dataRoot: 'D:\\Games\\Larp\\LarpCityLauncher-data',
    downloads: 'D:\\Games\\Larp\\LarpCityLauncher-data\\downloads', source: 'portable',
    defaultPortable: 'D:\\Games\\Larp\\LarpCityLauncher-data', legacy: 'C:\\Users\\demo\\AppData\\Local\\LarpCityLauncher\\WebView2',
    custom: params.has('customcache') ? 'D:\\LauncherCache' : '', desired: 'D:\\Games\\Larp\\LarpCityLauncher-data\\WebView2',
    desiredSource: 'portable', pendingRestart: params.has('pending'), envOverride: '',
  };
  const mockDownload = { id: 0, busy: false, phase: 'idle', asset: '', url: '', viaProxy: false, received: 0, total: 0, percent: 0, speed: 0, message: '', error: '', target: 'D:\\Games\\Larp', zip: '', release: '', vendor: 'nvidia', prerelease: false, extractDone: 0, extractTotal: 0, doneAt: 0, startedAt: 0 };
  const mockNvOut = [
    'global NVIDIA shader disk cache: cap 102400 MiB (0x00019000)',
    'larp.exe: profile "Larp (shader heap)", matched application "larp.exe" (lookup "D:\\Games\\Larp\\bin\\larp.exe"), shader heap 2048 MiB (0x80000000), dxcache dir not set (driver default), dxcache cap 102400 MiB (0x00019000)',
  ].join('\n');
  state.mockNvText = mockNvOut;
  const payload = () => ({ config: { ...mockCfg, theme: state.theme, customTokens: state.customTokens }, checks, ready: !setup, hardware, configPath: 'D:\\Games\\Launcher\\launcher-config.json', cache: mockCache, downloadTarget: 'D:\\Games\\Larp', version: '1.3.0', appName: 'LarpCity Launcher' });

  window.pywebview = { api: {
    bootstrap: async () => payload(),
    save_config: async (patch) => { Object.assign(mockCfg, patch); return { ok: true, config: { ...mockCfg }, cache: mockCache }; },
    pick_folder: async () => ({ ok: false, error: 'cancelled' }),
    set_path: async () => ({ ok: false, error: 'mock' }),
    clear_path: async () => ({ ok: false, error: 'mock' }),
    launch: async () => ({ ok: false, error: 'mock' }),
    stop: async () => ({ ok: false, error: 'not-running' }),
    get_status: async () => status,
    start_runtime_download: async () => ({ ok: true, id: 1 }),
    get_download_status: async () => mockDownload,
    cancel_download: async () => ({ ok: true }),
    check_updates: async () => state.updateCheck,
    get_update_check: async () => state.updateCheck,
    start_self_update: async () => ({ ok: true, id: 1 }),
    get_update_status: async () => state.updateSelf,
    cancel_self_update: async () => ({ ok: true }),
    restart_app: async () => ({ ok: true }),
    read_log: async () => ({ exists: true, path: 'D:\\Games\\Larp\\logs\\play.log', mtime: Date.now(), text: sampleLog }),
    list_backups: async () => ({ dir: 'D:\\Games\\Larp\\backups', items: backups }),
    create_backup: async () => ({ ok: true, name: 'saves-backup-mock.zip', files: 42, size: 1290000, list: { dir: 'D:\\Games\\Larp\\backups', items: backups } }),
    restore_backup: async () => ({ ok: true, name: 'x', preBackup: 'pre-restore-mock.zip', list: { dir: 'D:\\Games\\Larp\\backups', items: backups } }),
    list_mods: async () => ({ dir: 'D:\\Games\\Larp\\mods', exists: true, items: mods }),
    toggle_mod: async () => ({ ok: true, list: { dir: 'D:\\Games\\Larp\\mods', exists: true, items: mods } }),
    run_tool: async (tool) => ({ ok: true, code: 0, output: tool === 'nv-profile' ? mockNvOut : `> larp.exe ${tool}\n(mock output)`, durationMs: 12 }),
    open_path: async () => ({ ok: true }),
    open_url: async () => ({ ok: true }),
    copy_text: async () => ({ ok: true }),
    win_minimize: async () => {}, win_max: async () => false, win_close: async () => {},
  } };
}

/* --------------------------------------------------------------------------
 * Boot
 * ------------------------------------------------------------------------ */

async function boot() {
  if (state.booted) return;
  state.booted = true;
  try {
    const res = await api('bootstrap');
    state.config = { ...DEFAULT_CONFIG, ...(res.config || {}) };
    state.checks = res.checks || {};
    state.ready = !!res.ready;
    state.hardware = res.hardware || {};
    state.configPath = res.configPath || '';
    state.cache = res.cache || state.cache;
    state.downloadTarget = res.downloadTarget || state.downloadTarget;
    state.version = res.version || '1.3.0';
    state.appName = res.appName || 'LarpCity Launcher';
    state.theme = THEMES[state.config.theme] ? state.config.theme : 'ember';
    state.customTokens = (state.config.customTokens && typeof state.config.customTokens === 'object') ? state.config.customTokens : {};
    state.lang = state.config.lang === 'zh' || state.config.lang === 'en'
      ? state.config.lang
      : ((navigator.language || 'zh').toLowerCase().startsWith('zh') ? 'zh' : 'en');
    if (state.mockTab && PAGES.some(p => p[0] === state.mockTab)) state.tab = state.mockTab;
    render();
    if (state.mockPalette) openPalette();
    if (state.mockNvTool) {
      state.toolOutput = { kind: 'nv-profile', title: t('tool_nv'), text: state.mockNvText };
      renderPane(false);
    }
    if (state.tab === 'Saves') loadBackups();
    if (state.tab === 'Mods') loadMods();
    if (state.tab === 'System') refreshChecks(false);
    if (state.tab === 'Logs') fetchLog(true);
    if (state.mock && new URLSearchParams(location.search).has('bottom')) {
      setTimeout(() => { el('update-card')?.scrollIntoView({ block: 'center' }); }, 450);
    }
    scheduleStatusPoll();
    scheduleDownloadPoll();
    if (!state.mock) setTimeout(() => checkUpdates(false), 900);
    if (new URLSearchParams(location.search).has('smoke')) setTimeout(runSmoke, 700);
  } catch (e) {
    document.body.innerHTML = `<pre style="padding:24px;color:#f87171;font:13px Consolas,monospace;white-space:pre-wrap">LarpCity Launcher failed to start:\n${esc(String(e && e.stack || e))}</pre>`;
  }
}

/* End-to-end self check used by `app.py --smoke` / the packaged exe with --smoke. */
async function runSmoke() {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const lines = [];
  const snap = () => {
    const p = document.querySelector('.page-title');
    return (p ? p.textContent : '?')
      + ' cards=' + document.querySelectorAll('#pane .card').length
      + ' status=' + ((document.getElementById('status-text') || {}).textContent || '');
  };
  try {
    await wait(500);
    lines.push('play: ' + snap() + ' bridge=' + !!(window.pywebview && window.pywebview.api) + ' lang=' + state.lang + ' ver=' + state.version + ' cacheSrc=' + (state.cache && state.cache.source));
    for (const tab of ['Settings', 'Saves', 'Mods', 'System', 'Logs', 'Play']) {
      const btn = document.getElementById('tab-' + tab);
      if (btn) btn.click();
      await wait(320);
      lines.push(tab + ': ' + snap());
    }
    const segThumbs = document.querySelectorAll('.seg-thumb').length;
    const playSeg = document.querySelectorAll('.segmented').length;
    lines.push('segThumbs=' + segThumbs + '/' + playSeg + ' cardsInPlay=' + document.querySelectorAll('#pane .card').length);
    // Theme presets & ripple transition support
    const backToSettings = document.getElementById('tab-Settings');
    if (backToSettings) { backToSettings.click(); await wait(360); }
    const originalTheme = state.theme;
    lines.push('themes=' + document.querySelectorAll('.theme-card').length + '/' + THEME_IDS.length
      + ' vt=' + (typeof document.startViewTransition === 'function'));
    for (const id of ['slate', 'mist']) {
      const card = document.querySelector('.theme-card[data-theme-preset="' + id + '"]');
      if (card) {
        card.click();
        await wait(900);
        const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
        lines.push(id + '=' + (document.documentElement.dataset.theme === id ? 'ok' : 'bad') + ' bg=' + bg);
      } else {
        lines.push(id + '=missing');
      }
    }
    const back = document.querySelector('.theme-card[data-theme-preset="' + originalTheme + '"]');
    if (back && state.theme !== originalTheme) { back.click(); await wait(900); }
    lines.push('restore=' + state.theme);
    await api('smoke_report', lines.join(' || '));
  } catch (e) {
    try { await api('smoke_report', 'ERROR: ' + String(e && e.stack || e) + ' || ' + lines.join(' || ')); } catch (e2) { /* ignore */ }
  }
}

function init() {
  const params = new URLSearchParams(location.search);
  if (params.has('mock')) installMock(params);
  bindGlobalEvents();
  if (window.pywebview && window.pywebview.api) { boot(); return; }
  window.addEventListener('pywebviewready', boot, { once: true });
  let tries = 0;
  const iv = setInterval(() => {
    if (state.booted) { clearInterval(iv); return; }
    if (window.pywebview && window.pywebview.api) { clearInterval(iv); boot(); return; }
    if (++tries > 120) clearInterval(iv);
  }, 100);
}

init();
