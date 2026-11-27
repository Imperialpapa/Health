import { describe, expect, it } from 'vitest'
import { BalanceTimer, PushupCounter, SitToStandCounter, thighRatio } from './engines'
import { LM, type Pt } from './geometry'

const blank = (): Pt[] => Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }))
const put = (lm: Pt[], i: number, x: number, y: number, visibility = 0.95) => {
  lm[i] = { x, y, visibility }
}

/** up=1 이면 완전히 선 자세, 0 이면 앉은 자세 */
function legs(up: number): Pt[] {
  const lm = blank()
  const kneeY = 0.65
  const ankleY = 0.85
  const hipY = kneeY - (0.03 + 0.17 * up)
  for (const [h, k, a, x] of [
    [LM.lHip, LM.lKnee, LM.lAnkle, 0.55],
    [LM.rHip, LM.rKnee, LM.rAnkle, 0.45],
  ] as const) {
    put(lm, h, x, hipY)
    put(lm, k, x, kneeY)
    put(lm, a, x, ankleY)
  }
  return lm
}

const feed = (c: SitToStandCounter, up: number, frames = 6) => {
  for (let i = 0; i < frames; i += 1) c.update(legs(up))
}

describe('의자 앉았다 일어서기', () => {
  it('앉으면 비율이 낮고 서면 1에 가깝다', () => {
    expect(thighRatio(legs(0))!).toBeLessThan(0.2)
    expect(thighRatio(legs(1))!).toBeCloseTo(1, 1)
  })

  it('앉기→서기를 1회로 센다', () => {
    const c = new SitToStandCounter()
    feed(c, 0)
    c.start()
    for (let i = 0; i < 5; i += 1) {
      feed(c, 1)
      feed(c, 0)
    }
    expect(c.finish()).toBe(5)
  })

  it('끝까지 일어서지 않으면 세지 않는다', () => {
    const c = new SitToStandCounter()
    feed(c, 0)
    c.start()
    feed(c, 0.6) // 비율 약 0.66
    feed(c, 0)
    feed(c, 0.6)
    feed(c, 0)
    expect(c.count).toBe(0)
    expect(c.finish()).toBe(0)
  })

  it('끝나는 순간 절반 넘게 일어서 있으면 1회로 인정한다', () => {
    const c = new SitToStandCounter()
    feed(c, 0)
    c.start()
    feed(c, 1)
    feed(c, 0)
    feed(c, 0.6)
    expect(c.count).toBe(1)
    expect(c.finish()).toBe(2)
  })

  it('1분 검사는 다시 앉기까지 마친 횟수만 센다', () => {
    const c = new SitToStandCounter()
    feed(c, 0)
    c.start()
    feed(c, 1)
    feed(c, 0)
    feed(c, 1) // 두 번째로 일어선 채 시간이 끝남
    expect(c.count).toBe(2)
    expect(c.cycles()).toBe(1)
    feed(c, 0)
    expect(c.cycles()).toBe(2)
  })

  it('선 자세에서 시작하면 한 번 앉은 뒤부터 센다', () => {
    const c = new SitToStandCounter()
    feed(c, 1)
    c.start()
    feed(c, 1)
    expect(c.count).toBe(0)
    feed(c, 0)
    feed(c, 1)
    expect(c.count).toBe(1)
  })

  it('다리가 안 보이면 판정하지 않는다', () => {
    const c = new SitToStandCounter()
    expect(c.update(blank())).toBe(false)
    expect(c.update(null)).toBe(false)
    expect(c.posture).toBe('unknown')
  })
})

/** 옆에서 본 푸시업. bend=0 이면 팔을 편 자세, 1 이면 가슴을 내린 자세 */
function pushup(bend: number, prone = true): Pt[] {
  const lm = blank()
  const aspect = 16 / 9
  if (!prone) {
    // 서 있는 사람
    put(lm, LM.lShoulder, 0.5, 0.3)
    put(lm, LM.lElbow, 0.5, 0.45)
    put(lm, LM.lWrist, 0.5, 0.6)
    put(lm, LM.lHip, 0.5, 0.55)
    put(lm, LM.lAnkle, 0.5, 0.9)
    return lm
  }
  // 실제 비율로 팔 모양을 만든 뒤 x를 화면비로 나눠 정규화 좌표로 바꾼다
  const upper = 0.14
  const fore = 0.14
  const elbowAngle = ((170 - 100 * bend) * Math.PI) / 180
  // 손목은 바닥에 고정, 팔꿈치는 손목 바로 위(전완 수직)
  const wrist = { x: 0.5, y: 0.8 }
  const elbow = { x: wrist.x, y: wrist.y - fore }
  // 팔꿈치 각도가 정확히 elbowAngle 이 되도록 상완 방향을 정한다
  const shoulder = {
    x: elbow.x + Math.sin(Math.PI - elbowAngle) * upper,
    y: elbow.y - Math.cos(Math.PI - elbowAngle) * upper,
  }
  put(lm, LM.lWrist, wrist.x / aspect + 0.2, wrist.y)
  put(lm, LM.lElbow, elbow.x / aspect + 0.2, elbow.y)
  put(lm, LM.lShoulder, shoulder.x / aspect + 0.2, shoulder.y)
  put(lm, LM.lHip, (shoulder.x + 0.45) / aspect + 0.2, shoulder.y + 0.05)
  put(lm, LM.lAnkle, (shoulder.x + 1.1) / aspect + 0.2, 0.8)
  return lm
}

describe('푸시업', () => {
  const aspect = 16 / 9
  const feedP = (c: PushupCounter, bend: number, prone = true) => {
    for (let i = 0; i < 6; i += 1) c.update(pushup(bend, prone), aspect)
  }

  it('내려갔다 올라오면 1회', () => {
    const c = new PushupCounter()
    c.start()
    feedP(c, 0)
    expect(c.posture).toBe('up')
    for (let i = 0; i < 4; i += 1) {
      feedP(c, 1)
      expect(c.posture).toBe('down')
      feedP(c, 0)
    }
    expect(c.count).toBe(4)
  })

  it('얕게 내려가면 세지 않는다', () => {
    const c = new PushupCounter()
    c.start()
    feedP(c, 0)
    feedP(c, 0.4) // 팔꿈치 약 130도
    feedP(c, 0)
    expect(c.count).toBe(0)
  })

  it('서 있는 자세에서 팔을 굽혔다 펴도 세지 않는다', () => {
    const c = new PushupCounter()
    c.start()
    feedP(c, 0, false)
    expect(c.posture).toBe('not-prone')
    expect(c.count).toBe(0)
  })
})

/** lift: 들어 올린 발의 높이(다리 길이 대비) */
function stance(lift: number): Pt[] {
  const lm = blank()
  const hipY = 0.5
  const ankleY = 0.9
  put(lm, LM.lHip, 0.55, hipY)
  put(lm, LM.rHip, 0.45, hipY)
  put(lm, LM.lAnkle, 0.55, ankleY)
  put(lm, LM.rAnkle, 0.45, ankleY - lift * (ankleY - hipY))
  return lm
}

describe('한 발 서기', () => {
  const run = (b: BalanceTimer, lift: number, fromMs: number, toMs: number) => {
    for (let t = fromMs; t <= toMs; t += 33) b.update(stance(lift), t)
  }

  it('발을 든 시점부터 내려놓은 시점까지를 잰다', () => {
    const b = new BalanceTimer(45)
    run(b, 0, 0, 1000)
    expect(b.phase).toBe('waiting')
    run(b, 0.3, 1000, 13000)
    expect(b.phase).toBe('holding')
    run(b, 0, 13000, 14000)
    expect(b.phase).toBe('ended')
    expect(b.heldMs / 1000).toBeGreaterThan(11.7)
    expect(b.heldMs / 1000).toBeLessThan(12.3)
  })

  it('최대 시간에 도달하면 끝낸다', () => {
    const b = new BalanceTimer(45)
    run(b, 0.3, 0, 50000)
    expect(b.phase).toBe('ended')
    expect(b.heldMs).toBe(45000)
  })

  it('잠깐의 떨림은 발을 든 것으로 보지 않는다', () => {
    const b = new BalanceTimer(45)
    run(b, 0, 0, 500)
    run(b, 0.3, 500, 600)
    run(b, 0, 600, 2000)
    expect(b.phase).toBe('waiting')
  })

  it('측정 중 화면에서 사라지면 사라진 시점까지만 인정한다', () => {
    const b = new BalanceTimer(45)
    run(b, 0.3, 0, 5000)
    for (let t = 5033; t <= 7000; t += 33) b.update(null, t)
    expect(b.phase).toBe('ended')
    expect(b.heldMs / 1000).toBeGreaterThan(4.8)
    expect(b.heldMs / 1000).toBeLessThan(5.3)
  })
})
