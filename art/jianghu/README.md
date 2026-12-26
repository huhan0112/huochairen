# 画中行 · 江湖图集

游戏只从这里的清单和 `textures/` 取原图。双击 [P1 美术校验页](P1-美术校验.html) 可看新增的 50 项，页面以相对路径读取本目录中的图集。请保留目录层级。校验页、说明、提示词和报告截图都不会进入游戏包。

| 目录 | 清单 | 图集 | 用途 |
| --- | --- | ---: | --- |
| characters | [十人三姿](characters/characters.json) | 10 | 站姿、行走、交互及头像 |
| chests | [宝箱](chests/chests.json) | 6 | 五档三态与越阶叠层 |
| rocks | [青绿山石](rocks/rocks.json) | 5 | 五地，每地六款 |
| exploration | [探索](exploration/exploration.json) | 5 | 破碎、藏珍与守护据点 |
| events | [场景](events/events.json) | 3 | 营火、行旅与遗踪 |
| ui | [事件界面](ui/ui.json) | 3 | 目击、人物标志与可复用底纹 |
| combat | [战斗姿态](combat/combat.json) | 9 | 四名战斗人物与五位首领 |
| effect | [首领特效](effect/effect.json) | 5 | [落点与叠放](effect/交接说明.md) · [生成提示词](effect/生成提示词.md) |
| actors | [互动十五姿](actors/actors.json) | 5 | [取图说明](actors/取图说明.md) · [生成提示词](actors/生成提示词.md) |
| items | [晋升与道具](items/items.json) | 4 | [取图说明](items/交接说明.md) · [生成提示词](items/生成提示词.md) |

## 维护须知

- 主游戏由 [field-art.mjs](../../scripts/field-art.mjs) 整理帧表，按 PNG 原件嵌入。新增或更名时同时修改清单、构建分组和数量约束。单独的练剑场与守印不加载这批图集。
- 图框 `rect` 用源图像素，`pivot` 用帧内坐标，可以落在图框之外。战斗姿态有 `parts` 时按相对图框的分片取样。破损拒马的两个分片来自原图绝对坐标。
- 据点的 `chestAnchor` 仅定位宝箱。游戏的角色、宝箱、场地和碰撞使用不同尺度。击中特效与受击动作由战斗状态驱动。
- 事件 UI 以 11 个图标和 4 个交互版式计数。三张通用底纹、分片及图鉴页面均不单独计为新素材。

[进展报告与已知限制](../../docs/0.14.0/项目进展报告.md) · [玩法模块](../../src/jianghu/)
