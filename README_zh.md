# 算路

[English](README.md)

在方格纸上盖出一张正负数织印样。

[在线玩《算路》](https://sum-trail.offfold.com/)

```powershell
pnpm dev
pnpm test
pnpm build
pnpm analyze
pnpm analyze --seed 47
```

打开[本地试玩](http://127.0.0.1:4173/)。用「中文」或 EN 切换语言，点「规则」看实机截图和对应的玩法说明。用方向键或十字键移动。单按 `Shift` 或点圆形翻面键，在炭黑 `+` 和月白 `−` 之间翻面。按住 `M` 或「全图」查看整张纸和全部行列线索。按 `Z` 或「撤回」退一步，擦掉这一步新盖的印。

第一次踩到一格会盖下当时的印记，回踩仍花一步。起点预先盖上正数。行列每个线索对应一段连续印记的和，两段之间隔着空格。合计为零的一段显示 `0`，整行无印记用短线表示。行列线索全部对上后走到出口，即可完成。玩家可以用任意步数完成一张印单。

开局用三步教会加减和行列关系。完成时拉开视野展示整张印样，再送入下一张纸。结算记录这张印单走了几步。撞边会弹回，连续五次冒金星。

`pnpm build` 把可玩的网页输出到 `dist/`。随附的 Wrangler 配置用这个目录部署到 Cloudflare Workers。

游戏代码和双语规则文案使用了 Codex 辅助。

脚步音效来自 IENBA 的拟音实录，经剪辑后使用。素材采用 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 授权。[木桌脚步](https://freesound.org/people/IENBA/sounds/702399/) · [纸箱敲击](https://freesound.org/people/IENBA/sounds/748476/)

## 写题与验题

题目数据包含正整数方阵 `weights`、行线索 `rows`、列线索 `columns`、从零开始计的坐标 `start` 和 `end`。用 `pnpm analyze <题目文件.json>` 校验可走的印样是否唯一，并查看最短走法。生成器先从版面抽取行列线索，再校验印样与实际走法。
