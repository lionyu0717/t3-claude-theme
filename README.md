# T3–Claude

**中文** | [English](#english)

把 **Claude Code 老桌面版** 的温暖感觉带回 T3 Code。

Claude 改版之后，很多人怀念原来那种暖色调、纸一样质感的使用体验——这个主题就是照着老版本复刻的：暖纸底色、衬线正文、圆润的输入框，还有一只像素小 Clawd 把输入框上方当成自己的家（平时安静待着、偶尔散步冥想，你干活时它也会掏出小电脑敲字、思考、冒灯泡）。

## 安装（完整版）

**只需要一个文件**：`t3-claude.json` 已内嵌字体和小 Clawd 雪碧图，下载后直接导入即可，不需要手动复制 png。

1. 从 [Releases](../../releases) 下载 `t3-claude.json`
2. 打开 T3 Code → **Settings → Appearance → Import theme file**，选择下载的文件
3. 在主题列表里选择 **T3–Claude**（看不到小 Clawd 就切换一下主题或重启 T3）

Release 同时附带 `t3-claude.png`，仅供旧版 T3 或需要外部背景图的用户使用；当前版本不必安装它。

### 🎄 圣诞限定版（T3–Claude · Christmas）

想过节的话，从同页 Release 下载并导入 **`t3-claude-christmas.json`**，在主题列表里选择 **T3–Claude · Christmas** 即可，节后随时切回经典版：

- **暖冬配色**：浅色是「冬日奶油 × 松雾绿 × 蔓越莓红」，深色是「暗夜冷杉 × 烛光米白 × 浆果红」
- **会跟着动的圣诞装扮**：正红圣诞帽 + 松绿围巾，随歪头、转身、下蹲一起变形；绒球和围巾有惯性，起跳下坠、落地回弹、跑步时向后飘，跳街舞时帽子会甩飞再接住
- **圣诞小剧情**：空闲时偶尔装点圣诞树、拆礼物（蹦出姜饼人）、堆雪人，演完就收走，不长期遮挡对话；新建会话页则一直摆着整套布景
- **界面装饰**：标题栏下的彩灯串（Agent 工作时点亮）、当前会话的拐杖糖条纹、消息气泡上的蝴蝶结、输入框角上的冬青、松绿色开关与链接。没有飘雪

### 🦌 圣诞老人版（T3–Claude · Santa）

![驯鹿拉着 Clawd 的雪橇起飞](https://github.com/lionyu0717/t3-claude-theme/releases/download/v1.6.0/santa-preview.gif)

下载并导入 **`t3-claude-santa.json`**，在主题列表里选择 **T3–Claude · Santa**：

- **坐雪橇**：每 3 分钟一趟，空闲和工作时都有。红鼻子驯鹿拉着雪橇进场，Clawd 跳上车，贴地狂奔一圈，再起飞绕场、落地，全程约 30 秒，其余时间不出现
- **圣诞老人装**：红外套、金扣黑腰带和白胡子，跟着动作一起变形
- 配色和界面装饰与圣诞限定版相同。受主题大小限制，这一版没有台式机、街舞和晨星三个动作，也没有圣诞树和雪人

## 包含什么

- 老 Claude 桌面版的暖纸色板（浅色 / 深色两套）
- 对话与输入框使用 Anthropic Serif（字体已内嵌，无需安装），界面使用 Georgia
- 复刻老版的输入框与发送按钮：打字时变成回车符号 ↵，悬停浮现陶土色
- 输入框上方的像素小 Clawd（收录原作全部 25 套动作，兼容 T3 Code 0.1.15+）：空闲时是低频彩蛋（12 分钟一轮：打招呼、散步哼歌、冥想举晨星、远足跑步跳舞、螃蟹步 + 草裙舞、想太多捂脸叹气，最后压轴跳一段街舞 + 撒花）；Agent 工作时立刻开工跳、掏出笔记本敲字，还会搬出复古台式机大干一场，穿插思考、头晕捂脸和灵光一闪（3 分钟一轮）；悬停上方活动区原地招手，按下撒花。脚步与位移逐帧同步，纯 CSS 实现
- 发送 / steering / 排队 / 停止按钮统一为 Clawd 陶土色 `#d97757`

## 从源码构建

只想用主题的话不需要看这一节，直接下载 Release 里的 JSON 即可。源码在 `src/`：

- **改样式或圣诞配色**：编辑 `src/theme.css`、`src/theme.christmas.css`、`src/theme.santa.css`（样式）或 `src/build.mjs`（圣诞配色），然后运行 `node src/build.mjs`，根目录的三个 JSON 会更新。只需要 Node。
- **改动画、装扮或圣诞场景**：编辑 `src/build-clawd.mjs`、`src/xmas-rig.mjs`、`src/xmas-scene.mjs`、`src/xmas-sleigh.mjs`（驯鹿和雪橇），先运行 `node src/build-clawd.mjs`，再运行 `node src/build.mjs`。还需要带 Pillow 的 `python3`，以及 Clawd's Quest 的原始素材 `anims.json` 和 `game.pretty.js`。素材没有开源许可，本仓库不提供；放进 `src/reference/`，或用环境变量 `CLAWD_REFERENCE` 指定文件夹。

`build-clawd.mjs` 会重写 `theme.css` 里 Clawd 那一段，并重新生成整个 `theme.christmas.css` 和 `theme.santa.css`；这两版的界面样式要长期保留，请改脚本里的 `xmasUiCss`。

## 关于 Open VSX 精简版

`openvsx/` 里是**仅配色**的精简版（VS Code 扩展格式），方便在 T3 的 Settings → Appearance → 社区主题搜索里直接安装。受格式限制，它不含字体、输入框样式和小 Clawd——完整体验请使用上面的主题文件。

## 说明

- 小 Clawd 的原始素材与动作数据来自 Claude Code 桌面版的 Clawd's Quest，仅供学习交流
- 主题交互是纯 CSS 实现：悬停/按下反应以输入框上方的活动区域为单位；精确像素命中和视线跟随仍保留在可选的预览 runtime
- 本主题与 Anthropic 无关，仅为粉丝作品

## License

MIT（主题代码）；Clawd 像素素材版权归 Anthropic 所有

---

# English

Brings back the warm feel of the **old Claude Code desktop app** to T3 Code.

After Claude's redesign, many people missed the warm, paper-like experience of the original. This theme recreates it: warm paper palette, serif conversation text, a rounded composer, and a pixel Clawd that treats the strip above your input box as its home (mostly resting, occasionally strolling or meditating, and pulling out a tiny laptop to type, think, and get ideas while your agent works).

## Install (full version)

**One file is enough**: `t3-claude.json` embeds the fonts and Clawd sprite sheet. Download and import it directly — no manual PNG copy required.

1. Download `t3-claude.json` from [Releases](../../releases)
2. In T3 Code, open **Settings → Appearance → Import theme file** and pick the file
3. Select **T3–Claude** in the theme list (if the Clawd doesn't show, switch themes or restart T3)

The release also includes `t3-claude.png` for older T3 builds or users who prefer an external background file; it is not needed by the current package.

### 🎄 Christmas edition (T3–Claude · Christmas)

For the holidays, download and import **`t3-claude-christmas.json`** from the same release and pick **T3–Claude · Christmas** in your theme list (switch back anytime):

- **Cozy holiday palette:** winter cream + sage mist + cranberry (light), evergreen night + candlelight cream + berry coral (dark)
- **An outfit that moves:** a red Santa hat and pine-green scarf that tilt, turn and squash with Clawd. The pompom and scarf tail have inertia: they lag on jumps, bounce on landings and stream back on runs, and the hat flies off during the breakdance and gets caught again
- **Little holiday scenes:** now and then an idle Clawd decorates a tree, unwraps a gift (hello, gingerbread man) or builds a snowman, then clears it away so it doesn't sit on your conversation. The full scene stays up on the new-thread page
- **Festive UI details:** fairy lights under the chat header that light up while an agent works, a candy-cane marker on the active thread, a bow on your messages, holly on the composer, pine-green switches and links. No falling snow

### 🦌 Santa edition (T3–Claude · Santa)

![A reindeer pulls Clawd's sleigh into the air](https://github.com/lionyu0717/t3-claude-theme/releases/download/v1.6.0/santa-preview.gif)

Download and import **`t3-claude-santa.json`**, then pick **T3–Claude · Santa**:

- **Sleigh rides:** one every 3 minutes, idle or working. A red-nosed reindeer pulls up, Clawd hops in, they gallop a lap, take off, fly past and land. A ride takes about 30 seconds; the sleigh stays away the rest of the time
- **Santa suit:** a red coat, gold-buckled belt and white beard that move with Clawd
- Same palette and UI details as the Christmas edition. To fit T3's theme size limit, it leaves out the retro desktop, breakdance and spark animations, plus the tree and snowman

## What's inside

- The old Claude desktop warm palette (light & dark)
- Anthropic Serif for conversation and composer (embedded, no install needed), Georgia for the interface
- The old-style composer and send button: a return symbol ↵ while typing, clay on hover
- A pixel Clawd above the composer with all 25 original Clawd's Quest animations (compatible with T3 Code 0.1.15+): an unhurried 12-minute idle cycle (wave, stroll & sway, meditate & catch a spark, trek & dance, crab-walk & hula, overthink & sigh, and a rare breakdance + confetti finale), plus a lively 3-minute working cycle while the agent runs (hop, laptop typing, retro desktop crunch, dizzy & facepalm, lightbulb idea); hover the lane to wave in place, press for confetti. Step-synced movement, pure CSS
- Send / steer / queue / stop buttons unified in Clawd clay `#d97757`

## Building from source

You don't need this to use the theme; just download the JSON from Releases. The source lives in `src/`:

- **Styles or Christmas colors:** edit `src/theme.css`, `src/theme.christmas.css`, `src/theme.santa.css` or the palettes in `src/build.mjs`, then run `node src/build.mjs` to update the three JSON files in the root. Node is all you need.
- **Animations, outfit or holiday scenes:** edit `src/build-clawd.mjs`, `src/xmas-rig.mjs`, `src/xmas-scene.mjs` or `src/xmas-sleigh.mjs` (reindeer and sleigh), then run `node src/build-clawd.mjs` followed by `node src/build.mjs`. This also needs `python3` with Pillow and the original Clawd's Quest files `anims.json` and `game.pretty.js`. They are not licensed for redistribution and are not included; put them in `src/reference/` or set `CLAWD_REFERENCE` to their folder.

`build-clawd.mjs` rewrites the Clawd section of `theme.css` and regenerates `theme.christmas.css` and `theme.santa.css` entirely, so lasting changes to the holiday UI belong in `xmasUiCss` inside the script.

## Open VSX lite version

`openvsx/` holds a **colors-only** build (VS Code extension format) for one-click install from T3's community theme search. The format can't carry fonts, composer styling, or the Clawd — use the theme file above for the full experience.

## Notes

- Clawd's pixel art and motion data come from Claude Code desktop's Clawd's Quest, shared for learning purposes
- The theme's interactions are CSS-only: hover/active reactions are lane-level, while exact pixel hit testing and gaze tracking remain in the optional preview runtime
- Unofficial fan work, not affiliated with Anthropic

## License

MIT (theme code); Clawd pixel art © Anthropic
