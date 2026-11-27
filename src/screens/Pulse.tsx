import { useRef, useState } from 'react'
import { store } from '../lib/store'
import { go, goBack } from '../router'

const MIN_TAPS = 16
const MIN_BPM = 30
const MAX_BPM = 200

/** 탭 간격의 중앙값으로 분당 횟수를 구한다. 한두 번 박자를 놓쳐도 결과가 흔들리지 않는다. */
export function bpmFromTaps(times: number[]): number | null {
  if (times.length < 4) return null
  const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b)
  const mid = gaps.length % 2 === 1 ? gaps[(gaps.length - 1) / 2] : (gaps[gaps.length / 2 - 1] + gaps[gaps.length / 2]) / 2
  return Math.round(60_000 / mid)
}

export function Pulse() {
  const [mode, setMode] = useState<'tap' | 'input'>('tap')
  const taps = useRef<number[]>([])
  const [n, setN] = useState(0)
  const [bpm, setBpm] = useState<number | null>(null)
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string | null>(null)

  const tap = () => {
    const now = performance.now()
    const last = taps.current[taps.current.length - 1]
    // 3초 넘게 쉬었다 누르면 처음부터 다시 센다
    if (last !== undefined && now - last > 3000) taps.current = []
    taps.current.push(now)
    setN(taps.current.length)
    setBpm(bpmFromTaps(taps.current))
  }

  const restart = () => {
    taps.current = []
    setN(0)
    setBpm(null)
  }

  const save = (value: number, method: 'tap' | 'input') => {
    if (!(value >= MIN_BPM && value <= MAX_BPM)) return setError(`${MIN_BPM}~${MAX_BPM}회 사이의 값이어야 합니다.`)
    store.add('rhr', { bpm: value }, method)
    go('/report')
  }

  const ready = n >= MIN_TAPS && bpm !== null

  return (
    <main className="screen screen--bare">
      <button className="back" style={{ paddingLeft: 0 }} onClick={() => goBack('/measure')}>
        이전
      </button>
      <h1 className="title">안정시 심박수</h1>
      <p className="lede">쉬고 있을 때 심장이 1분에 몇 번 뛰는지 잽니다. 목표 심박수를 계산하는 데도 씁니다.</p>

      <section className="section">
        <h2 className="section__head">재는 방법</h2>
        <ol className="steps">
          <li>앉아서 5분 이상 쉽니다. 카페인, 흡연, 운동 직후는 피합니다.</li>
          <li>둘째·셋째 손가락을 반대쪽 손목의 엄지 쪽 안쪽에 대고 맥박을 찾습니다.</li>
          <li>맥이 뛸 때마다 아래 판을 누릅니다. {MIN_TAPS}번 누르면 결과가 나옵니다.</li>
        </ol>
      </section>

      <div className="choice" style={{ marginTop: 24 }} role="group" aria-label="입력 방식">
        <button type="button" aria-pressed={mode === 'tap'} onClick={() => setMode('tap')}>
          맥박 짚고 누르기
        </button>
        <button type="button" aria-pressed={mode === 'input'} onClick={() => setMode('input')}>
          기기 값 적기
        </button>
      </div>

      {mode === 'tap' ? (
        <>
          <button className="tap-pad" onPointerDown={tap} aria-label="맥이 뛸 때마다 누르기">
            {bpm === null ? (
              <span className="lede">맥이 뛸 때마다 여기를 누르세요</span>
            ) : (
              <span className="reading">
                {bpm}
                <span className="reading__unit">회/분</span>
              </span>
            )}
          </button>
          <p className="small" style={{ marginTop: 10 }} aria-live="polite">
            {ready ? `${n}번 눌렀습니다. 더 누를수록 정확해집니다.` : `${n} / ${MIN_TAPS}번`}
          </p>
          {error && (
            <p className="field__error" role="alert">
              {error}
            </p>
          )}
          <div className="btn-row">
            <button className="btn" disabled={!ready} onClick={() => bpm !== null && save(bpm, 'tap')}>
              기록하고 결과 보기
            </button>
            <button className="btn btn--text" onClick={restart}>
              처음부터 다시
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save(Number(typed), 'input')
          }}
          noValidate
        >
          <label className="field">
            <span className="field__label">안정시 심박수</span>
            <span className="field__hint">혈압계에 함께 표시되는 맥박수, 또는 스마트워치의 "안정시 심박수"</span>
            <span className="field__box">
              <input inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} />
              <span className="field__unit">회/분</span>
            </span>
          </label>
          {error && (
            <p className="field__error" role="alert">
              {error}
            </p>
          )}
          <div className="btn-row">
            <button className="btn" type="submit">
              기록하고 결과 보기
            </button>
          </div>
        </form>
      )}
    </main>
  )
}
