import { useMemo } from 'react'
import { barY, defineChart, dot, lineY, text } from '@tanstack/charts'
import { Chart } from '@tanstack/charts/react'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import type { AllTime, ScoringPoint, TeamSeason } from '../data/types'
import { ownerColor } from '../lib/format'

type RacePoint = {
  owner: string
  owner_id: string
  season: number
  cumWins: number
}

export function WinRace({
  allTime,
  teamSeasons,
}: {
  allTime: AllTime[]
  teamSeasons: TeamSeason[]
}) {
  const top = useMemo(
    () =>
      [...allTime]
        .filter((r) => r.seasons >= 5)
        .sort((a, b) => b.wins - a.wins)
        .slice(0, 4),
    [allTime],
  )
  const topNames = top.map((r) => r.owner)
  const points = useMemo(() => {
    const out: RacePoint[] = []
    for (const rec of top) {
      let cum = 0
      for (const row of teamSeasons
        .filter((r) => r.complete && r.owner_id === rec.owner_id)
        .sort((a, b) => a.season - b.season)) {
        cum += row.wins
        out.push({
          owner: rec.owner,
          owner_id: rec.owner_id,
          season: row.season,
          cumWins: cum,
        })
      }
    }
    return out
  }, [teamSeasons, top])

  const last = useMemo(
    () =>
      top
        .map((rec) => points.filter((p) => p.owner_id === rec.owner_id).at(-1))
        .filter((p): p is RacePoint => Boolean(p)),
    [points, top],
  )

  const definition = useMemo(
    () =>
      defineChart({
        marks: [
          lineY(points, {
            id: 'race',
            x: 'season',
            y: 'cumWins',
            z: 'owner',
            color: 'owner',
            strokeWidth: 2.2,
          }),
          dot(points, {
            id: 'race-dots',
            x: 'season',
            y: 'cumWins',
            color: 'owner',
            r: 3.5,
          }),
          text(last, {
            id: 'race-labels',
            x: 'season',
            y: 'cumWins',
            text: 'owner',
            color: 'owner',
            fontSize: 11,
            dx: 8,
            anchor: 'start',
          }),
        ],
        x: {
          scale: scaleLinear,
          axis: {
            label: 'Season',
            ticks: { format: (v) => String(Math.round(Number(v))) },
          },
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          axis: { label: 'Cumulative regular-season wins' },
        },
        color: {
          domain: topNames,
          range: topNames.map(ownerColor),
        },
        tooltip: {
          use: tooltip,
          items: [
            { field: 'owner', label: 'Owner' },
            { field: 'season', label: 'Through' },
            { field: 'cumWins', label: 'Wins so far' },
          ],
        },
      }),
    [points, last, topNames],
  )
  return (
    <Chart
      definition={definition}
      height={280}
      initialWidth={560}
      ariaLabel="Cumulative regular-season wins for the four winningest five-year owners. NewtonsLaws stays ahead of TheBossHog24 on the win ledger."
    />
  )
}

export function WinPctBar({ rows }: { rows: AllTime[] }) {
  const data = useMemo(
    () => [...rows].sort((a, b) => b.win_pct - a.win_pct),
    [rows],
  )
  const definition = useMemo(
    () =>
      defineChart({
        marks: [
          barY(data, {
            id: 'winpct',
            key: 'owner',
            x: 'owner',
            y: (d) => d.win_pct * 100,
            color: 'owner',
          }),
        ],
        x: {
          scale: () => scaleBand<string>().padding(0.22),
          axis: {
            label: 'Owner',
            ticks: {
              format: (value) => {
                const s = String(value)
                return s.length > 10 ? `${s.slice(0, 9)}…` : s
              },
            },
          },
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          axis: { label: 'Win %' },
        },
        color: {
          domain: data.map((d) => d.owner),
          range: data.map((d) => ownerColor(d.owner)),
        },
        tooltip: {
          use: tooltip,
          items: [
            { field: 'owner', label: 'Owner' },
            {
              id: 'wp',
              label: 'Win %',
              text: (p) => `${(p.datum.win_pct * 100).toFixed(1)}%`,
            },
            {
              id: 'rec',
              label: 'Record',
              text: (p) => `${p.datum.wins}–${p.datum.losses}`,
            },
          ],
        },
      }),
    [data],
  )
  return (
    <Chart
      definition={definition}
      height={280}
      initialWidth={560}
      ariaLabel="Regular-season win percentage by owner. NewtonsLaws leads TheBossHog24."
    />
  )
}

export function LuckScatter({ rows }: { rows: AllTime[] }) {
  const xs = rows.map((r) => r.expected_wins)
  const ys = rows.map((r) => r.wins)
  const lo = Math.min(...xs, ...ys)
  const hi = Math.max(...xs, ...ys)
  const diag = [
    { expected_wins: lo, wins: lo },
    { expected_wins: hi, wins: hi },
  ]
  const labels = rows.filter((r) =>
    ['NewtonsLaws', 'TerracottaAndroid', 'LunarMooners'].includes(r.owner),
  )
  const definition = useMemo(
    () =>
      defineChart({
        marks: [
          lineY(diag, {
            id: 'fair',
            x: 'expected_wins',
            y: 'wins',
            stroke: '#8a7460',
            strokeWidth: 1.2,
            strokeDasharray: '4 3',
          }),
          dot(rows, {
            id: 'luck',
            key: 'owner',
            x: 'expected_wins',
            y: 'wins',
            r: (d) => 6 + d.titles * 4,
            color: 'owner',
            fillOpacity: 0.88,
            stroke: 'currentColor',
            strokeOpacity: 0.35,
          }),
          text(labels, {
            id: 'luck-labels',
            x: 'expected_wins',
            y: 'wins',
            text: 'owner',
            color: 'owner',
            fontSize: 11,
            dy: -10,
            anchor: 'middle',
          }),
        ],
        x: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          axis: { label: 'Expected wins (all-play)' },
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          axis: { label: 'Actual wins' },
        },
        color: {
          domain: rows.map((d) => d.owner),
          range: rows.map((d) => ownerColor(d.owner)),
        },
        tooltip: {
          use: tooltip,
          items: [
            {
              id: 'who',
              label: 'Point',
              text: (p) =>
                'owner' in p.datum && typeof p.datum.owner === 'string'
                  ? p.datum.owner
                  : 'Fair line (actual = expected)',
            },
            { field: 'wins', label: 'Actual / y' },
            { field: 'expected_wins', label: 'Expected / x' },
          ],
        },
      }),
    [rows, diag, labels],
  )
  return (
    <Chart
      definition={definition}
      height={280}
      initialWidth={560}
      ariaLabel="Actual wins versus all-play expected wins. Dashed diagonal is fair. NewtonsLaws is above it; TerracottaAndroid and LunarMooners are below. Larger dots have more titles."
    />
  )
}

export function ScoringLines({ rows }: { rows: ScoringPoint[] }) {
  const definition = useMemo(
    () =>
      defineChart({
        marks: [
          lineY(rows, {
            id: 'max',
            x: 'season',
            y: 'max_pf',
            stroke: '#8b1e1e',
            strokeWidth: 2,
          }),
          lineY(rows, {
            id: 'avg',
            x: 'season',
            y: 'avg_pf',
            stroke: '#243f66',
            strokeWidth: 2.4,
          }),
          lineY(rows, {
            id: 'min',
            x: 'season',
            y: 'min_pf',
            stroke: '#5a4632',
            strokeWidth: 2,
          }),
          dot(rows, {
            id: 'avg-dots',
            x: 'season',
            y: 'avg_pf',
            fill: '#243f66',
            r: 4,
          }),
        ],
        x: {
          scale: scaleLinear,
          axis: {
            label: 'Season',
            ticks: { format: (v) => String(Math.round(Number(v))) },
          },
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          axis: { label: 'Regular-season PF' },
        },
        tooltip: {
          use: tooltip,
          items: [
            { field: 'season', label: 'Season' },
            { field: 'max_pf', label: 'High' },
            { field: 'avg_pf', label: 'League avg' },
            { field: 'min_pf', label: 'Low' },
          ],
        },
      }),
    [rows],
  )
  return (
    <Chart
      definition={definition}
      height={300}
      initialWidth={720}
      ariaLabel="League scoring envelope: high, average, and low regular-season points for, 2021–2025"
    />
  )
}

export function PlaceDots({
  rows,
  names,
}: {
  rows: TeamSeason[]
  names: Record<string, string>
}) {
  const veterans = useMemo(() => {
    const n = new Map<string, number>()
    for (const r of rows) {
      if (r.complete && r.owner_id) n.set(r.owner_id, (n.get(r.owner_id) ?? 0) + 1)
    }
    return [...n.entries()].filter(([, c]) => c >= 5).map(([id]) => id)
  }, [rows])
  const data = useMemo(
    () =>
      rows
        .filter(
          (r) =>
            r.complete && r.place != null && r.owner_id && veterans.includes(r.owner_id),
        )
        .map((r) => ({
          ...r,
          ownerCanon: names[r.owner_id ?? ''] ?? r.owner,
        })),
    [rows, veterans, names],
  )
  const vetNames = veterans.map((id) => names[id] ?? id)
  const definition = useMemo(
    () =>
      defineChart({
        marks: [
          lineY(data, {
            id: 'place-lines',
            x: 'season',
            y: 'place',
            z: 'ownerCanon',
            color: 'ownerCanon',
            strokeWidth: 1.6,
            strokeOpacity: 0.85,
          }),
          dot(data, {
            id: 'place',
            key: 'id',
            x: 'season',
            y: 'place',
            color: 'ownerCanon',
            r: (d) => (d.champion ? 8 : 4.5),
            fillOpacity: 0.95,
          }),
        ],
        x: {
          scale: scaleLinear,
          axis: {
            label: 'Season',
            ticks: { format: (v) => String(Math.round(Number(v))) },
          },
        },
        y: {
          scale: scaleLinear,
          reverse: true,
          domain: [1, 10],
          grid: true,
          axis: { label: 'Finish (1 = champ)' },
        },
        color: {
          domain: vetNames,
          range: vetNames.map(ownerColor),
        },
        tooltip: {
          use: tooltip,
          items: [
            { field: 'ownerCanon', label: 'Owner' },
            { field: 'season', label: 'Year' },
            { field: 'place', label: 'Finish' },
            {
              id: 'rec',
              label: 'Record',
              text: (p) => `${p.datum.wins}–${p.datum.losses}`,
            },
          ],
        },
      }),
    [data, vetNames],
  )
  return (
    <Chart
      definition={definition}
      height={300}
      initialWidth={720}
      ariaLabel="Finish path for five-year owners. Y is inverted so champions sit at the top. TheBossHog24 is a flat line at first and second. Larger dots are titles."
    />
  )
}
