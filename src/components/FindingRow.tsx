import { GRADE_LABEL, METHOD_LABEL, dateLabel } from '../lib/labels'
import { sourcesOf } from '../lib/sources'
import type { Finding } from '../lib/types'
import { RulerBar } from './RulerBar'

export function StatusTag({ status, label }: { status: Finding['status']; label: string }) {
  return <span className={`status status--${status}`}>{label}</span>
}

/** 측정 결과 하나. compact는 홈 화면용 요약. */
export function FindingRow({ finding: f, compact = false }: { finding: Finding; compact?: boolean }) {
  return (
    <li className={compact ? 'finding finding--compact' : 'finding'}>
      <div className="finding__head">
        <h3 className="finding__title">{f.title}</h3>
        <StatusTag status={f.status} label={f.label} />
      </div>
      <div className="reading">
        {f.valueText}
        {f.unit && <span className="reading__unit">{f.unit}</span>}
      </div>
      {f.rulers.map((r) => (
        <RulerBar key={r.caption ?? 'main'} ruler={r} legend={!compact} />
      ))}
      {!compact && (
        <>
          <p className="finding__note">{f.note}</p>
          {f.seeDoctor && (
            <div className="notice notice--risk" role="note">
              <strong>진료 상담 권고</strong>
              {f.seeDoctor}
            </div>
          )}
          <dl className="finding__meta">
            <div>
              <dt>측정 </dt>
              <dd>
                {METHOD_LABEL[f.method]}, {dateLabel(f.at)}
              </dd>
            </div>
            <div>
              <dt>기준 </dt>
              <dd>
                {sourcesOf(f.sourceIds).map((s, i) => (
                  <span key={s.id}>
                    {i > 0 && ', '}
                    <a href={`#/sources/${s.id}`}>{s.short}</a>
                  </span>
                ))}
              </dd>
            </div>
            <div>
              <dt>신뢰도 {f.grade} </dt>
              <dd>{GRADE_LABEL[f.grade]}</dd>
            </div>
          </dl>
        </>
      )}
    </li>
  )
}
