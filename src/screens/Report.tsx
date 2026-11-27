import { FindingRow } from '../components/FindingRow'
import { DOMAIN_LABEL, assessAll } from '../lib/assess'
import { GRADE_LABEL } from '../lib/labels'
import { SOURCES } from '../lib/sources'
import { useData } from '../lib/store'
import type { Domain, Grade } from '../lib/types'
import { goBack } from '../router'

const DOMAINS: Domain[] = ['body', 'heart', 'blood', 'activity', 'fitness']

export function Report() {
  const data = useData()
  const findings = assessAll(data)

  return (
    <main className="screen">
      <div className="topbar">
        <span className="wordmark">결과</span>
        <a className="topbar__link" href="#/sources">
          근거 목록
        </a>
      </div>

      {findings.length === 0 ? (
        <>
          <h1 className="title">보여 줄 결과가 없습니다</h1>
          <p className="lede">하나만 재도 그 항목의 결과가 여기에 나옵니다.</p>
          <div className="btn-row">
            <a className="btn" href="#/measure">
              측정하러 가기
            </a>
          </div>
        </>
      ) : (
        <>
          <p className="lede">가장 최근에 잰 값을 기준 구간 위에 표시했습니다. 눈금의 숫자는 모두 출처 문헌의 경계값입니다.</p>
          {DOMAINS.map((d) => {
            const list = findings.filter((f) => f.domain === d)
            if (list.length === 0) return null
            return (
              <section className="section" key={d}>
                <h2 className="section__head">{DOMAIN_LABEL[d]}</h2>
                <ul>
                  {list.map((f) => (
                    <FindingRow key={f.key} finding={f} />
                  ))}
                </ul>
              </section>
            )
          })}

          <section className="section">
            <h2 className="section__head">신뢰도 표시는 이렇게 읽습니다</h2>
            <dl className="kv" style={{ gridTemplateColumns: '2em 1fr' }}>
              {(Object.keys(GRADE_LABEL) as Grade[]).map((g) => (
                <div key={g} style={{ display: 'contents' }}>
                  <dt>{g}</dt>
                  <dd>{GRADE_LABEL[g]}</dd>
                </div>
              ))}
            </dl>
            <p className="small" style={{ marginTop: 12 }}>
              이 앱이 값의 출처를 구분하려고 붙인 표시이며, 학회의 공식 근거 등급이 아닙니다.
            </p>
          </section>

          <div className="notice">
            <strong>이 결과는 진단이 아닙니다</strong>
            기준 구간과의 비교일 뿐이며, 병의 유무는 진료와 검사로만 확인할 수 있습니다. 증상이 있거나 값이 걱정되면 결과 화면을 가지고
            진료를 받으세요.
          </div>

          <div className="btn-row">
            <a className="btn" href="#/plan">
              이 결과로 만든 운동 계획 보기
            </a>
          </div>
        </>
      )}
    </main>
  )
}

export function Sources({ focus }: { focus?: string }) {
  const list = Object.values(SOURCES)
  return (
    <main className="screen screen--bare">
      <button className="back" style={{ paddingLeft: 0 }} onClick={() => goBack('/report')}>
        이전
      </button>
      <h1 className="title">근거 목록</h1>
      <p className="lede">판정에 쓰는 기준값은 모두 아래 문헌에서 가져왔습니다. 링크를 눌러 원문을 확인할 수 있습니다.</p>
      <ul className="sources" style={{ marginTop: 20 }}>
        {(focus ? [...list.filter((s) => s.id === focus), ...list.filter((s) => s.id !== focus)] : list).map((s) => (
          <li key={s.id} id={s.id}>
            <b>{s.short}</b>
            {s.full}
            <br />
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.url}
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
