import type { Entry, MetricKey, RecordValues } from './types'

export type Group = 'tape' | 'device' | 'checkup' | 'habit' | 'camera'

export const GROUPS: { id: Group; title: string; blurb: string }[] = [
  { id: 'tape', title: '체중계와 줄자', blurb: '3분이면 끝납니다.' },
  { id: 'camera', title: '카메라 체력검사', blurb: '휴대폰을 세워 두면 횟수와 시간을 자동으로 셉니다.' },
  { id: 'device', title: '혈압계와 맥박', blurb: '가정용 혈압계가 있으면 함께 잽니다.' },
  { id: 'checkup', title: '건강검진 결과지', blurb: '최근 검진 결과지의 숫자를 옮겨 적습니다.' },
  { id: 'habit', title: '생활습관', blurb: '지난 한 주를 떠올려 적습니다.' },
]

interface Meta<K extends MetricKey> {
  title: string
  group: Group
  route: string
  /** 얼마나 자주 다시 재면 좋은지(일) */
  repeatDays: number
  summarize: (v: RecordValues[K]) => string
}

const meta = <K extends MetricKey>(m: Meta<K>): Meta<K> => m

export const CATALOG: { [K in MetricKey]: Meta<K> } = {
  weight: meta<'weight'>({ title: '체중', group: 'tape', route: '/input/weight', repeatDays: 7, summarize: (v) => `${v.kg}kg` }),
  waist: meta<'waist'>({ title: '허리둘레', group: 'tape', route: '/input/waist', repeatDays: 28, summarize: (v) => `${v.cm}cm` }),
  sts: meta<'sts'>({
    title: '앉았다 일어서기',
    group: 'camera',
    route: '/test/sts',
    repeatDays: 28,
    summarize: (v) => `${v.protocol === '30s' ? '30초' : '1분'}에 ${v.count}회`,
  }),
  balance: meta<'balance'>({ title: '한 발 서기', group: 'camera', route: '/test/balance', repeatDays: 28, summarize: (v) => `${v.seconds}초` }),
  pushup: meta<'pushup'>({
    title: '푸시업',
    group: 'camera',
    route: '/test/pushup',
    repeatDays: 28,
    summarize: (v) => `${v.count}회${v.variant === 'knee' ? ' (무릎 대고)' : ''}`,
  }),
  bp: meta<'bp'>({ title: '혈압', group: 'device', route: '/input/bp', repeatDays: 7, summarize: (v) => `${v.sys}/${v.dia}mmHg` }),
  rhr: meta<'rhr'>({ title: '안정시 심박수', group: 'device', route: '/pulse', repeatDays: 28, summarize: (v) => `${v.bpm}회/분` }),
  glucose: meta<'glucose'>({ title: '공복혈당', group: 'checkup', route: '/input/glucose', repeatDays: 365, summarize: (v) => `${v.mgdl}mg/dL` }),
  lipids: meta<'lipids'>({
    title: '콜레스테롤·중성지방',
    group: 'checkup',
    route: '/input/lipids',
    repeatDays: 365,
    summarize: (v) =>
      [v.tc && `총 ${v.tc}`, v.ldl && `LDL ${v.ldl}`, v.hdl && `HDL ${v.hdl}`, v.tg && `중성지방 ${v.tg}`].filter(Boolean).join(', '),
  }),
  activity: meta<'activity'>({
    title: '신체활동량',
    group: 'habit',
    route: '/input/activity',
    repeatDays: 28,
    summarize: (v) => `중강도 ${v.moderateMin}분, 고강도 ${v.vigorousMin}분, 근력 ${v.strengthDays}일`,
  }),
}

export const METRIC_KEYS = Object.keys(CATALOG) as MetricKey[]

export const summarize = <K extends MetricKey>(key: K, e: Entry<RecordValues[K]>): string => CATALOG[key].summarize(e.value)

// ───────────────────────── 직접 입력 양식 ─────────────────────────

export interface FieldDef {
  name: string
  label: string
  unit: string
  min: number
  max: number
  step?: number
  optional?: boolean
  hint?: string
}

export interface FormDef<K extends MetricKey> {
  key: K
  title: string
  lede: string
  howto: string[]
  fields: FieldDef[]
  /** 입력값 전체를 본 뒤의 추가 검증. 문제가 있으면 메시지를 돌려준다. */
  check?: (n: Record<string, number | undefined>) => string | null
  toValue: (n: Record<string, number | undefined>) => RecordValues[K]
}

const form = <K extends MetricKey>(f: FormDef<K>): FormDef<K> => f

export const FORMS = {
  weight: form<'weight'>({
    key: 'weight',
    title: '체중',
    lede: '키와 함께 체질량지수를 계산하는 데 씁니다.',
    howto: ['아침에 화장실을 다녀온 뒤, 식사 전에 잽니다.', '가벼운 옷차림으로 딱딱한 바닥에 체중계를 놓고 잽니다.'],
    fields: [{ name: 'kg', label: '체중', unit: 'kg', min: 25, max: 300, step: 0.1 }],
    toValue: (n) => ({ kg: n.kg! }),
  }),
  waist: form<'waist'>({
    key: 'waist',
    title: '허리둘레',
    lede: '복부비만 여부와 허리둘레-키 비율을 봅니다. 바지 치수가 아니라 줄자로 잰 값이어야 합니다.',
    howto: [
      '맨살 또는 얇은 옷 위에, 두 발을 25~30cm 벌리고 섭니다.',
      '갈비뼈 맨 아래와 골반뼈 맨 위(옆구리에서 만져지는 뼈)의 중간 높이에 줄자를 두릅니다.',
      '줄자가 바닥과 나란한지 거울로 확인합니다.',
      '숨을 편하게 내쉰 상태에서, 줄자가 살을 누르지 않게 하고 0.1cm 단위로 읽습니다.',
    ],
    fields: [{ name: 'cm', label: '허리둘레', unit: 'cm', min: 40, max: 200, step: 0.1 }],
    toValue: (n) => ({ cm: n.cm! }),
  }),
  bp: form<'bp'>({
    key: 'bp',
    title: '혈압',
    lede: '위팔에 감는 자동 혈압계로 잰 값을 적습니다.',
    howto: [
      '재기 30분 전부터 카페인, 흡연, 운동을 피합니다.',
      '등받이 의자에 앉아 5분 쉽니다. 다리는 꼬지 않습니다.',
      '커프를 맨팔에 감고, 팔을 탁자에 올려 커프가 심장 높이에 오게 합니다.',
      '1~2분 간격으로 두 번 재서 평균을 적습니다.',
    ],
    fields: [
      { name: 'sys', label: '수축기 (높은 쪽)', unit: 'mmHg', min: 60, max: 260 },
      { name: 'dia', label: '이완기 (낮은 쪽)', unit: 'mmHg', min: 30, max: 160 },
    ],
    check: (n) => (n.sys !== undefined && n.dia !== undefined && n.sys <= n.dia ? '수축기 혈압은 이완기 혈압보다 높아야 합니다. 두 값을 다시 확인하세요.' : null),
    toValue: (n) => ({ sys: n.sys!, dia: n.dia! }),
  }),
  glucose: form<'glucose'>({
    key: 'glucose',
    title: '공복혈당',
    lede: '8시간 이상 금식한 뒤 잰 값만 적습니다. 식후 혈당은 기준이 다릅니다.',
    howto: ['건강검진 결과지의 "공복혈당" 또는 "식전혈당" 항목을 찾습니다.', '가정용 혈당측정기 값도 쓸 수 있지만 병원 채혈 검사보다 오차가 큽니다.'],
    fields: [{ name: 'mgdl', label: '공복혈당', unit: 'mg/dL', min: 30, max: 600 }],
    toValue: (n) => ({ mgdl: n.mgdl! }),
  }),
  lipids: form<'lipids'>({
    key: 'lipids',
    title: '콜레스테롤·중성지방',
    lede: '건강검진 결과지에 있는 항목만 적습니다. 없는 항목은 비워 둡니다.',
    howto: ['검진 결과지의 "이상지질혈증" 칸에 네 항목이 함께 있습니다.', '검사 전 금식 여부에 따라 중성지방 값이 크게 달라집니다. 금식하고 잰 값을 적습니다.'],
    fields: [
      { name: 'tc', label: '총콜레스테롤', unit: 'mg/dL', min: 50, max: 500, optional: true },
      { name: 'ldl', label: 'LDL 콜레스테롤', unit: 'mg/dL', min: 10, max: 400, optional: true },
      { name: 'hdl', label: 'HDL 콜레스테롤', unit: 'mg/dL', min: 5, max: 150, optional: true },
      { name: 'tg', label: '중성지방', unit: 'mg/dL', min: 10, max: 2000, optional: true },
    ],
    check: (n) => (['tc', 'ldl', 'hdl', 'tg'].every((k) => n[k] === undefined) ? '한 항목 이상 적어 주세요.' : null),
    toValue: (n) => ({ tc: n.tc, ldl: n.ldl, hdl: n.hdl, tg: n.tg }),
  }),
  activity: form<'activity'>({
    key: 'activity',
    title: '신체활동량',
    lede: '지난 7일을 떠올려 적습니다. 운동뿐 아니라 출퇴근 걷기와 집안일도 포함합니다.',
    howto: [
      '중강도: 숨이 약간 차지만 대화는 할 수 있는 활동. 빠르게 걷기, 가벼운 자전거, 청소기 돌리기.',
      '고강도: 숨이 차서 말을 길게 잇기 어려운 활동. 달리기, 등산, 빠른 수영, 축구.',
      '근력운동: 스쿼트, 푸시업, 기구 운동처럼 근육에 힘을 주는 운동.',
    ],
    fields: [
      { name: 'modDays', label: '중강도 활동을 한 날', unit: '일', min: 0, max: 7 },
      { name: 'modMin', label: '그런 날 하루 평균', unit: '분', min: 0, max: 600, hint: '하지 않았으면 0' },
      { name: 'vigDays', label: '고강도 활동을 한 날', unit: '일', min: 0, max: 7 },
      { name: 'vigMin', label: '그런 날 하루 평균', unit: '분', min: 0, max: 600, hint: '하지 않았으면 0' },
      { name: 'strengthDays', label: '근력운동을 한 날', unit: '일', min: 0, max: 7 },
    ],
    toValue: (n) => ({
      moderateMin: n.modDays! * n.modMin!,
      vigorousMin: n.vigDays! * n.vigMin!,
      strengthDays: n.strengthDays!,
    }),
  }),
} as const

export type FormKey = keyof typeof FORMS
