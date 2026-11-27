/** MediaPipe Pose 33개 랜드마크 중 이 앱이 쓰는 것들 */
export const LM = {
  nose: 0,
  lShoulder: 11,
  rShoulder: 12,
  lElbow: 13,
  rElbow: 14,
  lWrist: 15,
  rWrist: 16,
  lHip: 23,
  rHip: 24,
  lKnee: 25,
  rKnee: 26,
  lAnkle: 27,
  rAnkle: 28,
} as const

/** 정규화 좌표(0~1). y는 아래로 갈수록 커진다. */
export interface Pt {
  x: number
  y: number
  visibility?: number
}

export const VIS_MIN = 0.5

export const seen = (...pts: (Pt | undefined)[]): boolean =>
  pts.every((p) => p !== undefined && (p.visibility ?? 0) >= VIS_MIN)

export const minVis = (...pts: (Pt | undefined)[]): number =>
  Math.min(...pts.map((p) => p?.visibility ?? 0))

/**
 * 꼭짓점 b에서의 각도(도). 정규화 좌표는 가로·세로 축척이 달라서
 * 화면비(aspect = 너비/높이)를 곱해 실제 비율로 되돌린 뒤 계산한다.
 */
export function angleDeg(a: Pt, b: Pt, c: Pt, aspect: number): number {
  const v1x = (a.x - b.x) * aspect
  const v1y = a.y - b.y
  const v2x = (c.x - b.x) * aspect
  const v2y = c.y - b.y
  const dot = v1x * v2x + v1y * v2y
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)
  if (n === 0) return 0
  return (Math.acos(Math.max(-1, Math.min(1, dot / n))) * 180) / Math.PI
}

/** 지수이동평균. 랜드마크 떨림을 줄이는 데 쓴다. */
export class Ema {
  private v: number | null = null
  private readonly alpha: number
  constructor(alpha: number) {
    this.alpha = alpha
  }
  push(x: number): number {
    this.v = this.v === null ? x : this.v + this.alpha * (x - this.v)
    return this.v
  }
  reset(): void {
    this.v = null
  }
}
