import { useEffect } from 'react'
import { FORMS, METRIC_KEYS, type FormKey } from './lib/catalog'
import { useData } from './lib/store'
import type { TestKind } from './lib/tests'
import type { MetricKey } from './lib/types'
import { useRoute } from './router'
import { CameraTest } from './screens/CameraTest'
import { FocusScreen } from './screens/FocusScreen'
import { Home } from './screens/Home'
import { InputForm } from './screens/InputForm'
import { LogScreen } from './screens/LogScreen'
import { History, Measure } from './screens/Measure'
import { Onboarding } from './screens/Onboarding'
import { PlanScreen } from './screens/PlanScreen'
import { Pulse } from './screens/Pulse'
import { Report, Sources } from './screens/Report'
import { Settings } from './screens/Settings'

const TABS = [
  { to: '/', label: '홈' },
  { to: '/measure', label: '측정' },
  { to: '/report', label: '결과' },
  { to: '/plan', label: '운동' },
]

const TEST_KINDS: TestKind[] = ['sts', 'balance', 'pushup']

function screenFor(route: string): { node: React.ReactNode; tab: boolean } {
  const [, a, b] = route.split('/')
  if (a === 'measure') return { node: <Measure />, tab: true }
  if (a === 'report') return { node: <Report />, tab: true }
  if (a === 'plan') return { node: b === 'focus' ? <FocusScreen /> : b === 'log' ? <LogScreen /> : <PlanScreen />, tab: true }
  if (a === 'settings') return { node: <Settings />, tab: false }
  if (a === 'sources') return { node: <Sources focus={b} />, tab: false }
  if (a === 'pulse') return { node: <Pulse />, tab: false }
  if (a === 'input' && b in FORMS) return { node: <InputForm key={b} formKey={b as FormKey} />, tab: false }
  if (a === 'test' && TEST_KINDS.includes(b as TestKind)) return { node: <CameraTest key={b} kind={b as TestKind} />, tab: false }
  if (a === 'history' && METRIC_KEYS.includes(b as MetricKey)) return { node: <History metric={b as MetricKey} />, tab: false }
  return { node: <Home />, tab: true }
}

export function App() {
  const data = useData()
  const route = useRoute()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route])

  if (!data.profile || !data.screening) {
    return (
      <div className="app">
        <Onboarding />
      </div>
    )
  }

  const { node, tab } = screenFor(route)
  // 탭 안쪽 화면(#/plan/focus 등)에서도 그 탭이 켜져 있게 첫 구간만 본다
  const top = `/${route.split('/')[1] ?? ''}`
  const current = TABS.some((t) => t.to === top) ? top : '/'
  return (
    <div className="app">
      {node}
      {tab && (
        <nav className="nav" aria-label="주 메뉴">
          {TABS.map((t) => (
            <a key={t.to} href={`#${t.to}`} aria-current={t.to === current ? 'page' : undefined}>
              {t.label}
            </a>
          ))}
        </nav>
      )}
    </div>
  )
}
