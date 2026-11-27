import { Ema, LM, angleDeg, minVis, seen, type Pt } from './geometry'

/**
 * 세 가지 카메라 검사의 판정 로직. 화면·카메라와 분리된 순수 계산이라
 * 합성 좌표로 단위 테스트한다 (engines.test.ts).
 */

// ───────────────────────── 의자 앉았다 일어서기 ─────────────────────────

/**
 * 허벅지가 세로로 얼마나 서 있는지를 정강이 길이에 대한 비로 나타낸다.
 * 앉으면 엉덩이와 무릎 높이가 비슷해 0에 가깝고, 완전히 서면 약 1.
 * 정면·측면 어느 쪽에서 찍어도 같은 뜻을 가지므로 무릎 각도보다 카메라 위치에 덜 민감하다.
 */
export function thighRatio(lm: Pt[]): number | null {
  const side = (hip: number, knee: number, ankle: number): { r: number; v: number } | null => {
    const h = lm[hip]
    const k = lm[knee]
    const a = lm[ankle]
    if (!seen(h, k, a)) return null
    const shank = a.y - k.y
    if (shank < 0.03) return null // 정강이가 서 있지 않으면(누운 자세 등) 판정하지 않음
    return { r: (k.y - h.y) / shank, v: minVis(h, k, a) }
  }
  const l = side(LM.lHip, LM.lKnee, LM.lAnkle)
  const r = side(LM.rHip, LM.rKnee, LM.rAnkle)
  if (l && r) return (l.r + r.r) / 2
  return (l ?? r)?.r ?? null
}

export const STS_SIT_BELOW = 0.45
export const STS_STAND_ABOVE = 0.82
/** 종료 시점에 절반 넘게 일어서 있으면 1회로 인정 (Rikli & Jones 프로토콜) */
export const STS_HALFWAY = 0.5

export type StsPosture = 'unknown' | 'sit' | 'stand' | 'between'

export class SitToStandCounter {
  count = 0
  posture: StsPosture = 'unknown'
  private last: 'sit' | 'stand' | null = null
  private ratio: number | null = null
  private readonly ema = new Ema(0.5)

  /** 프레임 하나를 반영한다. 전신이 안 보이면 false. */
  update(lm: Pt[] | null): boolean {
    const raw = lm ? thighRatio(lm) : null
    if (raw === null) {
      this.posture = 'unknown'
      return false
    }
    const r = this.ema.push(raw)
    this.ratio = r
    if (r < STS_SIT_BELOW) {
      this.posture = 'sit'
      this.last = 'sit'
    } else if (r > STS_STAND_ABOVE) {
      this.posture = 'stand'
      if (this.last === 'sit') this.count += 1
      this.last = 'stand'
    } else {
      this.posture = 'between'
    }
    return true
  }

  /** 측정을 시작할 때 호출. 앉은 자세에서 시작해야 첫 회가 세어진다. */
  start(): void {
    this.count = 0
    this.last = this.posture === 'sit' ? 'sit' : null
  }

  /** 일어섰다가 다시 앉기까지 마친 횟수. 선 채로 끝난 마지막 동작은 빼고 센다 (1분 검사의 규칙) */
  cycles(): number {
    return this.last === 'stand' ? Math.max(0, this.count - 1) : this.count
  }

  /** 30초 검사의 최종 횟수: 완전히 일어선 횟수에, 끝나는 순간 절반 넘게 일어서 있던 동작을 더한다 */
  finish(): number {
    const rising = this.last === 'sit' && this.ratio !== null && this.ratio >= STS_HALFWAY
    return this.count + (rising ? 1 : 0)
  }
}

// ───────────────────────────── 푸시업 ─────────────────────────────

export const PUSHUP_DOWN_BELOW = 100
export const PUSHUP_UP_ABOVE = 150
/** 어깨–발목(또는 엉덩이) 선이 수평에서 이 각도 이내여야 푸시업 자세로 본다 */
export const PUSHUP_MAX_TILT = 40

export type PushupPosture = 'unknown' | 'not-prone' | 'up' | 'down' | 'between'

export class PushupCounter {
  count = 0
  posture: PushupPosture = 'unknown'
  private last: 'up' | 'down' | null = null
  private readonly ema = new Ema(0.5)

  update(lm: Pt[] | null, aspect: number): boolean {
    if (!lm) {
      this.posture = 'unknown'
      return false
    }
    const arm = (s: number, e: number, w: number) =>
      seen(lm[s], lm[e], lm[w])
        ? { angle: angleDeg(lm[s], lm[e], lm[w], aspect), v: minVis(lm[s], lm[e], lm[w]), shoulder: lm[s] }
        : null
    const l = arm(LM.lShoulder, LM.lElbow, LM.lWrist)
    const r = arm(LM.rShoulder, LM.rElbow, LM.rWrist)
    const best = l && r ? (l.v >= r.v ? l : r) : (l ?? r)
    if (!best) {
      this.posture = 'unknown'
      return false
    }

    // 몸통이 누워 있는지: 어깨에서 엉덩이(보이면 발목)까지의 선 기울기
    const far =
      [lm[LM.lAnkle], lm[LM.rAnkle], lm[LM.lHip], lm[LM.rHip]].find((p) => seen(p)) ?? null
    if (!far) {
      this.posture = 'unknown'
      return false
    }
    const dx = Math.abs(far.x - best.shoulder.x) * aspect
    const dy = Math.abs(far.y - best.shoulder.y)
    const tilt = (Math.atan2(dy, dx) * 180) / Math.PI
    if (tilt > PUSHUP_MAX_TILT) {
      this.posture = 'not-prone'
      this.last = null
      this.ema.reset()
      return true
    }

    const a = this.ema.push(best.angle)
    if (a < PUSHUP_DOWN_BELOW) {
      this.posture = 'down'
      this.last = 'down'
    } else if (a > PUSHUP_UP_ABOVE) {
      this.posture = 'up'
      if (this.last === 'down') this.count += 1
      this.last = 'up'
    } else {
      this.posture = 'between'
    }
    return true
  }

  start(): void {
    this.count = 0
    this.last = null
  }
}

// ───────────────────────────── 한 발 서기 ─────────────────────────────

/** 두 발목의 높이 차이를 다리 길이에 대한 비로 본다 */
export const BALANCE_LIFT_ABOVE = 0.08
export const BALANCE_DOWN_BELOW = 0.04
const LIFT_CONFIRM_MS = 300
const DOWN_CONFIRM_MS = 200

export type BalancePhase = 'waiting' | 'holding' | 'ended'

export class BalanceTimer {
  phase: BalancePhase = 'waiting'
  heldMs = 0
  private readonly maxMs: number
  private readonly ema = new Ema(0.5)
  private liftSince: number | null = null
  private downSince: number | null = null
  private startedAt = 0
  private lostSince: number | null = null

  constructor(maxSeconds: number) {
    this.maxMs = maxSeconds * 1000
  }

  static liftRatio(lm: Pt[]): number | null {
    const lh = lm[LM.lHip]
    const rh = lm[LM.rHip]
    const la = lm[LM.lAnkle]
    const ra = lm[LM.rAnkle]
    if (!seen(lh, rh, la, ra)) return null
    const leg = Math.max(la.y - lh.y, ra.y - rh.y)
    if (leg < 0.1) return null
    return Math.abs(la.y - ra.y) / leg
  }

  update(lm: Pt[] | null, tMs: number): boolean {
    if (this.phase === 'ended') return true
    const raw = lm ? BalanceTimer.liftRatio(lm) : null
    if (raw === null) {
      // 측정 중에 1초 넘게 몸을 놓치면 그 시점까지만 인정하고 끝낸다
      if (this.phase === 'holding') {
        this.lostSince ??= tMs
        if (tMs - this.lostSince > 1000) this.end(this.lostSince)
      }
      return false
    }
    this.lostSince = null
    const r = this.ema.push(raw)

    if (this.phase === 'waiting') {
      if (r > BALANCE_LIFT_ABOVE) {
        this.liftSince ??= tMs
        if (tMs - this.liftSince >= LIFT_CONFIRM_MS) {
          this.phase = 'holding'
          this.startedAt = this.liftSince
          this.heldMs = tMs - this.startedAt
        }
      } else {
        this.liftSince = null
      }
      return true
    }

    this.heldMs = tMs - this.startedAt
    if (this.heldMs >= this.maxMs) {
      this.heldMs = this.maxMs
      this.phase = 'ended'
      return true
    }
    if (r < BALANCE_DOWN_BELOW) {
      this.downSince ??= tMs
      if (tMs - this.downSince >= DOWN_CONFIRM_MS) this.end(this.downSince)
    } else {
      this.downSince = null
    }
    return true
  }

  private end(atMs: number): void {
    this.heldMs = Math.max(0, Math.min(this.maxMs, atMs - this.startedAt))
    this.phase = 'ended'
  }

  reset(): void {
    this.phase = 'waiting'
    this.heldMs = 0
    this.liftSince = null
    this.downSince = null
    this.lostSince = null
    this.ema.reset()
  }
}
