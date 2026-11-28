import { FindingRow, StatusTag } from '../components/FindingRow'
import { assessAll, latest } from '../lib/assess'
import { CATALOG, METRIC_KEYS } from '../lib/catalog'
import { daysSince } from '../lib/labels'
import { prescribe } from '../lib/plan/prescribe'
import { doctorReasons } from '../lib/screening'
import { useData } from '../lib/store'
import { dateKey, weekdayIndex } from '../lib/track'
import type { AppData, MetricKey } from '../lib/types'

/** 다음에 잴 것: 아직 안 잰 항목을 쉬운 순서로, 다 쟀으면 다시 잴 때가 지난 항목 */
function nextUp(data: AppData): { key: MetricKey; why: string } | null {
  const order: MetricKey[] = ['weight', 'waist', 'activity', 'rhr', 'sts', 'balance', 'pushup', 'bp', 'glucose', 'lipids']
  const never = order.find((k) => data.records[k].length === 0)
  if (never) return { key: never, why: '아직 재지 않았습니다' }
  const due = METRIC_KEYS.map((k) => ({ k, over: daysSince(latest(data, k)!.at) - CATALOG[k].repeatDays }))
    .filter((x) => x.over >= 0)
    .sort((a, b) => b.over - a.over)[0]
  return due ? { key: due.k, why: `마지막으로 잰 지 ${daysSince(latest(data, due.k)!.at)}일 지났습니다` } : null
}

export function Home() {
  const data = useData()
  const findings = assessAll(data)
  const next = nextUp(data)
  const doctor = [...(data.profile ? doctorReasons(data.screening, data.profile) : []), ...findings.filter((f) => f.seeDoctor).map((f) => f.title)]
  const count = (s: string) => findings.filter((f) => f.status === s).length
  const measured = METRIC_KEYS.filter((k) => data.records[k].length > 0).length
  // 계획을 시작한 사람에게는 오늘 할 운동을 먼저 보여 준다
  const now = new Date()
  const todayPlan = data.program ? prescribe(data, findings)?.week[weekdayIndex(now)] : undefined
  const todayDone = data.logs?.[dateKey(now)]?.done.length ?? 0

  return (
    <main className="screen">
      <div className="topbar">
        <span className="wordmark">재봄</span>
        <a className="topbar__link" href="#/settings">
          설정
        </a>
      </div>

      {findings.length === 0 ? (
        <>
          <h1 className="title">아직 잰 것이 없습니다</h1>
          <p className="lede">체중계와 줄자만 있으면 3분 안에 첫 결과 세 가지가 나옵니다.</p>
        </>
      ) : (
        <>
          <h1 className="title">
            {METRIC_KEYS.length}가지 중 {measured}가지를 쟀습니다
          </h1>
          <div className="tally" aria-label="결과 요약">
            <StatusTag status="good" label={`양호 ${count('good')}`} />
            <StatusTag status="caution" label={`주의 ${count('caution')}`} />
            <StatusTag status="risk" label={`위험 ${count('risk')}`} />
          </div>
        </>
      )}

      {doctor.length > 0 && (
        <div className="notice notice--risk" role="note">
          <strong>운동 강도를 올리기 전에 진료 상담을 권합니다</strong>
          해당 항목 {doctor.length}개가 있습니다. <a href="#/plan">운동 계획</a>에서 이유를 확인하세요.
        </div>
      )}

      {todayPlan && (
        <section className="section">
          <h2 className="section__head">오늘 할 운동</h2>
          <a className="row row--link" href="#/plan">
            <span className="row__title">{todayPlan.items.map((i) => i.label).join(', ')}</span>
            <span className="row__sub">{todayDone > 0 ? `${todayDone}가지를 체크했습니다` : '아직 체크한 것이 없습니다'}</span>
            <span className="row__value">체크하기</span>
          </a>
        </section>
      )}

      {next && (
        <section className="section">
          <h2 className="section__head">다음에 잴 것</h2>
          <a className="row" href={`#${CATALOG[next.key].route}`}>
            <span className="row__title">{CATALOG[next.key].title}</span>
            <span className="row__sub">{next.why}</span>
            <span className="row__value">재기</span>
          </a>
          <div className="btn-row" style={{ marginTop: 8 }}>
            <a className="btn" href={`#${CATALOG[next.key].route}`}>
              {CATALOG[next.key].title} 재기
            </a>
          </div>
        </section>
      )}

      {findings.length > 0 && (
        <section className="section">
          <h2 className="section__head">지금까지의 결과</h2>
          <ul>
            {findings.map((f) => (
              <FindingRow key={f.key} finding={f} compact />
            ))}
          </ul>
          <div className="btn-row">
            <a className="btn btn--quiet" href="#/report">
              기준과 근거까지 자세히 보기
            </a>
          </div>
        </section>
      )}
    </main>
  )
}
