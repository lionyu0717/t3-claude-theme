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
- **重绘的圣诞装扮**：小 Clawd 戴上比例合适的**蔓越莓红圣诞帽**（暖奶油白帽檐 + 贴合帽尖的绒球）和**围脖**（只围脖子、不挡眼睛、不跨手臂，尾巴垂在胸前，起跳时轻轻飘起）
- **堆雪人彩蛋**：小 Clawd 走过去滚雪球、堆底座、放身子，再跳起来安上脑袋和礼帽，然后站在雪人旁边跟它打招呼；堆好的雪人会留在输入框上方陪它干活（圣诞版用堆雪人替代晨星彩蛋，无飘雪干扰）
- **全局圣诞细节**：侧边栏当前会话带蔓越莓红丝带、顶部标题栏有极细的红金绿渐变分割线、新会话标题前点缀金色小星星 ✦、用户气泡改为贺卡风描边、输入框聚焦带暖红光圈、发送按钮悬停轻轻上浮、开关与正文链接改为松绿、滚动条悬停变蔓越莓红

## 包含什么

- 老 Claude 桌面版的暖纸色板（浅色 / 深色两套）
- 对话与输入框使用 Anthropic Serif（字体已内嵌，无需安装），界面使用 Georgia
- 复刻老版的输入框与发送按钮：打字时变成回车符号 ↵，悬停浮现陶土色
- 输入框上方的像素小 Clawd（收录原作全部 25 套动作，兼容 T3 Code 0.1.15+）：空闲时是低频彩蛋（12 分钟一轮：打招呼、散步哼歌、冥想举晨星、远足跑步跳舞、螃蟹步 + 草裙舞、想太多捂脸叹气，最后压轴跳一段街舞 + 撒花）；Agent 工作时立刻开工跳、掏出笔记本敲字，还会搬出复古台式机大干一场，穿插思考、头晕捂脸和灵光一闪（3 分钟一轮）；悬停上方活动区原地招手，按下撒花。脚步与位移逐帧同步，不滑行、不原地扭动，纯 CSS 实现
- 发送 / steering / 排队 / 停止按钮统一为 Clawd 陶土色 `#d97757`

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
- **Redrawn pixel outfit:** a well-proportioned cranberry **Santa hat** (warm cream brim + attached pompom) and a **neck muffler** that never covers Clawd's eyes or arms, with a chest-draped tail that lifts on jumps
- **Snowman-building easter egg:** Clawd rolls a snowball, stacks the base and body, hops up to place the head and top hat, then stands beside the finished snowman to wave; the snowman stays on the lane while Clawd works (replaces the Spark cameo; no distracting falling snow)
- **Festive UI details:** cranberry ribbon on the active sidebar thread, a subtle red-gold-pine hairline under the chat header, a gold ✦ on new-thread greetings, gift-card user bubbles, a warm focus ring on the composer, a gentle hover lift on the send button, pine-green switches & markdown links, and cranberry scrollbar hover

## What's inside

- The old Claude desktop warm palette (light & dark)
- Anthropic Serif for conversation and composer (embedded, no install needed), Georgia for the interface
- The old-style composer and send button: a return symbol ↵ while typing, clay on hover
- A pixel Clawd above the composer with all 25 original Clawd's Quest animations (compatible with T3 Code 0.1.15+): an unhurried 12-minute idle cycle (wave, stroll & sway, meditate & catch a spark, trek & dance, crab-walk & hula, overthink & sigh, and a rare breakdance + confetti finale), plus a lively 3-minute working cycle while the agent runs (hop, laptop typing, retro desktop crunch, dizzy & facepalm, lightbulb idea); hover the lane to wave in place, press for confetti. Step-synced movement with no sliding or twisting, pure CSS
- Send / steer / queue / stop buttons unified in Clawd clay `#d97757`

## Open VSX lite version

`openvsx/` holds a **colors-only** build (VS Code extension format) for one-click install from T3's community theme search. The format can't carry fonts, composer styling, or the Clawd — use the theme file above for the full experience.

## Notes

- Clawd's pixel art and motion data come from Claude Code desktop's Clawd's Quest, shared for learning purposes
- The theme's interactions are CSS-only: hover/active reactions are lane-level, while exact pixel hit testing and gaze tracking remain in the optional preview runtime
- Unofficial fan work, not affiliated with Anthropic

## License

MIT (theme code); Clawd pixel art © Anthropic
