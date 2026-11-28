import { useSyncExternalStore } from 'react'
import { sanitizeFocus } from './plan/focus'
import { sanitizeLogs } from './track'
import type { AppData, BodyArea, DayLog, Entry, Method, MetricKey, Profile, Program, RecordValues, Records, Screening } from './types'

/**
 * 모든 기록은 이 기기의 브라우저 저장소(localStorage)에만 둔다.
 * 서버로 보내는 코드는 없다.
 */
const KEY = 'jaebom:v1'

const emptyRecords = (): Records => ({
  weight: [],
  waist: [],
  bp: [],
  rhr: [],
  glucose: [],
  lipids: [],
  activity: [],
  sts: [],
  balance: [],
  pushup: [],
})

const empty = (): AppData => ({ version: 1, records: emptyRecords(), focus: [], logs: {} })

const validProgram = (p: unknown): Program | undefined => {
  const at = (p as Program | undefined)?.startedAt
  return typeof at === 'string' && !Number.isNaN(new Date(at).getTime()) ? { startedAt: at } : undefined
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    const parsed = JSON.parse(raw) as Partial<AppData>
    if (parsed.version !== 1) return empty()
    return {
      version: 1,
      profile: parsed.profile,
      screening: parsed.screening,
      records: { ...emptyRecords(), ...parsed.records },
      focus: sanitizeFocus(parsed.focus),
      program: validProgram(parsed.program),
      logs: sanitizeLogs(parsed.logs),
    }
  } catch {
    return empty()
  }
}

let state: AppData = load()
const listeners = new Set<() => void>()

function commit(next: AppData): void {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // 저장 공간이 없거나 사생활 보호 모드인 경우: 화면에는 반영하되 저장은 건너뛴다
  }
  listeners.forEach((l) => l())
}

export const store = {
  get: (): AppData => state,
  subscribe(l: () => void): () => void {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  setProfile(profile: Profile): void {
    commit({ ...state, profile })
  },
  setScreening(answers: Record<string, boolean>): void {
    const screening: Screening = { at: new Date().toISOString(), answers }
    commit({ ...state, screening })
  },
  add<K extends MetricKey>(key: K, value: RecordValues[K], method: Method): void {
    const entry: Entry<RecordValues[K]> = { at: new Date().toISOString(), method, value }
    const list = [...state.records[key], entry] as Records[K]
    commit({ ...state, records: { ...state.records, [key]: list } })
  },
  remove(key: MetricKey, at: string): void {
    const list = (state.records[key] as Entry<unknown>[]).filter((e) => e.at !== at)
    commit({ ...state, records: { ...state.records, [key]: list } })
  },
  /** 더 단련하고 싶은 부위를 고른다 */
  setFocus(areas: BodyArea[]): void {
    commit({ ...state, focus: sanitizeFocus(areas) })
  },
  /** 운동 계획을 실행하기로 한다. 이 시점의 측정값이 변화를 비교하는 기준이 된다. */
  startProgram(): void {
    commit({ ...state, program: { startedAt: new Date().toISOString() } })
  },
  /** 계획을 그만둔다. 그동안의 운동 기록은 남겨 둔다. */
  stopProgram(): void {
    commit({ ...state, program: undefined })
  },
  /** 하루의 운동 기록을 저장한다. 한 것이 없으면 그날 기록을 지운다. */
  setLog(date: string, log: DayLog): void {
    const logs = { ...state.logs }
    if (log.done.length === 0) delete logs[date]
    else logs[date] = log.done.includes('aerobic') ? log : { done: log.done }
    commit({ ...state, logs })
  },
  reset(): void {
    commit(empty())
  },
  exportJson: (): string => JSON.stringify(state, null, 2),
}

export const useData = (): AppData => useSyncExternalStore(store.subscribe, store.get)
