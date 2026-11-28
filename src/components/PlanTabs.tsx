const TABS = [
  { to: '/plan', label: '이번 주 계획' },
  { to: '/plan/focus', label: '부위별 운동' },
  { to: '/plan/log', label: '기록과 변화' },
]

/** 운동 탭 안의 세 화면을 오가는 메뉴 */
export function PlanTabs({ current }: { current: string }) {
  return (
    <nav className="seg" aria-label="운동 메뉴">
      {TABS.map((t) => (
        <a key={t.to} href={`#${t.to}`} aria-current={t.to === current ? 'page' : undefined}>
          {t.label}
        </a>
      ))}
    </nav>
  )
}
