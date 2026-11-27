import type { Ruler } from '../lib/types'

const pct = (r: Ruler, v: number): number => {
  const clamped = Math.max(r.min, Math.min(r.max, v))
  return ((clamped - r.min) / (r.max - r.min)) * 100
}

const num = (n: number): string => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100))

/**
 * 기준 구간을 눈금자로 그리고 그 위에 내 값을 표시한다.
 * 구간의 경계값은 전부 출처 문헌의 숫자다.
 */
export function RulerBar({ ruler, legend = false }: { ruler: Ruler; legend?: boolean }) {
  const current = ruler.bands.find((b) => ruler.value < b.to) ?? ruler.bands[ruler.bands.length - 1]
  const summary = `기준 구간 ${ruler.bands.length}개 중 "${current.label}" 구간`
  return (
    <>
      {ruler.caption && <div className="ruler__caption">{ruler.caption}</div>}
      <div className="ruler">
        <div className="ruler__track" role="img" aria-label={summary}>
          {ruler.bands.map((b) => (
            <div
              key={b.from}
              className={`ruler__band ruler__band--${b.status}`}
              style={{ width: `${pct(ruler, b.to) - pct(ruler, b.from)}%` }}
            />
          ))}
          {ruler.bands.slice(1).map((b) => (
            <div key={b.from} className="ruler__tick" style={{ left: `${pct(ruler, b.from)}%` }} aria-hidden="true">
              <span>{num(b.from)}</span>
            </div>
          ))}
          <div className="ruler__marker" style={{ left: `${pct(ruler, ruler.value)}%` }} aria-hidden="true" />
        </div>
      </div>
      {legend && (
        <details className="ruler__legend">
          <summary>기준 구간 보기</summary>
          <ul>
            {ruler.bands.map((b, i) => (
              <li key={b.from} data-current={b === current}>
                <span className={`swatch ruler__band--${b.status}`} />
                <span>{b.label}</span>
                <span>
                  {i === 0 ? `${num(b.to)} 미만` : i === ruler.bands.length - 1 ? `${num(b.from)} 이상` : `${num(b.from)} 이상 ${num(b.to)} 미만`}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}
