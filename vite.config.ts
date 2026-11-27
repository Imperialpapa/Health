import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// 카메라는 https 또는 localhost 에서만 켜진다. 같은 와이파이의 휴대폰으로 시험할 때는
// `npm run dev:phone` 으로 자체 서명 인증서를 붙인 https 서버를 띄운다.
// 빌드 결과는 상대 경로를 쓰므로 GitHub Pages 의 /저장소이름/ 아래든 도메인 루트든 그대로 동작한다.
export default defineConfig(({ mode, command }) => ({
  base: command === 'build' ? './' : '/',
  plugins: [react(), ...(mode === 'phone' ? [basicSsl()] : [])],
  server: { host: true },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}))
