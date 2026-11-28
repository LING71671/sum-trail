# Sum Trail

[中文说明](README_zh.md)

Walk a small printing block across a signed paper puzzle.

[Play Sum Trail](https://sum-trail.offfold.com/)

```powershell
pnpm dev
pnpm test
pnpm build
pnpm analyze
pnpm analyze --seed 47
```

Open [the local preview](http://127.0.0.1:4173/). Use 中文 or EN to switch languages. Open Rules to see worked examples from the game. Move with the arrow keys or the directional pad. Tap `Shift` by itself or use the round flip button to switch between charcoal `+` and moon white `−`. Hold `M` or the Overview button to see the full sheet and every clue. Press `Z` or Undo to go back one move and lift any stamp it made.

Each tile keeps the stamp made on its first visit. Revisiting costs one step. The starting tile is already stamped with charcoal. Each clue describes the sum of a contiguous run of stamps in its row or column. A blank tile separates runs. A run with a sum of zero is shown as `0`, and an empty line is shown as a dash. Finish by reaching Exit with both sets of clues matched. The press stays open for as long as you need.

The opening proof demonstrates signs in three moves. The full print is revealed on completion. The result records the steps on the finished proof. Next sheet feeds a new puzzle. Bumping a paper edge bounces without spending a step. Five bumps in a row show stars.

`pnpm build` writes the playable website to `dist/`. The included Wrangler configuration deploys that folder to Cloudflare Workers.

Codex assisted with the implementation and bilingual rules text.

Footstep recordings by IENBA, edited from [Generic Footsteps](https://freesound.org/people/IENBA/sounds/702399/) and [Cartoon Character Footsteps](https://freesound.org/people/IENBA/sounds/748476/) under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

## Author and check a proof

The order data contains a square `weights` array of positive tile values, signed run clues in `rows` and `columns`, zero-based `start` and `end` coordinates. Use `pnpm analyze <order.json>` to check that there is one signed print that can be walked and see its shortest route. Seeded generation samples line clues against the weighted grid and verifies both the print and the route.
