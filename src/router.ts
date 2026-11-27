import { useSyncExternalStore } from 'react'

const subscribe = (l: () => void): (() => void) => {
  window.addEventListener('hashchange', l)
  return () => window.removeEventListener('hashchange', l)
}
const read = (): string => window.location.hash.replace(/^#/, '') || '/'

/** 주소의 # 뒤를 경로로 쓴다. 정적 호스팅 어디에 올려도 새로고침이 깨지지 않는다. */
export const useRoute = (): string => useSyncExternalStore(subscribe, read)

export const go = (to: string): void => {
  window.location.hash = to
}

export const goBack = (fallback = '/'): void => {
  if (window.history.length > 1) window.history.back()
  else go(fallback)
}
