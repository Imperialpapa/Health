import { assessAll } from './assess'
import type { AppData, DayLog, Entry, LogKind, MetricKey, Records, Status } from './types'

/**
 * 운동 기록과, 계획을 시작한 뒤의 측정값 변화를 계산한다.
 * 이 앱은 변화를 "다시 잰 값이 기준 측정과 얼마나 다른가"로만 보여 준다.
 * 운동이 원인이라고 판정하지 않는다.
 */

export const LOG_KINDS: readonly LogKind[] = ['aerobic', 'strength', 'focus', 'balance', 'stretch']

export const KIND_LABEL: Record<LogKind, string> = {
  aerobic: '유산소',
  strength: '근력',
  focus: '고른 부위',
  balance: '균형',
  stretch: '스트레칭',
}

/** WHO 2020: 성인 주당 중강도 유산소 150~300분 */
export const WHO_WEEKLY_MIN = [150, 300] as const

// ── 날짜 (기기 현지 시간 기준) ──

const pad = (n: number): string => String(n).padStart(2, '0')
export const dateKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
/** 그 날이 속한 주의 월요일 */
export const weekStart = (d: Date): Date => addDays(d, -((d.getDay() + 6) % 7))
/** 월요일을 0으로 하는 요일 번호 */
export const weekdayIndex = (d: Date): number => (d.getDay() + 6) % 7

/** 저장소에서 읽은 기록에서 형식이 맞는 것만 남긴다 */
export function sanitizeLogs(value: unknown): Record<string, DayLog> {
  const out: Record<string, DayLog> = {}
  if (!value || typeof value !== 'object') return out
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !raw || typeof raw !== 'object') continue
    const r = raw as { done?: unknown; aerobicMin?: unknown }
    const done = LOG_KINDS.filter((k) => Array.isArray(r.done) && r.done.includes(k))
    if (done.length === 0) continue
    const min = typeof r.aerobicMin === 'number' && Number.isFinite(r.aerobicMin) && r.aerobicMin > 0 ? Math.round(r.aerobicMin) : undefined
    out[key] = done.includes('aerobic') && min !== undefined ? { done, aerobicMin: min } : { done }
  }
  return out
}

/** 계획을 시작한 날의 날짜 키 */
export const startKey = (data: AppData): string | undefined => (data.program ? dateKey(new Date(data.program.startedAt)) : undefined)

/** 시작한 날을 1일째로 센 날짜 수 */
export function dayNumber(data: AppData, now: Date): number {
  const s = startKey(data)
  if (!s) return 0
  return Math.round((fromKey(dateKey(now)).getTime() - fromKey(s).getTime()) / 86_400_000) + 1
}

// ── 주간 집계 ──

export interface WeekSummary {
  /** 월요일과 일요일의 날짜 키 */
  start: string
  end: string
  aerobicMin: number
  /** 종류별로 한 날 수 */
  days: Record<LogKind, number>
  /** 무엇이든 한 날 수 */
  activeDays: number
  /** 아직 끝나지 않은 주인지 */
  current: boolean
}

const emptyCounts = (): Record<LogKind, number> => ({ aerobic: 0, strength: 0, focus: 0, balance: 0, stretch: 0 })

function summarize(logs: Record<string, DayLog>, monday: Date, from: string, current: boolean): WeekSummary {
  const days = emptyCounts()
  let aerobicMin = 0
  let activeDays = 0
  for (let i = 0; i < 7; i += 1) {
    const key = dateKey(addDays(monday, i))
    const log = key >= from ? logs[key] : undefined
    if (!log || log.done.length === 0) continue
    activeDays += 1
    for (const k of log.done) days[k] += 1
    if (log.done.includes('aerobic')) aerobicMin += log.aerobicMin ?? 0
  }
  return { start: dateKey(monday), end: dateKey(addDays(monday, 6)), aerobicMin, days, activeDays, current }
}

/** 계획을 시작한 주부터 이번 주까지, 최근 주가 먼저. 시작 전의 기록은 세지 않는다. */
export function weekSummaries(data: AppData, now: Date, max = 8): WeekSummary[] {
  const from = startKey(data)
  if (!from) return []
  const logs = data.logs ?? {}
  const first = weekStart(fromKey(from))
  const out: WeekSummary[] = []
  for (let monday = weekStart(now), i = 0; monday >= first && i < max; monday = addDays(monday, -7), i += 1) {
    out.push(summarize(logs, monday, from, i === 0))
  }
  return out
}

export interface Totals {
  activeDays: number
  aerobicMin: number
  days: Record<LogKind, number>
}

/** 계획을 시작한 뒤의 누적 */
export function totals(data: AppData, now: Date): Totals {
  const from = startKey(data)
  const days = emptyCounts()
  let aerobicMin = 0
  let activeDays = 0
  if (from) {
    const today = dateKey(now)
    for (const [key, log] of Object.entries(data.logs ?? {})) {
      if (key < from || key > today || log.done.length === 0) continue
      activeDays += 1
      for (const k of log.done) days[k] += 1
      if (log.done.includes('aerobic')) aerobicMin += log.aerobicMin ?? 0
    }
  }
  return { activeDays, aerobicMin, days }
}

// ── 시작한 뒤의 측정값 변화 ──

export interface Reading {
  text: string
  label: string
  status: Status
  at: string
}

export interface Change {
  key: string
  title: string
  unit: string
  before: Reading
  after: Reading
  /** 값이 숫자 하나일 때의 차이(나중 − 기준)와, 표시할 소수 자릿수 */
  delta?: number
  digits: number
  /** 기준 구간이 어느 쪽으로 옮겨 갔는지. 같은 구간 안의 변화는 same. */
  move: 'better' | 'worse' | 'same'
}

/**
 * 기준 측정: 계획을 시작한 날까지의 마지막 측정. 시작 전에 잰 적이 없으면 시작한 뒤의 첫 측정.
 */
function baselineOf<T>(list: Entry<T>[], cutoff: number): Entry<T> | undefined {
  let base: Entry<T> | undefined
  for (const e of list) if (new Date(e.at).getTime() < cutoff) base = e
  return base ?? list[0]
}

const RANK: Partial<Record<Status, number>> = { good: 0, caution: 1, risk: 2 }
const toNumber = (text: string): number | undefined => {
  const n = Number(text.replace(/,/g, ''))
  return text.trim() !== '' && Number.isFinite(n) ? n : undefined
}
const digitsOf = (text: string): number => (text.includes('.') ? text.length - text.indexOf('.') - 1 : 0)

export function changesSinceStart(data: AppData, now: Date): Change[] {
  const from = startKey(data)
  if (!from) return []
  const cutoff = addDays(fromKey(from), 1).getTime()
  const base: Partial<{ [K in MetricKey]: Entry<unknown> }> = {}
  const baseRecords = {} as Record<MetricKey, Entry<unknown>[]>
  for (const key of Object.keys(data.records) as MetricKey[]) {
    const b = baselineOf(data.records[key] as Entry<unknown>[], cutoff)
    base[key] = b
    baseRecords[key] = b ? [b] : []
  }
  // 검사 방법이 달라졌으면 같은 잣대로 비교할 수 없다
  const sts0 = base.sts?.value as Records['sts'][number]['value'] | undefined
  const sts1 = data.records.sts[data.records.sts.length - 1]?.value
  const push0 = base.pushup?.value as Records['pushup'][number]['value'] | undefined
  const push1 = data.records.pushup[data.records.pushup.length - 1]?.value
  const incomparable = new Set<string>()
  if (sts0 && sts1 && sts0.protocol !== sts1.protocol) incomparable.add('sts')
  if (push0 && push1 && push0.variant !== push1.variant) incomparable.add('pushup')

  const before = assessAll({ ...data, records: baseRecords as unknown as Records }, now)
  const after = assessAll(data, now)
  const out: Change[] = []
  for (const a of after) {
    const b = before.find((f) => f.key === a.key)
    if (!b || b.at === a.at || incomparable.has(a.key)) continue
    const n0 = toNumber(b.valueText)
    const n1 = toNumber(a.valueText)
    const r0 = RANK[b.status]
    const r1 = RANK[a.status]
    out.push({
      key: a.key,
      title: a.title,
      unit: a.unit,
      before: { text: b.valueText, label: b.label, status: b.status, at: b.at },
      after: { text: a.valueText, label: a.label, status: a.status, at: a.at },
      delta: n0 !== undefined && n1 !== undefined ? n1 - n0 : undefined,
      digits: Math.max(digitsOf(a.valueText), digitsOf(b.valueText)),
      move: r0 === undefined || r1 === undefined || r0 === r1 ? 'same' : r1 < r0 ? 'better' : 'worse',
    })
  }
  return out
}

/** 기준 측정만 있고 그 뒤로 다시 재지 않은 항목. 다시 재야 변화를 볼 수 있다. */
export function awaitingRemeasure(data: AppData): { key: MetricKey; at: string }[] {
  const from = startKey(data)
  if (!from) return []
  const cutoff = addDays(fromKey(from), 1).getTime()
  const out: { key: MetricKey; at: string }[] = []
  for (const key of Object.keys(data.records) as MetricKey[]) {
    const list = data.records[key] as Entry<unknown>[]
    const b = baselineOf(list, cutoff)
    if (b && list[list.length - 1] === b) out.push({ key, at: b.at })
  }
  return out
}
