import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LM, VIS_MIN, type Pt } from '../lib/pose/geometry'
import { POSE_CONNECTIONS, getLandmarker } from '../lib/pose/landmarker'

export interface Frame {
  /** 사람이 안 보이면 null */
  lm: Pt[] | null
  tMs: number
  /** 영상의 너비/높이 */
  aspect: number
}

export type Facing = 'user' | 'environment'

function explain(err: unknown): string {
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError') return '카메라 사용이 막혀 있습니다. 주소창의 사이트 설정에서 카메라를 허용한 뒤 다시 시도하세요.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return '쓸 수 있는 카메라를 찾지 못했습니다.'
  if (name === 'NotReadableError') return '다른 앱이 카메라를 쓰고 있습니다. 그 앱을 닫고 다시 시도하세요.'
  if (err instanceof Error && err.message === 'insecure') return '카메라는 https 주소나 localhost에서만 쓸 수 있습니다.'
  return '자세 인식을 시작하지 못했습니다. 네트워크 연결을 확인하고 다시 시도하세요.'
}

function draw(canvas: HTMLCanvasElement, video: HTMLVideoElement, lm: Pt[] | null): void {
  if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth
  if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight
  const g = canvas.getContext('2d')
  if (!g) return
  g.clearRect(0, 0, canvas.width, canvas.height)
  if (!lm) return
  const w = canvas.width
  const h = canvas.height
  const ok = (p: Pt | undefined): p is Pt => p !== undefined && (p.visibility ?? 0) >= VIS_MIN
  g.lineWidth = Math.max(3, w / 160)
  g.lineCap = 'round'
  g.strokeStyle = 'rgba(255,255,255,0.9)'
  g.beginPath()
  for (const c of POSE_CONNECTIONS) {
    // 얼굴 점은 그리지 않는다. 판정에 쓰는 몸통·팔·다리만 보여 준다.
    if (c.start < LM.lShoulder || c.end < LM.lShoulder) continue
    const a = lm[c.start]
    const b = lm[c.end]
    if (!ok(a) || !ok(b)) continue
    g.moveTo(a.x * w, a.y * h)
    g.lineTo(b.x * w, b.y * h)
  }
  g.stroke()
  g.fillStyle = '#fff'
  for (const i of [LM.lShoulder, LM.rShoulder, LM.lElbow, LM.rElbow, LM.lWrist, LM.rWrist, LM.lHip, LM.rHip, LM.lKnee, LM.rKnee, LM.lAnkle, LM.rAnkle]) {
    const p = lm[i]
    if (!ok(p)) continue
    g.beginPath()
    g.arc(p.x * w, p.y * h, Math.max(5, w / 110), 0, Math.PI * 2)
    g.fill()
  }
}

/**
 * 카메라 영상 위에 인식된 관절을 그리고, 프레임마다 좌표를 부모에게 넘긴다.
 * 영상은 이 화면 안에서만 쓰이고 저장하거나 전송하지 않는다.
 */
export function CameraStage({
  facing,
  onFrame,
  onGiveUp,
  children,
}: {
  facing: Facing
  onFrame: (f: Frame) => void
  /** 카메라를 쓸 수 없을 때 카메라 없이 재는 방법으로 넘어간다 */
  onGiveUp: () => void
  children?: ReactNode
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const onFrameRef = useRef(onFrame)
  const [status, setStatus] = useState<'starting' | 'running' | 'error'>('starting')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    onFrameRef.current = onFrame
  })

  useEffect(() => {
    let cancelled = false
    let raf = 0
    let stream: MediaStream | null = null
    let wake: WakeLockSentinel | null = null
    setStatus('starting')

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('insecure')
      const [s, landmarker] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        }),
        getLandmarker(),
      ])
      stream = s
      if (cancelled) {
        s.getTracks().forEach((t) => t.stop())
        return
      }
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas) return
      video.srcObject = s
      await video.play()
      if (cancelled) return
      setStatus('running')
      navigator.wakeLock
        ?.request('screen')
        .then((w) => {
          if (cancelled) void w.release()
          else wake = w
        })
        .catch(() => undefined)

      let lastTime = -1
      const loop = () => {
        if (cancelled) return
        raf = requestAnimationFrame(loop)
        if (video.readyState < 2 || video.currentTime === lastTime || video.videoWidth === 0) return
        lastTime = video.currentTime
        const tMs = performance.now()
        const result = landmarker.detectForVideo(video, tMs)
        const lm = (result.landmarks[0] as Pt[] | undefined) ?? null
        draw(canvas, video, lm)
        onFrameRef.current({ lm, tMs, aspect: video.videoWidth / video.videoHeight })
      }
      raf = requestAnimationFrame(loop)
    }

    start().catch((err: unknown) => {
      if (cancelled) return
      setError(explain(err))
      setStatus('error')
    })

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
      void wake?.release()
    }
  }, [facing, attempt])

  return (
    <div className={facing === 'user' ? 'stage stage--mirror' : 'stage'}>
      <video ref={videoRef} playsInline muted />
      <canvas ref={canvasRef} />
      {status === 'running' && children}
      {status === 'starting' && (
        <div className="stage__msg" role="status">
          <p>카메라와 자세 인식을 준비하고 있습니다</p>
        </div>
      )}
      {status === 'error' && (
        <div className="stage__msg" role="alert">
          <p>{error}</p>
          <button className="btn" onClick={() => setAttempt((n) => n + 1)}>
            다시 시도
          </button>
          <button className="btn btn--quiet" onClick={onGiveUp}>
            카메라 없이 재기
          </button>
        </div>
      )}
    </div>
  )
}
