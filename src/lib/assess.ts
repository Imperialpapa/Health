import {
  BALANCE,
  BALANCE_AGE_BANDS,
  BALANCE_MAX_SECONDS,
  PUSHUP,
  PUSHUP_AGE_BANDS,
  STS30,
  STS30_AGE_BANDS,
  STS60,
  STS60_AGE_BANDS,
  bandIndex,
} from './reference'
import type { AppData, Band, Entry, Finding, MetricKey, Profile, RecordValues, Status } from './types'

export const ageOf = (p: Profile, now: Date): number => now.getFullYear() - p.birthYear

export function latest<K extends MetricKey>(data: AppData, key: K): Entry<RecordValues[K]> | undefined {
  const list = data.records[key]
  return list.length > 0 ? list[list.length - 1] : undefined
}

const fmt = (n: number, digits = 0): string =>
  n.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits })

/** 구간 목록에서 값이 속한 구간. 범위를 벗어나면 양 끝 구간. */
function bandOf(bands: Band[], v: number): Band {
  return bands.find((b) => v < b.to) ?? bands[bands.length - 1]
}

const b = (from: number, to: number, status: Status, label: string): Band => ({ from, to, status, label })

// ───────────────────────────── 체격 ─────────────────────────────

export const bmiOf = (kg: number, heightCm: number): number => kg / (heightCm / 100) ** 2

const BMI_BANDS: Band[] = [
  b(14, 18.5, 'caution', '저체중'),
  b(18.5, 23, 'good', '정상'),
  b(23, 25, 'caution', '비만 전단계'),
  b(25, 30, 'risk', '1단계 비만'),
  b(30, 35, 'risk', '2단계 비만'),
  b(35, 42, 'risk', '3단계 비만'),
]

function bmiFinding(p: Profile, e: Entry<{ kg: number }>): Finding {
  const v = bmiOf(e.value.kg, p.heightCm)
  const band = bandOf(BMI_BANDS, v)
  const notes: Record<string, string> = {
    저체중: '체중이 기준보다 적습니다. 근육량을 지키려면 근력운동과 충분한 단백질 섭취가 우선입니다.',
    정상: '키에 맞는 체중 범위입니다.',
    '비만 전단계': '한국인 기준으로 과체중에 해당합니다. 이 구간부터 당뇨병·고혈압 위험이 올라가기 시작합니다.',
  }
  return {
    key: 'bmi',
    domain: 'body',
    title: '체질량지수',
    valueText: fmt(v, 1),
    unit: 'kg/m²',
    status: band.status,
    label: band.label,
    note:
      notes[band.label] ??
      '비만 범위입니다. 체중의 5~10%만 줄여도 혈압·혈당·지질이 좋아진다는 것이 진료지침의 근거입니다.',
    rulers: [{ value: v, min: 14, max: 42, bands: BMI_BANDS }],
    sourceIds: ['ksso'],
    grade: 'A',
    method: e.method,
    at: e.at,
  }
}

export const waistCut = (sex: Profile['sex']): number => (sex === 'male' ? 90 : 85)

function waistFinding(p: Profile, e: Entry<{ cm: number }>): Finding {
  const cut = waistCut(p.sex)
  const bands = [b(55, cut, 'good', '정상'), b(cut, 130, 'risk', '복부비만')]
  const band = bandOf(bands, e.value.cm)
  return {
    key: 'waist',
    domain: 'body',
    title: '허리둘레',
    valueText: fmt(e.value.cm, 1),
    unit: 'cm',
    status: band.status,
    label: band.label,
    note:
      band.status === 'good'
        ? `${p.sex === 'male' ? '남성' : '여성'} 기준 ${cut}cm 미만입니다.`
        : `${p.sex === 'male' ? '남성' : '여성'} 기준 ${cut}cm 이상입니다. 체질량지수가 정상이어도 복부비만이면 심혈관·대사 위험이 높습니다.`,
    rulers: [{ value: e.value.cm, min: 55, max: 130, bands }],
    sourceIds: ['ksso'],
    grade: 'A',
    method: e.method,
    at: e.at,
  }
}

const WHTR_BANDS: Band[] = [
  b(0.3, 0.4, 'info', '분류 없음'),
  b(0.4, 0.5, 'good', '건강한 범위'),
  b(0.5, 0.6, 'caution', '위험 증가'),
  b(0.6, 0.8, 'risk', '고위험'),
]

function whtrFinding(p: Profile, e: Entry<{ cm: number }>, bmi: number | undefined): Finding {
  const v = e.value.cm / p.heightCm
  const band = bandOf(WHTR_BANDS, v)
  const notes: Record<Status, string> = {
    info: '0.4 미만은 지침에 분류가 없습니다. 체질량지수와 함께 보세요.',
    good: '허리둘레가 키의 절반보다 작습니다.',
    caution: '허리둘레가 키의 절반 이상입니다. 복부 지방과 관련된 건강 위험이 커지는 구간입니다.',
    risk: '허리둘레가 키의 60% 이상입니다. 복부 지방 관련 건강 위험이 높은 구간입니다.',
  }
  return {
    key: 'whtr',
    domain: 'body',
    title: '허리둘레-키 비율',
    valueText: fmt(v, 2),
    unit: '',
    status: band.status,
    label: band.label,
    note:
      notes[band.status] +
      (bmi !== undefined && bmi >= 35 ? ' 다만 이 기준은 체질량지수 35 미만인 사람을 대상으로 만든 것이라, 지금은 체질량지수를 우선해서 보세요.' : ''),
    rulers: [{ value: v, min: 0.3, max: 0.8, bands: WHTR_BANDS }],
    sourceIds: ['nice'],
    grade: 'A',
    method: e.method,
    at: e.at,
  }
}

// ───────────────────────────── 혈압·심박 ─────────────────────────────

const SYS_BANDS: Band[] = [
  b(80, 120, 'good', '정상'),
  b(120, 130, 'caution', '주의혈압'),
  b(130, 140, 'caution', '고혈압 전단계'),
  b(140, 160, 'risk', '고혈압 1기'),
  b(160, 200, 'risk', '고혈압 2기'),
]
const DIA_BANDS: Band[] = [
  b(50, 80, 'good', '정상'),
  b(80, 90, 'caution', '고혈압 전단계'),
  b(90, 100, 'risk', '고혈압 1기'),
  b(100, 125, 'risk', '고혈압 2기'),
]
const BP_ORDER = ['정상', '주의혈압', '고혈압 전단계', '고혈압 1기', '고혈압 2기']

function bpFinding(e: Entry<{ sys: number; dia: number }>): Finding {
  const { sys, dia } = e.value
  const s = bandOf(SYS_BANDS, sys)
  const d = bandOf(DIA_BANDS, dia)
  // 수축기와 이완기가 다른 구간이면 더 높은 쪽으로 분류한다
  const band = BP_ORDER.indexOf(s.label) >= BP_ORDER.indexOf(d.label) ? s : d
  const home = ' 이 분류는 진료실 혈압 기준이고, 집에서 잰 혈압은 평균 135/85 이상이면 고혈압으로 봅니다.'
  let note = '수축기 120 미만이고 이완기 80 미만입니다.'
  let seeDoctor: string | undefined
  if (band.label === '주의혈압') note = '아직 고혈압은 아니지만 생활습관 관리가 권고되는 구간입니다.'
  if (band.label === '고혈압 전단계') note = '생활습관 교정이 권고되는 구간입니다.' + home
  if (band.label === '고혈압 1기') {
    note = '한 번의 측정으로 고혈압을 진단하지는 않습니다. 아침·저녁으로 5~7일 재서 평균을 확인하세요.' + home
    seeDoctor = '며칠 동안 반복해서 재도 140/90 이상이면 진료를 받으세요.'
  }
  if (band.label === '고혈압 2기') {
    note = '높은 혈압입니다. 5분 쉬고 다시 재서 확인하세요.' + home
    seeDoctor = '다시 재도 160/100 이상이면 운동 강도를 올리기 전에 진료를 받으세요.'
  }
  if (sys >= 180 || dia >= 110) {
    seeDoctor = '180/110 이상입니다. 운동을 미루고 가까운 시일 안에 진료를 받으세요. 두통·흉통·시야 이상이 있으면 즉시 응급실로 가세요.'
  }
  if (sys < 90 || dia < 60) {
    note = '낮은 혈압입니다. 증상이 없으면 대개 문제가 되지 않지만, 어지럼이나 실신이 있으면 진료를 받으세요.'
  }
  return {
    key: 'bp',
    domain: 'heart',
    title: '혈압',
    valueText: `${fmt(sys)}/${fmt(dia)}`,
    unit: 'mmHg',
    status: band.status,
    label: band.label,
    note,
    rulers: [
      { caption: '수축기', value: sys, min: 80, max: 200, bands: SYS_BANDS },
      { caption: '이완기', value: dia, min: 50, max: 125, bands: DIA_BANDS },
    ],
    sourceIds: ['ksh'],
    grade: 'A',
    method: e.method,
    at: e.at,
    seeDoctor,
  }
}

const RHR_BANDS: Band[] = [
  b(35, 50, 'info', '매우 낮음'),
  b(50, 60, 'good', '낮은 편'),
  b(60, 81, 'good', '정상'),
  b(81, 101, 'caution', '정상 범위 안에서 높은 편'),
  b(101, 130, 'risk', '빈맥 범위'),
]

function rhrFinding(e: Entry<{ bpm: number }>): Finding {
  const v = e.value.bpm
  const band = bandOf(RHR_BANDS, v)
  const notes: Record<string, string> = {
    '매우 낮음': '지구력 운동을 오래 한 사람에게는 흔하지만, 어지럼·실신·심한 피로가 있으면 진료를 받으세요.',
    '낮은 편': '정상 범위(60~100)보다 약간 낮습니다. 심폐체력이 좋은 사람에게 흔합니다.',
    정상: '성인 정상 범위(60~100) 안입니다.',
    '정상 범위 안에서 높은 편':
      '정상 범위(60~100) 안이지만, 추적연구 46개를 합친 분석에서 80회를 넘는 사람들은 가장 낮은 사람들보다 사망 위험이 1.45배였습니다. 규칙적인 유산소 운동은 안정시 심박수를 낮춥니다.',
    '빈맥 범위': '충분히 쉰 뒤에도 100회를 넘습니다. 카페인·수면 부족·긴장의 영향일 수 있으니 다른 날 다시 재 보세요.',
  }
  return {
    key: 'rhr',
    domain: 'heart',
    title: '안정시 심박수',
    valueText: fmt(v),
    unit: '회/분',
    status: band.status,
    label: band.label,
    note: notes[band.label],
    rulers: [{ value: v, min: 35, max: 130, bands: RHR_BANDS }],
    sourceIds: ['aha-rhr', 'zhang2016'],
    grade: e.method === 'tap' ? 'B' : 'A',
    method: e.method,
    at: e.at,
    seeDoctor: v > 100 ? '쉬는 상태에서 반복해서 100회를 넘으면 진료를 받으세요.' : undefined,
  }
}

// ───────────────────────────── 혈액검사 ─────────────────────────────

const GLU_BANDS: Band[] = [
  b(50, 70, 'caution', '낮음'),
  b(70, 100, 'good', '정상'),
  b(100, 126, 'caution', '공복혈당장애'),
  b(126, 200, 'risk', '당뇨병 범위'),
]

function glucoseFinding(e: Entry<{ mgdl: number }>): Finding {
  const v = e.value.mgdl
  const band = bandOf(GLU_BANDS, v)
  const notes: Record<string, string> = {
    낮음: '8시간 이상 금식한 값이 70 미만이면 낮은 편입니다. 증상이 있으면 진료를 받으세요.',
    정상: '공복혈당 100 미만입니다.',
    공복혈당장애: '당뇨병 전단계에 해당합니다. 체중 감량과 주 150분 이상의 운동이 당뇨병 진행을 늦춘다는 것이 진료지침의 근거입니다.',
    '당뇨병 범위': '당뇨병 진단 기준(126 이상)에 드는 값입니다. 진단은 다른 날 재검사로 확인합니다.',
  }
  return {
    key: 'glucose',
    domain: 'blood',
    title: '공복혈당',
    valueText: fmt(v),
    unit: 'mg/dL',
    status: band.status,
    label: band.label,
    note: notes[band.label],
    rulers: [{ value: v, min: 50, max: 200, bands: GLU_BANDS }],
    sourceIds: ['kda'],
    grade: 'A',
    method: e.method,
    at: e.at,
    seeDoctor: v >= 126 ? '공복혈당이 126 이상이면 진료와 재검사가 필요합니다.' : undefined,
  }
}

const LIPID_DEFS = {
  tc: {
    title: '총콜레스테롤',
    min: 100,
    max: 320,
    bands: [b(100, 200, 'good', '적정'), b(200, 240, 'caution', '경계'), b(240, 320, 'risk', '높음')],
  },
  ldl: {
    title: 'LDL 콜레스테롤',
    min: 40,
    max: 240,
    bands: [
      b(40, 100, 'good', '적정'),
      b(100, 130, 'good', '정상'),
      b(130, 160, 'caution', '경계'),
      b(160, 190, 'risk', '높음'),
      b(190, 240, 'risk', '매우 높음'),
    ],
  },
  hdl: {
    title: 'HDL 콜레스테롤',
    min: 20,
    max: 100,
    bands: [b(20, 40, 'risk', '낮음'), b(40, 100, 'good', '40 이상')],
  },
  tg: {
    title: '중성지방',
    min: 30,
    max: 600,
    bands: [
      b(30, 150, 'good', '적정'),
      b(150, 200, 'caution', '경계'),
      b(200, 500, 'risk', '높음'),
      b(500, 600, 'risk', '매우 높음'),
    ],
  },
} as const

function lipidFindings(e: Entry<RecordValues['lipids']>): Finding[] {
  const out: Finding[] = []
  for (const k of ['tc', 'ldl', 'hdl', 'tg'] as const) {
    const v = e.value[k]
    if (v === undefined) continue
    const def = LIPID_DEFS[k]
    const bands = def.bands as unknown as Band[]
    const band = bandOf(bands, v)
    let note = `${def.title} 기준 구간으로 "${band.label}"입니다.`
    if (k === 'ldl') note += ' LDL 목표치는 당뇨병·심혈관질환 등 개인 위험도에 따라 더 낮게 잡으므로, 치료 여부는 진료에서 정합니다.'
    if (k === 'hdl') {
      note =
        band.status === 'risk'
          ? '40 미만은 심혈관질환의 주요 위험인자로 봅니다. 유산소 운동과 금연이 HDL을 올립니다.'
          : '위험인자로 보는 기준(40 미만)에 해당하지 않습니다. 2026년 지침은 HDL을 구간으로 나누어 분류하지 않습니다.'
    }
    if (k === 'tg' && band.status !== 'good') note += ' 중성지방은 체중 감량, 절주, 유산소 운동에 잘 반응합니다.'
    let seeDoctor: string | undefined
    if (k === 'ldl' && v >= 190) seeDoctor = 'LDL 190 이상은 약물치료를 고려하는 수준입니다. 진료를 받으세요.'
    if (k === 'tg' && v >= 500) seeDoctor = '중성지방 500 이상은 췌장염 위험 때문에 치료가 필요합니다. 진료를 받으세요.'
    out.push({
      key: `lipid-${k}`,
      domain: 'blood',
      title: def.title,
      valueText: fmt(v),
      unit: 'mg/dL',
      status: band.status,
      label: band.label,
      note,
      rulers: [{ value: v, min: def.min, max: def.max, bands }],
      sourceIds: ['ksola'],
      grade: 'A',
      method: e.method,
      at: e.at,
      seeDoctor,
    })
  }
  return out
}

// ───────────────────────────── 신체활동 ─────────────────────────────

/** 고강도 1분을 중강도 2분으로 환산한 주간 유산소 활동량 (WHO 2020) */
export const mvpaMinutes = (a: RecordValues['activity']): number => a.moderateMin + 2 * a.vigorousMin

const MVPA_BANDS: Band[] = [
  b(0, 150, 'caution', '권장량 미달'),
  b(150, 300, 'good', '권장량 충족'),
  b(300, 450, 'good', '추가 이득 구간'),
]
const STRENGTH_BANDS: Band[] = [b(0, 2, 'caution', '권장 미달'), b(2, 7, 'good', '권장 충족')]

function activityFindings(e: Entry<RecordValues['activity']>): Finding[] {
  const m = mvpaMinutes(e.value)
  const band = bandOf(MVPA_BANDS, m)
  const aerobic: Finding = {
    key: 'mvpa',
    domain: 'activity',
    title: '주간 유산소 활동량',
    valueText: fmt(m),
    unit: '분/주',
    status: m === 0 ? 'risk' : band.status,
    label: m === 0 ? '활동 없음' : band.label,
    note:
      m >= 150
        ? '주 150분(중강도 기준) 권장량을 채우고 있습니다. 300분까지는 늘릴수록 건강 이득이 커집니다.'
        : `권장량까지 주 ${fmt(150 - m)}분이 모자랍니다. 조금이라도 하는 것이 전혀 안 하는 것보다 낫다는 것이 WHO 지침의 결론입니다.`,
    rulers: [{ value: m, min: 0, max: 450, bands: MVPA_BANDS }],
    sourceIds: ['who2020'],
    grade: 'C',
    method: e.method,
    at: e.at,
  }
  const sd = e.value.strengthDays
  const sBand = bandOf(STRENGTH_BANDS, sd)
  const strength: Finding = {
    key: 'strength-days',
    domain: 'activity',
    title: '근력운동 빈도',
    valueText: fmt(sd),
    unit: '일/주',
    status: sBand.status,
    label: sBand.label,
    note: sd >= 2 ? '주 2일 이상 권장을 채우고 있습니다.' : '주요 근육군을 쓰는 근력운동을 주 2일 이상 하도록 권장합니다.',
    rulers: [{ value: sd, min: 0, max: 7, bands: STRENGTH_BANDS }],
    sourceIds: ['who2020'],
    grade: 'C',
    method: e.method,
    at: e.at,
  }
  return [aerobic, strength]
}

// ───────────────────────────── 체력검사 ─────────────────────────────

/** 나이에 따라 정해지는 앉았다 일어서기 검사 방식 */
export const stsProtocolFor = (age: number): '30s' | '60s' => (age >= 60 ? '30s' : '60s')

function stsFinding(p: Profile, age: number, e: Entry<RecordValues['sts']>): Finding {
  const { count, protocol } = e.value
  const base = {
    key: 'sts',
    domain: 'fitness' as const,
    valueText: fmt(count),
    unit: '회',
    grade: 'B' as const,
    method: e.method,
    at: e.at,
  }
  if (protocol === '30s') {
    const i = bandIndex(STS30_AGE_BANDS, age, 95)
    if (i < 0) {
      return {
        ...base,
        title: '하체 근력 (30초 의자 일어서기)',
        status: 'info',
        label: '참고치 없음',
        note: '이 검사의 참고치는 60~94세 자료입니다. 기록은 변화를 보는 용도로 남겨 둡니다.',
        rulers: [],
        sourceIds: ['rikli1999'],
      }
    }
    const [lo, hi] = STS30[p.sex][i]
    const bands = [
      b(0, lo, 'risk', '평균 미만'),
      b(lo, hi + 1, 'good', '정상 범위'),
      b(hi + 1, hi + 9, 'good', '평균 이상'),
    ]
    const band = bandOf(bands, count)
    return {
      ...base,
      title: '하체 근력 (30초 의자 일어서기)',
      status: band.status,
      label: band.label,
      note:
        band.status === 'risk'
          ? `같은 나이·성별의 정상 범위는 ${lo}~${hi}회입니다. 이 범위에 못 미치면 낙상 위험이 높은 것으로 봅니다.`
          : `같은 나이·성별의 정상 범위는 ${lo}~${hi}회입니다.`,
      rulers: [{ value: count, min: 0, max: hi + 9, bands }],
      sourceIds: ['rikli1999', 'steadi'],
      tier: count < lo ? 1 : count > hi ? 3 : 2,
    }
  }

  const i = bandIndex(STS60_AGE_BANDS, age, 80)
  if (i < 0) {
    return {
      ...base,
      title: '하체 근지구력 (1분 앉았다 일어서기)',
      status: 'info',
      label: '참고치 없음',
      note: '이 검사의 참고치는 20~79세 자료입니다. 기록은 변화를 보는 용도로 남겨 둡니다.',
      rulers: [],
      sourceIds: ['strassmann2013'],
    }
  }
  const [p2, p25, p50, p75, p97] = STS60[p.sex][i]
  const bands = [
    b(Math.max(0, p2 - 8), p2, 'risk', '또래 하위 2.5%'),
    b(p2, p25, 'caution', '또래 하위 25%'),
    b(p25, p75 + 1, 'good', '또래 중간 50%'),
    b(p75 + 1, p97 + 8, 'good', '또래 상위 25%'),
  ]
  const band = bandOf(bands, count)
  return {
    ...base,
    title: '하체 근지구력 (1분 앉았다 일어서기)',
    status: band.status,
    label: band.label,
    note: `같은 나이·성별의 중앙값은 ${p50}회, 가운데 절반은 ${p25}~${p75}회입니다. 스위스 성인 자료라서 한국인과는 차이가 있을 수 있습니다.`,
    rulers: [{ value: count, min: Math.max(0, p2 - 8), max: p97 + 8, bands }],
    sourceIds: ['strassmann2013'],
    tier: count < p25 ? 1 : count > p75 ? 3 : 2,
  }
}

function balanceFinding(age: number, e: Entry<RecordValues['balance']>): Finding {
  const sec = e.value.seconds
  const base = {
    key: 'balance',
    domain: 'fitness' as const,
    title: '균형 (한 발 서기)',
    valueText: fmt(sec, 1),
    unit: '초',
    grade: 'B' as const,
    method: e.method,
    at: e.at,
  }
  const i = bandIndex(BALANCE_AGE_BANDS, age, 100)
  if (i < 0) {
    return {
      ...base,
      status: 'info',
      label: '참고치 없음',
      note: '이 검사의 참고치는 18세 이상 자료입니다.',
      rulers: [],
      sourceIds: ['springer2007'],
    }
  }
  const [mean, sd] = BALANCE[i]
  const lower = Math.max(0, Math.round((mean - sd) * 10) / 10)
  const bands = [
    b(0, lower, 'caution', '또래 평균보다 낮음'),
    b(lower, BALANCE_MAX_SECONDS + 0.01, 'good', '또래 평균 범위'),
  ]
  let band = bandOf(bands, sec)
  let note = `같은 나이대의 평균은 ${fmt(mean, 1)}초(표준편차 ${fmt(sd, 1)})이고, 성별 차이는 없었습니다. 논문은 평균과 표준편차만 제시하므로, 평균보다 표준편차 1 넘게 짧은 기록을 "낮음"으로 표시한 것은 이 앱의 기준입니다.`
  const sourceIds = ['springer2007']
  if (sec < 10 && age >= 51 && age <= 75) {
    band = { ...band, status: 'risk', label: '10초 미만' }
    note += ' 51~75세 1,702명을 7년 추적한 연구에서 한 발로 10초를 서지 못한 사람은 사망 위험이 1.84배였습니다. 그 연구는 든 발을 반대쪽 종아리 뒤에 대는 자세여서 이 검사와 조금 다릅니다.'
    sourceIds.push('araujo2022')
  }
  return {
    ...base,
    status: band.status,
    label: band.label,
    note,
    rulers: [{ value: sec, min: 0, max: BALANCE_MAX_SECONDS, bands }],
    sourceIds,
    tier: band.status === 'good' ? 2 : 1,
  }
}

/** 기준표가 정한 성별별 푸시업 자세 */
export const pushupVariantFor = (sex: Profile['sex']): 'standard' | 'knee' => (sex === 'male' ? 'standard' : 'knee')

function pushupFinding(p: Profile, age: number, e: Entry<RecordValues['pushup']>): Finding {
  const { count, variant } = e.value
  const base = {
    key: 'pushup',
    domain: 'fitness' as const,
    title: `상체 근지구력 (${variant === 'knee' ? '무릎 대고 ' : ''}푸시업)`,
    valueText: fmt(count),
    unit: '회',
    grade: 'B' as const,
    method: e.method,
    at: e.at,
    sourceIds: ['csep'],
  }
  const i = bandIndex(PUSHUP_AGE_BANDS, age, 70)
  if (i < 0 || variant !== pushupVariantFor(p.sex)) {
    return {
      ...base,
      status: 'info',
      label: '참고치 없음',
      note:
        i < 0
          ? '이 검사의 기준표는 69세까지의 자료입니다. 기록은 변화를 보는 용도로 남겨 둡니다.'
          : '기준표는 남성은 발끝, 여성은 무릎을 대는 자세로 만들어졌습니다. 다른 자세로 잰 기록은 비교하지 않고 변화만 봅니다.',
      rulers: [],
    }
  }
  const [ex, vg, good, fair] = PUSHUP[p.sex][i]
  const bands = [
    b(0, fair, 'risk', '개선 필요'),
    b(fair, good, 'caution', '보통'),
    b(good, vg, 'good', '좋음'),
    b(vg, ex, 'good', '매우 좋음'),
    b(ex, ex + 12, 'good', '우수'),
  ]
  const band = bandOf(bands, count)
  return {
    ...base,
    status: band.status,
    label: band.label,
    note: `같은 나이·성별 기준으로 "좋음"은 ${good}회부터, "우수"는 ${ex}회부터입니다. 캐나다 운동생리학회 기준표입니다.`,
    rulers: [{ value: count, min: 0, max: ex + 12, bands }],
    tier: count < fair ? 1 : count >= vg ? 3 : 2,
  }
}

// ───────────────────────────── 전체 ─────────────────────────────

export function assessAll(data: AppData, now: Date = new Date()): Finding[] {
  const p = data.profile
  if (!p) return []
  const age = ageOf(p, now)
  const out: Finding[] = []

  const weight = latest(data, 'weight')
  if (weight) out.push(bmiFinding(p, weight))
  const waist = latest(data, 'waist')
  if (waist) out.push(waistFinding(p, waist), whtrFinding(p, waist, weight ? bmiOf(weight.value.kg, p.heightCm) : undefined))

  const bp = latest(data, 'bp')
  if (bp) out.push(bpFinding(bp))
  const rhr = latest(data, 'rhr')
  if (rhr) out.push(rhrFinding(rhr))

  const glucose = latest(data, 'glucose')
  if (glucose) out.push(glucoseFinding(glucose))
  const lipids = latest(data, 'lipids')
  if (lipids) out.push(...lipidFindings(lipids))

  const activity = latest(data, 'activity')
  if (activity) out.push(...activityFindings(activity))

  const sts = latest(data, 'sts')
  if (sts) out.push(stsFinding(p, age, sts))
  const balance = latest(data, 'balance')
  if (balance) out.push(balanceFinding(age, balance))
  const pushup = latest(data, 'pushup')
  if (pushup) out.push(pushupFinding(p, age, pushup))

  return out
}

export const DOMAIN_LABEL: Record<Finding['domain'], string> = {
  body: '체격',
  heart: '혈압과 심박',
  blood: '혈액검사',
  activity: '신체활동',
  fitness: '체력',
}
