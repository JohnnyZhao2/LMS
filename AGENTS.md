# 仓库指南
超管账号 admin 密码 123
migrate不要漏掉
后端环境 conda activate lms
用中文回复，言简意赅，不要废话

## 全局原则
- 永远不兼容，旧格式可直接破坏性调整
- 前端修改后/提交前**必须运行 `cd lms_frontend && npm run build`**（禁止用 `npx tsc --noEmit` 替代，project references 下会空跑漏错）
- 修改现有文件坚持最小增量改动，禁止无故整文件重写或擅自更改原有缩进格式

## 组件复用原则
- 写新 UI 前，**先检查项目中是否已有可复用的组件**（如 `components/` 目录）
- 优先使用现有组件，**禁止重复造轮子**——不要为相似功能新建组件
- 如果现有组件不完全满足需求，**扩展或修改它**，而不是新建一个
- 引用组件时使用项目已有的 import 路径，保持风格统一
- 新增组件前需说明：为什么现有组件无法满足需求

<frontend_aesthetics>
You tend to converge toward generic, "on distribution" outputs. In frontend design,this creates what users call the "AI slop" aesthetic. Avoid this: make creative,distinctive frontends that surprise and delight. 

Focus on:
- Typography: Choose fonts that are beautiful, unique, and interesting. Avoid generic fonts like Arial and Inter; opt instead for distinctive choices that elevate the frontend's aesthetics.
- Color & Theme: Commit to a cohesive aesthetic. Use CSS variables for consistency. Dominant colors with sharp accents outperform timid, evenly-distributed palettes. Draw from IDE themes and cultural aesthetics for inspiration.
- Motion: Use animations for effects and micro-interactions. Prioritize CSS-only solutions for HTML. Use Motion library for React when available. Focus on high-impact moments: one well-orchestrated page load with staggered reveals (animation-delay) creates more delight than scattered micro-interactions.
- Backgrounds: Create atmosphere and depth rather than defaulting to solid colors. Layer CSS gradients, use geometric patterns, or add contextual effects that match the overall aesthetic.

Avoid generic AI-generated aesthetics:
- Overused font families (Inter, Roboto, Arial, system fonts)
- Clichéd color schemes (particularly purple gradients on white backgrounds)
- Predictable layouts and component patterns
- Cookie-cutter design that lacks context-specific character

Interpret creatively and make unexpected choices that feel genuinely designed for the context. Vary between light and dark themes, different fonts, different aesthetics. You still tend to converge on common choices (Space Grotesk, for example) across generations. Avoid this: it is critical that you think outside the box!
</frontend_aesthetics>
