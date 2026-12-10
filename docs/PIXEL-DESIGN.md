# PIXEL UI — 设计契约（页面对接必读）

项目：eFootball Club → **16-bit 像素风足球经理**。
分支：`pixel-ui`。只改前端展示层：视图（`src/views/*.js`）与样式（`styles/*.css`）。
**禁止修改**任何业务逻辑模块（`schedule.js / standings.js / leaders.js / odds.js / news.js / coaches.js / awards.js / store.js / h2h.js / form.js / discipline.js / teams.js / animate.js / chart.js` 的算法）与 `src/main.js`、`src/ui.js`、`src/pixel.js`、`styles/theme.css`、`styles/shell.css`、`styles/dashboard.css`、`styles/setup.css`、`styles/fonts.css`、`index.html`。

## 视觉总纲

- 深黑蓝底 `#101820`、卡片 `#1C2C38`、球场绿 `#32734D`、冠军金 `#F2CE76`、米白文字 `#E8E6D9`、次要文字 `#91A3AF`、红 `#D85B58`、绿 `#85C67D`。
- 2–3px 硬边框、阶梯像素角（`.px-cut` 已有）、无模糊硬投影（`4px 4px 0 rgba(0,0,0,.5)`）。
- 不出现：大面积圆角、玻璃拟态、现代渐变、Emoji、现代线性图标、柔和阴影。
- 字体：大标题中文 `Cubic 11`（`--px-font-pixel`，22/33px 整数倍），正文/表格用清晰系统中文字体（`--px-font-read`），英文标题/比分 `Press Start 2P`（`--px-font-en`）。数字用 `.px-en` / `--px-font-en`。
- 动效：按压位移（已有 `.button:active`）、比分跳动 `px-pop`、奖杯闪光 `px-glint`、逐格淡入 `fade-in`。不要滥用扫描线。
- 可读性优先：正文 12–14px、行高 1.7+；密集表格允许横向滚动（`.table-wrap` 已有 overflow）。

## 主题切换（2026-12 增补）

右上角 `ui-theme-toggle` 在像素 / 常规两套外观间切换：
- 像素：`<link data-pixel-theme>` 全部启用，`html[data-ui="pixel"]`。
- 常规：禁用上述像素样式表，回退 `styles.css` 原版浅色设计；`styles/classic.css` 只补新结构（HUD/导航/大厅/记分牌）的浅色样式。
- 偏好 key：`efootball-ui:theme`；默认值集中在 `src/theme.js` 的 `DEFAULT_THEME`。
- 队徽按主题选源：像素 `assets/crests/`，常规 `assets/crests-original/`。

## 复用件

### CSS 变量（`styles/theme.css`）
`--px-bg --px-bg-deep --px-panel --px-panel-2 --px-panel-3 --px-pitch --px-pitch-dark --px-pitch-light --px-gold --px-gold-deep --px-gold-dark --px-cream --px-muted --px-red --px-red-deep --px-green --px-blue --px-line --px-line-soft --px-line-dark`
几何：`--px-cut`（大阶梯角）、`--px-cut-sm`（小阶梯角）；字体：`--px-font-cn / --px-font-en`。

### 字体类
`.px-en`（英文/数字像素字）、`.px-label`（8–9px 英文小标签）、`.px-num`。

### 图标（`src/pixel.js`）
```js
import { pixelIcon, emojiIcon, iconText } from '../pixel.js';
pixelIcon('ball', { size: 16, className: '', title: '说明' }); // 16×16 像素图标
emojiIcon(entry.icon); // 把业务模块遗留的 Emoji 映射成像素图标（新闻/纪录用）
iconText('save', '保存'); // 图标 + 文字的行内组合
```
可用名称：`ball boot trophy medal newspaper calendar chart star whistle shield save export import reset play menu close plus back next crown jersey coin dice book manager flag card net sparkle lock check warning info arrowUp arrowDown edit clock swap`。
**需要新图标时找 lead，不要改 `pixel.js`。**

### 已有组件类（theme 已皮肤化，可直接用）
`.panel` `.panel-head` `.row-card` `.button`（`.primary .ghost .danger .small`）`.field` `.table-wrap` `.points-chip` `.form-pill`（`.win .draw .loss`）`.badge` `.segment` `.segmented-control` `.empty-state` `.modal` `.toast` `.team-crest`（`--s` 控制尺寸） `.team-name` `.team-owner-wrap`。
旧 `styles.css` 仍承载布局，**不要删旧规则**；新规则写在各自页面 CSS 末尾，用 `body .xxx` 提高优先级覆盖旧浅色样式。

## 页面要求（验收口径）

### A. 赛程 / 下一场 / 比分录入 / 战报（`match.css`）
- 赛程 = 游戏任务列表：轮次是章节头（`ROUND 01` + 场次数），下一轮金色高亮，已完成/未完成状态用统一像素徽章；行可点击。
- 下一场 = 对战舞台：双方队徽分居两侧、中间大号 `VS`，下方状态条（近期战绩）、历史交锋；录入按钮是金色主操作。
- 比分录入 = 街机记分牌：双方队徽+队名在两侧，中间两个大号比分输入框（等宽像素数字，输入时像翻牌），下方事件录入区。**保留所有字段、顺序、label 文案、校验与按钮功能。**
- 战报 = 赛后记分牌 + 事件清单（进球/助攻/红黄牌/MVP），像一张比赛录像带。
- 移动端：比分输入仍在一行，事件区单列。

### B. 积分榜 / 球员榜 / 球队详情 / 球员详情（`standings.css`）
- 复古电子排行榜：表头深色、数字等宽、前三名金/银/铜（rank 数字用色块+金/银/铜色，不必用图标），队徽 + 队名清晰，主客场/近十场切换是像素分段控件。
- 保留所有列、排序、同分两两比较、球队点击、改名入口。
- 球员榜三张表（射手/助攻/MVP）做成 arcade 榜单，前三行有金银铜左侧色条。
- 球队/球员详情：档案卡风格，统计用大号像素数字（`.px-en`），图表（SVG）配色适配深色。
- 图表颜色在 `styles/standings.css` 里覆盖 `.chart-line/.chart-dot/.chart-grid/...`。

### C. 新闻（`news.css`）
- 游戏世界内的体育报刊：米白纸面（`#E8E6D9`）深墨字（`#121A20`）的报纸区，报头 `PIXEL SPORTS DAILY`、粗体头条、分栏、像素插画（用 CSS/像素图标拼，不依赖外部图片）。
- 赔率区做成深色「投注终端」，与报纸形成对比。所有新闻/赔率数据与分组逻辑不变。
- 报纸区文字必须用深色覆盖（新闻卡片在纸面上）。

### D. 颁奖 / 足球世界档案（`awards.css`）
- 颁奖 = 赛季结算仪式：冠军横幅 + 像素奖杯、领奖台 2-1-3、金银铜、庆祝动效（克制）、奖金数字滚动保留。
- 档案 = 荣誉陈列室：教练卡像经理档案、赛季卡像录像带/奖杯柜；冠亚季配色、球队队徽保留。
- **测试依赖**：`archive.js` 中 `teamHonorTag` 的冠军标签文本必须仍包含 `🏆 冠军`（可用 `sr-only` 保留 Emoji 作为可访问文本，同时显示像素奖杯图标）；`🥈 亚军` / `🥉 季军` 同理。`honorBlock` 的荣誉行数、`.arc-log-mark` 等结构不要改。
- 所有 `.arc-*`、`.coach-*`、`.season-*`、`.honor-*`、`.podium*`、`.award-*` 类名保留（测试查询）。

## 工程约束

1. 不改业务函数签名、返回结构、数据字段、localStorage key。
2. 不改 `tests/`，不删断言；`npm test` 必须 296+ 全绿。
3. 保留现有 DOM 事件绑定依赖的 class / id / data 属性；新增 class 可以，删除/重命名已有 class 需先 grep 测试与代码。
4. 新增纯展示 helper 放在自己的视图文件内，不上移到 `ui.js`。
5. 不引入新依赖、新框架、外部图片。
6. 每个页面至少检查 1440×1000 与 390×844：无横向溢出（表格内部滚动除外）、无文字重叠、按钮可见可点。
7. 用 `tools/shot.mjs <name>` 出图（本地 4174 端口已起服务）；自己新增的截图脚本命名 `tools/shot-<domain>.mjs`，不要改共享脚本。

## 验收清单（提交时写进报告）

- 修改文件清单
- 每个页面的视觉改造说明（一句话/页）
- 截图路径（桌面 + 移动）
- `npm test` 结果
- 是否碰到业务逻辑文件（应为“否”）
- 已知问题
