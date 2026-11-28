import { DayLogEditor } from '../components/DayLogEditor'
import { ExerciseList } from '../components/ExerciseList'
import { PlanTabs } from '../components/PlanTabs'
import { assessAll } from '../lib/assess'
import { prescribe, type Block, type DayPlan } from '../lib/plan/prescribe'
import { sourcesOf } from '../lib/sources'
import { store, useData } from '../lib/store'
import { addDays, dateKey, dayNumber, startKey, weekStart, weekdayIndex } from '../lib/track'
import type { DayLog, LogKind } from '../lib/types'

const blockItems = (b: Block) => b.exerciseIds.map((id) => ({ id }))
const blockNote = (b: Block) => (b.dose ? `${b.why}. ${b.dose}` : b.why)

/** 그날 계획한 것을 다 했는지, 일부만 했는지 */
function dayMark(day: DayPlan, log: DayLog | undefined): string {
  if (!log || log.done.length === 0) return ''
  const planned = day.items.map((i) => i.kind).filter((k): k is LogKind => k !== 'rest')
  return planned.length === 0 || planned.every((k) => log.done.includes(k)) ? '함' : '일부 함'
}

export function PlanScreen() {
  const data = useData()
  const findings = assessAll(data)
  const plan = prescribe(data, findings)
  if (!plan) return null
  const now = new Date()
  const today = weekdayIndex(now)
  const monday = weekStart(now)
  const started = startKey(data)
  const a = plan.aerobic
  const restDay = plan.week[today].items.every((i) => i.kind === 'rest')

  return (
    <main className="screen">
      <div className="topbar">
        <span className="wordmark">운동 계획</span>
      </div>
      <PlanTabs current="/plan" />
      <p className="lede">
        {findings.length === 0
          ? '아직 잰 것이 없어서 누구나 시작할 수 있는 기본 계획을 보여 줍니다. 측정할수록 내 수준에 맞게 바뀝니다.'
          : '측정 결과에 맞춘 이번 주 계획입니다. 4주 뒤 다시 재면 결과에 따라 단계가 바뀝니다.'}
      </p>

      {plan.doctorFirst.length > 0 && (
        <div className="notice notice--risk" role="note">
          <strong>강도를 올리기 전에 진료 상담을 권합니다</strong>
          <ul className="bullets">
            {plan.doctorFirst.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p style={{ marginTop: 8 }}>아래 계획은 가벼운 강도로 제한해 두었습니다.</p>
        </div>
      )}

      {started ? (
        <section className="section">
          <h2 className="section__head section__head--split">
            오늘 한 운동
            <span>{dayNumber(data, now)}일째</span>
          </h2>
          {restDay && <p className="small" style={{ marginTop: 12 }}>오늘은 쉬는 날입니다. 운동을 했다면 체크해 두세요.</p>}
          <DayLogEditor date={dateKey(now)} plan={plan} planned={plan.week[today].items} plannedTag="오늘 계획" />
          <p className="small" style={{ marginTop: 12 }}>
            <a href="#/plan/log">지난 날 고치기, 쌓인 기록과 변화 보기</a>
          </p>
        </section>
      ) : (
        <section className="section">
          <h2 className="section__head">이 계획대로 해 보기</h2>
          <p style={{ marginTop: 12, maxWidth: '34em' }}>
            시작하면 날마다 한 운동을 체크할 수 있습니다. 기록이 쌓이면 시작할 때 잰 값과 다시 잰 값을 나란히 놓고 무엇이 얼마나 달라졌는지 보여 줍니다.
          </p>
          <div className="btn-row">
            <button className="btn" type="button" onClick={() => store.startProgram()}>
              이 계획으로 시작하기
            </button>
          </div>
        </section>
      )}

      {plan.reasons.length > 0 && (
        <section className="section">
          <h2 className="section__head">측정 결과가 계획에 반영된 방식</h2>
          <ul className="because">
            {plan.reasons.map((r) => (
              <li key={r.from}>
                <span>{r.from}</span>
                {r.to}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section">
        <h2 className="section__head">이번 주 일정</h2>
        <ul className="week">
          {plan.week.map((d, i) => (
            <li key={d.day} data-today={i === today}>
              <b>{d.day}</b>
              <span>{d.items.map((x) => x.label).join(', ')}</span>
              <em>{started ? dayMark(d, data.logs?.[dateKey(addDays(monday, i))]) : ''}</em>
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2 className="section__head">유산소 운동</h2>
        <h3 className="finding__title" style={{ marginTop: 16 }}>
          {a.headline}
        </h3>
        <dl className="kv">
          <dt>빈도</dt>
          <dd>{a.frequency}</dd>
          <dt>시간</dt>
          <dd>
            {a.duration}, 이번 주 합계 {a.weeklyMinutes}분
          </dd>
          <dt>강도</dt>
          <dd>{a.intensity}</dd>
          {a.hrZone && (
            <>
              <dt>목표 심박수</dt>
              <dd>
                분당 {a.hrZone.lo}~{a.hrZone.hi}회
                <span className="small" style={{ display: 'block' }}>
                  {a.hrZone.basis}. 추정식의 오차는 ±10회 안팎이므로 숨찬 정도와 함께 봅니다.
                </span>
              </dd>
            </>
          )}
          <dt>종목</dt>
          <dd>{a.examples}</dd>
          <dt>늘리는 법</dt>
          <dd>{a.progression}</dd>
        </dl>
        {a.hrNote && <p className="notice notice--caution">{a.hrNote}</p>}
        {a.extra.length > 0 && (
          <ul className="bullets" style={{ marginTop: 12 }}>
            {a.extra.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="section">
        <h2 className="section__head">근력운동</h2>
        <dl className="kv">
          <dt>빈도</dt>
          <dd>{plan.strength.frequency}</dd>
          <dt>강도</dt>
          <dd>{plan.strength.rule}</dd>
          <dt>휴식</dt>
          <dd>{plan.strength.rest}</dd>
        </dl>
        {plan.strength.blocks.map((b) => (
          <ExerciseList key={b.title} title={b.title} note={blockNote(b)} items={blockItems(b)} />
        ))}
        <a className="row row--link" href="#/plan/focus">
          <span className="row__title">{plan.focus.length > 0 ? `고른 부위: ${plan.focus.map((f) => f.label).join(', ')}` : '더 단련하고 싶은 부위가 있나요'}</span>
          <span className="row__sub">{plan.focus.length > 0 ? '위의 기본 동작을 마친 뒤 이어서 합니다' : '어깨, 배, 허벅지처럼 원하는 부위의 동작을 더할 수 있습니다'}</span>
          <span className="row__value">{plan.focus.length > 0 ? '동작 보기' : '고르기'}</span>
        </a>
      </section>

      {plan.balance && (
        <section className="section">
          <h2 className="section__head">균형 운동</h2>
          <ExerciseList title={plan.balance.title} note={blockNote(plan.balance)} items={blockItems(plan.balance)} />
        </section>
      )}

      <section className="section">
        <h2 className="section__head">스트레칭</h2>
        <ExerciseList title={plan.flexibility.title} note={blockNote(plan.flexibility)} items={blockItems(plan.flexibility)} />
      </section>

      <section className="section">
        <h2 className="section__head">지킬 것</h2>
        <ul className="bullets" style={{ marginTop: 12 }}>
          {plan.cautions.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </section>

      {plan.missing.length > 0 && (
        <section className="section">
          <h2 className="section__head">더 재면 계획이 정확해집니다</h2>
          <ul className="bullets" style={{ marginTop: 12 }}>
            {plan.missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <div className="btn-row">
            <a className="btn btn--quiet" href="#/measure">
              측정하러 가기
            </a>
          </div>
        </section>
      )}

      <section className="section">
        <h2 className="section__head">이 계획의 근거</h2>
        <p className="small" style={{ marginTop: 12 }}>
          {sourcesOf(plan.sourceIds).map((s, i) => (
            <span key={s.id}>
              {i > 0 && ', '}
              <a href={`#/sources/${s.id}`}>{s.short}</a>
            </span>
          ))}
        </p>
      </section>
    </main>
  )
}
