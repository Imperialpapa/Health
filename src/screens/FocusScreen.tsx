import { ExerciseList } from '../components/ExerciseList'
import { PlanTabs } from '../components/PlanTabs'
import { ageOf, assessAll } from '../lib/assess'
import { AREAS, FOCUS, FOCUS_SOURCE_IDS, STRENGTH_DOSE, stretchDose } from '../lib/plan/focus'
import { prescribe, type FocusItem } from '../lib/plan/prescribe'
import { sourcesOf } from '../lib/sources'
import { store, useData } from '../lib/store'
import type { BodyArea } from '../lib/types'

const STEP = ['', '1단계(기초)', '2단계(표준)', '3단계(심화)']
const tagged = (items: FocusItem[]) => items.map((x) => ({ id: x.id, tag: x.inPlan ? '이번 주 계획에 이미 있는 동작' : undefined }))

export function FocusScreen() {
  const data = useData()
  const plan = prescribe(data, assessAll(data))
  if (!plan || !data.profile) return null
  const chosen = data.focus ?? []
  const age = ageOf(data.profile, new Date())
  const strengthDays = plan.week.filter((d) => d.items.some((i) => i.kind === 'strength')).map((d) => d.day)

  const toggle = (area: BodyArea) => store.setFocus(chosen.includes(area) ? chosen.filter((a) => a !== area) : [...chosen, area])

  return (
    <main className="screen">
      <div className="topbar">
        <span className="wordmark">운동 계획</span>
      </div>
      <PlanTabs current="/plan/focus" />
      <p className="lede">더 단련하고 싶은 부위를 고르세요. 체력검사 결과에 맞는 단계의 동작을 보여 주고, 이번 주 근력운동 날에 더합니다.</p>

      <div className="areas" role="group" aria-label="부위 고르기">
        {AREAS.map((area) => (
          <button key={area} type="button" aria-pressed={chosen.includes(area)} onClick={() => toggle(area)}>
            {FOCUS[area].label}
          </button>
        ))}
      </div>

      {plan.focus.length === 0 && (
        <p className="notice" role="note">
          부위를 누르면 여기에 동작이 나옵니다. 여러 곳을 골라도 됩니다.
        </p>
      )}
      {plan.focus.length >= 4 && (
        <p className="notice" role="note">
          {plan.focus.length}곳을 골랐습니다. 고른 만큼 근력운동 시간이 길어집니다.
        </p>
      )}
      {plan.focus.length > 0 && plan.doctorFirst.length > 0 && (
        <div className="notice notice--risk" role="note">
          <strong>진료 상담 전에는 가벼운 단계만 보여 줍니다</strong>
          <a href="#/plan">운동 계획</a>에 적힌 이유로, 3단계 동작은 상담 뒤로 미뤄 두었습니다.
        </div>
      )}

      {plan.focus.map((f) => (
        <section className="section" key={f.area}>
          <h2 className="section__head section__head--split">
            {f.label}
            <span>{STEP[f.tier]}</span>
          </h2>
          <p className="small" style={{ marginTop: 12 }}>
            쓰는 근육: {f.muscles}. {f.why}
          </p>
          {f.tests.length > 0 && (
            <p className="small">
              {f.tests.map((t, i) => (
                <span key={t.route}>
                  {i > 0 && ', '}
                  <a href={`#${t.route}`}>{t.label}</a>
                </span>
              ))}
              를 하면 내 수준에 맞는 단계로 바뀝니다.
            </p>
          )}
          <ExerciseList items={tagged(f.exercises)} />
          <ExerciseList title="운동 뒤 늘리기" items={tagged(f.stretches)} />
        </section>
      ))}

      {plan.focus.length > 0 && (
        <>
          <section className="section">
            <h2 className="section__head">언제, 얼마나</h2>
            <dl className="kv">
              <dt>언제</dt>
              <dd>
                근력운동 하는 날({strengthDays.join('·')})에 기본 동작을 마친 뒤 이어서 합니다. 이미 계획에 있는 동작은 한 번만 하면 됩니다.
              </dd>
              <dt>빈도</dt>
              <dd>{STRENGTH_DOSE.frequency}</dd>
              <dt>횟수</dt>
              <dd>{STRENGTH_DOSE.reps}</dd>
              <dt>세트</dt>
              <dd>{STRENGTH_DOSE.sets}</dd>
              <dt>휴식</dt>
              <dd>{STRENGTH_DOSE.rest}</dd>
              <dt>강도</dt>
              <dd>{plan.strength.rule}</dd>
              <dt>늘리기</dt>
              <dd>{stretchDose(age)}</dd>
            </dl>
          </section>

          <section className="section">
            <h2 className="section__head">알아 둘 것</h2>
            <ul className="bullets" style={{ marginTop: 12 }}>
              <li>
                한 부위를 운동하면 그 부위의 근육은 강해지지만, 그 부위의 지방만 골라서 빠지지는 않습니다. 대조연구 13개(1,158명)를 합친 분석에서 운동시킨 부위와 그렇지
                않은 부위의 지방 변화는 차이가 없었습니다. 뱃살이나 허벅지 둘레가 목표라면 <a href="#/plan">유산소 운동 계획</a>을 함께 따르세요.
              </li>
              <li>고른 부위만 하지 말고 기본 근력운동에 더하세요. WHO는 주요 근육을 모두 쓰는 근력운동을 주 2일 이상 권합니다.</li>
              {plan.cautions.map((c) => (
                <li key={c}>{c}</li>
              ))}
              <li>아픈 부위를 낫게 하려는 운동이 아닙니다. 통증이나 저림이 있는 부위는 진료를 먼저 받으세요.</li>
            </ul>
          </section>

          <section className="section">
            <h2 className="section__head">근거</h2>
            <p className="small" style={{ marginTop: 12 }}>
              {sourcesOf(FOCUS_SOURCE_IDS).map((s, i) => (
                <span key={s.id}>
                  {i > 0 && ', '}
                  <a href={`#/sources/${s.id}`}>{s.short}</a>
                </span>
              ))}
            </p>
            <p className="small">
              횟수·세트·빈도는 위 권고를 따랐습니다. 어느 부위에 어떤 동작을 고를지와 단계를 나누는 방식은 이 앱이 정한 것입니다.
            </p>
          </section>
        </>
      )}
    </main>
  )
}
