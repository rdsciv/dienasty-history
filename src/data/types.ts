export type Title = {
  season: number
  owner_id: string
  owner: string
}

export type ScoringPoint = {
  season: number
  avg_pf: number
  max_pf: number
  min_pf: number
}

export type Findings = {
  complete_seasons: number[]
  in_progress_seasons: number[]
  titles: Title[]
  title_counts: Record<string, number>
  scoring_trend: ScoringPoint[]
  luckiest: string | null
  luckiest_luck: number | null
  unluckiest: string | null
  unluckiest_luck: number | null
  highest_ppg: string | null
  highest_ppg_value: number | null
  title_leader: string | null
  title_leader_count: number | null
  total_regular_games: number
  total_team_seasons: number
  owners: number
  scoring: {
    ppr: number
    pass_td: number
    teams: number
    playoff_teams: number
    note: string
  }
}

export type SeasonMeta = {
  season: number
  league_id: string
  status: string
  complete: boolean
  num_teams: number
  playoff_teams: number
  playoff_week_start: number
  ppr: number
  pass_td: number
  champion_owner_id: string | null
  champion_roster_id: number | null
  regular_games: number
  trades: number
}

export type Owner = {
  owner_id: string
  display_name: string
  username: string
  avatar: string | null
  team_names: { season: string; name: string }[]
  seasons: string[]
  is_commissioner: boolean
}

export type TeamSeason = {
  id: string
  season: number
  league_id: string
  roster_id: number
  owner_id: string | null
  owner: string
  team_name: string
  wins: number
  losses: number
  ties: number
  pf: number
  pa: number
  pd: number
  ppg: number
  games: number
  sleeper_wins: number
  sleeper_pf: number
  sleeper_pa: number
  potential_pf: number
  manager_pct: number | null
  all_play_wins: number
  all_play_losses: number
  all_play_win_pct: number
  expected_wins: number
  luck: number
  weekly_highs: number
  weekly_lows: number
  seed: number | null
  place: number | null
  made_playoffs: boolean
  champion: boolean
  runner_up: boolean
  trades: number
  complete: boolean
  inferred_owner?: boolean
}

export type AllTime = {
  owner_id: string
  owner: string
  seasons: number
  wins: number
  losses: number
  ties: number
  pf: number
  pa: number
  playoffs: number
  titles: number
  runner_ups: number
  expected_wins: number
  weekly_highs: number
  weekly_lows: number
  best_place: number | null
  worst_place: number | null
  places: number[]
  ppg: number
  win_pct: number
  luck: number
  playoff_rate: number
  avg_place: number | null
  title_rate: number
  rank: number
}

export type Game = {
  season: number
  week: number
  matchup_id: number
  a_roster: number
  b_roster: number
  a_owner: string | null
  b_owner: string | null
  a_pts: number
  b_pts: number
  winner_roster: number | null
}

export type H2H = {
  owner_a: string
  owner_b: string
  owner_a_name: string
  owner_b_name: string
  games: number
  a_wins: number
  b_wins: number
  ties: number
  a_pf: number
  b_pf: number
}

export type History = {
  generated: string
  league: string
  platform: string
  source: string
  nfl_state: { season: string; week: number; season_type: string }
  findings: Findings
  seasons: SeasonMeta[]
  owners: Owner[]
  teamSeasons: TeamSeason[]
  allTime: AllTime[]
  games: Game[]
  playoffGames: Game[]
  h2h: H2H[]
  transactions: { season: number; trades: number; waivers: number; free_agents: number }[]
}
