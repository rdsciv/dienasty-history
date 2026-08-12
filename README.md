# DieNasty Almanac

A public ledger of **DieNasty**, a 10-team 1QB Sleeper dynasty. Five complete seasons (2021–2025), 350 regular-season games, every owner, every finish, every title.

Live: after Pages is on, `https://rdsciv.github.io/dienasty-history/`

## What it is

- A **TanStack Table** pivot: group by owner, season, or finish band; sort; filter; aggregate W/L, PF, luck, titles.
- **TanStack Charts** that argue: titles, win%, luck (actual vs all-play expected), scoring envelope, finish-over-time.
- A yearbook and a head-to-head matrix.

The headline fact, computed not remembered: **TheBossHog24 has four of five titles.** NewtonsLaws has the better regular-season record and the only other cup (2023).

## Data

Sleeper public API, chained `previous_league_id`:

| Year | League ID |
|------|-----------|
| 2021 | `735324790000373760` |
| 2022 | `784551515133165568` |
| 2023 | `971886079643103232` |
| 2024 | `1103127196794810368` |
| 2025 | `1240792189223587840` |
| 2026 | `1347079141551247360` (preseason — withheld from rates) |

Regular-season W–L and PF are rebuilt from weekly matchup objects (weeks 1–14). Sleeper roster `fpts` includes playoffs and is not used for standings. Luck is actual H2H wins minus all-play expected wins.

```bash
npm run harvest   # pull raw JSON from api.sleeper.app
npm run compile   # write src/data/history.json
```

## Dev

```bash
npm install
npm run dev
npm run build
```

## Quality bar

Judged against [AFFL Leeger](https://rdsciv.github.io/AFFLleeger/), [AFFL Analytics](https://rdsciv.github.io/affl-analytics/), and the TanStack Table grouping + Charts examples. No invented percentages.
