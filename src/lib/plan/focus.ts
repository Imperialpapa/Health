import type { BodyArea } from '../types'
import type { ExerciseId } from './exercises'

/**
 * 사용자가 더 단련하고 싶다고 고르는 부위.
 * ACSM 2011 입장문이 꼽는 주요 근육군(가슴, 어깨, 등, 엉덩이, 다리, 몸통, 팔)을 따르고, 다리만 허벅지와 종아리로 나눴다.
 */
export const AREAS: readonly BodyArea[] = ['shoulder', 'chest', 'back', 'arm', 'core', 'hip', 'thigh', 'calf']

/** 단계를 정하는 근거: 상체는 푸시업 검사, 하체는 앉았다 일어서기 검사, 몸통은 둘 중 낮은 쪽 */
export type AreaGroup = 'upper' | 'lower' | 'core'

export interface AreaDef {
  label: string
  muscles: string
  group: AreaGroup
  /** 1단계(기초), 2단계(표준), 3단계(심화)의 근력 동작 */
  tiers: readonly [readonly ExerciseId[], readonly ExerciseId[], readonly ExerciseId[]]
  stretches: readonly ExerciseId[]
}

export const FOCUS: Record<BodyArea, AreaDef> = {
  shoulder: {
    label: '어깨',
    muscles: '어깨 앞·옆·뒤, 날개뼈 주변',
    group: 'upper',
    tiers: [
      ['wallSlide', 'bottleLateralRaise'],
      ['bottlePress', 'bottleLateralRaise'],
      ['pikePushup', 'bottlePress', 'bottleLateralRaise'],
    ],
    stretches: ['shoulderStretch'],
  },
  chest: {
    label: '가슴',
    muscles: '가슴, 팔 뒤',
    group: 'upper',
    tiers: [
      ['wallPushup', 'floorPress'],
      ['inclinePushup', 'floorPress'],
      ['pushup', 'declinePushup'],
    ],
    stretches: ['chestStretch'],
  },
  back: {
    label: '등',
    muscles: '등 위쪽과 옆, 날개뼈 사이',
    group: 'upper',
    tiers: [
      ['backpackRow', 'towelPulldown'],
      ['backpackRow', 'proneW'],
      ['bentOverRow', 'backpackRow', 'proneW'],
    ],
    stretches: ['childPose'],
  },
  arm: {
    label: '팔',
    muscles: '팔 앞(이두근), 팔 뒤(삼두근)',
    group: 'upper',
    tiers: [
      ['bottleCurl', 'overheadExtension'],
      ['bottleCurl', 'chairDip'],
      ['bottleCurl', 'closePushup', 'chairDip'],
    ],
    stretches: ['tricepsStretch'],
  },
  core: {
    label: '배·몸통',
    muscles: '배 앞쪽, 옆구리, 허리를 지지하는 근육',
    group: 'core',
    tiers: [
      ['deadBug', 'birdDog', 'curlUp'],
      ['plank', 'sidePlank', 'curlUp'],
      ['plank', 'sidePlank', 'mountainClimber'],
    ],
    stretches: ['trunkTwistStretch'],
  },
  hip: {
    label: '엉덩이',
    muscles: '엉덩이 뒤와 옆',
    group: 'lower',
    tiers: [
      ['gluteBridge', 'clamshell'],
      ['gluteBridge', 'reverseLunge', 'sideLegRaise'],
      ['singleLegDeadlift', 'splitSquat', 'sideLegRaise'],
    ],
    stretches: ['figureFourStretch', 'hipFlexorStretch'],
  },
  thigh: {
    label: '허벅지',
    muscles: '허벅지 앞과 뒤',
    group: 'lower',
    tiers: [
      ['chairSquat', 'stepUp', 'gluteBridge'],
      ['squat', 'reverseLunge', 'stepUp'],
      ['splitSquat', 'squat', 'towelLegCurl'],
    ],
    stretches: ['quadStretch', 'hamstringStretch'],
  },
  calf: {
    label: '종아리',
    muscles: '종아리, 정강이 앞',
    group: 'lower',
    tiers: [
      ['calfRaise', 'toeRaise'],
      ['singleLegCalfRaise', 'toeRaise'],
      ['stepCalfRaise', 'toeRaise'],
    ],
    stretches: ['calfStretch'],
  },
}

/** 저장된 값에서 알 수 없는 부위와 중복을 걸러 내고, 화면에 나오는 순서로 맞춘다 */
export function sanitizeFocus(value: unknown): BodyArea[] {
  if (!Array.isArray(value)) return []
  return AREAS.filter((a) => value.includes(a))
}

/**
 * 근력운동과 스트레칭의 양에 관한 권고. ACSM 2011 입장문의 표를 요약한 글(sources.ts 의 kravitz2011)에서 확인한 숫자다.
 */
export const STRENGTH_DOSE = {
  frequency: '같은 부위는 주 2~3일, 한 번 하면 48시간 쉬고 다시 합니다.',
  reps: '대부분의 성인은 한 세트에 8~12회. 운동을 처음 시작하거나 중년 이후에 시작할 때는 10~15회.',
  sets: '2~4세트. 처음 시작하는 사람과 고령자는 1세트만 해도 근력이 늡니다.',
  rest: '세트 사이에 2~3분 쉽니다.',
} as const

export const stretchDose = (age: number): string =>
  `주 2~3일. 당기는 느낌이 드는 지점에서 ${age >= 65 ? '30~60초' : '10~30초'} 멈추기를 2~4번 반복해, 한 부위에 합쳐서 60초를 채웁니다.`

/** 부위별 운동 화면이 인용하는 출처 */
export const FOCUS_SOURCE_IDS = ['kravitz2011', 'who2020', 'ramirez2022']
