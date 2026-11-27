export type Sex = 'male' | 'female'

export interface Profile {
  sex: Sex
  birthYear: number
  heightCm: number
}

/** 값이 어떻게 얻어졌는지. 리포트에 그대로 표시된다. */
export type Method = 'input' | 'tap' | 'camera' | 'camera-edited' | 'timer'

export interface Entry<T> {
  at: string
  method: Method
  value: T
}

export interface RecordValues {
  weight: { kg: number }
  waist: { cm: number }
  bp: { sys: number; dia: number }
  rhr: { bpm: number }
  glucose: { mgdl: number }
  lipids: { tc?: number; ldl?: number; hdl?: number; tg?: number }
  activity: { moderateMin: number; vigorousMin: number; strengthDays: number }
  sts: { count: number; protocol: '30s' | '60s' }
  balance: { seconds: number }
  pushup: { count: number; variant: 'standard' | 'knee' }
}

export type MetricKey = keyof RecordValues
export type Records = { [K in MetricKey]: Entry<RecordValues[K]>[] }

export interface Screening {
  at: string
  answers: Record<string, boolean>
}

export interface AppData {
  version: 1
  profile?: Profile
  screening?: Screening
  records: Records
}

export type Status = 'good' | 'caution' | 'risk' | 'info'

export interface Band {
  from: number
  to: number
  status: Status
  label: string
}

/** 기준 구간 위에 내 값을 표시하는 눈금자 하나. */
export interface Ruler {
  caption?: string
  value: number
  min: number
  max: number
  bands: Band[]
}

export type Domain = 'body' | 'heart' | 'blood' | 'activity' | 'fitness'

/** 이 앱 안에서 쓰는 값의 신뢰도 구분. 공식 등급 체계가 아니다. */
export type Grade = 'A' | 'B' | 'C'

export interface Finding {
  key: string
  domain: Domain
  title: string
  valueText: string
  unit: string
  status: Status
  label: string
  note: string
  rulers: Ruler[]
  sourceIds: string[]
  grade: Grade
  method: Method
  at: string
  /** 체력검사 결과의 수준(1 낮음, 2 보통, 3 높음). 운동 단계를 정하는 데 쓴다. */
  tier?: 1 | 2 | 3
  /** 진료 상담이 필요한 값일 때의 안내 문구 */
  seeDoctor?: string
}
