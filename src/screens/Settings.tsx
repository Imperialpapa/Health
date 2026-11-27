import { useState } from 'react'
import { store } from '../lib/store'
import { go, goBack } from '../router'
import { ProfileForm, ScreeningForm } from './Onboarding'

export function Settings() {
  const [saved, setSaved] = useState<string | null>(null)

  const download = () => {
    const blob = new Blob([store.exportJson()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `jaebom-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const wipe = () => {
    if (!window.confirm('이 기기에 저장된 모든 기록과 설정을 지웁니다. 되돌릴 수 없습니다.')) return
    store.reset()
    go('/')
  }

  return (
    <main className="screen screen--bare">
      <button className="back" style={{ paddingLeft: 0 }} onClick={() => goBack('/')}>
        이전
      </button>
      <h1 className="title">설정</h1>

      <section className="section">
        <h2 className="section__head">기본 정보</h2>
        <ProfileForm submitLabel="기본 정보 저장" onDone={() => setSaved('기본 정보를 저장했습니다.')} />
      </section>

      <section className="section">
        <h2 className="section__head">운동 전 확인</h2>
        <ScreeningForm submitLabel="운동 전 확인 저장" onDone={() => setSaved('운동 전 확인을 저장했습니다.')} />
      </section>

      {saved && (
        <p className="notice" role="status">
          {saved}
        </p>
      )}

      <section className="section">
        <h2 className="section__head">내 기록</h2>
        <p className="small" style={{ marginTop: 12 }}>
          기록은 이 기기의 브라우저에만 저장됩니다. 브라우저 데이터를 지우거나 기기를 바꾸면 사라지므로, 남겨 두려면 파일로 내려받으세요.
        </p>
        <div className="btn-row">
          <button className="btn btn--quiet" onClick={download}>
            기록을 파일로 내려받기
          </button>
          <button className="btn btn--text" onClick={wipe}>
            모든 기록 지우기
          </button>
        </div>
      </section>
    </main>
  )
}
