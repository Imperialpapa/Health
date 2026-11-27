import type { Grade, Method } from './types'

export const METHOD_LABEL: Record<Method, string> = {
  input: '직접 입력',
  tap: '맥박을 짚으며 화면을 눌러 측정',
  camera: '카메라 자동 측정',
  'camera-edited': '카메라 측정 뒤 직접 수정',
  timer: '타이머로 직접 측정',
}

/** 이 앱 안에서만 쓰는 구분. 공식 근거 등급이 아니다. */
export const GRADE_LABEL: Record<Grade, string> = {
  A: '기기나 검사로 잰 값을 진료지침의 기준과 비교',
  B: '직접 세거나 카메라로 센 값을 기준·참고치와 비교',
  C: '기억에 의존해 적은 값',
}

export const dateLabel = (iso: string): string =>
  new Date(iso).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })

export const daysSince = (iso: string, now: Date = new Date()): number =>
  Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000)
