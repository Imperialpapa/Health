/**
 * 검사 중에는 화면에서 2~3m 떨어져 있으므로 소리로 안내한다.
 * 지원하지 않는 브라우저에서는 조용히 넘어간다.
 */
let ctx: AudioContext | null = null

/** 사용자의 탭 안에서 한 번 불러 두면 이후 자동 재생이 막히지 않는다 */
export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance('')
      u.volume = 0
      window.speechSynthesis.speak(u)
    }
  } catch {
    // 소리 없이 진행
  }
}

export function beep(freq = 880, ms = 160): void {
  if (!ctx) return
  try {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.25, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + ms / 1000)
  } catch {
    // 무시
  }
}

export function say(text: string): void {
  if (!('speechSynthesis' in window)) return
  try {
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'ko-KR'
    u.rate = 1.1
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(u)
  } catch {
    // 무시
  }
}
