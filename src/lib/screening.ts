import type { Screening } from './types'

export interface ScreeningQuestion {
  id: string
  text: string
  /** '예'일 때 운동 강도를 올리기 전에 진료 상담을 권하는지 */
  doctor: boolean
}

/**
 * 운동 전 확인 문항. ACSM의 운동 참여 전 선별 기준(알려진 심혈관·대사·신장질환,
 * 의심 증상)을 바탕으로 이 앱에 맞게 쓴 것이다.
 */
export const SCREENING: ScreeningQuestion[] = [
  { id: 'heart', text: '심장질환(협심증, 심근경색, 심부전, 부정맥 등)을 진단받은 적이 있다', doctor: true },
  { id: 'chestPain', text: '쉬거나 움직일 때 가슴이 아프거나 조이는 느낌이 든 적이 있다', doctor: true },
  { id: 'dizzy', text: '어지러워 균형을 잃거나 의식을 잃은 적이 있다', doctor: true },
  { id: 'breath', text: '가벼운 활동에도 숨이 심하게 차거나, 누우면 숨이 차다', doctor: true },
  { id: 'metabolic', text: '당뇨병 또는 신장질환을 진단받았다', doctor: true },
  { id: 'pregnant', text: '임신 중이다', doctor: true },
  { id: 'meds', text: '혈압약이나 심장약을 먹고 있다', doctor: false },
  { id: 'joint', text: '운동하면 심해지는 뼈·관절·허리 문제가 있다', doctor: false },
]

export const answered = (s: Screening | undefined, id: string): boolean => s?.answers[id] === true

export function doctorReasons(s: Screening | undefined): string[] {
  if (!s) return []
  return SCREENING.filter((q) => q.doctor && s.answers[q.id]).map((q) => q.text)
}
