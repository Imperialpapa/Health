import { EXERCISES, type ExerciseId } from '../lib/plan/exercises'

export interface ExerciseItem {
  id: ExerciseId
  /** 동작 이름 아래에 붙는 짧은 설명 */
  tag?: string
}

/** 동작 목록. 한 줄을 누르면 하는 방법이 펼쳐진다. */
export function ExerciseList({ title, note, items }: { title?: string; note?: string; items: ExerciseItem[] }) {
  return (
    <div style={{ marginTop: 20 }}>
      {title && <h3 className="finding__title">{title}</h3>}
      {note && <p className="small">{note}</p>}
      {items.map(({ id, tag }) => {
        const e = EXERCISES[id]
        return (
          <details className="exercise" key={id}>
            <summary>
              <span className="exercise__name">{e.name}</span>
              <span className="exercise__dose">{e.dose}</span>
              {tag && <span className="exercise__tag">{tag}</span>}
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
