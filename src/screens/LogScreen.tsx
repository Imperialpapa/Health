import { useState } from 'react'
import { DayLogEditor } from '../components/DayLogEditor'
import { StatusTag } from '../components/FindingRow'
import { PlanTabs } from '../components/PlanTabs'
import { assessAll } from '../lib/assess'
import { CATALOG } from '../lib/catalog'
import { dateLabel, daysSince } from '../lib/labels'
import { prescribe } from '../lib/plan/prescribe'
import { store, useData } from '../lib/store'
import {
  KIND_LABEL,
  LOG_KINDS,
  WHO_WEEKLY_MIN,
  addDays,
  awaitingRemeasure,
  changesSinceStart,
  dateKey,
  dayNumber,
  fromKey,
  startKey,
  totals,
  weekStart,
  weekSummaries,
  weekdayIndex,
  type Change,
} from '../lib/track'

const DAYS = ['월', '화', '수', '목', '금', '토', '일']
const md = (key: string): string => {
  const d = fromKey(key)
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}
const signed = (n: number, digits: number): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}`

function ChangeRow({ c }: { c: Change }) {
  const moved = c.before.label !== c.after.label
  return (
    <li className="change">
      <div className="change__head">
        <h3 className="finding__title">{c.title}</h3>
        <StatusTag status={c.after.status} label={c.after.label} />
      </div>
      <p className="change__values">
        <span>{c.before.text}</span>
        <span className="change__to">에서</span>
        <b>{c.after.text}</b>
        <span className="change__unit">{c.unit}</span>
        {c.delta !== undefined && <span className="change__delta">{c.delta === 0 ? '변화 없음' : signed(c.delta, c.digits)}</span>}
      </p>
      <p className="small">
        {dateLabel(c.before.at)}에 잰 값과 {dateLabel(c.after.at)}에 잰 값.{' '}
        {moved
          ? `기준 구간이 "${c.before.label}"에서 "${c.after.label}" 구간으로 ${c.move === 'better' ? '좋아졌습니다' : c.move === 'worse' ? '나빠졌습니다' : '바뀌었습니다'}.`
          : `기준 구간은 "${c.after.label}" 그대로입니다.`}
      </p>
    </li>
  )
}

export function LogScreen() {
  const data = useData()
  const plan = prescribe(data, assessAll(data))
  const now = new Date()
  const today = dateKey(now)
  const [picked, setPicked] = useState(today)
  if (!plan) return null
  const started = startKey(data)

  if (!started) {
    return (
      <main className="screen">
        <div className="topbar">
          <span className="wordmark">운동 계획</span>
        </div>
        <PlanTabs current="/plan/log" />
        <h1 className="title">아직 시작한 계획이 없습니다</h1>
        <p className="lede">
          계획을 시작하면 날마다 한 운동을 체크할 수 있습니다. 기록이 쌓이면 주마다 얼마나 했는지, 시작할 때 잰 값에서 무엇이 얼마나 달라졌는지 여기에 모입니다.
        </p>
        <div className="btn-row">
          <button className="btn" type="button" onClick={() => store.startProgram()}>
            이 계획으로 시작하기
          </button>
          <a className="btn btn--quiet" href="#/plan">
            계획 먼저 보기
          </a>
        </div>
      </main>
    )
  }

  const day = picked < started ? started : picked > today ? today : picked
  const monday = weekStart(fromKey(day))
  const days = Array.from({ length: 7 }, (_, i) => dateKey(addDays(monday, i)))
  const canPrev = dateKey(monday) > started
  const canNext = dateKey(addDays(monday, 7)) <= today
  const move = (n: number) => {
    const target = dateKey(addDays(fromKey(day), n))
    setPicked(target < started ? started : target > today ? today : target)
  }

  const weeks = weekSummaries(data, now)
  const sum = totals(data, now)
  const changes = changesSinceStart(data, now)
  // 집에서 다시 잴 수 있는 항목과, 검진을 받아야 값이 나오는 항목을 나눈다
  const waiting = awaitingRemeasure(data)
  const soon = waiting.filter((w) => CATALOG[w.key].repeatDays <= 28)
  const checkup = waiting.filter((w) => CATALOG[w.key].repeatDays > 28)
  const nth = dayNumber(data, now)
  const scale = WHO_WEEKLY_MIN[1]

  const stop = () => {
    if (window.confirm('계획을 그만둡니다. 지금까지 체크한 운동 기록은 지우지 않습니다. 다시 시작하면 그날의 측정값이 새 기준이 됩니다.')) store.stopProgram()
  }

  return (
    <main className="screen">
      <div className="topbar">
        <span className="wordmark">운동 계획</span>
      </div>
      <PlanTabs current="/plan/log" />
      <h1 className="title">{nth}일째</h1>
      <p className="lede">
        {dateLabel(data.program!.startedAt)}에 시작했습니다. 그동안 운동한 날은 {sum.activeDays}일, 유산소 운동은 모두 {sum.aerobicMin}분입니다.
      </p>

      <section className="section">
        <h2 className="section__head">한 운동 체크하기</h2>
        <div className="strip">
          <button type="button" className="strip__nav" disabled={!canPrev} onClick={() => move(-7)} aria-label="이전 주">
            ‹
          </button>
          <ol className="strip__days">
            {days.map((key, i) => {
              const off = key < started || key > today
              const n = data.logs?.[key]?.done.length ?? 0
              return (
                <li key={key}>
                  <button type="button" disabled={off} aria-pressed={key === day} onClick={() => setPicked(key)} aria-label={`${md(key)} ${DAYS[i]}요일${n > 0 ? `, ${n}가지 함` : ''}`}>
                    <span>{DAYS[i]}</span>
                    <b>{fromKey(key).getDate()}</b>
                    <i data-on={n > 0} />
                  </button>
                </li>
              )
            })}
          </ol>
          <button type="button" className="strip__nav" disabled={!canNext} onClick={() => move(7)} aria-label="다음 주">
            ›
          </button>
        </div>
        <h3 className="finding__title" style={{ marginTop: 16 }}>
          {md(day)} {DAYS[weekdayIndex(fromKey(day))]}요일{day === today ? ' (오늘)' : ''}
        </h3>
        <DayLogEditor date={day} plan={plan} planned={plan.week[weekdayIndex(fromKey(day))].items} plannedTag={day === today ? '오늘 계획' : '이날 계획'} />
      </section>

      <section className="section">
        <h2 className="section__head">주마다 한 양</h2>
        <ul className="weeks">
          {weeks.map((w) => {
            const rest = LOG_KINDS.filter((k) => k !== 'aerobic' && w.days[k] > 0).map((k) => `${KIND_LABEL[k]} ${w.days[k]}일`)
            return (
              <li key={w.start}>
                <div className="weeks__head">
                  <b>
                    {md(w.start)}~{md(w.end)}
                    {w.current ? ' (이번 주)' : ''}
                  </b>
                  <span>유산소 {w.aerobicMin}분</span>
                </div>
                <div className="meter" role="img" aria-label={`유산소 ${w.aerobicMin}분. WHO 권장 범위는 주 ${WHO_WEEKLY_MIN[0]}~${WHO_WEEKLY_MIN[1]}분`}>
                  <span style={{ width: `${Math.min(100, (w.aerobicMin / scale) * 100)}%` }} />
                  <i style={{ left: `${(WHO_WEEKLY_MIN[0] / scale) * 100}%` }} />
                </div>
                <p className="small">{rest.length > 0 ? rest.join(', ') : w.activeDays === 0 ? '체크한 운동이 없습니다' : '유산소만 했습니다'}</p>
              </li>
            )
          })}
        </ul>
        <p className="small" style={{ marginTop: 12 }}>
          막대의 세로 눈금은 WHO가 권하는 주 {WHO_WEEKLY_MIN[0]}분(중강도 기준)이고, 막대 끝은 {WHO_WEEKLY_MIN[1]}분입니다. 이번 주 계획의 목표는 {plan.aerobic.weeklyMinutes}분입니다.
        </p>
      </section>

      <section className="section">
        <h2 className="section__head">시작한 뒤 달라진 값</h2>
        {changes.length > 0 ? (
          <ul>
            {changes.map((c) => (
              <ChangeRow key={c.key} c={c} />
            ))}
          </ul>
        ) : (
          <p style={{ marginTop: 12, maxWidth: '34em' }}>
            아직 비교할 값이 없습니다. 시작할 때 잰 항목을 다시 재면, 두 값을 나란히 놓고 차이를 보여 줍니다.
          </p>
        )}
        {soon.length > 0 && (
          <>
            <h3 className="finding__title" style={{ marginTop: 24 }}>
              다시 재면 비교할 수 있는 항목
            </h3>
            <p className="small">{nth < 28 ? `시작한 지 4주(${28 - nth + 1}일 뒤)가 되면 다시 재 보세요. 체중과 혈압은 매주 재도 좋습니다.` : '시작한 지 4주가 지났습니다. 다시 잴 때입니다.'}</p>
            <ul>
              {soon.map((w) => (
                <li key={w.key}>
                  <a className="row row--link" href={`#${CATALOG[w.key].route}`}>
                    <span className="row__title">{CATALOG[w.key].title}</span>
                    <span className="row__sub">마지막으로 잰 지 {daysSince(w.at, now)}일</span>
                    <span className="row__value">다시 재기</span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
        {checkup.length > 0 && (
          <p className="small" style={{ marginTop: 16 }}>
            {checkup.map((w) => CATALOG[w.key].title).join(', ')} 값은 혈액검사가 필요합니다. 다음 검진 결과가 나오면 <a href="#/measure">측정</a>에서 입력하세요.
          </p>
        )}
        <div className="notice" role="note">
          <strong>이 변화를 읽는 법</strong>
          <ul className="bullets">
            <li>두 번 잰 값의 차이일 뿐입니다. 운동 때문인지, 식사·수면·약 때문인지는 이 기록으로 가려낼 수 없습니다.</li>
            <li>한 번씩 잰 값의 작은 차이는 측정 오차일 수 있습니다. 같은 시간대에 같은 방법으로 다시 재서 확인하세요.</li>
          </ul>
        </div>
      </section>

      <div className="btn-row">
        <button className="btn btn--text" type="button" onClick={stop}>
          계획 그만두기
        </button>
      </div>
    </main>
  )
}
