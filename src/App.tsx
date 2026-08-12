import history from './data/history.json'
import { HistoryPivot, type PivotRow } from './components/HistoryPivot'
import {
  LuckScatter,
  PlaceDots,
  ScoringLines,
  WinPctBar,
  WinRace,
} from './components/Charts'
import { fmt, fmt1, ordinal, pct, record } from './lib/format'
import type { History } from './data/types'

const data = history as unknown as History

const nameById = Object.fromEntries(
  data.owners.map((o) => [o.owner_id, o.display_name]),
)

const YOU = data.owners.find((o) => o.is_commissioner)?.owner_id

const pivotRows: PivotRow[] = data.teamSeasons
  .filter((r) => r.complete)
  .map((r) => ({
    ...r,
    ownerCanon: r.owner_id ? (nameById[r.owner_id] ?? r.owner) : r.owner,
    finishBand:
      r.place == null
        ? '—'
        : r.place <= 2
          ? 'Final'
          : r.place <= 6
            ? 'Playoff'
            : 'Missed',
    you: r.owner_id === YOU,
    titles: r.champion ? 1 : 0,
    playoffFlag: r.made_playoffs ? 1 : 0,
  }))

const hog = data.allTime.find((r) => r.owner === 'TheBossHog24')
const newt = data.allTime.find((r) => r.owner === 'NewtonsLaws')
const lunar = data.allTime.find((r) => r.owner === 'LunarMooners')

const tenureOwners = [...data.allTime].sort((a, b) => b.seasons - a.seasons)
const h2hOwners = tenureOwners.filter((o) => o.seasons >= 3).map((o) => o.owner_id)

function h2hCell(a: string, b: string): string {
  if (a === b) return '—'
  const rec = data.h2h.find(
    (h) =>
      (h.owner_a === a && h.owner_b === b) ||
      (h.owner_a === b && h.owner_b === a),
  )
  if (!rec) return ''
  if (rec.owner_a === a) return `${rec.a_wins}–${rec.b_wins}`
  return `${rec.b_wins}–${rec.a_wins}`
}

export default function App() {
  const f = data.findings
  return (
    <div className="page">
      <header className="mast">
        <div className="mast__issue">
          <span>Vol. I · Sleeper dynasty · 10 teams · 1QB · 0-PPR + FD</span>
          <span>Compiled {data.generated} · {data.nfl_state.season} {data.nfl_state.season_type}</span>
        </div>
        <div className="mast__mark">DieNasty Almanac</div>
        <nav className="mast__nav" aria-label="Sections">
          <a href="#thesis">Thesis</a>
          <a href="#pivot">Pivot</a>
          <a href="#charts">Charts</a>
          <a href="#h2h">Head-to-head</a>
          <a href="#years">Years</a>
          <a href="#method">Method</a>
        </nav>
      </header>

      <section className="hero">
        <div>
          <div className="hero__figure">
            {f.title_leader_count}
            <span className="hero__unit">titles · five seasons</span>
          </div>
        </div>
        <div>
          <h1>TheBossHog24 owns the trophy case.</h1>
          <p className="hero__lede">
            Four championships in five complete years. The only interruption
            was 2023, when NewtonsLaws — the league’s winningest regular-season
            manager — finally cashed a title. Everything below is rebuilt from
            Sleeper matchup weeks, not remembered lore.
          </p>
        </div>
      </section>

      <section className="strip" aria-label="League facts">
        <article>
          <div className="lab">Regular-season games</div>
          <div className="val">{fmt.format(f.total_regular_games)}</div>
          <div className="sub">5 seasons × 14 weeks × 5 games</div>
        </article>
        <article>
          <div className="lab">Team-seasons</div>
          <div className="val">{f.total_team_seasons}</div>
          <div className="sub">{f.owners} distinct owners</div>
        </article>
        <article>
          <div className="lab">Playoff field</div>
          <div className="val">6 / 10</div>
          <div className="sub">weeks 15–17 · 1QB dynasty</div>
        </article>
        <article>
          <div className="lab">2026</div>
          <div className="val">pre</div>
          <div className="sub">excluded from standings</div>
        </article>
      </section>

      <section className="section" id="thesis">
        <p className="kicker">What the ledger says</p>
        <h2>Three facts that survive a regroup.</h2>
        <div className="claims">
          <article>
            <h3>A four-title house</h3>
            <p>
              {hog
                ? `${hog.owner} is ${record(hog.wins, hog.losses)} (${pct(hog.win_pct)}) with ${hog.titles} titles, ${hog.playoffs}/${hog.seasons} playoffs, and a ${hog.avg_place} average finish.`
                : '—'}{' '}
              Nobody else has more than one cup.
            </p>
          </article>
          <article>
            <h3>The better record, one ring</h3>
            <p>
              {newt
                ? `${newt.owner} is actually ahead on wins — ${record(newt.wins, newt.losses)}, ${pct(newt.win_pct)} — and is the luckiest manager in the sample (${newt.luck > 0 ? '+' : ''}${fmt1.format(newt.luck)} vs all-play). One title, 2023.`
                : '—'}
            </p>
          </article>
          <article>
            <h3>The commissioner’s hole</h3>
            <p>
              {lunar
                ? `${lunar.owner} (commissioner) is ${record(lunar.wins, lunar.losses)}, ${lunar.playoffs} playoff trips, zero titles, luck ${fmt1.format(lunar.luck)}. 2025 ended ${ordinal(pivotRows.find((r) => r.you && r.season === 2025)?.place)}.`
                : '—'}
            </p>
          </article>
        </div>
      </section>

      <section className="section" id="pivot">
        <p className="kicker">Interactive ledger</p>
        <h2>Pivot the entire history.</h2>
        <p className="prose">
          Every complete team-season is a row. Group by owner for a career
          rollup, by year for a season table, or by finish band (Final /
          Playoff / Missed). Sort any column. LunarMooners rows carry a red
          spine.
        </p>
        <HistoryPivot rows={pivotRows} />
      </section>

      <section className="section" id="charts">
        <p className="kicker">Charts that argue</p>
        <h2>Where the trophies, wins, and luck actually sit.</h2>
        <div className="charts">
          <div className="chart-card">
            <h3>The win race is not the cup race</h3>
            <p>
              Cumulative regular-season wins, four five-year owners.
              NewtonsLaws stays ahead on the ledger. Hog still has the
              four titles.
            </p>
            <div className="chart-shell">
              <WinRace allTime={data.allTime} teamSeasons={data.teamSeasons} />
            </div>
          </div>
          <div className="chart-card">
            <h3>Win rate is a different ranking</h3>
            <p>
              NewtonsLaws leads winning percentage. Hog is second. The
              commissioner’s bar is the one you keep staring at.
            </p>
            <div className="chart-shell">
              <WinPctBar rows={data.allTime} />
            </div>
          </div>
          <div className="chart-card">
            <h3>Luck is a real axis</h3>
            <p>
              Dashed line is fair (actual = expected). NewtonsLaws is above
              it; TerracottaAndroid and LunarMooners are below. Dot size is
              titles.
            </p>
            <div className="chart-shell">
              <LuckScatter rows={data.allTime} />
            </div>
          </div>
          <div className="chart-card">
            <h3>Scoring cooled after 2021</h3>
            <p>
              League-average regular-season PF fell from {fmt1.format(f.scoring_trend[0]?.avg_pf ?? 0)} in 2021
              to {fmt1.format(f.scoring_trend.at(-1)?.avg_pf ?? 0)} in 2025.
              The 2024 high ({fmt1.format(f.scoring_trend.find((s) => s.season === 2024)?.max_pf ?? 0)}) is Hog’s
              11–3 wrecking year.
            </p>
            <div className="chart-shell">
              <ScoringLines rows={f.scoring_trend} />
            </div>
          </div>
          <div className="chart-card span-2">
            <h3>Finish, year by year</h3>
            <p>
              Paths for the six five-year owners. Y inverted: Hog is a
              nearly flat line at 1–2. Larger dots are titles.
            </p>
            <div className="chart-shell chart-shell--wide">
              <PlaceDots rows={data.teamSeasons} names={nameById} />
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="h2h">
        <p className="kicker">Rivalry matrix</p>
        <h2>Who actually beats whom.</h2>
        <p className="prose">
          Regular-season head-to-head for owners with at least three complete
          seasons. Cell is wins–losses from the row owner’s point of view.
        </p>
        <div className="matrix">
          <table>
            <thead>
              <tr>
                <th className="name" />
                {h2hOwners.map((id) => (
                  <th key={id}>{nameById[id]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {h2hOwners.map((a) => (
                <tr key={a}>
                  <th className="name">{nameById[a]}</th>
                  {h2hOwners.map((b) => (
                    <td key={b}>{h2hCell(a, b)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section" id="years">
        <p className="kicker">Yearbook</p>
        <h2>Five closed seasons.</h2>
        <div className="seasons">
          {data.seasons
            .filter((s) => s.complete)
            .map((s) => {
              const champ = f.titles.find((t) => t.season === s.season)
              const ladder = pivotRows
                .filter((r) => r.season === s.season)
                .sort((a, b) => (a.place ?? 99) - (b.place ?? 99))
              return (
                <article className="season" key={s.season}>
                  <div>
                    <h3>{s.season}</h3>
                    <p className="note">
                      Champ {champ?.owner ?? '—'}
                      <br />
                      {s.trades} trades · {s.regular_games} weeks
                    </p>
                  </div>
                  <ol className="ladder">
                    {ladder.map((r) => (
                      <li key={r.id} className={r.place === 1 ? 'p1' : undefined}>
                        <span>{r.place}</span>
                        <span>
                          {r.ownerCanon}
                          {r.you ? ' · you' : ''}
                          {r.inferred_owner ? ' · prior owner' : ''}
                        </span>
                        <span>{record(r.wins, r.losses)}</span>
                        <span>{fmt1.format(r.pf)}</span>
                      </li>
                    ))}
                  </ol>
                </article>
              )
            })}
        </div>
      </section>

      <footer className="colophon" id="method">
        DieNasty Almanac · source {data.source} · league IDs chained 2021
        735324790000373760 → 2026 1347079141551247360 · regular season is
        weeks 1–14 reconstructed from matchup objects · Sleeper roster
        fpts is a check column and here matches regular-season PF · 2023
        rosters 2 and 7 had null owners and are attributed to the prior
        holders (JKaf, dviera) · places 7–10 come from the losers
        bracket · luck = H2H wins − (all-play wins / 9) · 2026 is in
        preseason and is withheld from every rate · MFL-era DieNasty was
        not recovered from public API IDs 65353 / 33841 · charts are
        TanStack Charts 0.11 · table is TanStack Table 9 grouping /
        aggregation · no invented percentages.
      </footer>
    </div>
  )
}
