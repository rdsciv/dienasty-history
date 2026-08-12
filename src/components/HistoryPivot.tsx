import { useMemo, useState } from 'react'
import {
  aggregationFn_mean,
  aggregationFn_min,
  aggregationFn_sum,
  aggregationFn_unique,
  aggregationFn_uniqueCount,
  columnFilteringFeature,
  columnGroupingFeature,
  createExpandedRowModel,
  createFilteredRowModel,
  createGroupedRowModel,
  createSortedRowModel,
  createTableHook,
  filterFn_includesString,
  rowAggregationFeature,
  rowExpandingFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
} from '@tanstack/react-table'
import type { TeamSeason } from '../data/types'
import { fmt1, record } from '../lib/format'

export type PivotRow = TeamSeason & {
  ownerCanon: string
  finishBand: string
  you: boolean
  titles: number
  playoffFlag: number
}

const { useAppTable, createAppColumnHelper } = createTableHook({
  features: {
    columnFilteringFeature,
    columnGroupingFeature,
    rowAggregationFeature,
    rowExpandingFeature,
    rowSortingFeature,
    expandedRowModel: createExpandedRowModel(),
    filteredRowModel: createFilteredRowModel(),
    groupedRowModel: createGroupedRowModel(),
    sortedRowModel: createSortedRowModel(),
    filterFns: { includesString: filterFn_includesString },
    sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
    aggregationFns: {
      sum: aggregationFn_sum,
      mean: aggregationFn_mean,
      min: aggregationFn_min,
      unique: aggregationFn_unique,
      uniqueCount: aggregationFn_uniqueCount,
    },
  },
})

const columnHelper = createAppColumnHelper<PivotRow>()

type GroupKey = 'none' | 'ownerCanon' | 'season' | 'finishBand'

export function HistoryPivot({ rows }: { rows: PivotRow[] }) {
  const [group, setGroup] = useState<GroupKey>('ownerCanon')
  const [q, setQ] = useState('')
  const [playoffsOnly, setPlayoffsOnly] = useState(false)
  const [season, setSeason] = useState<string>('all')

  const seasons = useMemo(
    () => [...new Set(rows.map((r) => r.season))].sort(),
    [rows],
  )

  const data = useMemo(() => {
    return rows.filter((r) => {
      if (playoffsOnly && !r.made_playoffs) return false
      if (season !== 'all' && String(r.season) !== season) return false
      if (q) {
        const hay = `${r.ownerCanon} ${r.team_name} ${r.owner}`.toLowerCase()
        if (!hay.includes(q.toLowerCase())) return false
      }
      return true
    })
  }, [rows, playoffsOnly, season, q])

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor('ownerCanon', {
          header: 'Owner',
          cell: (info) => info.getValue(),
          aggregationFn: 'unique',
        }),
        columnHelper.accessor('season', {
          header: 'Year',
          aggregationFn: 'uniqueCount',
          aggregatedCell: (info) => `${String(info.getValue())} yrs`,
        }),
        columnHelper.accessor('team_name', {
          header: 'Team',
          enableGrouping: false,
        }),
        columnHelper.accessor('wins', {
          header: 'W',
          aggregationFn: 'sum',
        }),
        columnHelper.accessor('losses', {
          header: 'L',
          aggregationFn: 'sum',
        }),
        columnHelper.accessor('pf', {
          header: 'PF',
          aggregationFn: 'sum',
          cell: (info) => fmt1.format(info.getValue()),
          aggregatedCell: (info) => fmt1.format(Number(info.getValue() ?? 0)),
        }),
        columnHelper.accessor('ppg', {
          header: 'PPG',
          aggregationFn: 'mean',
          cell: (info) => fmt1.format(info.getValue()),
          aggregatedCell: (info) => fmt1.format(Number(info.getValue() ?? 0)),
        }),
        columnHelper.accessor('place', {
          header: 'Finish',
          cell: (info) => info.getValue() ?? '—',
          aggregationFn: 'min',
        }),
        columnHelper.accessor('finishBand', { header: 'Band' }),
        columnHelper.accessor('playoffFlag', {
          header: 'PO',
          cell: (info) => (info.getValue() ? 'Y' : ''),
          aggregationFn: 'sum',
        }),
        columnHelper.accessor('titles', {
          header: 'Title',
          cell: (info) => (info.getValue() ? '●' : ''),
          aggregationFn: 'sum',
        }),
        columnHelper.accessor('luck', {
          header: 'Luck',
          aggregationFn: 'sum',
          cell: (info) => {
            const n = info.getValue()
            return `${n > 0 ? '+' : ''}${fmt1.format(n)}`
          },
          aggregatedCell: (info) => {
            const n = Number(info.getValue() ?? 0)
            return `${n > 0 ? '+' : ''}${fmt1.format(n)}`
          },
        }),
        columnHelper.accessor('expected_wins', {
          header: 'xW',
          aggregationFn: 'sum',
          cell: (info) => fmt1.format(info.getValue()),
          aggregatedCell: (info) => fmt1.format(Number(info.getValue() ?? 0)),
        }),
        columnHelper.accessor('all_play_win_pct', {
          header: 'All-play',
          aggregationFn: 'mean',
          cell: (info) => `${(info.getValue() * 100).toFixed(0)}%`,
          aggregatedCell: (info) =>
            `${(Number(info.getValue() ?? 0) * 100).toFixed(0)}%`,
        }),
        columnHelper.accessor('trades', {
          header: 'Trades',
          aggregationFn: 'sum',
        }),
      ]),
    [],
  )

  const table = useAppTable(
    {
      columns,
      data,
      initialState: {
        grouping: group === 'none' ? [] : [group],
        expanded: true,
        sorting: [{ id: 'wins', desc: true }],
      },
      state: {
        grouping: group === 'none' ? [] : [group],
      },
    },
    (state) => state,
  )

  return (
    <div>
      <div className="toolbar">
        <label className="field">
          <span>Group / pivot</span>
          <select
            value={group}
            onChange={(e) => setGroup(e.target.value as GroupKey)}
          >
            <option value="none">No grouping — every team-season</option>
            <option value="ownerCanon">Owner career</option>
            <option value="season">Season</option>
            <option value="finishBand">Finish band</option>
          </select>
        </label>
        <label className="field">
          <span>Season</span>
          <select value={season} onChange={(e) => setSeason(e.target.value)}>
            <option value="all">All complete years</option>
            {seasons.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Find owner</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="LunarMooners…"
          />
        </label>
        <button
          type="button"
          className="chip"
          aria-pressed={playoffsOnly}
          onClick={() => setPlayoffsOnly((v) => !v)}
        >
          Playoff teams only
        </button>
      </div>
      <p className="note">
        {data.length} rows · grouping by{' '}
        {group === 'none' ? 'nothing' : group} · W–L is regular season only
        (weeks 1–14). Luck is actual wins minus all-play expected wins.
      </p>
      <div className="table-wrap">
        <table className="pivot">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id} colSpan={header.colSpan}>
                    {header.isPlaceholder ? null : (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        <table.FlexRender header={header} />
                        {header.column.getIsSorted() === 'asc'
                          ? ' ↑'
                          : header.column.getIsSorted() === 'desc'
                            ? ' ↓'
                            : ''}
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={[
                  row.getIsGrouped() ? 'group' : '',
                  !row.getIsGrouped() && row.original.you ? 'you' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {row.getAllCells().map((cell) => {
                  const numeric = [
                    'wins',
                    'losses',
                    'pf',
                    'ppg',
                    'luck',
                    'expected_wins',
                    'all_play_win_pct',
                    'trades',
                    'place',
                    'season',
                    'titles',
                    'playoffFlag',
                  ].includes(cell.column.id)
                  return (
                    <td
                      key={cell.id}
                      className={numeric ? 'num' : undefined}
                    >
                      {cell.getIsGrouped() ? (
                        <button
                          type="button"
                          onClick={row.getToggleExpandedHandler()}
                        >
                          {row.getIsExpanded() ? '▾ ' : '▸ '}
                          <table.FlexRender cell={cell} /> (
                          {row.subRows.length})
                        </button>
                      ) : cell.getIsAggregated() ? (
                        <table.FlexRender cell={cell} />
                      ) : cell.getIsPlaceholder() ? null : cell.column.id ===
                          'wins' && !row.getIsGrouped() ? (
                        record(row.original.wins, row.original.losses)
                      ) : (
                        <table.FlexRender cell={cell} />
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
