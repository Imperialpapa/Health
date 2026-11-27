import { useSyncExternalStore } from 'react'
import type { AppData, Entry, Method, MetricKey, Profile, RecordValues, Records, Screening } from './types'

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

const empty = (): AppData => ({ version: 1, records: emptyRecords() })

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    const parsed = JSON.parse(raw) as Partial<AppData>
    if (parsed.version !== 1) return empty()
    return { version: 1, profile: parsed.profile, screening: parsed.screening, records: { ...emptyRecords(), ...parsed.records } }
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
  reset(): void {
    commit(empty())
  },
  exportJson: (): string => JSON.stringify(state, null, 2),
}

export const useData = (): AppData => useSyncExternalStore(store.subscribe, store.get)
