import { useState } from 'react'
import { questionsFor } from '../lib/screening'
import { store, useData } from '../lib/store'
import type { Sex } from '../lib/types'
import { go } from '../router'

const thisYear = new Date().getFullYear()

export function ProfileForm({ onDone, submitLabel }: { onDone: () => void; submitLabel: string }) {
  const { profile } = useData()
  const [sex, setSex] = useState<Sex | null>(profile?.sex ?? null)
  const [birthYear, setBirthYear] = useState(profile ? String(profile.birthYear) : '')
  const [height, setHeight] = useState(profile ? String(profile.heightCm) : '')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const y = Number(birthYear)
    const h = Number(height)
    if (!sex) return setError('성별을 골라 주세요. 기준표가 성별에 따라 다릅니다.')
    if (!Number.isInteger(y) || y < thisYear - 100 || y > thisYear - 18) return setError(`태어난 해를 ${thisYear - 100}~${thisYear - 18} 사이로 적어 주세요. 이 앱의 기준은 성인용입니다.`)
    if (!(h >= 120 && h <= 220)) return setError('키를 120~220cm 사이로 적어 주세요.')
    store.setProfile({ sex, birthYear: y, heightCm: h })
    onDone()
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="field">
        <span className="field__label" id="sex-label">
          성별
        </span>
        <div className="choice" role="group" aria-labelledby="sex-label">
          <button type="button" aria-pressed={sex === 'male'} onClick={() => setSex('male')}>
            남성
          </button>
          <button type="button" aria-pressed={sex === 'female'} onClick={() => setSex('female')}>
            여성
          </button>
        </div>
      </div>
      <label className="field">
        <span className="field__label">태어난 해</span>
        <span className="field__box">
          <input inputMode="numeric" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} placeholder="1985" autoComplete="bday-year" />
          <span className="field__unit">년</span>
        </span>
      </label>
      <label className="field">
        <span className="field__label">키</span>
        <span className="field__box">
          <input inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="170" />
          <span className="field__unit">cm</span>
        </span>
      </label>
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
      <div className="btn-row">
        <button className="btn" type="submit">
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

export function ScreeningForm({ onDone, submitLabel }: { onDone: () => void; submitLabel: string }) {
  const { screening, profile } = useData()
  const [answers, setAnswers] = useState<Record<string, boolean | undefined>>(screening?.answers ?? {})
  const [error, setError] = useState(false)
  // 성별과 나이에 해당하는 문항만 묻는다 (예: 임신 여부는 55세 미만 여성에게만)
  const questions = profile ? questionsFor(profile) : []
  const complete = questions.every((q) => answers[q.id] !== undefined)

  const submit = () => {
    if (!complete) return setError(true)
    // 묻지 않은 문항의 예전 답은 함께 지운다
    store.setScreening(Object.fromEntries(questions.map((q) => [q.id, answers[q.id] === true])))
    onDone()
  }

  return (
    <>
      <ul>
        {questions.map((q) => (
          <li className="check" key={q.id}>
            <span id={`q-${q.id}`}>{q.text}</span>
            <div className="choice" role="group" aria-labelledby={`q-${q.id}`}>
              <button type="button" aria-pressed={answers[q.id] === true} onClick={() => setAnswers({ ...answers, [q.id]: true })}>
                예
              </button>
              <button type="button" aria-pressed={answers[q.id] === false} onClick={() => setAnswers({ ...answers, [q.id]: false })}>
                아니오
              </button>
            </div>
          </li>
        ))}
      </ul>
      {error && !complete && (
        <p className="field__error" role="alert">
          아직 답하지 않은 문항이 있습니다.
        </p>
      )}
      <div className="btn-row">
        <button className="btn" type="button" onClick={submit}>
          {submitLabel}
        </button>
      </div>
    </>
  )
}

export function Onboarding() {
  const { profile } = useData()
  const [step, setStep] = useState<'intro' | 'profile' | 'screening'>(profile ? 'screening' : 'intro')

  if (step === 'intro') {
    return (
      <main className="screen screen--bare">
        <div className="topbar">
          <span className="wordmark">재봄</span>
        </div>
        <h1 className="title">재어 본 것만 말하는 건강 점검</h1>
        <p className="lede">
          줄자, 체중계, 혈압계, 검진 결과지, 그리고 카메라로 센 체력검사 횟수. 이 앱은 이렇게 실제로 잰 숫자만 받아서 학회 진료지침과 연구
          참고치에 대어 봅니다.
        </p>
        <section className="section">
          <h2 className="section__head">먼저 알아 둘 것</h2>
          <ul className="bullets" style={{ marginTop: 12 }}>
            <li>병을 진단하지 않습니다. 기준에서 벗어난 값을 찾아 알려 주고, 필요하면 진료를 권합니다.</li>
            <li>모든 결과에 어떤 기준과 비교했는지, 값을 어떻게 얻었는지를 함께 적습니다.</li>
            <li>기록과 카메라 영상은 이 기기 밖으로 나가지 않습니다. 영상은 저장하지 않고 횟수만 남깁니다.</li>
          </ul>
        </section>
        <div className="btn-row">
          <button className="btn" onClick={() => setStep('profile')}>
            시작하기
          </button>
        </div>
      </main>
    )
  }

  if (step === 'profile') {
    return (
      <main className="screen screen--bare">
        <button className="back" style={{ paddingLeft: 0 }} onClick={() => setStep('intro')}>
          이전
        </button>
        <h1 className="title">기준표를 고르는 데 필요한 세 가지</h1>
        <p className="lede">체력과 체격의 기준은 나이, 성별, 키에 따라 달라집니다.</p>
        <ProfileForm submitLabel="다음" onDone={() => setStep('screening')} />
      </main>
    )
  }

  return (
    <main className="screen screen--bare">
      <button className="back" style={{ paddingLeft: 0 }} onClick={() => setStep('profile')}>
        이전
      </button>
      <h1 className="title">운동 전 확인</h1>
      <p className="lede">해당하는 항목이 있으면 체력검사와 운동 계획을 가벼운 강도로 제한하고, 진료 상담을 먼저 권합니다.</p>
      <ScreeningForm submitLabel="점검 시작" onDone={() => go('/')} />
    </main>
  )
}
