import { describe, expect, it } from 'vitest'
import { assessAll } from './assess'
import { prescribe } from './plan/prescribe'
import type { AppData, Method, Records, RecordValues } from './types'

const NOW = new Date('2026-11-28T09:00:00+09:00')
const noAnswers = { heart: false, chestPain: false, dizzy: false, breath: false, metabolic: false, pregnant: false, meds: false, joint: false }

function person(sex: 'male' | 'female', age: number, rec: Partial<{ [K in keyof RecordValues]: RecordValues[K] }>, answers: Record<string, boolean> = noAnswers): AppData {
  const records: Records = { weight: [], waist: [], bp: [], rhr: [], glucose: [], lipids: [], activity: [], sts: [], balance: [], pushup: [] }
  for (const [k, v] of Object.entries(rec)) {
    ;(records[k as keyof Records] as { at: string; method: Method; value: unknown }[]).push({ at: NOW.toISOString(), method: 'input', value: v })
  }
  return { version: 1, profile: { sex, birthYear: NOW.getFullYear() - age, heightCm: 170 }, screening: { at: NOW.toISOString(), answers }, records }
}

const find = (data: AppData, key: string) => assessAll(data, NOW).find((f) => f.key === key)!
const kgForBmi = (bmi: number) => bmi * 1.7 * 1.7

describe('체격 (대한비만학회)', () => {
  it.each([
    [18.4, '저체중'],
    [18.5, '정상'],
    [22.9, '정상'],
    [23.0, '비만 전단계'],
    [24.9, '비만 전단계'],
    [25.0, '1단계 비만'],
    [29.9, '1단계 비만'],
    [30.0, '2단계 비만'],
    [35.0, '3단계 비만'],
  ])('체질량지수 %s → %s', (bmi, label) => {
    // 부동소수 오차로 경계에서 흔들리지 않게 아주 조금 더한다
    expect(find(person('male', 40, { weight: { kg: kgForBmi(bmi) + 1e-6 } }), 'bmi').label).toBe(label)
  })

  it('허리둘레 기준은 남 90cm, 여 85cm', () => {
    expect(find(person('male', 40, { waist: { cm: 89.9 } }), 'waist').label).toBe('정상')
    expect(find(person('male', 40, { waist: { cm: 90 } }), 'waist').label).toBe('복부비만')
    expect(find(person('female', 40, { waist: { cm: 84.9 } }), 'waist').label).toBe('정상')
    expect(find(person('female', 40, { waist: { cm: 85 } }), 'waist').label).toBe('복부비만')
  })

  it('허리둘레-키 비율 0.5와 0.6에서 구간이 바뀐다', () => {
    expect(find(person('male', 40, { waist: { cm: 84 } }), 'whtr').status).toBe('good') // 0.494
    expect(find(person('male', 40, { waist: { cm: 85 } }), 'whtr').status).toBe('caution') // 0.5
    expect(find(person('male', 40, { waist: { cm: 102 } }), 'whtr').status).toBe('risk') // 0.6
  })
})

describe('혈압 (대한고혈압학회)', () => {
  it.each([
    [118, 76, '정상'],
    [124, 78, '주의혈압'],
    [124, 82, '고혈압 전단계'],
    [134, 78, '고혈압 전단계'],
    [118, 92, '고혈압 1기'],
    [144, 84, '고혈압 1기'],
    [162, 84, '고혈압 2기'],
    [138, 102, '고혈압 2기'],
  ])('%s/%s → %s (둘 중 높은 쪽 구간)', (sys, dia, label) => {
    expect(find(person('male', 40, { bp: { sys, dia } }), 'bp').label).toBe(label)
  })

  it('2기 이상이면 진료를 권한다', () => {
    expect(find(person('male', 40, { bp: { sys: 134, dia: 86 } }), 'bp').seeDoctor).toBeUndefined()
    expect(find(person('male', 40, { bp: { sys: 164, dia: 96 } }), 'bp').seeDoctor).toBeDefined()
    expect(find(person('male', 40, { bp: { sys: 184, dia: 96 } }), 'bp').seeDoctor).toContain('180/110')
  })
})

describe('혈액검사', () => {
  it.each([
    [99, '정상'],
    [100, '공복혈당장애'],
    [125, '공복혈당장애'],
    [126, '당뇨병 범위'],
  ])('공복혈당 %s → %s', (mgdl, label) => {
    expect(find(person('male', 40, { glucose: { mgdl } }), 'glucose').label).toBe(label)
  })

  it('적지 않은 지질 항목은 결과에 나오지 않는다', () => {
    const keys = assessAll(person('male', 40, { lipids: { ldl: 165, hdl: 38 } }), NOW).map((f) => f.key)
    expect(keys).toEqual(['lipid-ldl', 'lipid-hdl'])
    expect(find(person('male', 40, { lipids: { ldl: 165 } }), 'lipid-ldl').label).toBe('높음')
    expect(find(person('male', 40, { lipids: { hdl: 38 } }), 'lipid-hdl').status).toBe('risk')
  })
})

describe('신체활동 (WHO 2020)', () => {
  it('고강도 1분은 중강도 2분으로 친다', () => {
    const f = find(person('male', 40, { activity: { moderateMin: 30, vigorousMin: 60, strengthDays: 2 } }), 'mvpa')
    expect(f.valueText).toBe('150')
    expect(f.status).toBe('good')
  })
  it('전혀 하지 않으면 위험으로 표시한다', () => {
    expect(find(person('male', 40, { activity: { moderateMin: 0, vigorousMin: 0, strengthDays: 0 } }), 'mvpa').status).toBe('risk')
  })
})

describe('운동 계획', () => {
  it('아무것도 재지 않아도 가장 쉬운 단계의 계획이 나온다', () => {
    const d = person('female', 35, {})
    const plan = prescribe(d, assessAll(d, NOW), NOW)!
    expect(plan.aerobic.level).toBe(0)
    expect(plan.strength.blocks[0].exerciseIds).toContain('chairSquat')
    expect(plan.strength.blocks[1].exerciseIds).toContain('wallPushup')
    expect(plan.missing.length).toBeGreaterThan(0)
    expect(plan.week).toHaveLength(7)
  })

  it('목표 심박수는 여유심박수 40~59%로 계산한다', () => {
    const d = person('male', 40, { rhr: { bpm: 60 } })
    const plan = prescribe(d, assessAll(d, NOW), NOW)!
    // 최대심박수 208 − 0.7×40 = 180, 여유 120 → 60 + 48 = 108, 60 + 70.8 = 131
    expect(plan.aerobic.hrZone).toMatchObject({ lo: 108, hi: 131 })
  })

  it('혈압약·심장약을 먹고 있으면 목표 심박수를 내지 않는다', () => {
    const d = person('male', 40, { rhr: { bpm: 60 } }, { ...noAnswers, meds: true })
    const plan = prescribe(d, assessAll(d, NOW), NOW)!
    expect(plan.aerobic.hrZone).toBeUndefined()
    expect(plan.aerobic.hrNote).toBeDefined()
  })

  it('진료 상담이 먼저인 경우 강도를 제한한다', () => {
    const d = person('male', 50, { bp: { sys: 168, dia: 102 }, activity: { moderateMin: 200, vigorousMin: 0, strengthDays: 3 } }, { ...noAnswers, chestPain: true })
    const plan = prescribe(d, assessAll(d, NOW), NOW)!
    expect(plan.doctorFirst).toHaveLength(2)
    expect(plan.aerobic.hrZone).toBeUndefined()
    expect(plan.aerobic.intensity).toContain('가벼운 강도')
    expect(plan.aerobic.extra.join(' ')).not.toContain('고강도')
    expect(plan.week.flatMap((w) => w.items).join(' ')).not.toContain('고강도')
  })

  it('65세 이상에게는 균형 운동을 넣는다', () => {
    const d = person('female', 68, {})
    expect(prescribe(d, assessAll(d, NOW), NOW)!.balance).toBeDefined()
    const young = person('female', 30, {})
    expect(prescribe(young, assessAll(young, NOW), NOW)!.balance).toBeUndefined()
  })
})
