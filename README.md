# 🎡 幸运大转盘

纯静态幸运大转盘游戏，部署在 GitHub Pages。无需构建工具、npm 或后端服务。

## 功能

- 🎡 **权重转盘** — 自定义奖项与概率，Canvas 轻拟物渲染
- 🐾 **像素宠物** — 22×22 像素宠物，饱腹值随时间衰减，多种情绪状态
- 🛒 **商城与背包** — 购买食物、装饰品，装备/卸下宠物外观
- 💼 **宠物打工** — 多岗位、多时长选择，饱腹值影响工资加成
- 🪙 **金币经济** — 抽奖掉落、打工收入、商城消费，完整流水记录
- 📊 **中奖统计** — 按奖项统计中奖次数与占比
- 🎨 **主题切换** — 多套 CSS 视觉主题
- 👥 **共享数据** — 多人在线时数据自动同步（Supabase）

## 使用

直接在浏览器打开 `index.html` 即可预览。  
部署到 GitHub Pages 后即可多人共享数据。

## 技术栈

| 层 | 技术 |
| --- | --- |
| 前端 | 原生 HTML / CSS / JavaScript（ES modules-free） |
| 图标 | 内联 SVG / CSS 像素网格绘制 |
| 动画 | CSS keyframes + requestAnimationFrame |
| 持久化 | Supabase（PostgreSQL 关系型表） |
| 兼容 | 旧数据从 `localStorage` + `game_data` 单行 JSON 自动迁移 |

## 数据库

数据存储在 Supabase 关系型表中，表结构见 `supabase/schema.sql`。  
部署前需在 Supabase SQL Editor 运行该脚本。

- `game_settings` / `game_stats` — 配置与累计统计
- `wheel_prizes` / `food_rules` / `shop_items` — 游戏配置
- `player_wallet` / `inventory_items` — 经济数据
- `pet_state` / `work_state` — 实时状态
- `spin_history` / `feed_history` / `coin_ledger` / `work_history` — 事件日志

旧 `game_data(id=1, payload)` 单行 JSON 仅作为兼容回退。

## 项目结构

```text
├── index.html               # 入口
├── assets/
│   ├── css/                 # CSS 模块（主题、布局、转盘、管理面板等）
│   └── js/                  # 原生 JS 模块（按功能拆分）
├── supabase/
│   ├── schema.sql           # 数据库建表脚本
│   └── README.md            # 数据库说明
└── AGENTS.md                # AI 助手约束说明
```

## 许可

MIT
