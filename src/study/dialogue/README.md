# 道旁遗囊 · 正面插画对话

此目录构建电脑端独立演出稿，只演《道旁遗囊》。它与主游戏共用镜头、对白和固定丹枫立绘，不读写画卷，也不会发放物品或改变乡评。少侠的剧情造型不读取装备、武器或幻化，战斗和行囊的装备显示保持原样。

## 构建与查看

在仓库根目录安装锁定依赖，执行 `npm run build:dialogue`，用桌面浏览器打开 `dist/study/Riverside.html`。图片、字体和脚本均已内嵌。`npm run build:preview` 继续构建原来的六个入口与导航页。

- 单击或按空格补全当前句，再次操作继续。按数字键选择。A 切换自动，L 回看，按住 Ctrl 快进已读对白，Esc 开关设置。自动和快进会在选项前停下。
- 选「钱袋很要紧？」再选「归还失主」，可听商人说起女儿的束脩和袋口的红线。私取经过二次确认。样稿用定时转身的路人演示目击变化，结尾可重播。

## 在主游戏里查看

打开主游戏，从「江湖试游」选地点，按 Enter 前往，靠近人物按 **F**。也可在自己的画卷中遇见这四场相逢。点「更多」打开设置，按 Esc 关闭面板或离开交谈。A 切换自动，L 回看，按住 Ctrl 快进已读对白。

《道旁遗囊》可以问路，私取时按现场距离、朝向和遮挡判断目击。归还、私取无人看见、私取被人看见各有一段重访对白。《草木回春》《折剑旧伤》《风里故乡》也有各自的续谈。重访沿用原结果。其余事件和缺图时保留原事件面板。

## 复用少侠插画

[站立全身](../../../art/jianghu/portraits/hero/stand.png) · [指物半身](../../../art/jianghu/portraits/hero/point.png) · [递物半身](../../../art/jianghu/portraits/hero/offer.png) · [绘制模块](../../jianghu/hero-portrait.js)

`build.mjs` 按 `portraits` 登记的文件打包，图片键为 `hero_stand`、`hero_point`、`hero_offer`。新剧情只需加载一份原图。`drawPortrait` 默认按双眼定位，另可指定脚底、指尖或掌心。缩放保持原画比例。所有定位点用原图像素表示。

```js
drawPortrait(ctx, images, 'stand', 478, 594, .228, {anchor:'feet'});
drawPortrait(ctx, images, 'point', 723, 545, .593, {anchor:'tip'});
drawPortrait(ctx, images, 'offer', 299, 305, .79, {
  prop: c => c.drawImage(item, -100, -200, 200, 200)
});
```

递物时回调的原点在掌心，道具下缘对齐原点。模块会把前侧手指画回道具上方。省去 `prop` 即可展示空手。半身立绘的下边缘应留在字幕框后或画幅外。钱袋沿用物品图集，插画中不含钱袋。

## 接入边界

共用代码在 [`src/jianghu/dialogue/`](../../jianghu/dialogue/) 下。`paint.js` 管镜头、人物与字幕，`playback.js` 管播放，`controls.js` 管输入、焦点、设置和回看。这里的 `browser.js` 只启动独立页，`play.js` 提供演示分支与临时结果。

主游戏由 `screen.js` 接入，`road-play.js` 处理商人专属分支，`encounter-play.js` 复用其余三场的播放与选择逻辑。`doctor.js`、`injured.js`、`villager.js` 分别维护台词和镜头。问路、目击、动作限制、奖励及保存重试沿用正式事件逻辑，详见[项目结构与开发指南](../../../docs/项目结构与开发指南.md#插画对话与正式入口)。
