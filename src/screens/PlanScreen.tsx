import { assessAll } from '../lib/assess'
import { EXERCISES } from '../lib/plan/exercises'
import { prescribe, type Block } from '../lib/plan/prescribe'
import { sourcesOf } from '../lib/sources'
import { useData } from '../lib/store'

function ExerciseList({ block }: { block: Block }) {
  return (
    <div style={{ marginTop: 20 }}>
      <h3 className="finding__title">{block.title}</h3>
      <p className="small">
        {block.why}
        {block.dose && <>. {block.dose}</>}
      </p>
      {block.exerciseIds.map((id) => {
        const e = EXERCISES[id]
        return (
          <details className="exercise" key={id}>
            <summary>
              <span className="exercise__name">{e.name}</span>
              <span className="exercise__dose">{e.dose}</span>
            </summary>
            <div className="exercise__body">
              <p className="small">쓰는 부위: {e.target}</p>
              <ol className="steps">
                {e.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <p>
                <b>주의 </b>
                {e.watch}
              </p>
              {e.easier && (
                <p>
                  <b>더 쉽게 </b>
                  {e.easier}
                </p>
              )}
              {e.harder && (
                <p>
                  <b>더 어렵게 </b>
                  {e.harder}
                </p>
              )}
            </div>
          </details>
        )
      })}
    </div>
  )
}

export function PlanScreen() {
  const data = useData()
  const findings = assessAll(data)
  const plan = prescribe(data, findings)
  if (!plan) return null
  const today = (new Date().getDay() + 6) % 7 // 월요일을 0으로
  const a = plan.aerobic

  return (
    <main className="screen">
      <div className="topbar">
        <span className="wordmark">운동 계획</span>
      </div>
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
              <span>{d.items.join(', ')}</span>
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
        </dl>
        {plan.strength.blocks.map((b) => (
          <ExerciseList key={b.title} block={b} />
        ))}
      </section>

      {plan.balance && (
        <section className="section">
          <h2 className="section__head">균형 운동</h2>
          <ExerciseList block={plan.balance} />
        </section>
      )}

      <section className="section">
        <h2 className="section__head">스트레칭</h2>
        <ExerciseList block={plan.flexibility} />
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
