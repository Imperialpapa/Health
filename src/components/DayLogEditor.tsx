import type { DayItem, Plan } from '../lib/plan/prescribe'
import { store, useData } from '../lib/store'
import { LOG_KINDS } from '../lib/track'
import type { DayLog, LogKind } from '../lib/types'

const MAX_MIN = 300

/**
 * 하루치 운동 체크. 그날 계획에 있던 것을 먼저 보여 주고, 계획에 없던 것도 했다면 체크할 수 있다.
 * 유산소는 실제로 한 시간(분)을 함께 적는다.
 */
export function DayLogEditor({ date, plan, planned, plannedTag }: { date: string; plan: Plan; planned: DayItem[]; plannedTag: string }) {
  const log: DayLog = useData().logs?.[date] ?? { done: [] }

  const generic: Record<LogKind, string> = {
    aerobic: '유산소 운동',
    strength: '근력운동',
    focus: `고른 부위(${plan.focus.map((f) => f.label).join(', ')})`,
    balance: '균형 연습',
    stretch: '스트레칭',
  }
  const available = LOG_KINDS.filter((k) => (k === 'focus' ? plan.focus.length > 0 : k === 'balance' ? plan.balance !== undefined : true))
  const plannedKinds = planned.map((i) => i.kind).filter((k): k is LogKind => k !== 'rest')
  const kinds = [...plannedKinds.filter((k) => available.includes(k)), ...available.filter((k) => !plannedKinds.includes(k))]
  const labelOf = (k: LogKind): string => planned.find((i) => i.kind === k)?.label ?? generic[k]

  const toggle = (k: LogKind) => {
    const on = !log.done.includes(k)
    const done = LOG_KINDS.filter((x) => (x === k ? on : log.done.includes(x)))
    const aerobicMin = done.includes('aerobic') ? (log.aerobicMin ?? plan.aerobic.sessionMin[0]) : undefined
    store.setLog(date, { done, aerobicMin })
  }
  const setMinutes = (n: number) => {
    if (!Number.isFinite(n)) return
    store.setLog(date, { done: log.done, aerobicMin: Math.min(MAX_MIN, Math.max(1, Math.round(n))) })
  }

  return (
    <ul className="ticks">
      {kinds.map((k) => {
        const on = log.done.includes(k)
        return (
          <li className="tick" key={k}>
            <label>
              <input type="checkbox" checked={on} onChange={() => toggle(k)} />
              <span className="tick__label">{labelOf(k)}</span>
              {plannedKinds.includes(k) && <span className="tick__tag">{plannedTag}</span>}
            </label>
            {k === 'aerobic' && on && (
              <div className="tick__minutes">
                <span id={`min-${date}`}>실제로 한 시간</span>
                <button type="button" aria-label="5분 줄이기" onClick={() => setMinutes((log.aerobicMin ?? 0) - 5)}>
                  −
                </button>
                <input
                  inputMode="numeric"
                  aria-labelledby={`min-${date}`}
                  key={log.aerobicMin}
                  defaultValue={log.aerobicMin ?? ''}
                  onBlur={(e) => {
                    const n = Number(e.target.value.replace(/\D/g, ''))
                    if (n > 0) setMinutes(n)
                    else e.target.value = String(log.aerobicMin ?? '')
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                />
                <span>분</span>
                <button type="button" aria-label="5분 늘리기" onClick={() => setMinutes((log.aerobicMin ?? 0) + 5)}>
                  +
                </button>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
