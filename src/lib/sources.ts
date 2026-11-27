export interface Source {
  id: string
  /** 결과 줄에 붙는 짧은 이름 */
  short: string
  /** 전체 서지 */
  full: string
  url: string
}

const list: Source[] = [
  {
    id: 'ksso',
    short: '대한비만학회 비만 진료지침',
    full: '대한비만학회. 비만 진료지침 2022 (8판). 체질량지수 분류와 허리둘레 기준(남 90cm, 여 85cm).',
    url: 'https://general.kosso.or.kr/html/?pmode=BBBS0001300003',
  },
  {
    id: 'nice',
    short: 'NICE 비만 지침 (영국)',
    full: 'National Institute for Health and Care Excellence. Overweight and obesity management (NG246), 2025. 허리둘레-키 비율 0.4~0.49 건강, 0.5~0.59 위험 증가, 0.6 이상 고위험.',
    url: 'https://www.nice.org.uk/guidance/ng246',
  },
  {
    id: 'ksh',
    short: '대한고혈압학회 고혈압 진료지침',
    full: '대한고혈압학회. 2022 고혈압 진료지침. 혈압 분류와 가정혈압 기준(135/85mmHg).',
    url: 'https://www.koreanhypertension.org/reference/guide',
  },
  {
    id: 'kda',
    short: '대한당뇨병학회 당뇨병 진료지침',
    full: '대한당뇨병학회. 2023 당뇨병 진료지침 (8판). 공복혈당 100~125mg/dL 공복혈당장애, 126mg/dL 이상 당뇨병 진단 기준.',
    url: 'https://www.diabetes.or.kr/bbs/?code=guide',
  },
  {
    id: 'ksola',
    short: '한국지질·동맥경화학회 이상지질혈증 진료지침',
    full: '한국지질·동맥경화학회. 이상지질혈증 진료지침 5판, 2022. 한국인의 이상지질혈증 진단 기준.',
    url: 'https://www.lipid.or.kr/bbs/?code=care',
  },
  {
    id: 'aha-rhr',
    short: '미국심장협회',
    full: 'American Heart Association. Target Heart Rates / All About Heart Rate. 성인 안정시 심박수 정상 범위 60~100회/분.',
    url: 'https://www.heart.org/en/healthy-living/fitness/fitness-basics/target-heart-rates',
  },
  {
    id: 'zhang2016',
    short: 'Zhang 등 2016 (CMAJ)',
    full: 'Zhang D, Shen X, Qi X. Resting heart rate and all-cause and cardiovascular mortality in the general population: a meta-analysis. CMAJ 2016;188(3):E53–E63.',
    url: 'https://doi.org/10.1503/cmaj.150535',
  },
  {
    id: 'who2020',
    short: 'WHO 신체활동 지침 2020',
    full: 'World Health Organization. WHO guidelines on physical activity and sedentary behaviour. Geneva, 2020.',
    url: 'https://www.who.int/publications/i/item/9789240015128',
  },
  {
    id: 'strassmann2013',
    short: 'Strassmann 등 2013',
    full: 'Strassmann A, Steurer-Stey C, Lana KD, et al. Population-based reference values for the 1-min sit-to-stand test. Int J Public Health 2013;58(6):949–953.',
    url: 'https://doi.org/10.1007/s00038-013-0504-z',
  },
  {
    id: 'rikli1999',
    short: 'Rikli & Jones 1999',
    full: 'Rikli RE, Jones CJ. Functional fitness normative scores for community-residing older adults, ages 60–94. J Aging Phys Act 1999;7(2):162–181.',
    url: 'https://doi.org/10.1123/japa.7.2.162',
  },
  {
    id: 'steadi',
    short: '미국 CDC STEADI',
    full: 'Centers for Disease Control and Prevention. STEADI Assessment: 30-Second Chair Stand. 나이·성별별 "평균 미만" 기준.',
    url: 'https://www.cdc.gov/steadi/media/pdfs/STEADI-Assessment-30Sec-508.pdf',
  },
  {
    id: 'springer2007',
    short: 'Springer 등 2007',
    full: 'Springer BA, Marin R, Cyhan T, Roberts H, Gill NW. Normative values for the unipedal stance test with eyes open and closed. J Geriatr Phys Ther 2007;30(1):8–15.',
    url: 'https://doi.org/10.1519/00139143-200704000-00003',
  },
  {
    id: 'araujo2022',
    short: 'Araujo 등 2022 (BJSM)',
    full: 'Araujo CG, de Souza e Silva CG, Laukkanen JA, et al. Successful 10-second one-legged stance performance predicts survival in middle-aged and older individuals. Br J Sports Med 2022;56(17):975–980.',
    url: 'https://doi.org/10.1136/bjsports-2021-105360',
  },
  {
    id: 'csep',
    short: 'CSEP 푸시업 기준 (ACSM 지침서 수록)',
    full: 'Canadian Society for Exercise Physiology. Canadian Physical Activity, Fitness & Lifestyle Approach (CPAFLA), 3rd ed., 2003. ACSM’s Guidelines for Exercise Testing and Prescription 에 수록.',
    url: 'https://csep.ca/',
  },
  {
    id: 'donnelly2009',
    short: 'ACSM 체중 관리 권고 2009',
    full: 'Donnelly JE, Blair SN, Jakicic JM, et al. American College of Sports Medicine Position Stand: Appropriate physical activity intervention strategies for weight loss and prevention of weight regain for adults. Med Sci Sports Exerc 2009;41(2):459–471.',
    url: 'https://doi.org/10.1249/MSS.0b013e3181949333',
  },
  {
    id: 'tanaka2001',
    short: 'Tanaka 등 2001',
    full: 'Tanaka H, Monahan KD, Seals DR. Age-predicted maximal heart rate revisited. J Am Coll Cardiol 2001;37(1):153–156. 최대심박수 = 208 − 0.7 × 나이.',
    url: 'https://doi.org/10.1016/S0735-1097(00)01054-8',
  },
  {
    id: 'acsm',
    short: 'ACSM 운동검사·운동처방 지침',
    full: 'American College of Sports Medicine. ACSM’s Guidelines for Exercise Testing and Prescription, 11th ed., 2021. 운동 강도 구분과 빈도·강도·시간·종류(FITT) 권고.',
    url: 'https://www.acsm.org/education-resources/books/guidelines-exercise-testing-prescription',
  },
]

export const SOURCES: Record<string, Source> = Object.fromEntries(list.map((s) => [s.id, s]))
export const sourcesOf = (ids: string[]): Source[] => ids.map((id) => SOURCES[id]).filter(Boolean)
