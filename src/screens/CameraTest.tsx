import { useEffect, useRef, useState } from 'react'
import { CameraStage, type Facing, type Frame } from '../components/CameraStage'
import { ageOf, pushupVariantFor, stsProtocolFor } from '../lib/assess'
import { beep, say, unlockAudio } from '../lib/cue'
import { BalanceTimer, PushupCounter, SitToStandCounter } from '../lib/pose/engines'
import { BALANCE_MAX_SECONDS } from '../lib/reference'
import { doctorReasons } from '../lib/screening'
import { store, useData } from '../lib/store'
import { TESTS, type TestKind } from '../lib/tests'
import type { Method } from '../lib/types'
import { go, goBack } from '../router'

type Phase = 'intro' | 'camera' | 'countdown' | 'running' | 'result' | 'manual'

interface View {
  visible: boolean
  hint: string
  big?: string
  count?: number
  clock?: string
}

const BALANCE_TRIALS = 3
const PUSHUP_IDLE_MS = 7000

export function CameraTest({ kind }: { kind: TestKind }) {
  const data = useData()
  const profile = data.profile!
  const age = ageOf(profile, new Date())
  const seconds = kind === 'sts' ? (stsProtocolFor(age) === '30s' ? 30 : 60) : 0
  const standardKnee = pushupVariantFor(profile.sex) === 'knee'
  const [knee, setKnee] = useState(standardKnee)
  const opt = { seconds, knee }
  const def = TESTS[kind]

  const [phase, setPhaseState] = useState<Phase>('intro')
  const phaseRef = useRef<Phase>('intro')
  const setPhase = (p: Phase) => {
    phaseRef.current = p
    setPhaseState(p)
  }
  const [facing, setFacing] = useState<Facing>('user')
  const [view, setView] = useState<View>({ visible: false, hint: '' })
  const viewKey = useRef('')

  /** 측정된 값과, 사용자가 고친 뒤의 값 */
  const [measured, setMeasured] = useState(0)
  const [value, setValue] = useState(0)
  const [method, setMethod] = useState<Method>('camera')
  const [trial, setTrial] = useState(1)
  const best = useRef(0)

  const sts = useRef<SitToStandCounter>(null)
  const push = useRef<PushupCounter>(null)
  const bal = useRef<BalanceTimer>(null)
  sts.current ??= new SitToStandCounter()
  push.current ??= new PushupCounter()
  bal.current ??= new BalanceTimer(BALANCE_MAX_SECONDS)

  const t0 = useRef(0)
  const lastRepAt = useRef(0)
  const lastCount = useRef(0)
  const lastSecond = useRef(-1)

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  const finish = (v: number, how: Method = 'camera') => {
    if (how === 'camera') {
      beep(440, 500)
      say('끝')
    }
    const final = kind === 'balance' ? Math.max(best.current, v) : v
    best.current = final
    setMeasured(final)
    setValue(final)
    setMethod(how)
    setPhase('result')
  }

  const begin = () => {
    unlockAudio()
    t0.current = performance.now() + def.countdown * 1000
    lastSecond.current = -1
    say(`${def.countdown}초 뒤에 시작합니다`)
    setPhase('countdown')
  }

  const onFrame = (f: Frame) => {
    const ph = phaseRef.current
    if (ph !== 'camera' && ph !== 'countdown' && ph !== 'running') return
    const S = sts.current!
    const P = push.current!
    const B = bal.current!
    let visible = false
    let hint = ''
    let big: string | undefined
    let count: number | undefined
    let clock: string | undefined

    if (kind === 'sts') {
      visible = S.update(f.lm)
      if (!visible) hint = '엉덩이, 무릎, 발목이 모두 보이게 물러나세요'
      else if (S.posture === 'sit') hint = '앉은 자세를 인식했습니다'
      else if (S.posture === 'stand') hint = '선 자세를 인식했습니다'
    } else if (kind === 'pushup') {
      visible = P.update(f.lm, f.aspect)
      if (!visible) hint = '어깨, 팔꿈치, 손목과 다리가 보이게 해 주세요'
      else if (P.posture === 'not-prone') hint = '엎드려 푸시업 자세를 잡으면 인식합니다'
      else hint = '푸시업 자세를 인식했습니다'
    } else {
      visible = f.lm !== null && BalanceTimer.liftRatio(f.lm) !== null
      hint = visible ? '두 다리를 인식했습니다' : '엉덩이부터 두 발목까지 보이게 물러나세요'
    }

    if (ph === 'countdown') {
      const left = Math.ceil((t0.current - f.tMs) / 1000)
      if (left <= 0) {
        beep(1320, 300)
        if (kind === 'sts') S.start()
        if (kind === 'pushup') P.start()
        if (kind === 'balance') B.reset()
        say(kind === 'balance' ? '한 발을 드세요' : '시작')
        t0.current = f.tMs
        lastRepAt.current = f.tMs
        lastCount.current = 0
        setPhase('running')
      } else {
        big = String(left)
        if (left !== lastSecond.current) {
          lastSecond.current = left
          if (left <= 3) beep(660, 120)
        }
      }
    } else if (ph === 'running') {
      if (kind === 'sts') {
        count = S.count
        const left = Math.max(0, seconds * 1000 - (f.tMs - t0.current))
        clock = `${Math.ceil(left / 1000)}초 남음`
        if (count !== lastCount.current) {
          lastCount.current = count
          say(String(count))
        }
        // 30초 검사는 일어선 횟수(+절반 넘게 일어선 마지막 동작), 1분 검사는 다시 앉기까지 마친 횟수
        if (left <= 0) finish(seconds === 30 ? S.finish() : S.cycles())
      } else if (kind === 'pushup') {
        count = P.count
        if (count !== lastCount.current) {
          lastCount.current = count
          lastRepAt.current = f.tMs
          say(String(count))
        }
        const idle = f.tMs - lastRepAt.current
        if ((count > 0 && idle > PUSHUP_IDLE_MS) || (count === 0 && idle > 30_000)) finish(count)
      } else {
        B.update(f.lm, f.tMs)
        if (B.phase === 'waiting') hint = visible ? '준비되면 한 발을 드세요. 드는 순간부터 잽니다' : hint
        if (B.phase === 'holding') {
          hint = '발이 닿으면 끝납니다'
          clock = `${(B.heldMs / 1000).toFixed(1)}초`
        }
        if (B.phase === 'ended') finish(Math.round(B.heldMs / 100) / 10)
      }
    }

    const next: View = { visible, hint, big, count, clock }
    const key = JSON.stringify(next)
    if (key !== viewKey.current) {
      viewKey.current = key
      setView(next)
    }
  }

  const stopEarly = () => {
    if (kind === 'pushup') return finish(push.current!.count)
    if (kind === 'balance' && bal.current!.phase === 'holding') return finish(Math.round(bal.current!.heldMs / 100) / 10)
    window.speechSynthesis?.cancel()
    setPhase('camera')
  }

  const save = () => {
    const how: Method = method === 'camera' && value !== measured ? 'camera-edited' : method
    if (kind === 'sts') store.add('sts', { count: value, protocol: seconds === 30 ? '30s' : '60s' }, how)
    if (kind === 'pushup') store.add('pushup', { count: value, variant: knee ? 'knee' : 'standard' }, how)
    if (kind === 'balance') store.add('balance', { seconds: value }, how)
    go('/report')
  }

  // ───────── 안내 ─────────
  if (phase === 'intro') {
    const flagged = doctorReasons(data.screening, profile).length > 0
    return (
      <main className="screen screen--bare">
        <button className="back" style={{ paddingLeft: 0 }} onClick={() => goBack('/measure')}>
          이전
        </button>
        <h1 className="title">{def.title(opt)}</h1>
        <p className="lede">{def.lede}</p>

        {flagged && (
          <div className="notice notice--risk" role="note">
            <strong>운동 전 확인에서 해당 항목이 있었습니다</strong>
            진료 상담 전에는 이 검사를 최대 노력으로 하지 마세요. 숨이 차거나 어지러우면 바로 멈춥니다.
          </div>
        )}

        {kind === 'pushup' && (
          <section className="section">
            <h2 className="section__head">자세 고르기</h2>
            <div className="choice" style={{ marginTop: 12 }} role="group" aria-label="푸시업 자세">
              <button type="button" aria-pressed={!knee} onClick={() => setKnee(false)}>
                발끝으로
              </button>
              <button type="button" aria-pressed={knee} onClick={() => setKnee(true)}>
                무릎 대고
              </button>
            </div>
            <p className="small" style={{ marginTop: 8 }}>
              기준표는 남성은 발끝, 여성은 무릎을 대는 자세로 만들어졌습니다.
              {knee !== standardKnee && ' 지금 고른 자세는 기준표와 달라서, 기록은 남지만 또래와 비교하지는 않습니다.'}
            </p>
          </section>
        )}

        <section className="section">
          <h2 className="section__head">준비물</h2>
          <ul className="bullets" style={{ marginTop: 12 }}>
            {def.need(opt).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
        <section className="section">
          <h2 className="section__head">검사 방법</h2>
          <ol className="steps">
            {def.protocol(opt).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
          <p className="notice">{def.safety}</p>
        </section>
        <section className="section">
          <h2 className="section__head">휴대폰 놓는 법</h2>
          <ul className="bullets" style={{ marginTop: 12 }}>
            {def.camera.map((x) => (
              <li key={x}>{x}</li>
            ))}
            <li>영상은 이 기기 안에서만 분석하고 저장하지 않습니다.</li>
          </ul>
        </section>
        <div className="btn-row">
          <button
            className="btn"
            onClick={() => {
              unlockAudio()
              setPhase('camera')
            }}
          >
            카메라 켜기
          </button>
          <button className="btn btn--text" onClick={() => setPhase('manual')}>
            카메라 없이 재기
          </button>
        </div>
      </main>
    )
  }

  // ───────── 카메라 없이 ─────────
  if (phase === 'manual') {
    return <Manual kind={kind} seconds={seconds} title={def.title(opt)} onBack={() => setPhase('intro')} onDone={(v, how) => finish(v, how)} />
  }

  // ───────── 결과 ─────────
  if (phase === 'result') {
    const canRetryBalance = kind === 'balance' && trial < BALANCE_TRIALS && measured < BALANCE_MAX_SECONDS
    return (
      <main className="screen screen--bare">
        <h1 className="title" style={{ marginTop: 32 }}>
          {def.title(opt)} 결과
        </h1>
        {kind === 'balance' ? (
          <>
            <div className="reading" style={{ fontSize: 72, marginTop: 16 }}>
              {value.toFixed(1)}
              <span className="reading__unit">초</span>
            </div>
            <p className="small" style={{ marginTop: 8 }}>
              {trial}번 잰 것 중 가장 긴 기록입니다.
              {measured >= BALANCE_MAX_SECONDS && ` 최대 시간 ${BALANCE_MAX_SECONDS}초를 채웠습니다.`}
            </p>
          </>
        ) : (
          <>
            <div className="adjust">
              <button aria-label="1회 줄이기" onClick={() => setValue((v) => Math.max(0, v - 1))}>
                −
              </button>
              <div className="reading" aria-live="polite">
                {value}
                <span className="reading__unit">회</span>
              </div>
              <button aria-label="1회 늘리기" onClick={() => setValue((v) => v + 1)}>
                +
              </button>
            </div>
            {method === 'camera' && (
              <p className="small" style={{ marginTop: 12 }}>
                카메라가 센 값은 {measured}회입니다. 직접 센 것과 다르면 고쳐 주세요. 고친 기록은 결과에 "직접 수정"으로 표시됩니다.
              </p>
            )}
          </>
        )}
        <div className="btn-row">
          <button className="btn" onClick={save}>
            기록하고 결과 보기
          </button>
          {canRetryBalance && (
            <button
              className="btn btn--quiet"
              onClick={() => {
                setTrial((n) => n + 1)
                if (method === 'timer') setPhase('manual')
                else begin()
              }}
            >
              한 번 더 재기 ({trial + 1}/{BALANCE_TRIALS})
            </button>
          )}
          <button className="btn btn--text" onClick={() => goBack('/measure')}>
            기록하지 않고 나가기
          </button>
        </div>
      </main>
    )
  }

  // ───────── 카메라 ─────────
  return (
    <CameraStage facing={facing} onFrame={onFrame} onGiveUp={() => setPhase('manual')}>
      <div className="stage__top">
        <span className="stage__chip" data-ok={view.visible} role="status">
          {view.visible ? '몸이 다 보입니다' : '몸이 다 보이지 않습니다'}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          {phase === 'camera' && (
            <button className="stage__icon-btn" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>
              카메라 전환
            </button>
          )}
          <button className="stage__icon-btn" onClick={() => setPhase('intro')}>
            닫기
          </button>
        </div>
      </div>

      {view.big && (
        <div className="stage__big" aria-live="assertive">
          {view.big}
        </div>
      )}

      <div className="stage__bottom">
        {phase === 'running' && (
          <div className="stage__readout">
            <div className="stage__count" aria-live="polite">
              {kind === 'balance' ? (view.clock ?? '0.0초') : (view.count ?? 0)}
              {kind !== 'balance' && <small>회</small>}
            </div>
            {kind !== 'balance' && view.clock && <div className="stage__timer">{view.clock}</div>}
          </div>
        )}
        {view.hint && <p className="stage__hint">{view.hint}</p>}
        {phase === 'camera' && (
          <>
            <p className="stage__hint">
              시작을 누르면 {def.countdown}초 뒤에 측정이 시작됩니다. 그동안 자리를 잡으세요.
              {kind === 'balance' && trial > 1 && ` (${trial}/${BALANCE_TRIALS}번째)`}
            </p>
            <button className="btn" onClick={begin}>
              시작
            </button>
          </>
        )}
        {phase === 'countdown' && (
          <button className="btn btn--quiet" onClick={() => setPhase('camera')}>
            취소
          </button>
        )}
        {phase === 'running' && (
          <button className="btn btn--quiet" onClick={stopEarly}>
            {kind === 'sts' ? '그만하기' : '끝내기'}
          </button>
        )}
      </div>
    </CameraStage>
  )
}

// ───────────────────────── 카메라 없이 재기 ─────────────────────────

function Manual({
  kind,
  seconds,
  title,
  onBack,
  onDone,
}: {
  kind: TestKind
  seconds: number
  title: string
  onBack: () => void
  onDone: (value: number, method: Method) => void
}) {
  const [stage, setStage] = useState<'idle' | 'ready' | 'timing' | 'enter'>(kind === 'pushup' ? 'enter' : 'idle')
  const [shown, setShown] = useState(0)
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string | null>(null)
  const startAt = useRef(0)

  useEffect(() => {
    if (stage !== 'ready' && stage !== 'timing') return
    const id = window.setInterval(() => {
      const t = (performance.now() - startAt.current) / 1000
      if (stage === 'ready') {
        if (t >= 0) {
          beep(1320, 300)
          setStage('timing')
        } else {
          setShown(Math.ceil(-t))
        }
        return
      }
      if (kind === 'sts') {
        if (t >= seconds) {
          beep(440, 500)
          say('끝')
          setStage('enter')
        } else setShown(Math.ceil(seconds - t))
      } else if (t >= BALANCE_MAX_SECONDS) {
        beep(440, 500)
        onDone(BALANCE_MAX_SECONDS, 'timer')
      } else setShown(Math.floor(t * 10) / 10)
    }, 50)
    return () => window.clearInterval(id)
  }, [stage, kind, seconds, onDone])

  const start = () => {
    unlockAudio()
    if (kind === 'sts') {
      startAt.current = performance.now() + 5000
      setShown(5)
      setStage('ready')
    } else {
      startAt.current = performance.now()
      setShown(0)
      setStage('timing')
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(typed)
    if (typed.trim() === '' || !Number.isInteger(n) || n < 0 || n > 200) return setError('0~200 사이의 횟수를 적어 주세요.')
    onDone(n, kind === 'sts' ? 'timer' : 'input')
  }

  return (
    <main className="screen screen--bare">
      <button className="back" style={{ paddingLeft: 0 }} onClick={onBack}>
        이전
      </button>
      <h1 className="title">{title}</h1>

      {kind === 'sts' && stage !== 'enter' && (
        <>
          <p className="lede">
            {stage === 'idle' && `시작을 누르면 5초 뒤에 ${seconds}초 타이머가 돕니다. 일어선 횟수를 직접 세거나 옆 사람에게 세어 달라고 하세요.`}
            {stage === 'ready' && '의자에 앉아 준비하세요.'}
            {stage === 'timing' && '끝 소리가 날 때까지 계속합니다.'}
          </p>
          <div className="reading" style={{ fontSize: 96, marginTop: 24 }} aria-live="off">
            {stage === 'idle' ? seconds : shown}
            <span className="reading__unit">초</span>
          </div>
          <div className="btn-row">
            {stage === 'idle' ? (
              <button className="btn" onClick={start}>
                시작
              </button>
            ) : (
              <button className="btn btn--quiet" onClick={() => setStage('idle')}>
                취소
              </button>
            )}
          </div>
        </>
      )}

      {kind === 'balance' && (
        <>
          <p className="lede">발을 드는 순간 시작을 누르고, 발이 바닥에 닿으면 멈춤을 누릅니다. 옆 사람이 눌러 주면 더 정확합니다.</p>
          <div className="reading" style={{ fontSize: 96, marginTop: 24 }}>
            {shown.toFixed(1)}
            <span className="reading__unit">초</span>
          </div>
          <div className="btn-row">
            {stage === 'timing' ? (
              <button className="btn" onClick={() => onDone(Math.round(((performance.now() - startAt.current) / 1000) * 10) / 10, 'timer')}>
                멈춤
              </button>
            ) : (
              <button className="btn" onClick={start}>
                시작
              </button>
            )}
          </div>
        </>
      )}

      {stage === 'enter' && kind !== 'balance' && (
        <form onSubmit={submit} noValidate>
          <label className="field">
            <span className="field__label">
              {kind === 'sts' ? (seconds === 30 ? '30초 동안 완전히 일어선 횟수' : '60초 동안 일어섰다 앉기를 마친 횟수') : '쉬지 않고 연속으로 한 횟수'}
            </span>
            <span className="field__box">
              <input inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
              <span className="field__unit">회</span>
            </span>
          </label>
          {error && (
            <p className="field__error" role="alert">
              {error}
            </p>
          )}
          <div className="btn-row">
            <button className="btn" type="submit">
              다음
            </button>
          </div>
        </form>
      )}
    </main>
  )
}
