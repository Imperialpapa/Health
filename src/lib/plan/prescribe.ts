import { ageOf, bmiOf, latest, mvpaMinutes } from '../assess'
import { HRMAX_MODERATE, HRR_ZONES, hrMax } from '../reference'
import { answered, doctorReasons } from '../screening'
import type { AppData, BodyArea, Finding, LogKind } from '../types'
import type { ExerciseId } from './exercises'
import { FOCUS, STRENGTH_DOSE, sanitizeFocus } from './focus'

export interface AerobicPlan {
  level: 0 | 1 | 2
  headline: string
  frequency: string
  duration: string
  /** 한 번에 하는 시간의 범위(분). 기록할 때 기본값으로 쓴다. */
  sessionMin: [number, number]
  /** 이번 주 목표 총량(분) */
  weeklyMinutes: number
  intensity: string
  hrZone?: { lo: number; hi: number; basis: string }
  hrNote?: string
  examples: string
  progression: string
  extra: string[]
}

export interface Block {
  title: string
  why: string
  dose?: string
  exerciseIds: ExerciseId[]
}

/** 요일별 일정의 한 칸. rest 를 뺀 나머지는 했는지 체크할 수 있다. */
export interface DayItem {
  kind: LogKind | 'rest'
  label: string
}

export interface DayPlan {
  day: string
  items: DayItem[]
}

export interface FocusItem {
  id: ExerciseId
  /** 이번 주 기본 계획에 이미 들어 있는 동작인지 */
  inPlan: boolean
}

/** 사용자가 고른 부위 하나에 대한 추천 */
export interface FocusBlock {
  area: BodyArea
  label: string
  muscles: string
  tier: 1 | 2 | 3
  why: string
  /** 단계를 정하는 데 필요한데 아직 하지 않은 검사 */
  tests: { route: string; label: string }[]
  exercises: FocusItem[]
  stretches: FocusItem[]
}

export interface Plan {
  /** 강도를 올리기 전에 진료 상담이 권고되는 이유들 */
  doctorFirst: string[]
  /** 측정 결과가 계획에 어떻게 반영됐는지 */
  reasons: { from: string; to: string }[]
  cautions: string[]
  aerobic: AerobicPlan
  strength: { frequency: string; rule: string; rest: string; blocks: Block[] }
  balance?: Block
  flexibility: Block
  /** 사용자가 고른 부위. 근력운동 날에 기본 동작 뒤에 더한다. */
  focus: FocusBlock[]
  week: DayPlan[]
  /** 아직 재지 않아서 기본값으로 처리한 항목 */
  missing: string[]
  sourceIds: string[]
}

const DAYS = ['월', '화', '수', '목', '금', '토', '일']
const round5 = (n: number): number => Math.round(n / 5) * 5

export function prescribe(data: AppData, findings: Finding[], now: Date = new Date()): Plan | null {
  const p = data.profile
  if (!p) return null
  const age = ageOf(p, now)
  const get = (key: string): Finding | undefined => findings.find((f) => f.key === key)
  const s = data.screening

  const reasons: Plan['reasons'] = []
  const cautions: string[] = []
  const missing: string[] = []
  const sourceIds = new Set<string>(['who2020', 'acsm', 'kravitz2011'])

  // ── 진료 상담이 먼저인 경우 ──
  const doctorFirst = [
    ...doctorReasons(s, p, now),
    ...findings.filter((f) => f.seeDoctor).map((f) => `${f.title} ${f.valueText}${f.unit ? ' ' + f.unit : ''}: ${f.seeDoctor}`),
  ]
  const restricted = doctorFirst.length > 0

  // ── 유산소 ──
  const act = latest(data, 'activity')
  const m = act ? mvpaMinutes(act.value) : 0
  if (!act) missing.push('신체활동량을 입력하지 않아 "거의 운동하지 않음"으로 보고 가장 낮은 단계에서 시작합니다.')
  const level: 0 | 1 | 2 = m >= 150 ? 2 : m >= 30 ? 1 : 0

  const weight = latest(data, 'weight')
  const bmi = weight ? bmiOf(weight.value.kg, p.heightCm) : undefined
  const lowImpact = (bmi !== undefined && bmi >= 30) || answered(s, p, 'joint', now)

  const rhr = latest(data, 'rhr')
  const max = hrMax(age)
  let hrZone: AerobicPlan['hrZone']
  let hrNote: string | undefined
  if (answered(s, p, 'meds', now)) {
    hrNote = '혈압약·심장약 중에는 심박수를 낮추는 약이 있어 목표 심박수가 맞지 않을 수 있습니다. 심박수 대신 숨찬 정도로 강도를 맞추세요.'
  } else if (rhr) {
    const [a, b] = HRR_ZONES.moderate
    const reserve = max - rhr.value.bpm
    hrZone = {
      lo: Math.round(rhr.value.bpm + reserve * a),
      hi: Math.round(rhr.value.bpm + reserve * b),
      basis: `추정 최대심박수 ${max}회(208 − 0.7 × 나이)와 안정시 심박수 ${rhr.value.bpm}회로 계산한 여유심박수의 40~59%`,
    }
    sourceIds.add('tanaka2001')
  } else {
    hrZone = {
      lo: Math.round(max * HRMAX_MODERATE[0]),
      hi: Math.round(max * HRMAX_MODERATE[1]),
      basis: `추정 최대심박수 ${max}회(208 − 0.7 × 나이)의 64~76%`,
    }
    missing.push('안정시 심박수를 재면 목표 심박수를 내 심박수 기준으로 다시 계산합니다.')
    sourceIds.add('tanaka2001')
  }

  const examples = lowImpact
    ? '관절 부담이 적은 빠르게 걷기, 실내 자전거, 수영이나 물속 걷기. 달리기와 줄넘기는 체중이 줄고 근력이 붙은 뒤로 미룹니다.'
    : '빠르게 걷기, 실내 자전거, 수영, 완만한 등산. 익숙해지면 가볍게 달리기.'
  const talk = '옆 사람과 말은 할 수 있지만 노래는 부르기 어려운 정도(중강도)'

  const extra: string[] = []
  let aerobic: AerobicPlan
  if (level === 0) {
    aerobic = {
      level,
      headline: '걷기부터 시작합니다',
      frequency: '주 3일',
      duration: '한 번에 10~15분',
      sessionMin: [10, 15],
      weeklyMinutes: 45,
      intensity: `처음 2주는 숨이 약간 차는 정도로 가볍게, 이후 ${talk}로 올립니다.`,
      hrZone,
      hrNote,
      examples,
      progression:
        '1~2주마다 한 번에 하는 시간을 5~10분씩 늘립니다. 30분이 되면 일수를 주 5일까지 늘려 주 150분을 채웁니다.',
      extra,
    }
  } else if (level === 1) {
    const target = Math.min(150, Math.max(round5(m * 1.2), m + 20))
    const session: [number, number] = [Math.max(15, round5(target / 5)), Math.max(20, round5(target / 4))]
    aerobic = {
      level,
      headline: '주 150분까지 채웁니다',
      frequency: '주 4~5일',
      duration: `한 번에 ${session[0]}~${session[1]}분`,
      sessionMin: session,
      weeklyMinutes: target,
      intensity: `${talk}.`,
      hrZone,
      hrNote,
      examples,
      progression: `지금 주 ${m}분에서 이번 주 ${target}분으로 올리고, 이후 1~2주마다 한 번에 하는 시간을 5~10분씩 늘려 주 150분을 채웁니다.`,
      extra,
    }
  } else {
    aerobic = {
      level,
      headline: '권장량을 채우고 있습니다. 유지하면서 강도를 섞습니다',
      frequency: '주 3~5일',
      duration: '한 번에 30~60분',
      sessionMin: [30, 60],
      weeklyMinutes: Math.max(150, Math.min(300, m)),
      intensity: `${talk}를 기본으로 합니다.`,
      hrZone,
      hrNote,
      examples,
      progression: '주 300분까지는 늘릴수록 건강 이득이 커집니다. 늘릴 때는 1~2주에 걸쳐 한 번에 5~10분씩만 늘립니다.',
      extra,
    }
    if (!restricted) {
      extra.push('주 1~2회는 고강도 구간을 넣습니다. 예: 숨이 차서 말하기 어려운 속도로 1분, 천천히 2분을 6~8번 반복합니다.')
    }
  }
  if (restricted) {
    aerobic.intensity = `진료 상담 전까지는 숨이 약간 차는 가벼운 강도로만 합니다. 상담 후에 ${talk}로 올립니다.`
    aerobic.hrZone = undefined
  }

  // ── 측정 결과 → 계획 ──
  const bmiF = get('bmi')
  const waistF = get('waist')
  if ((bmiF && bmi !== undefined && bmi >= 23) || waistF?.status === 'risk') {
    const what = [bmiF && bmi !== undefined && bmi >= 23 ? `체질량지수 ${bmiF.valueText}(${bmiF.label})` : null, waistF?.status === 'risk' ? `허리둘레 ${waistF.valueText}cm(${waistF.label})` : null]
      .filter(Boolean)
      .join(', ')
    reasons.push({
      from: what,
      to: '유산소 운동량을 주 150분에서 점차 250분 이상으로 늘리는 것을 장기 목표로 잡았습니다. 체중은 6개월에 5~10% 감량이 1차 목표입니다.',
    })
    extra.push('체중 감량이 목표라면 주 150분에 도달한 뒤에도 250분 이상으로 늘려 갑니다. 주 150~250분의 운동만으로는 감량 폭이 작아서 식사 조절을 함께 해야 합니다.')
    sourceIds.add('ksso')
    sourceIds.add('donnelly2009')
  }
  if (bmiF?.label === '저체중') {
    reasons.push({ from: `체질량지수 ${bmiF.valueText}(저체중)`, to: '유산소 운동량을 늘리기보다 근력운동을 우선으로 두었습니다.' })
  }
  const bpF = get('bp')
  if (bpF && bpF.status !== 'good') {
    reasons.push({
      from: `혈압 ${bpF.valueText}(${bpF.label})`,
      to: '유산소 운동을 몰아서 하지 않고 주중 여러 날로 나누었습니다. 근력운동은 숨을 참지 않는 가벼운~중간 부하로 합니다.',
    })
    cautions.push('근력운동 중에는 숨을 참지 않습니다. 힘을 줄 때 내쉬고, 돌아올 때 들이쉽니다.')
    sourceIds.add('ksh')
  }
  const gluF = get('glucose')
  if (gluF && (gluF.status === 'caution' || gluF.status === 'risk') && gluF.label !== '낮음') {
    reasons.push({
      from: `공복혈당 ${gluF.valueText}(${gluF.label})`,
      to: '유산소 운동을 이틀 넘게 연속으로 쉬지 않도록 요일을 배치했고, 근력운동을 주 2일 이상 포함했습니다.',
    })
    sourceIds.add('kda')
  }
  const lipidBad = findings.filter((f) => f.key.startsWith('lipid-') && f.status !== 'good')
  if (lipidBad.length > 0) {
    reasons.push({
      from: lipidBad.map((f) => `${f.title} ${f.valueText}(${f.label})`).join(', '),
      to: '규칙적인 유산소 운동을 계획의 중심에 두었습니다. 수치가 달라졌는지는 다음 혈액검사에서 확인합니다.',
    })
    sourceIds.add('ksola')
  }
  const rhrF = get('rhr')
  if (rhrF && rhrF.status === 'caution') {
    reasons.push({ from: `안정시 심박수 ${rhrF.valueText}회(${rhrF.label})`, to: '유산소 운동을 꾸준히 하면 안정시 심박수가 내려갑니다. 4주마다 다시 재서 확인합니다.' })
  }
  const mvpaF = get('mvpa')
  if (mvpaF && mvpaF.status !== 'good') {
    reasons.push({ from: `주간 유산소 활동량 ${mvpaF.valueText}분(${mvpaF.label})`, to: `지금 수준에서 무리 없이 늘릴 수 있는 양(이번 주 ${aerobic.weeklyMinutes}분)에서 시작합니다.` })
  }

  // ── 근력 ──
  const stsF = get('sts')
  const pushF = get('pushup')
  if (!stsF) missing.push('앉았다 일어서기 검사를 하지 않아 하체 운동을 가장 쉬운 단계로 잡았습니다.')
  if (!pushF) missing.push('푸시업 검사를 하지 않아 상체 운동을 가장 쉬운 단계로 잡았습니다.')
  const cap = (t: 1 | 2 | 3 | undefined): 1 | 2 | 3 => {
    const v = t ?? 1
    return restricted && v === 3 ? 2 : v
  }
  const lower = cap(stsF?.tier)
  const upper = cap(pushF?.tier)
  const stepName = ['', '1단계(기초)', '2단계(표준)', '3단계(심화)']
  if (stsF?.tier) reasons.push({ from: `${stsF.title} ${stsF.valueText}회(${stsF.label})`, to: `하체 운동을 ${stepName[lower]}로 정했습니다.` })
  if (pushF?.tier) reasons.push({ from: `${pushF.title} ${pushF.valueText}회(${pushF.label})`, to: `상체 운동을 ${stepName[upper]}로 정했습니다.` })

  const lowerIds: ExerciseId[][] = [[], ['chairSquat', 'gluteBridge', 'calfRaise'], ['squat', 'reverseLunge', 'gluteBridge'], ['splitSquat', 'squat', 'calfRaise']]
  const upperIds: ExerciseId[][] = [[], ['wallPushup', 'backpackRow'], ['inclinePushup', 'backpackRow'], ['pushup', 'backpackRow']]
  const coreIds: ExerciseId[] = lower >= 2 && upper >= 2 ? ['plank', 'birdDog'] : ['deadBug', 'birdDog']

  const strengthDays = act?.value.strengthDays ?? 0
  const threeDays = strengthDays >= 2 && level === 2
  const strength: Plan['strength'] = {
    frequency: threeDays ? '주 3일 (월·수·금), 같은 부위는 하루 이상 쉬고' : '주 2일 (월·목), 사이에 이틀 이상 쉬고',
    rule: '마지막 2~3회가 힘들지만 자세는 무너지지 않는 정도가 맞는 강도입니다. 적힌 횟수의 위쪽 끝을 모든 세트에서 채우면 "더 어렵게"로 넘어갑니다.',
    rest: STRENGTH_DOSE.rest,
    blocks: [
      { title: `하체 ${stepName[lower]}`, why: stsF?.tier ? `${stsF.title} 결과 기준` : '검사 전 기본 단계', exerciseIds: lowerIds[lower] },
      { title: `상체 ${stepName[upper]}`, why: pushF?.tier ? `${pushF.title} 결과 기준` : '검사 전 기본 단계', exerciseIds: upperIds[upper] },
      { title: '몸통', why: '허리를 지지하는 근육', exerciseIds: coreIds },
    ],
  }

  // ── 균형 ──
  const balF = get('balance')
  let balance: Block | undefined
  const balanceLow = balF !== undefined && (balF.status === 'caution' || balF.status === 'risk')
  const stsLow30 = stsF !== undefined && stsF.status === 'risk' && age >= 60
  if (balanceLow || stsLow30 || age >= 65) {
    balance = {
      title: '균형',
      why: balanceLow
        ? `${balF!.title} ${balF!.valueText}초(${balF!.label})`
        : stsLow30
          ? '하체 근력이 낙상 위험 기준에 해당'
          : '65세 이상은 낙상 예방을 위해 균형 운동을 주 3일 이상 권장',
      dose: '주 3일 이상, 한 번에 5~10분',
      exerciseIds: ['singleLegStand', 'tandemWalk'],
    }
    if (balanceLow) reasons.push({ from: balance.why, to: '균형 연습을 주 3일 이상 넣었습니다.' })
  }
  if (!balF) missing.push('한 발 서기 검사를 하면 균형 운동이 필요한지 판단합니다.')

  const flexibility: Block = {
    title: '유연성',
    why: '관절 가동범위 유지',
    dose: `주 2~3일, 운동을 마친 뒤 근육이 따뜻할 때. 한 동작을 ${age >= 65 ? '30~60초' : '10~30초'} 유지합니다.`,
    exerciseIds: ['calfStretch', 'hamstringStretch', 'hipFlexorStretch', 'chestStretch'],
  }

  // ── 사용자가 고른 부위 ──
  // 상체 부위는 푸시업, 하체 부위는 앉았다 일어서기 결과로 단계를 정한다. 몸통은 둘 중 낮은 쪽을 따른다.
  const planned = new Set<ExerciseId>([...strength.blocks.flatMap((b) => b.exerciseIds), ...(balance?.exerciseIds ?? []), ...flexibility.exerciseIds])
  const basis = (f: Finding | undefined, name: string): string => {
    if (!f) return `${name} 검사 전이라 가장 쉬운 단계에서 시작합니다.`
    if (!f.tier) return `${name} 기록과 비교할 또래 참고치가 없어 가장 쉬운 단계에서 시작합니다.`
    const capped = restricted && f.tier === 3
    return `${f.title} ${f.valueText}회(${f.label}) 기준입니다.${capped ? ' 진료 상담 전이라 2단계까지만 보여 줍니다.' : ''}`
  }
  const pushTest = { route: '/test/pushup', label: '푸시업 검사' }
  const stsTest = { route: '/test/sts', label: '앉았다 일어서기 검사' }
  const focus: FocusBlock[] = sanitizeFocus(data.focus).map((area) => {
    const def = FOCUS[area]
    const tier = def.group === 'upper' ? upper : def.group === 'lower' ? lower : (Math.min(upper, lower) as 1 | 2 | 3)
    const why =
      def.group === 'upper'
        ? basis(pushF, '푸시업')
        : def.group === 'lower'
          ? basis(stsF, '앉았다 일어서기')
          : pushF?.tier && stsF?.tier
            ? '푸시업과 앉았다 일어서기 결과 중 낮은 쪽 기준입니다.'
            : '푸시업과 앉았다 일어서기 검사를 모두 하기 전이라 가장 쉬운 단계에서 시작합니다.'
    const tests = def.group === 'upper' ? (pushF ? [] : [pushTest]) : def.group === 'lower' ? (stsF ? [] : [stsTest]) : [...(pushF ? [] : [pushTest]), ...(stsF ? [] : [stsTest])]
    const mark = (id: ExerciseId): FocusItem => ({ id, inPlan: planned.has(id) })
    return { area, label: def.label, muscles: def.muscles, tier, why, tests, exercises: def.tiers[tier - 1].map(mark), stretches: def.stretches.map(mark) }
  })

  // ── 주간 일정 ──
  const dur = aerobic.duration.replace('한 번에 ', '')
  const A = (label = '유산소'): DayItem => ({ kind: 'aerobic', label: `${label} ${dur}` })
  const S = (): DayItem[] => [
    { kind: 'strength', label: '근력운동' },
    ...(focus.length > 0 ? [{ kind: 'focus' as const, label: `고른 부위(${focus.map((f) => f.label).join(', ')})` }] : []),
    { kind: 'stretch', label: '스트레칭' },
  ]
  const R = (label = '쉬는 날'): DayItem => ({ kind: 'rest', label })
  const templates: Record<0 | 1 | 2, DayItem[][]> = {
    0: [S(), [A('걷기')], [R()], S(), [A('걷기')], [A('걷기')], [R()]],
    1: [S(), [A()], [A()], S(), [A()], [A()], [R()]],
    2: threeDays ? [S(), [A()], S(), [A()], S(), [A()], [R('가벼운 걷기')]] : [S(), [A()], [A()], S(), [A()], [A()], [R('가벼운 걷기')]],
  }
  const week: DayPlan[] = templates[level].map((items, i) => ({ day: DAYS[i], items }))
  if (level === 2 && !restricted) week[1].items[0].label += ' (고강도 구간 포함)'
  if (balance) for (const i of [0, 2, 4]) week[i].items.push({ kind: 'balance', label: '균형 연습' })

  // ── 공통 주의 ──
  cautions.push('가슴 통증·압박감, 심한 어지럼, 평소와 다른 숨참이 생기면 바로 멈추고 진료를 받으세요.')
  cautions.push('운동 앞뒤로 5분씩 천천히 걷기로 몸을 풀고 식힙니다.')
  if (answered(s, p, 'joint', now)) cautions.push('관절이나 허리에 통증이 생기는 동작은 빼고, 통증 없는 범위에서만 움직입니다.')
  if (answered(s, p, 'pregnant', now)) cautions.push('임신 중에는 엎드리는 동작과 오래 바로 누워서 하는 동작을 담당 의사와 상의한 뒤에 합니다.')

  return { doctorFirst, reasons, cautions, aerobic, strength, balance, flexibility, focus, week, missing, sourceIds: [...sourceIds] }
}
