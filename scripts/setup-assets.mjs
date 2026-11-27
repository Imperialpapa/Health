// 자세 인식에 필요한 파일을 public/ 아래에 준비한다.
// - MediaPipe WASM 런타임: node_modules에서 복사
// - 자세 인식 모델: 없을 때만 한 번 내려받음
// 이렇게 해 두면 앱 실행 중에는 외부 서버로 나가는 요청이 없다.
import { copyFile, mkdir, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const wasmSrc = resolve(root, 'node_modules/@mediapipe/tasks-vision/wasm')
const wasmDst = resolve(root, 'public/mediapipe/wasm')
const modelDst = resolve(root, 'public/models/pose_landmarker_full.task')
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task'

const exists = async (p) => {
  try {
    return (await stat(p)).size > 0
  } catch {
    return false
  }
}

// 앱이 실제로 불러오는 두 파일만 복사한다 (ES 모듈용 변형은 쓰지 않는다)
await rm(wasmDst, { recursive: true, force: true })
await mkdir(wasmDst, { recursive: true })
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  await copyFile(resolve(wasmSrc, f), resolve(wasmDst, f))
}
console.log('[assets] WASM 런타임 복사 완료')

if (await exists(modelDst)) {
  console.log('[assets] 자세 인식 모델이 이미 있습니다')
} else {
  await mkdir(dirname(modelDst), { recursive: true })
  console.log('[assets] 자세 인식 모델을 내려받는 중…')
  const res = await fetch(MODEL_URL)
  if (!res.ok) {
    console.error(`[assets] 모델 내려받기 실패 (HTTP ${res.status}). 네트워크 연결 후 npm run setup 을 다시 실행하세요.`)
    process.exit(1)
  }
  const buf = Buffer.from(await res.arrayBuffer())
  await writeFile(modelDst, buf)
  console.log(`[assets] 모델 저장 완료 (${(buf.length / 1024 / 1024).toFixed(1)} MB)`)
}
