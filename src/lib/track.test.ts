import { describe, expect, it } from 'vitest'
import { awaitingRemeasure, changesSinceStart, dateKey, dayNumber, sanitizeLogs, totals, weekStart, weekSummaries } from './track'
import type { AppData, DayLog, Entry, Records } from './types'

// 2026년 11월: 1일이 일요일, 23일이 월요일, 28일이 토요일
const at = (day: number, hour = 9): Date => new Date(2026, 10, day, hour)
const NOW = at(28)
const noAnswers = { heart: false, chestPain: false, dizzy: false, breath: false, metabolic: false, pregnant: false, meds: false, joint: false }
const entry = <T>(day: number, value: T): Entry<T> => ({ at: at(day).toISOString(), method: 'input', value })

function data(over: { startDay?: number; logs?: Record<string, DayLog>; records?: Partial<Records> }): AppData {
  const records: Records = { weight: [], waist: [], bp: [], rhr: [], glucose: [], lipids: [], activity: [], sts: [], balance: [], pushup: [], ...over.records }
  return {
    version: 1,
    profile: { sex: 'male', birthYear: 1986, heightCm: 170 },
    screening: { at: at(1).toISOString(), answers: noAnswers },
    records,
    program: over.startDay ? { startedAt: at(over.startDay, 20).toISOString() } : undefined,
    logs: over.logs ?? {},
  }
}

describe('날짜', () => {
  it('날짜 키는 기기 현지 날짜다', () => {
    expect(dateKey(at(28, 0))).toBe('2026-11-28')
    expect(dateKey(at(28, 23))).toBe('2026-11-28')
    expect(dateKey(at(3))).toBe('2026-11-03')
  })

  it('한 주는 월요일에 시작한다', () => {
    expect(dateKey(weekStart(at(28)))).toBe('2026-11-23') // 토
    expect(dateKey(weekStart(at(29)))).toBe('2026-11-23') // 일
    expect(dateKey(weekStart(at(23)))).toBe('2026-11-23') // 월
    expect(dateKey(weekStart(at(1)))).toBe('2026-10-26') // 달을 넘어감
  })

  it('시작한 날이 1일째다', () => {
    expect(dayNumber(data({ startDay: 28 }), NOW)).toBe(1)
    expect(dayNumber(data({ startDay: 17 }), NOW)).toBe(12)
    expect(dayNumber(data({}), NOW)).toBe(0)
  })
})

describe('운동 기록', () => {
  it('형식이 맞지 않는 기록은 읽을 때 버린다', () => {
    expect(
      sanitizeLogs({
        '2026-11-27': { done: ['aerobic', 'nope', 'stretch'], aerobicMin: 24.6 },
        '2026-11-26': { done: ['strength'], aerobicMin: 30 },
        '2026-11-25': { done: [] },
        '11/24': { done: ['strength'] },
        '2026-11-23': 'x',
      }),
    ).toEqual({
      '2026-11-27': { done: ['aerobic', 'stretch'], aerobicMin: 25 },
      '2026-11-26': { done: ['strength'] },
    })
    expect(sanitizeLogs(undefined)).toEqual({})
  })

  const logs: Record<string, DayLog> = {
    '2026-11-16': { done: ['aerobic'], aerobicMin: 99 }, // 시작 전: 세지 않는다
    '2026-11-17': { done: ['aerobic'], aerobicMin: 20 },
    '2026-11-19': { done: ['strength', 'stretch'] },
    '2026-11-24': { done: ['aerobic', 'strength'], aerobicMin: 30 },
    '2026-11-28': { done: ['aerobic'], aerobicMin: 15 },
  }

  it('주마다 유산소 시간과 종류별 날 수를 모은다. 최근 주가 먼저다', () => {
    const weeks = weekSummaries(data({ startDay: 17, logs }), NOW)
    expect(weeks.map((w) => [w.start, w.end, w.current])).toEqual([
      ['2026-11-23', '2026-11-29', true],
      ['2026-11-16', '2026-11-22', false],
    ])
    expect(weeks[0].aerobicMin).toBe(45)
    expect(weeks[0].days.strength).toBe(1)
    expect(weeks[0].activeDays).toBe(2)
    expect(weeks[1].aerobicMin).toBe(20)
    expect(weeks[1].days).toEqual({ aerobic: 1, strength: 1, focus: 0, balance: 0, stretch: 1 })
    expect(weeks[1].activeDays).toBe(2)
  })

  it('계획을 시작하지 않았으면 집계하지 않는다', () => {
    expect(weekSummaries(data({ logs }), NOW)).toEqual([])
    expect(totals(data({ logs }), NOW).activeDays).toBe(0)
  })

  it('시작한 뒤의 누적', () => {
    const t = totals(data({ startDay: 17, logs }), NOW)
    expect(t.activeDays).toBe(4)
    expect(t.aerobicMin).toBe(65)
    expect(t.days.strength).toBe(2)
  })
})

describe('시작한 뒤 달라진 값', () => {
  it('시작 전 마지막 측정과 가장 최근 측정을 비교한다', () => {
    const d = data({ startDay: 17, records: { waist: [entry(3, { cm: 95 }), entry(10, { cm: 92 }), entry(28, { cm: 88 })] } })
    const waist = changesSinceStart(d, NOW).find((c) => c.key === 'waist')!
    expect(waist.before.text).toContain('92')
    expect(waist.after.text).toContain('88')
    expect(waist.delta).toBe(-4)
    expect(waist.before.label).toBe('복부비만')
    expect(waist.after.label).toBe('정상')
    expect(waist.move).toBe('better')
  })

  it('같은 기준 구간 안에서 움직였으면 좋아졌다고도 나빠졌다고도 하지 않는다', () => {
    const d = data({ startDay: 17, records: { waist: [entry(10, { cm: 92 }), entry(28, { cm: 88 })] } })
    const whtr = changesSinceStart(d, NOW).find((c) => c.key === 'whtr')! // 0.54 → 0.52, 둘 다 "위험 증가" 구간
    expect(whtr.move).toBe('same')
    expect(whtr.before.label).toBe(whtr.after.label)
  })

  it('나빠진 것도 그대로 보여 준다', () => {
    const d = data({ startDay: 17, records: { bp: [entry(10, { sys: 118, dia: 76 }), entry(28, { sys: 142, dia: 92 })] } })
    const bp = changesSinceStart(d, NOW).find((c) => c.key === 'bp')!
    expect(bp.move).toBe('worse')
    expect(bp.delta).toBeUndefined() // 두 숫자로 된 값은 차이를 하나로 적지 않는다
  })

  it('시작 전에 잰 적이 없으면 시작한 뒤의 첫 측정이 기준이다', () => {
    const d = data({ startDay: 17, records: { sts: [entry(20, { count: 30, protocol: '60s' }), entry(28, { count: 36, protocol: '60s' })] } })
    const sts = changesSinceStart(d, NOW).find((c) => c.key === 'sts')!
    expect(sts.delta).toBe(6)
  })

  it('한 번만 잰 항목은 변화가 아니라 "다시 잴 항목"에 넣는다', () => {
    const d = data({ startDay: 17, records: { waist: [entry(10, { cm: 92 })], rhr: [entry(10, { bpm: 72 }), entry(27, { bpm: 66 })] } })
    expect(changesSinceStart(d, NOW).map((c) => c.key)).toEqual(['rhr'])
    expect(awaitingRemeasure(d).map((w) => w.key)).toEqual(['waist'])
  })

  it('시작한 날에 잰 값은 기준 측정으로 친다', () => {
    const d = data({ startDay: 17, records: { rhr: [entry(17, { bpm: 72 }), entry(28, { bpm: 66 })] } })
    const rhr = changesSinceStart(d, NOW).find((c) => c.key === 'rhr')!
    expect(rhr.before.text).toBe('72')
    expect(rhr.delta).toBe(-6)
  })

  it('검사 방법이 달라졌으면 비교하지 않는다', () => {
    const d = data({
      startDay: 17,
      records: {
        sts: [entry(10, { count: 40, protocol: '60s' }), entry(28, { count: 15, protocol: '30s' })],
        pushup: [entry(10, { count: 10, variant: 'knee' }), entry(28, { count: 12, variant: 'standard' })],
      },
    })
    expect(changesSinceStart(d, NOW)).toEqual([])
  })

  it('계획을 시작하지 않았으면 비교하지 않는다', () => {
    const d = data({ records: { waist: [entry(10, { cm: 92 }), entry(28, { cm: 88 })] } })
    expect(changesSinceStart(d, NOW)).toEqual([])
    expect(awaitingRemeasure(d)).toEqual([])
  })
})
