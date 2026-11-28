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

/** 더 단련하고 싶다고 고를 수 있는 부위 */
export type BodyArea = 'shoulder' | 'chest' | 'back' | 'arm' | 'core' | 'hip' | 'thigh' | 'calf'

/** 날마다 했는지 체크하는 운동 종류 */
export type LogKind = 'aerobic' | 'strength' | 'focus' | 'balance' | 'stretch'

/** 하루의 운동 기록 */
export interface DayLog {
  done: LogKind[]
  /** 유산소 운동을 한 시간(분). done 에 aerobic 이 있을 때만 쓴다. */
  aerobicMin?: number
}

/** 사용자가 운동 계획을 실행하기로 한 시점. 이때의 측정값이 변화를 비교하는 기준이 된다. */
export interface Program {
  startedAt: string
}

export interface AppData {
  version: 1
  profile?: Profile
  screening?: Screening
  records: Records
  /** 사용자가 고른 부위. 운동 계획의 근력운동 날에 더해진다. */
  focus?: BodyArea[]
  program?: Program
  /** 날짜(YYYY-MM-DD, 기기 현지 시간)별 운동 기록 */
  logs?: Record<string, DayLog>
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
