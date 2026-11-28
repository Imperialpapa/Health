import { describe, expect, it } from 'vitest'
import { assessAll } from '../assess'
import type { AppData, BodyArea, Method, Records, RecordValues } from '../types'
import { EXERCISES } from './exercises'
import { AREAS, FOCUS, sanitizeFocus } from './focus'
import { prescribe } from './prescribe'

const NOW = new Date(2026, 10, 28, 9)
const noAnswers = { heart: false, chestPain: false, dizzy: false, breath: false, metabolic: false, pregnant: false, meds: false, joint: false }

function person(rec: Partial<{ [K in keyof RecordValues]: RecordValues[K] }>, focus: BodyArea[], answers: Record<string, boolean> = noAnswers): AppData {
  const records: Records = { weight: [], waist: [], bp: [], rhr: [], glucose: [], lipids: [], activity: [], sts: [], balance: [], pushup: [] }
  for (const [k, v] of Object.entries(rec)) {
    ;(records[k as keyof Records] as { at: string; method: Method; value: unknown }[]).push({ at: NOW.toISOString(), method: 'input', value: v })
  }
  // 35세 남성: 푸시업 12회 미만 1단계, 22회 이상 3단계 / 1분 앉았다 일어서기 38회 미만 1단계, 58회 초과 3단계
  return { version: 1, profile: { sex: 'male', birthYear: NOW.getFullYear() - 35, heightCm: 175 }, screening: { at: NOW.toISOString(), answers }, records, focus }
}
const plan = (d: AppData) => prescribe(d, assessAll(d, NOW), NOW)!
const pushup = (count: number) => ({ count, variant: 'standard' as const })
const sts = (count: number) => ({ count, protocol: '60s' as const })

describe('부위별 동작 표', () => {
  it('모든 부위가 단계마다 2~3개의 동작과 늘리기 동작을 갖는다', () => {
    expect(AREAS).toHaveLength(8)
    for (const area of AREAS) {
      const def = FOCUS[area]
      expect(def.tiers).toHaveLength(3)
      for (const ids of def.tiers) {
        expect(ids.length).toBeGreaterThanOrEqual(2)
        expect(ids.length).toBeLessThanOrEqual(3)
        for (const id of ids) expect(EXERCISES[id], `${area}: ${id}`).toBeDefined()
      }
      expect(def.stretches.length).toBeGreaterThanOrEqual(1)
      for (const id of def.stretches) expect(EXERCISES[id], `${area}: ${id}`).toBeDefined()
    }
  })

  it('동작 사전의 키와 id 가 같고, 설명이 비어 있지 않다', () => {
    for (const [key, e] of Object.entries(EXERCISES)) {
      expect(e.id).toBe(key)
      expect(e.steps.length).toBeGreaterThanOrEqual(2)
      expect(e.dose).not.toBe('')
      expect(e.watch).not.toBe('')
    }
  })

  it('저장된 값에서 모르는 부위와 중복을 걸러 화면 순서로 돌려준다', () => {
    expect(sanitizeFocus(['calf', 'nope', 'shoulder', 'calf'])).toEqual(['shoulder', 'calf'])
    expect(sanitizeFocus(undefined)).toEqual([])
    expect(sanitizeFocus('shoulder')).toEqual([])
  })
})

describe('고른 부위 추천', () => {
  it('고르지 않으면 계획에 아무것도 더하지 않는다', () => {
    const p = plan(person({}, []))
    expect(p.focus).toEqual([])
    expect(p.week.flatMap((d) => d.items).some((i) => i.kind === 'focus')).toBe(false)
  })

  it('상체 부위는 푸시업, 하체 부위는 앉았다 일어서기, 몸통은 둘 중 낮은 쪽으로 단계를 정한다', () => {
    const p = plan(person({ pushup: pushup(22), sts: sts(47) }, ['shoulder', 'thigh', 'core']))
    const by = Object.fromEntries(p.focus.map((f) => [f.area, f]))
    expect(by.shoulder.tier).toBe(3)
    expect(by.shoulder.exercises.map((x) => x.id)).toEqual(['pikePushup', 'bottlePress', 'bottleLateralRaise'])
    expect(by.thigh.tier).toBe(2)
    expect(by.thigh.exercises.map((x) => x.id)).toEqual(['squat', 'reverseLunge', 'stepUp'])
    expect(by.core.tier).toBe(2)
    expect(by.shoulder.why).toContain('22회')
    expect(by.shoulder.tests).toEqual([])
  })

  it('이미 기본 계획에 있는 동작을 표시한다', () => {
    const p = plan(person({ pushup: pushup(22), sts: sts(47) }, ['thigh', 'core', 'calf']))
    const by = Object.fromEntries(p.focus.map((f) => [f.area, f]))
    expect(by.thigh.exercises).toEqual([
      { id: 'squat', inPlan: true },
      { id: 'reverseLunge', inPlan: true },
      { id: 'stepUp', inPlan: false },
    ])
    expect(by.core.exercises.find((x) => x.id === 'plank')?.inPlan).toBe(true)
    expect(by.calf.stretches).toEqual([{ id: 'calfStretch', inPlan: true }])
  })

  it('검사를 하지 않았으면 1단계에서 시작하고 어떤 검사가 필요한지 알려 준다', () => {
    const p = plan(person({}, ['arm', 'hip', 'core']))
    const by = Object.fromEntries(p.focus.map((f) => [f.area, f]))
    expect(p.focus.every((f) => f.tier === 1)).toBe(true)
    expect(by.arm.tests.map((t) => t.route)).toEqual(['/test/pushup'])
    expect(by.hip.tests.map((t) => t.route)).toEqual(['/test/sts'])
    expect(by.core.tests.map((t) => t.route)).toEqual(['/test/pushup', '/test/sts'])
  })

  it('진료 상담이 먼저인 사람에게는 3단계를 보여 주지 않는다', () => {
    const p = plan(person({ pushup: pushup(30), sts: sts(60) }, ['chest', 'thigh'], { ...noAnswers, heart: true }))
    expect(p.focus.map((f) => f.tier)).toEqual([2, 2])
    expect(p.focus[0].why).toContain('진료 상담')
  })

  it('어느 단계에서든 고른 부위마다 기본 계획에 없는 동작이 하나 이상 더해진다', () => {
    for (const pu of [11, 14, 22]) {
      for (const st of [37, 47, 59]) {
        const p = plan(person({ pushup: pushup(pu), sts: sts(st) }, [...AREAS]))
        expect(p.focus).toHaveLength(AREAS.length)
        for (const f of p.focus) {
          expect(f.exercises.some((x) => !x.inPlan), `${f.area} 푸시업 ${pu} 앉았다 일어서기 ${st}`).toBe(true)
        }
      }
    }
  })

  it('근력운동 하는 날마다 고른 부위를 일정에 넣는다', () => {
    const p = plan(person({}, ['shoulder', 'calf']))
    const strengthDays = p.week.filter((d) => d.items.some((i) => i.kind === 'strength'))
    expect(strengthDays).toHaveLength(2)
    for (const d of strengthDays) {
      expect(d.items.map((i) => i.kind)).toEqual(['strength', 'focus', 'stretch'])
      expect(d.items[1].label).toBe('고른 부위(어깨, 종아리)')
    }
    expect(p.week.filter((d) => d.items.some((i) => i.kind === 'focus'))).toHaveLength(2)
  })
})
