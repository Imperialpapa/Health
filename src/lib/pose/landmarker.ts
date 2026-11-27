import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'

/**
 * 자세 인식 모델. 모델과 런타임 파일은 앱과 같은 주소에서 내려받고(public/),
 * 추론은 이 기기 안에서만 한다. 영상은 어디로도 전송하지 않는다.
 */
let pending: Promise<PoseLandmarker> | null = null

async function create(delegate: 'GPU' | 'CPU'): Promise<PoseLandmarker> {
  const base = import.meta.env.BASE_URL
  const fileset = await FilesetResolver.forVisionTasks(`${base}mediapipe/wasm`)
  return PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: `${base}models/pose_landmarker_full.task`, delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  })
}

export function getLandmarker(): Promise<PoseLandmarker> {
  pending ??= create('GPU').catch(() => create('CPU'))
  pending.catch(() => {
    pending = null // 실패하면 다음 시도에서 다시 만든다
  })
  return pending
}

export const POSE_CONNECTIONS = PoseLandmarker.POSE_CONNECTIONS
