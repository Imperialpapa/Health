import { describe, expect, it } from 'vitest'
import { assessAll } from './assess'
import { prescribe } from './plan/prescribe'
import { doctorReasons, questionsFor } from './screening'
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
    expect(plan.week.flatMap((w) => w.items.map((i) => i.label)).join(' ')).not.toContain('고강도')
  })

  it('65세 이상에게는 균형 운동을 넣는다', () => {
    const d = person('female', 68, {})
    expect(prescribe(d, assessAll(d, NOW), NOW)!.balance).toBeDefined()
    const young = person('female', 30, {})
    expect(prescribe(young, assessAll(young, NOW), NOW)!.balance).toBeUndefined()
  })
})

describe('안정시 심박수와 HDL', () => {
  it.each([
    [59, '낮은 편'],
    [60, '정상'],
    [80, '정상'],
    [81, '정상 범위 안에서 높은 편'],
    [100, '정상 범위 안에서 높은 편'],
    [101, '빈맥 범위'],
  ])('심박수 %s → %s', (bpm, label) => {
    expect(find(person('male', 40, { rhr: { bpm } }), 'rhr').label).toBe(label)
  })

  it('HDL은 40 미만만 위험인자로 표시한다', () => {
    expect(find(person('male', 40, { lipids: { hdl: 39 } }), 'lipid-hdl').status).toBe('risk')
    expect(find(person('male', 40, { lipids: { hdl: 40 } }), 'lipid-hdl').status).toBe('good')
    expect(find(person('male', 40, { lipids: { hdl: 75 } }), 'lipid-hdl').status).toBe('good')
  })
})

describe('체력검사 참고치 (원문 표와 대조한 값)', () => {
  const sts60 = (sex: 'male' | 'female', age: number, count: number) => find(person(sex, age, { sts: { count, protocol: '60s' } }), 'sts')
  const sts30 = (sex: 'male' | 'female', age: number, count: number) => find(person(sex, age, { sts: { count, protocol: '30s' } }), 'sts')

  it('1분 앉았다 일어서기: Strassmann 2013, 남성 45~49세 (25, 35, 44, 52, 70)', () => {
    expect(sts60('male', 45, 24).label).toBe('또래 하위 2.5%')
    expect(sts60('male', 45, 25).label).toBe('또래 하위 25%')
    expect(sts60('male', 45, 34).label).toBe('또래 하위 25%')
    expect(sts60('male', 45, 35).label).toBe('또래 중간 50%')
    expect(sts60('male', 45, 52).label).toBe('또래 중간 50%')
    expect(sts60('male', 45, 53).label).toBe('또래 상위 25%')
    expect(sts60('male', 45, 34).tier).toBe(1)
    expect(sts60('male', 45, 44).tier).toBe(2)
    expect(sts60('male', 45, 53).tier).toBe(3)
  })

  it('1분 앉았다 일어서기: 여성 75~79세 (13, 22, 27, 30, 43), 80세부터는 참고치 없음', () => {
    expect(sts60('female', 77, 21).label).toBe('또래 하위 25%')
    expect(sts60('female', 77, 22).label).toBe('또래 중간 50%')
    expect(sts60('female', 77, 31).label).toBe('또래 상위 25%')
    expect(sts60('female', 80, 25).label).toBe('참고치 없음')
    expect(sts60('male', 19, 40).label).toBe('참고치 없음')
  })

  it('30초 의자 일어서기: Rikli & Jones / CDC, 여성 60~64세 12~17회, 남성 85~89세 8~14회', () => {
    expect(sts30('female', 62, 11).status).toBe('risk')
    expect(sts30('female', 62, 12).label).toBe('정상 범위')
    expect(sts30('female', 62, 17).label).toBe('정상 범위')
    expect(sts30('female', 62, 18).label).toBe('평균 이상')
    expect(sts30('male', 87, 7).label).toBe('평균 미만')
    expect(sts30('male', 87, 8).label).toBe('정상 범위')
  })

  it('한 발 서기: Springer 2007, 60~69세 평균 32.1초(표준편차 16.2), 성별 무관', () => {
    const bal = (sex: 'male' | 'female', age: number, seconds: number) => find(person(sex, age, { balance: { seconds } }), 'balance')
    expect(bal('male', 64, 15.8).status).toBe('caution')
    expect(bal('male', 64, 16.0).status).toBe('good')
    expect(bal('female', 64, 15.8).status).toBe('caution')
    expect(bal('female', 30, 41.5).status).toBe('caution') // 18~39세: 44.7 − 3.1 = 41.6
    expect(bal('female', 30, 41.6).status).toBe('good')
  })

  it('한 발 서기 10초 미만은 51~75세에서만 위험으로 표시한다 (Araujo 2022)', () => {
    const bal = (age: number, seconds: number) => find(person('male', age, { balance: { seconds } }), 'balance')
    expect(bal(51, 9.9).status).toBe('risk')
    expect(bal(75, 9.9).status).toBe('risk')
    expect(bal(50, 9.9).status).toBe('caution')
    expect(bal(76, 9.9).status).toBe('good') // 70~79세: 21.5 − 17.3 = 4.2초 이상
    expect(bal(60, 10).status).toBe('caution')
  })

  it('푸시업: CSEP, 남성 30~39세 (우수 30, 매우 좋음 22, 좋음 17, 보통 12)', () => {
    const pu = (count: number) => find(person('male', 35, { pushup: { count, variant: 'standard' } }), 'pushup').label
    expect(pu(11)).toBe('개선 필요')
    expect(pu(12)).toBe('보통')
    expect(pu(16)).toBe('보통')
    expect(pu(17)).toBe('좋음')
    expect(pu(22)).toBe('매우 좋음')
    expect(pu(30)).toBe('우수')
  })

  it('푸시업: 여성은 무릎 대는 자세가 기준이고, 자세가 다르면 비교하지 않는다', () => {
    expect(find(person('female', 25, { pushup: { count: 15, variant: 'knee' } }), 'pushup').label).toBe('좋음')
    expect(find(person('female', 25, { pushup: { count: 15, variant: 'standard' } }), 'pushup').label).toBe('참고치 없음')
    expect(find(person('male', 25, { pushup: { count: 15, variant: 'knee' } }), 'pushup').label).toBe('참고치 없음')
    expect(find(person('male', 18, { pushup: { count: 23, variant: 'standard' } }), 'pushup').label).toBe('좋음')
    expect(find(person('male', 70, { pushup: { count: 10, variant: 'standard' } }), 'pushup').label).toBe('참고치 없음')
  })
})

describe('운동 전 확인 문항', () => {
  const profile = (sex: 'male' | 'female', age: number) => ({ sex, birthYear: NOW.getFullYear() - age, heightCm: 170 })
  const ids = (sex: 'male' | 'female', age: number) => questionsFor(profile(sex, age), NOW).map((q) => q.id)

  it('임신 여부는 55세 미만 여성에게만 묻는다', () => {
    expect(ids('male', 30)).not.toContain('pregnant')
    expect(ids('male', 70)).not.toContain('pregnant')
    expect(ids('female', 30)).toContain('pregnant')
    expect(ids('female', 54)).toContain('pregnant')
    expect(ids('female', 55)).not.toContain('pregnant')
  })

  it('나머지 문항은 모두에게 묻는다', () => {
    expect(ids('male', 30)).toEqual(['heart', 'chestPain', 'dizzy', 'breath', 'metabolic', 'meds', 'joint'])
    expect(ids('female', 30)).toHaveLength(8)
  })

  it('성별을 바꾸기 전에 남아 있던 답은 판정에 쓰지 않는다', () => {
    const stale = { at: NOW.toISOString(), answers: { ...noAnswers, pregnant: true } }
    expect(doctorReasons(stale, profile('male', 30), NOW)).toEqual([])
    expect(doctorReasons(stale, profile('female', 30), NOW)).toEqual(['임신 중이다'])
    const d = person('male', 30, {}, { ...noAnswers, pregnant: true })
    expect(prescribe(d, assessAll(d, NOW), NOW)!.doctorFirst).toEqual([])
  })
})
