import { latest } from '../lib/assess'
import { CATALOG, GROUPS, METRIC_KEYS, summarize } from '../lib/catalog'
import { dateLabel } from '../lib/labels'
import { store, useData } from '../lib/store'
import type { Entry, MetricKey, RecordValues } from '../lib/types'
import { goBack } from '../router'

export function Measure() {
  const data = useData()
  return (
    <main className="screen">
      <div className="topbar">
        <span className="wordmark">측정</span>
      </div>
      <p className="lede">전부 잴 필요는 없습니다. 잰 것만 가지고 결과와 운동 계획을 만듭니다.</p>
      {GROUPS.map((g) => (
        <section className="section" key={g.id}>
          <h2 className="section__head">{g.title}</h2>
          <p className="small" style={{ marginTop: 8 }}>
            {g.blurb}
          </p>
          <ul className="rows">
            {METRIC_KEYS.filter((k) => CATALOG[k].group === g.id).map((k) => {
              const last = latest(data, k)
              return (
                <li key={k}>
                  <a className="row" href={`#${CATALOG[k].route}`}>
                    <span className="row__title">{CATALOG[k].title}</span>
                    <span className="row__sub">{last ? `${summarize(k, last)} (${dateLabel(last.at)})` : '기록 없음'}</span>
                    <span className="row__value">{last ? '다시 재기' : '재기'}</span>
                  </a>
                  {data.records[k].length > 0 && (
                    <a className="small" href={`#/history/${k}`} style={{ display: 'inline-block', padding: '0 0 14px' }}>
                      지난 기록 {data.records[k].length}개 보기
                    </a>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </main>
  )
}

export function History({ metric }: { metric: MetricKey }) {
  const data = useData()
  const list = [...data.records[metric]].reverse() as Entry<RecordValues[MetricKey]>[]
  return (
    <main className="screen screen--bare">
      <button className="back" style={{ paddingLeft: 0 }} onClick={() => goBack('/measure')}>
        이전
      </button>
      <h1 className="title">{CATALOG[metric].title} 기록</h1>
      {list.length === 0 ? (
        <p className="lede">기록이 없습니다.</p>
      ) : (
        <ul className="rows">
          {list.map((e) => (
            <li key={e.at} className="row">
              <span className="row__title">{summarize(metric, e as never)}</span>
              <span className="row__sub">{dateLabel(e.at)}</span>
              <button
                className="btn btn--text row__value"
                style={{ width: 'auto' }}
                onClick={() => {
                  if (window.confirm('이 기록을 지울까요? 되돌릴 수 없습니다.')) store.remove(metric, e.at)
                }}
              >
                지우기
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
