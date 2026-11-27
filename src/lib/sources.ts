export interface Source {
  id: string
  /** 결과 줄에 붙는 짧은 이름 */
  short: string
  /** 전체 서지와, 이 앱이 거기서 가져온 내용 */
  full: string
  url: string
}

/**
 * 기준값의 출처. url 은 2026년 11월에 숫자를 실제로 대조한 원문(또는 공인 재수록본) 주소다.
 */
const list: Source[] = [
  {
    id: 'ksso',
    short: '대한비만학회 비만 진료지침',
    full: 'Haam JH, Kim BT, Kim EM, et al. Diagnosis of obesity: 2022 update of clinical practice guidelines for obesity by the Korean Society for the Study of Obesity. J Obes Metab Syndr 2023;32(2):121–129 (표 2). 체질량지수 단계와 허리둘레 기준(남 90cm, 여 85cm). 2024년 9판도 체질량지수 25 이상을 비만으로 유지한다.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10327686/',
  },
  {
    id: 'nice',
    short: 'NICE 비만 지침 NG246 (영국)',
    full: 'National Institute for Health and Care Excellence. Overweight and obesity management. NICE guideline NG246, 2025년 1월 발행, 2026년 1월 갱신. 권고 1.9.14: 허리둘레-키 비율 0.4~0.49 건강, 0.5~0.59 위험 증가, 0.6 이상 고위험. 체질량지수 35 미만인 사람에게 적용한다.',
    url: 'https://www.nice.org.uk/guidance/ng246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity',
  },
  {
    id: 'ksh',
    short: '대한고혈압학회 2026 고혈압 진료지침',
    full: 'Lee EM, Cho IJ, Kang HT, et al. Highlights of the 2026 Korean Society of Hypertension guidelines for the management of hypertension. Clin Hypertens 2026;32:e31 (표 1). 정상, 주의혈압, 고혈압 전단계, 고혈압 1기·2기 분류.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13197191/',
  },
  {
    id: 'kda',
    short: '대한당뇨병학회 2025 당뇨병 진료지침',
    full: 'Kang S, Kang SM, Choi JH, et al. 2025 Clinical practice guidelines for diabetes management in Korea: recommendation of the Korean Diabetes Association. Diabetes Metab J 2025;49(4):582–783 (표 1). 공복혈당 100 미만 정상, 100~125 공복혈당장애, 126 이상 당뇨병 진단 기준.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12270580/',
  },
  {
    id: 'ksola',
    short: '한국지질·동맥경화학회 이상지질혈증 진료지침 2026',
    full: '한국지질·동맥경화학회 진료지침위원회. 이상지질혈증 진료지침 2026 (표 2-1). LDL·총콜레스테롤·중성지방의 수치별 분류. HDL은 2026년판부터 분류표에서 빠지고 40 미만이 주요 위험인자로 남았다. 지침은 이 분류를 치료 기준이나 목표로 쓰지 말라고 밝히고 있다.',
    url: 'https://www.lipid.or.kr/reference/guideline.php',
  },
  {
    id: 'aha-rhr',
    short: '미국심장협회',
    full: 'American Heart Association. All About Heart Rate (2024년 5월 검토). 성인의 정상 안정시 심박수는 분당 60~100회이며, 운동선수는 40회까지 낮을 수 있다.',
    url: 'https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/all-about-heart-rate-pulse',
  },
  {
    id: 'zhang2016',
    short: 'Zhang 등 2016 (CMAJ)',
    full: 'Zhang D, Shen X, Qi X. Resting heart rate and all-cause and cardiovascular mortality in the general population: a meta-analysis. CMAJ 2016;188(3):E53–E63. 추적연구 46개. 분당 80회 초과 군은 가장 낮은 군보다 전체 사망 위험이 1.45배(95% 신뢰구간 1.34~1.57). 연구 간 이질성과 출판 편향이 있다고 저자들이 밝혔다.',
    url: 'https://doi.org/10.1503/cmaj.150535',
  },
  {
    id: 'who2020',
    short: 'WHO 신체활동 지침 2020',
    full: 'Bull FC, Al-Ansari SS, Biddle S, et al. World Health Organization 2020 guidelines on physical activity and sedentary behaviour. Br J Sports Med 2020;54(24):1451–1462. 성인 주당 중강도 150~300분 또는 고강도 75~150분, 근력운동 주 2일 이상. 65세 이상은 균형·근력 중심의 복합 운동 주 3일 이상.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/',
  },
  {
    id: 'strassmann2013',
    short: 'Strassmann 등 2013',
    full: 'Strassmann A, Steurer-Stey C, Dalla Lana K, et al. Population-based reference values for the 1-min sit-to-stand test. Int J Public Health 2013;58(6):949–953 (표 2). 스위스 성인 6,926명의 나이·성별 백분위. 저자들은 25백분위 미만을 평균 이하로 본다.',
    url: 'https://doi.org/10.1007/s00038-013-0504-z',
  },
  {
    id: 'rikli1999',
    short: 'Rikli & Jones',
    full: 'Rikli RE, Jones CJ. Functional fitness normative scores for community-residing older adults, ages 60–94. J Aging Phys Act 1999;7:162–181. 정상 범위(가운데 50%)는 같은 저자의 Jones CJ, Rikli RE. Measuring functional fitness of older adults. J Active Aging 2002:24–30 의 표에서 확인했다.',
    url: 'https://doi.org/10.1123/japa.7.2.162',
  },
  {
    id: 'steadi',
    short: '미국 CDC STEADI',
    full: 'Centers for Disease Control and Prevention. STEADI Assessment: 30-Second Chair Stand, 2017. 나이·성별별 "평균 미만" 기준과 검사 방법. 평균 미만은 낙상 위험을 뜻한다고 적혀 있다.',
    url: 'https://stacks.cdc.gov/view/cdc/157303/cdc_157303_DS1.pdf',
  },
  {
    id: 'springer2007',
    short: 'Springer 등 2007',
    full: 'Springer BA, Marin R, Cyhan T, Roberts H, Gill NW. Normative values for the unipedal stance test with eyes open and closed. J Geriatr Phys Ther 2007;30(1):8–15 (표 1). 18~99세 549명. 나이대별 평균과 표준편차(3회 중 최고 기록). 성별 차이는 없었다.',
    url: 'https://geriatrictoolkit.missouri.edu/balance/Normative_Values_for_the_Unipedal_Stance_Test_Springer-JGPT.pdf',
  },
  {
    id: 'araujo2022',
    short: 'Araujo 등 2022 (BJSM)',
    full: 'Araujo CG, de Souza e Silva CG, Laukkanen JA, et al. Successful 10-second one-legged stance performance predicts survival in middle-aged and older individuals. Br J Sports Med 2022;56(17):975–980. 51~75세 1,702명, 중앙값 7년 추적. 10초를 서지 못한 20.4%의 전체 사망 위험비 1.84(95% 신뢰구간 1.23~2.78).',
    url: 'https://doi.org/10.1136/bjsports-2021-105360',
  },
  {
    id: 'csep',
    short: 'CSEP 푸시업 기준표 (캐나다 운동생리학회)',
    full: 'Canadian Society for Exercise Physiology. CSEP Physical Activity Training for Health (CSEP-PATH) Resource Manual, 2nd ed., 2019. 미국운동위원회(ACE)가 허가를 받아 재수록한 Push-up Assessment Protocol 에서 숫자를 확인했다.',
    url: 'https://www.acefitness.org/images/webcontent/assets/certification/ace-answers/forms/pt/36_Push-up_Assessment_Protocol.pdf',
  },
  {
    id: 'donnelly2009',
    short: 'ACSM 체중 관리 입장문 2009',
    full: 'Donnelly JE, Blair SN, Jakicic JM, et al. American College of Sports Medicine Position Stand: Appropriate physical activity intervention strategies for weight loss and prevention of weight regain for adults. Med Sci Sports Exerc 2009;41(2):459–471.',
    url: 'https://doi.org/10.1249/MSS.0b013e3181949333',
  },
  {
    id: 'tanaka2001',
    short: 'Tanaka 등 2001',
    full: 'Tanaka H, Monahan KD, Seals DR. Age-predicted maximal heart rate revisited. J Am Coll Cardiol 2001;37(1):153–156. 최대심박수 = 208 − 0.7 × 나이 (351개 연구, 18,712명).',
    url: 'https://doi.org/10.1016/S0735-1097(00)01054-8',
  },
  {
    id: 'acsm',
    short: 'ACSM 운동 권고 입장문 2011',
    full: 'Garber CE, Blissmer B, Deschenes MR, et al. ACSM position stand: Quantity and quality of exercise for developing and maintaining cardiorespiratory, musculoskeletal, and neuromotor fitness in apparently healthy adults. Med Sci Sports Exerc 2011;43(7):1334–1359 (표 5). 중강도는 여유심박수의 40~59%(최대심박수의 64~76%), 고강도는 60~89%.',
    url: 'https://doi.org/10.1249/MSS.0b013e318213fefb',
  },
]

export const SOURCES: Record<string, Source> = Object.fromEntries(list.map((s) => [s.id, s]))
export const sourcesOf = (ids: string[]): Source[] => ids.map((id) => SOURCES[id]).filter(Boolean)
