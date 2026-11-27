import type { Sex } from './types'

/**
 * 판정에 쓰는 기준표 전부. 숫자를 고칠 일이 있으면 이 파일만 고친다.
 * 각 표의 출처는 sources.ts 의 같은 id 항목에 있다.
 */

// ── 1분 앉았다 일어서기: Strassmann 2013 (스위스 성인 6,926명, 20~79세) ──
// [p2.5, p25, p50, p75, p97.5]
type Pct = readonly [number, number, number, number, number]
export const STS60_AGE_BANDS = [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75] as const
export const STS60: Record<Sex, readonly Pct[]> = {
  male: [
    [27, 41, 50, 57, 72],
    [29, 40, 48, 56, 74],
    [28, 40, 47, 56, 72],
    [27, 38, 47, 58, 72],
    [25, 37, 45, 53, 69],
    [25, 35, 44, 52, 70],
    [24, 35, 42, 53, 67],
    [22, 33, 41, 48, 63],
    [20, 31, 37, 46, 63],
    [20, 29, 35, 44, 60],
    [19, 27, 32, 40, 59],
    [16, 25, 30, 37, 56],
  ],
  female: [
    [31, 39, 47, 55, 70],
    [30, 40, 47, 54, 68],
    [27, 37, 45, 51, 68],
    [25, 37, 42, 50, 63],
    [26, 35, 41, 48, 65],
    [25, 35, 41, 50, 63],
    [23, 33, 39, 47, 60],
    [21, 30, 36, 43, 61],
    [20, 28, 34, 40, 55],
    [19, 27, 33, 40, 53],
    [17, 25, 30, 36, 51],
    [13, 22, 27, 30, 43],
  ],
}

// ── 30초 의자 일어서기: Rikli & Jones 정상 범위(25~75백분위), 60~94세 ──
// 하한 미만은 CDC STEADI 의 "평균 미만(낙상 위험)" 기준과 같다.
export const STS30_AGE_BANDS = [60, 65, 70, 75, 80, 85, 90] as const
export const STS30: Record<Sex, readonly (readonly [number, number])[]> = {
  male: [
    [14, 19],
    [12, 18],
    [12, 17],
    [11, 17],
    [10, 15],
    [8, 14],
    [7, 12],
  ],
  female: [
    [12, 17],
    [11, 16],
    [10, 15],
    [10, 15],
    [9, 14],
    [8, 13],
    [4, 11],
  ],
}

// ── 한 발 서기(눈 뜨고, 최대 45초): Springer 2007, 3회 중 최고 기록의 평균(표준편차) ──
export const BALANCE_MAX_SECONDS = 45
export const BALANCE_AGE_BANDS = [18, 40, 50, 60, 70, 80] as const
export const BALANCE: Record<Sex, readonly (readonly [number, number])[]> = {
  male: [
    [44.4, 4.1],
    [41.6, 10.2],
    [41.5, 10.5],
    [33.8, 16.0],
    [25.9, 18.1],
    [8.7, 16.6],
  ],
  female: [
    [45.1, 0.1],
    [42.1, 9.5],
    [40.9, 10.0],
    [30.4, 16.4],
    [16.7, 15.0],
    [10.6, 13.2],
  ],
}

// ── 푸시업: CSEP(캐나다 운동생리학회) 기준, ACSM 지침서 수록 ──
// 각 행은 [우수, 매우 좋음, 좋음, 보통] 의 하한. 그 미만은 "개선 필요".
export const PUSHUP_AGE_BANDS = [20, 30, 40, 50, 60] as const
export const PUSHUP: Record<Sex, readonly (readonly [number, number, number, number])[]> = {
  male: [
    [36, 29, 22, 17],
    [30, 22, 17, 12],
    [25, 17, 13, 10],
    [21, 13, 10, 7],
    [18, 11, 8, 5],
  ],
  female: [
    [30, 21, 15, 10],
    [27, 20, 13, 8],
    [24, 15, 11, 5],
    [21, 11, 7, 2],
    [17, 12, 5, 2],
  ],
}

/** 나이가 속한 구간의 인덱스. 범위 밖이면 -1. */
export function bandIndex(bands: readonly number[], age: number, upperExclusive: number): number {
  if (age < bands[0] || age >= upperExclusive) return -1
  let i = 0
  while (i + 1 < bands.length && age >= bands[i + 1]) i += 1
  return i
}

// ── 심박수 ──
/** 나이로 추정한 최대심박수: Tanaka 2001 */
export const hrMax = (age: number): number => Math.round(208 - 0.7 * age)

/** ACSM 강도 구분: 여유심박수(HRR) 대비 비율 */
export const HRR_ZONES = {
  light: [0.3, 0.39],
  moderate: [0.4, 0.59],
  vigorous: [0.6, 0.89],
} as const
