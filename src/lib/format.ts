export const fmt = new Intl.NumberFormat('en-US')
export const fmt1 = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
export const fmt2 = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`
}

export function record(w: number, l: number, t = 0): string {
  return t ? `${w}–${l}–${t}` : `${w}–${l}`
}

export function ordinal(n: number | null | undefined): string {
  if (n == null) return '—'
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

export const OWNER_INK: Record<string, string> = {
  TheBossHog24: '#8b1e1e',
  NewtonsLaws: '#1f4d3a',
  LunarMooners: '#243f66',
  LunarMooner: '#243f66',
  TerracottaAndroid: '#9a4a16',
  DakotaNeto: '#5b3d8a',
  TheHerdsman: '#3d5a1f',
  melcampos509: '#7a2f4a',
  HalfGram: '#875400',
  dviera: '#0e5f73',
  Nguyensanityyy: '#4a4a4a',
  LeSchefter: '#4a4a4a',
  schu2568: '#5a4632',
  JKaf: '#6b2d2d',
  kevslig: '#2f4f4f',
}

export function ownerColor(name: string): string {
  return OWNER_INK[name] ?? '#4a3728'
}
