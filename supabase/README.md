# Supabase 数据表

本项目已从 `game_data(id=1, payload jsonb)` 单行 JSON 改为关系型表。

部署前在 Supabase SQL Editor 执行：

```sql
-- 复制并运行 schema.sql 的全部内容
```

前端仍保留旧 `game_data` 读取兼容：如果新表不存在，会继续回退到旧单行 JSON；如果新表为空且旧表有数据，首次加载后会自动把旧数据写入新表。
