import { useState } from 'react'
import { latest } from '../lib/assess'
import { FORMS, type FormDef, type FormKey } from '../lib/catalog'
import { store, useData } from '../lib/store'
import type { MetricKey } from '../lib/types'
import { go, goBack } from '../router'

export function InputForm({ formKey }: { formKey: FormKey }) {
  const def = FORMS[formKey] as unknown as FormDef<MetricKey>
  const data = useData()
  const prev = latest(data, def.key)
  const [raw, setRaw] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const nums: Record<string, number | undefined> = {}
    const errs: Record<string, string> = {}
    for (const f of def.fields) {
      const text = (raw[f.name] ?? '').trim()
      if (text === '') {
        if (!f.optional) errs[f.name] = '값을 적어 주세요.'
        continue
      }
      const n = Number(text)
      if (!Number.isFinite(n)) errs[f.name] = '숫자만 적어 주세요.'
      else if (n < f.min || n > f.max) errs[f.name] = `${f.min}~${f.max}${f.unit} 사이의 값이어야 합니다. 단위와 자릿수를 확인하세요.`
      else nums[f.name] = n
    }
    setErrors(errs)
    if (Object.keys(errs).length > 0) return setFormError(null)
    const problem = def.check?.(nums) ?? null
    setFormError(problem)
    if (problem) return
    store.add(def.key, def.toValue(nums), 'input')
    go('/report')
  }

  return (
    <main className="screen screen--bare">
      <button className="back" style={{ paddingLeft: 0 }} onClick={() => goBack('/measure')}>
        이전
      </button>
      <h1 className="title">{def.title}</h1>
      <p className="lede">{def.lede}</p>

      <section className="section">
        <h2 className="section__head">재는 방법</h2>
        <ol className="steps">
          {def.howto.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ol>
      </section>

      <form onSubmit={submit} noValidate>
        {def.fields.map((f) => (
          <label className="field" key={f.name}>
            <span className="field__label">
              {f.label}
              {f.optional && <span className="small"> (선택)</span>}
            </span>
            {f.hint && <span className="field__hint">{f.hint}</span>}
            <span className="field__box">
              <input
                inputMode={f.step && f.step < 1 ? 'decimal' : 'numeric'}
                value={raw[f.name] ?? ''}
                onChange={(e) => setRaw({ ...raw, [f.name]: e.target.value })}
                aria-invalid={errors[f.name] !== undefined}
              />
              <span className="field__unit">{f.unit}</span>
            </span>
            {errors[f.name] && (
              <span className="field__error" role="alert">
                {errors[f.name]}
              </span>
            )}
          </label>
        ))}
        {formError && (
          <p className="field__error" role="alert">
            {formError}
          </p>
        )}
        <div className="btn-row">
          <button className="btn" type="submit">
            기록하고 결과 보기
          </button>
        </div>
        {prev && <p className="small" style={{ marginTop: 12 }}>새로 적은 값이 최신 기록이 되고, 이전 기록은 지난 기록에 남습니다.</p>}
      </form>
    </main>
  )
}
