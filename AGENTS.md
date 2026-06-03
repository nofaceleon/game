# 幸运大转盘游戏

纯静态幸运大转盘游戏，部署在 GitHub Pages 上。无需构建工具、npm 或后端服务。

## 项目结构

- `index.html`: 页面入口与 HTML 结构，使用相对路径加载静态资源
- `assets/css/`: 样式文件，按基础布局、转盘、管理面板、历史记录、弹窗、主题、宠物、商城等模块拆分
- `assets/js/`: 原生 JS 文件，按数据层、状态与 DOM、转盘、历史/UI、商城、宠物、特效、管理面板、事件绑定、初始化等模块拆分
- `AGENTS.md`: 项目约束说明
- 数据存储在 Supabase 关系型表中，表结构见 `supabase/schema.sql`；旧 `game_data(id=1, payload)` 仅作为兼容回退
- 无本地图片/字体等外部资源：所有视觉效果通过 CSS/Canvas/SVG 实现

## 关键约束

- **纯静态**: 必须能直接在 GitHub Pages 运行。不使用 Node.js、构建工具或服务器。
- **零构建**: 只使用 HTML/CSS/原生 JS 和相对路径静态资源。未经明确同意不引入打包器、npm 依赖或后端服务。
- **无密钥**: Supabase 匿名密钥是公开安全的。不提交敏感凭证。
- **不破坏性 git**: 不执行 `git reset --hard` 或丢弃未跟踪文件，除非用户明确要求。

## 开发方式

直接编辑 `index.html` 与 `assets/` 下的静态资源。通过浏览器打开文件（或 GitHub Pages）预览。

- **CSS 主题**: 多个主题通过 CSS 自定义属性（`:root` 块）定义。新主题遵循相同模式。
- **Supabase 数据层**: `dbGet()` / `dbSet()` 函数处理持久化。优先读写 `game_settings`、`wheel_prizes`、`shop_items`、`player_wallet` 等拆分表；旧 `game_data` 单行 JSON 仅用于迁移和新表缺失时回退。
- **无框架**: 纯原生 JS，不使用 React/Vue 等。
- **加载顺序**: `index.html` 底部的 JS 引用顺序即模块依赖顺序，调整文件时必须同步检查。

## 开发约定

- 所有 UI 文本使用中文（zh-CN）
- 移动端优先响应式：测试 680px、900px、1180px 断点
- 像素宠物系统使用 22x22 网格，颜色定义在 `PET_COLORS`
- 食物规则使用 `maxProbability` 作为权重（值越大越容易出现）
- 动画使用 CSS keyframes，无外部动画库

## 视觉设计规范

- 整体视觉保持柔和、明亮、轻拟物的玻璃质感，避免厚重暗黑或强烈写实风格。
- 图标优先采用“轻像素风”：用小尺寸像素矩阵、内联 SVG 或 CSS 方块绘制，边缘清晰但颜色和阴影保持柔和。
- 像素图标应使用整数网格缩放，配合 `image-rendering: pixelated` 与 `shape-rendering: crispEdges`，避免半像素模糊。
- 商城、宠物装饰、食物等与宠物强相关的视觉元素应和像素宠物主题一致，使用简洁轮廓、少量高光和低饱和阴影。
- 不使用外部图片资源；新增图标通过 CSS、Canvas 或内联 SVG 实现。
