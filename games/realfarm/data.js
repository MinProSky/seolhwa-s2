// 레알팜 자료. 출처 기호는 아래 sources를 따른다.
// 라이선스: 위키(S3·S4·S6)에서 가져온 수치와 그것을 바꾼 부분은 CC BY-NC-SA 2.0 KR로 공개한다(원 저작자: 각 위키 기여자).
//   바꾼 내용: 표를 골라 옮기고 단위를 '분'으로 통일, 문장은 우리 말로 다시 씀. 앱 코드는 이 라이선스와 별개다.
// 가공품 레시피·제조 시간·주문 가격은 공개 자료에서 확인하지 못해 비워 두고 사용자가 채운다.
// 작물표 56종의 시간·특급가는 excel.js(S8)와 tests/core.test.mjs에서 견준다.
// verified: "official" = 공식/공공 확인, "wiki" = 커뮤니티 위키(2020년 무렵, 최신과 다를 수 있음)

export const meta = {
  id: "realfarm",
  name: "레알팜",
  guildWord: "두레",
  note: "재배 시간은 현실 시간으로 봅니다. 위키·엑셀 값이라 지금 게임과 다를 수 있습니다.",
};

// [이름, 분류, 씨앗 분, 모종 분|null, 양분 씨앗, 양분 모종|null, 기준가 상급, 기준가 특급, 노지 시기, 적정 온도]
const rows = [
  ["대두", "곡식/콩", 7, 5, 1995, 1425, 75, 125, "5~9월", "10~31℃"],
  ["옥수수", "곡식/콩", 30, 25, 3060, 2550, 135, 225, "6~9월", "15~33℃"],
  ["벼", "곡식/콩", 200, 170, 4600, 3910, 297, 495, "4~5월", "5~33℃"],
  ["청보리", "곡식/콩", 90, null, 3420, null, 483, 805, "9~5월", "-8~26℃"],
  ["보리", "곡식/콩", 24, null, 8592, null, 468, 780, "3~4·10~11월", "-8~23℃"],
  ["밀", "곡식/콩", 60, null, 14460, null, 912, 1520, "3~4·9~11월", "-6~30℃"],
  ["땅콩", "곡식/콩", 180, 160, 23400, 20800, 864, 1440, "5월(온실 상시)", "10~35℃"],
  ["상추", "잎채소", 3, 2, 999, 666, 21, 35, "상시", "-13~30℃"],
  ["토끼풀", "잎채소", 5, null, 1000, null, 45, 75, "5~10월", "10~33℃"],
  ["겨울시금치", "잎채소", 20, 15, 1320, 990, 54, 90, "10~4월", "-13~21℃"],
  ["시금치", "잎채소", 12, 10, 6804, 5670, 150, 250, "4~10월", "1~33℃"],
  ["배추", "잎채소", 60, 48, 6600, 5280, 237, 395, "3~4·10월(터널 11~2월)", "-6~23℃"],
  ["양상추", "잎채소", 60, 48, 10380, 8304, 432, 720, "3~5·9~10월", "-3~30℃"],
  ["양배추", "잎채소", 12, 10, 9504, 7920, 171, 285, "4~5·9~10월", "0~28℃"],
  ["브로콜리", "잎채소", 120, 96, 14760, 11808, 729, 1215, "4·9월", "4~26℃"],
  ["고추", "열매채소", 42, 30, 1974, 1410, 96, 160, "5~8월", "10~33℃"],
  ["토마토", "열매채소", 120, 96, 11640, 9312, 501, 835, "5~7월", "5~33℃"],
  ["참외", "열매채소", 120, 96, 13080, 10464, 618, 1030, "6월", "15~36℃"],
  ["수박", "열매채소", 120, 96, 19200, 15360, 774, 1290, "5월", "15~36℃"],
  ["감자", "뿌리채소", 90, 72, 6480, 5184, 372, 620, "6~7월", "14~38℃"],
  ["무", "뿌리채소", 30, 24, 3750, 3000, 123, 205, "3~5·9~11월", "-3~26℃"],
  ["당근", "뿌리채소", 30, 25, 5400, 4500, 144, 240, "5~6·9~10월", "9~29℃"],
  ["고구마", "뿌리채소", 240, 192, 13680, 10944, 936, 1560, "4월", "7~33℃"],
  ["마늘", "뿌리채소", 120, 96, 14160, 11328, 696, 1160, "5월", "10~31℃"],
  ["장미", "꽃", 60, 48, 9600, 7680, 336, 560, "5·8~9월", "8~30℃"],
];
// 씨앗이 아니라 나무·배양으로 키우거나 양분 값을 옮기지 않은 작물.
// [이름, 분류, 기르는 법, 시간(분), 모종 분|null, 기준가 상급, 기준가 특급, 심는 때, 적정 온도]
const moreRows = [
  ["사과", "과일", "나무", 160, null, 852, 1420, "5월 심기", "6~31℃"],
  ["감귤", "과일", "나무", 250, null, 1773, 2955, "4월 심기", "12~33℃"],
  ["배", "과일", "나무", 180, null, 1521, 2535, "5월 심기", "10~33℃"],
  ["포도", "과일", "나무", 120, null, 1479, 2465, "5월 심기", "12~32℃"],
  ["애플망고", "과일", "나무", 180, null, 1842, 3070, "6월 심기(보일러 온실)", "16~38℃"],
  ["복숭아", "과일", "나무", 122, null, 1545, 2575, "3월 심기", "4~32℃"],
  ["키위", "과일", "나무", 240, null, 2076, 3460, "2월 심기", "3~35℃"],
  ["블루베리", "과일", "나무", 90, null, 2169, 3615, "3월 심기", "6~30℃"],
  ["커피", "과일", "나무", 120, null, 2760, 4600, "2월 심기", "10~27℃"],
  ["표고버섯", "버섯", "배양", 150, null, 966, 1610, "노지 ×(보일러 온실 9~1월)", "20~28℃"],
  ["느타리버섯", "버섯", "배양", 45, null, 501, 835, "노지 ×(보일러 온실 9~4월)", "15~27℃"],
  ["노루궁뎅이버섯", "버섯", "배양", 30, null, 591, 985, "노지 ×(보일러 온실 9~5월)", null], // 위키에 28~26℃로 뒤집혀 있음
  ["영지버섯", "버섯", "배양", 41, null, 588, 980, "7월(보일러 온실 8~6월)", "20~32℃"],
  ["차가버섯", "버섯", "배양", 1200, null, 4242, 7070, "상시(시설 불가)", "20~28℃"],
  ["상황버섯", "버섯", "배양", 1290, null, 2928, 4880, "노지 ×(하우스 상시)", "5~28℃"],
  ["잎새버섯", "버섯", "배양", 120, null, 996, 1660, "노지 ×(보일러 온실 상시)", "20~35℃"],
  ["캐모마일", "허브", null, 60, 50, 420, 700, "3~5·9~10월(터널 11~2월)", "-5~29℃"],
  ["코리엔더", "허브", null, 90, 75, 600, 1000, "4~8월(하우스 상시)", "5~33℃"],
  ["라벤더", "허브", null, 80, 65, 495, 825, "3~4·9~10월(터널 11~2월)", "-3~27℃"],
  ["바질", "허브", null, 120, 100, 1050, 1750, "5~6월(온실 상시)", "10~35℃"],
  ["페퍼민트", "허브", null, 480, 450, 1740, 2900, "3~5월(터널 9~2월)", "-3~26℃"],
  ["로즈마리", "허브", null, 480, 360, 1509, 2515, "노지 ×(터널 9~6월)", "0~30℃"],
  ["파슬리", "허브", null, 70, 50, 834, 1390, "노지 ×(하우스 10~3월)", "5~23℃"],
  ["박하", "허브", null, null, 80, 810, 1350, "3~10월(터널 11~2월)", "-3~33℃"],
  ["백리향", "허브", null, null, 64, 960, 1600, "3~4·9월(터널 10~2월)", "-5~27℃"],
  ["샤프란", "향신료", null, 55, 45, 552, 920, "노지 ×(하우스 9~4월)", "5~25℃"],
  ["바닐라", "향신료", null, null, 1000, 3672, 6120, "노지 ×(보일러 온실 상시)", "20~35℃"],
  ["겨자", "향신료", null, null, 59, 498, 830, "4~5·8~9월(하우스 10~3월)", "5~32℃"],
  ["후추", "향신료", "나무", 150, null, 2466, 4110, "7월 심기(온실)", "10~38℃"],
  ["정향", "향신료", "나무", 120, null, 1899, 3165, "6월 심기(보일러 온실)", "20~38℃"],
  ["육두구", "향신료", "나무", 270, null, 2226, 3710, "8월 심기(보일러 온실)", "20~38℃"],
];

const wikiCrop = { source: "S3", verified: "wiki" };
export const crops = [...rows.map(([name, category, seedMin, seedlingMin, nutSeed, nutSeedling, priceHigh, priceTop, season, temp]) => ({
  name, category, seedMin, seedlingMin, nutSeed, nutSeedling, priceHigh, priceTop, season, temp, ...wikiCrop,
})), ...moreRows.map(([name, category, by, seedMin, seedlingMin, priceHigh, priceTop, season, temp]) => ({
  name, category, by, seedMin, seedlingMin, priceHigh, priceTop, season, temp, ...wikiCrop,
}))];

export const guide = [
  { title: "등급을 올리는 법", verified: "wiki", source: "S1·S3",
    facts: [["좋은 등급이 잘 나오는 조건", "온도·양분·수분 맞추기"], ["생육치를 가득 채웠을 때", "특급이 꼭 나오지는 않음"]],
    body: "온도, 양분, 수분을 맞추면 생육치가 올라 좋은 등급이 나올 확률이 커집니다. 물뿌리개, 생육 개선제, 오리 효과, 기술 능력치가 도움이 됩니다. 생육치를 가득 채워도 특급이 꼭 나오지는 않습니다." },
  { title: "언제 팔까", verified: "official", source: "S1·S2",
    body: "시세는 모두가 판 양에 따라 움직입니다. 많이 팔리는 작물은 값이 내려가고, 덜 팔린 작물은 올라갑니다. 창고에 두었다가 기준가보다 높을 때 파세요." },
  { title: "시세 폭과 등급별 값", verified: "wiki", source: "S3",
    facts: [["시세가 움직이는 폭", "기준가의 1/4~4배"], ["시세가 바뀌는 간격", null], ["극상 등급 배율", null], ["기본 상급 배율", "0.6배"], ["친환경 상급 배율", "1배"], ["친환경 특급 배율", "1.8배"], ["무농약 배율", "4배"], ["유기농 배율", "6배"]],
    body: "시세는 기준가의 1/4배에서 4배까지 움직입니다. 기본 농장 특급을 1로 보면 기본 상급은 0.6배, 친환경 상급은 1배, 친환경 특급은 1.8배, 무농약은 4배, 유기농은 6배입니다. 시세가 바뀌는 간격과 극상 등급의 배율은 아직 확인하지 못했습니다." },
  { title: "게임 속 시간", verified: "wiki", source: "S4",
    facts: [["게임 속 하루", "현실 1분"], ["게임 속 한 달", "현실 약 30분"], ["게임 속 1년", "현실 6시간 5분(윤년 6시간 6분)"]],
    body: "현실 1분이 게임 속 하루입니다. 현실 1시간이면 약 두 달, 6시간 5분(윤년은 6시간 6분)이면 1년이 지납니다. 현실 약 30분이 게임 속 한 달이니, 심기 전에 게임 속 달을 확인하세요." },
  { title: "철 맞춰 심기", verified: "official", source: "S1·S3",
    body: "날씨는 실제 지역 기록을 바탕으로 하므로 달마다 노지에서 키울 수 있는 작물이 다릅니다. 작물표의 '심는 때'와 '적정 온도'를 보세요. 철이 아닐 때는 온실이나 터널을 씁니다." },
  { title: "초기화 시각", verified: "official", source: "S19·S20·S23",
    body: "광산 일일 미션과 잔치 게임 참여 횟수는 매일 0시에 초기화됩니다. 일일 퀘스트도 0시 기준으로 하루 한 번 새로 나옵니다. 광산 탐사 기록과 월간 미션은 매월 1일 0시이고, 첫 초기화는 2027년 2월 1일입니다(1월 1일에는 그대로)." },
  { title: "두레(길드)", verified: "wiki", source: "S4",
    facts: [["두레 만들 때 레벨", "40 이상"], ["두레 만들 때 달인 작물", "10종 이상"], ["두레 만들 때 품앗이 포인트", "7000 이상"], ["채종포에서 모종을 얻는 세대", "10세대"], ["채종포에서 얻는 모종", "찰벼·흑미벼·모시풀·목화·닥나무"]],
    body: "두레를 만들려면 Lv 40 이상, 기본농장 달인 작물 10종 이상, 품앗이 포인트 7000 이상이 필요합니다. 두레 연구소 채종포에서 10세대까지 육종하면 찰벼, 흑미벼, 모시풀, 목화, 닥나무 모종을 얻습니다." },
];

// facts: '확인 필요'를 눌렀을 때 고르는 [항목, 지금 앱의 값(모르면 null)]. 공식으로 확인한 것은 넣지 않는다.
// 하루 할 일. daily: 공식 공지로 한국 시간 0시 초기화를 확인한 것만 true(날이 바뀌면 저절로 비움). id는 저장에 쓰니 바꾸지 않는다.
export const todos = [
  { id: "mine", name: "광산 일일 미션", daily: true, verified: "official", source: "S19·S20", note: "" },
  { id: "party", name: "잔치 게임 참여", daily: true, verified: "official", source: "S19·S20", note: "잔치가 열릴 때만 있습니다." },
  { id: "pumasi", name: "품앗이 5번", verified: "wiki", source: "S4", note: "0시에 다시 채워진다고 합니다.", facts: [["품앗이 하루 횟수", "5번"], ["품앗이가 다시 채워지는 때", "0시"]] },
  { id: "moai", name: "모아이 새싹 물주기", verified: "unverified", source: "S28·S29", note: "한 새싹에게 7일 동안 하루도 빠짐없이 물을 주면 레알을 받고 석상 레벨이 오른다고 합니다.", facts: [["모아이 물주기를 다시 할 수 있는 때", null], ["모아이 새싹 하나를 키우는 날수", "7일"]] },
  { id: "quest", name: "일일 퀘스트", daily: true, verified: "official", source: "S23", note: "어제 받은 것은 끝내면 바로, 오늘 받은 것은 끝낸 뒤 내일 다시 들어오면 새로 나옵니다." },
  { id: "challenge", name: "도전 퀘스트", verified: "wiki", source: "S4·S24", note: "3개까지, 일반 레벨 70부터는 5개까지 합니다. 6시간마다 새로 나온다고 합니다.", facts: [["도전 퀘스트가 새로 나오는 간격", "6시간"]] },
];

// 이벤트 달력. 공식 공지로 확인한 일정만 넣는다. end는 끝난 바로 그 시각(23:59까지면 다음 날 0시), 시각은 한국 시간.
// id는 달력 일정의 고유 번호라 한번 정하면 바꾸지 않는다(다시 넣을 때 겹치지 않게).
// 새 일정은 공식 라운지 '공지사항'과 '잔치 소식'에서 확인해 넣고 eventsChecked도 바꾼다.
export const eventsChecked = "2026년 12월 24일";
export const events = [
  { id: "gift-workshop-2026", name: "뚝딱뚝딱 선물공방 잔치", start: "2026-12-17T11:00+09:00", end: "2026-12-31T00:00+09:00", period: "12월 17일(목) 점검 뒤 ~ 12월 30일(수) 23:59",
    note: "10레벨부터. 포장 리본을 모아 우리집이나 캠핑카의 잔치마당에서 합니다.", source: "S19" },
  { id: "real-coupon-2026", name: "레알쿠폰 감사 이벤트", start: "2026-10-01T00:00+09:00", end: "2027-01-01T00:00+09:00", period: "10월 1일(목) ~ 12월 31일(목)",
    note: "기간 안에 결제한 금액이 5,000원이면 쿠폰 1장, 30,000원이면 2장을 더 줍니다.", source: "S21" },
  { id: "gift-materials-end-2027", name: "선물공방 재료가 사라지는 날", start: "2027-01-14T00:00+09:00", end: "2027-01-15T00:00+09:00", oneDay: true, period: "2027년 1월 14일(목)",
    note: "포장 리본, 산타별, 선물상자가 사라집니다. 그 전에 교환하세요.", source: "S19" },
];

// 출처. 값마다 source에 이 기호를 남긴다(여러 개면 ·). author·date(글 날짜)·checked(우리가 확인한 날)·license·changed(우리가 바꾼 것)
// kind: wiki 위키, official 공식/공공, community 카페·블로그 글, calculator 남의 계산기(공식만 참고, 코드·글·화면은 가져오지 않음)
const C = "2026-12-23", C2 = "2026-12-24", C3 = "2026-12-25", C4 = "2026-12-26";
export const sources = {
  S1: { name: "App Store 레알팜 소개", author: "네오게임즈(개발사)", date: null, checked: C, url: "https://apps.apple.com/kr/app/id1067716366", license: "저작권 개발사", changed: "사실만 우리 말로 요약", kind: "official" },
  S2: { name: "한국콘텐츠진흥원 WelCon 레알팜", author: "한국콘텐츠진흥원", date: null, checked: C, url: "https://welcon.kocca.kr/en/directory/content/real-farm--799", license: "표기 없음", changed: "사실만 우리 말로 요약", kind: "official" },
  S3: { name: "읽기전용위키 레알팜/작물", author: "위키 기여자", date: "2020년 무렵", checked: C2, url: "https://readonly.wiki/w/%EB%A0%88%EC%95%8C%ED%8C%9C/%EC%9E%91%EB%AC%BC", license: "CC BY-NC-SA 2.0 KR", changed: "작물표를 골라 옮기고 단위를 분으로 통일", kind: "wiki" },
  S4: { name: "읽기전용위키 레알팜", author: "위키 기여자", date: "2020년 무렵", checked: C2, url: "https://readonly.wiki/w/%EB%A0%88%EC%95%8C%ED%8C%9C", license: "CC BY-NC-SA 2.0 KR", changed: "사실만 우리 말로 요약", kind: "wiki" },
  S6: { name: "우만위키 레알팜", author: "위키 기여자", date: "2017-01-30", checked: C, url: "https://tcatmon.com/wiki/%EB%A0%88%EC%95%8C%ED%8C%9C", license: "CC BY-NC-SA 2.0 KR", changed: "배율·규칙 수치만 옮김", kind: "wiki" },
  S7: { name: "헝그리앱 「입자가속기, 타임리프 정보」", author: "헝그리앱 이용자", date: "2012-10-03", checked: C, url: "http://www.hungryapp.co.kr/bbs/bbs_view.php?pid=92902&bcode=realfarm", license: "표기 없음", changed: "재료 수와 시간(사실)만 우리 말로", kind: "community" },
  S8: { name: "레알팜_수익계산기_단축시간최종(엑셀, 사용자 제공)", author: "지금이양 님(레알팜 네이버 카페)", date: "2026-12-01(파일 수정일)", checked: C, url: null, license: "표기 없음, 사용자가 받아 전달", changed: "공식을 참고해 우리 코드로 새로 만듦. 작물 308종의 시간·기준가·단축 요구기술 수치만 옮김. 파일은 공개하지 않음", kind: "calculator" },
  S9: { name: "보따 증식 계산기(엑셀, 사용자 제공)", author: "지금이양 님(레알팜 네이버 카페)", date: null, checked: C, url: null, license: "표기 없음, 사용자가 받아 전달", changed: "공식을 참고해 우리 코드로 새로 만듦. 파일은 공개하지 않음", kind: "calculator" },
  S10: { name: "고옷도박 계산기(엑셀, 사용자 제공)", author: "지금이양 님(레알팜 네이버 카페)", date: null, checked: C, url: null, license: "표기 없음, 사용자가 받아 전달", changed: "공식과 기대 개수 상수를 참고해 우리 코드로 새로 만듦. 파일은 공개하지 않음", kind: "calculator" },
  S11: { name: "나무위키 레알팜/작물(S8 엑셀이 인용)", author: "위키 기여자", date: null, checked: C, url: "https://namu.wiki/w/%EB%A0%88%EC%95%8C%ED%8C%9C/%EC%9E%91%EB%AC%BC", license: "CC BY-NC-SA 2.0 KR", changed: "S8 엑셀을 거쳐 작물 시간·기준가만 옮김(우리가 직접 열지는 못함, 접속 막힘)", kind: "wiki" },
  S12: { name: "쪼맹순 님 「2년도 안걸리는 레알신 달성 공략」(S8 엑셀이 인용)", author: "쪼맹순 님(레알팜 네이버 카페)", date: null, checked: null, url: "https://cafe.naver.com/realfarm/851653", license: "표기 없음", changed: "S8 엑셀을 거쳐 단축 요구기술 수치만. 로그인 글이라 우리가 직접 열지 않음", kind: "community" },
  S13: { name: "김힐린 님 「단축조경, 그렇게 좋은가요」(S8 엑셀이 인용)", author: "김힐린 님(레알팜 네이버 카페)", date: null, checked: null, url: null, license: "표기 없음", changed: "S8 엑셀을 거쳐 단축 수치만. 우리가 직접 열지 않음", kind: "community" },
  S14: { name: "레알팜 네이버 카페 글 268058(S8 엑셀이 인용)", author: "알 수 없음", date: null, checked: null, url: "https://cafe.naver.com/realfarm?iframe_url_utf8=%2FArticleRead.nhn%3Fclubid%3D24627790%26articleid%3D268058", license: "표기 없음", changed: "S8 엑셀을 거쳐 수치만. 로그인 글이라 우리가 직접 열지 않음", kind: "community" },
  S15: { name: "ken8990 블로그 레알팜 제조 수익 계산기", author: "ken8990(블로그)", date: "2018-05-09(2021-10-30 고침)", checked: C, url: "https://ken8990.blogspot.com/2018/05/blog-post_9.html", license: "표기 없음", changed: "레시피 19개 중 이름이 확인된 12개의 재료 수와 가동비, 계산 순서만 참고(코드·글·화면은 가져오지 않음)", kind: "calculator" },
  S17: { name: "Farmformation 강화 도우미·제조 수익", author: "Farmformation(ba4sung, 깃허브)", date: "2026-08-06(마지막 커밋)", checked: C, url: "https://ba4sung.github.io/", license: "© Farmformation, 라이선스 파일 없음(코드 재사용 안 함)", changed: "강화 단계별 성공률 표와 계산 방식만 참고", kind: "calculator" },
  S18: { name: "분충 님 의상시뮬레이션(S8 엑셀의 「의상 시뮬레이션」 시트가 출처로 적음)", author: "분충 님", date: null, checked: null, url: null, license: "표기 없음", changed: "S8 엑셀을 거쳐 의상별 체력·기술, 강화·옵션·세트 표와 계산 방식만 참고해 우리 코드로 새로 만듦. 원본은 우리가 직접 보지 못함", kind: "calculator" },
  S19: { name: "공식 라운지 「12/17(목) 정기점검 및 클라이언트 패치 안내」", author: "네오게임즈(GM금동이)", date: "2026-12-16", checked: C2, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/8590850", license: "저작권 개발사", changed: "초기화 시각과 잔치 기간만 우리 말로 요약", kind: "official" },
  S20: { name: "공식 라운지 「광산 FAQ」", author: "네오게임즈(GM금동이)", date: "2026-12-16", checked: C2, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/8590851", license: "저작권 개발사", changed: "초기화 시각만 우리 말로 요약", kind: "official" },
  S21: { name: "공식 라운지 「개발자노트 | 새로운 레알쿠폰 이벤트와 콘텐츠를 준비하고 있습니다!」", author: "네오게임즈(GM금동이)", date: "2026-10-02", checked: C2, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/8275649", license: "저작권 개발사", changed: "이벤트 기간과 조건만 우리 말로 요약", kind: "official" },
  S22: { name: "나무위키 레알팜", author: "위키 기여자", date: null, checked: null, url: "https://namu.wiki/w/%EB%A0%88%EC%95%8C%ED%8C%9C", license: "CC BY-NC-SA 2.0 KR", changed: "줄임말(보따·고옷)의 뜻만 우리 말로 요약. 문서를 직접 열지 못해 검색 결과로만 봄", kind: "wiki" },
  S23: { name: "공식 라운지 「05/22(목) 정기점검 및 클라이언트 패치 안내」", author: "네오게임즈(구GM금동이)", date: "2025-05-21", checked: C3, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/6059750", license: "저작권 개발사", changed: "일일 퀘스트가 새로 나오는 때만 우리 말로 요약", kind: "official" },
  S24: { name: "공식 라운지 「10/27(목) 정기점검 및 클라이언트 패치 안내」", author: "네오게임즈(GM이영희)", date: "2022-10-26", checked: C3, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/1020677", license: "저작권 개발사", changed: "도전 퀘스트 개수만 우리 말로 요약", kind: "official" },
  S25: { name: "라운지 공략 「장비와 추가옵션 줄임말 정리 개정판」", author: "카페 이용자의 글(운영자 계정이 옮겨 실음)", date: "2021-04-15", checked: C3, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/235009", license: "표기 없음", changed: "줄임말(썬·헬)의 뜻만 우리 말로 요약", kind: "community" },
  S26: { name: "알바·품앗이 한 사람이 맡는 수(5개까지)", author: "주인이 게임에서 확인한 값", date: "2026-12-25", checked: C3, url: null, license: "해당 없음", changed: "5개를 기계 5대를 한 번씩 돕는 것으로 봄. S4·S27의 설명과 S15·S17의 계산도 같음. 공식 자료는 찾지 못함", kind: "owner" },
  S27: { name: "라운지 글 「초보일때 알아두면 좋은 것들」", author: "라운지 이용자", date: "2021-07-16", checked: C3, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/297075", license: "표기 없음", changed: "알바는 품을 5회 해 준다는 뜻만 우리 말로 요약", kind: "community" },
  S28: { name: "라운지 글 「모아이석상 잘아시는분~~」의 답글", author: "라운지 이용자", date: "2022-01-11", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/449449", license: "표기 없음", changed: "7일 동안 매일 물주기와 보상만 우리 말로 요약. S29와 내용이 같음. 다시 할 수 있는 시각은 나오지 않음", kind: "community" },
  S29: { name: "라운지 글 「모아이석상」의 답글", author: "라운지 이용자", date: "2022-01-13", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/450922", license: "표기 없음", changed: "물주기를 거르지 않아야 한다는 것과 보상만 우리 말로 요약", kind: "community" },
  S30: { name: "코티지정원을 때마다 수리해야 한다는 것", author: "주인이 게임에서 확인한 값", date: "2026-12-26", checked: C4, url: null, license: "해당 없음", changed: "며칠마다인지는 공개 자료에서 찾지 못해 이용자가 직접 정함", kind: "owner" },
};

// 데이터 라이선스(앱 정보 화면에 보임)
export const dataLicense = {
  name: "CC BY-NC-SA 2.0 KR", url: "https://creativecommons.org/licenses/by-nc-sa/2.0/kr/",
  note: "출처 기호 S3·S4·S6·S11·S22가 붙은 값이 해당됩니다.",
};

// 제조 규칙(위키, 미확인)
export const craftRules = { perBuilding: 5, perBuildingUpgradedMax: 10, pumasiPerHundredSkill: 1, source: "S4·S6", verified: "wiki" };

// 레시피 책 처음 값. ken8990 블로그 계산기(S15)에서 이름이 확인된 12개. 시간·값은 비우고 사용자가 채운다.
// inputs는 완성품 1개당 재료 수. "골드"는 기계 1회 가동비(5개 기준)를 1개당으로 나눈 값.
const R = (facility, inputs, gold, source = "S15", note) => ({ facility, minutes: null, inputs: { ...inputs, "골드": gold }, price: null, source, verified: "unverified", ...(note && { note }) });
export const defaultRecipes = {
  "타임리프": { ...R("입자가속기", { "시간의 균열": 1, "고농축 미네랄": 3 }, 180, "S7·S8·S15"),
    note: "제조 시간은 기록마다 다릅니다: 기술 250일 때 32분(2012), 3손 29분·5손 약 20분(위키). 내 기술에 맞게 넣으세요. 골드는 입자가속기 1회 900골드(5개)를 1개당으로 나눈 값입니다." },
  "시간의 균열": R("가마솥", { "고농축 미네랄": 1, "밀": 3 }, 200),
  "고농축 미네랄": R("가마솥", { "미네랄": 3 }, 240),
  "농축 발효 아미노산": R("가마솥", { "아미노산": 3 }, 120),
  "키토산": R("가마솥", { "농축 발효 아미노산": 1, "미네랄": 1 }, 280),
  "고농축 타우린": R("가마솥", { "키토산": 1, "레알초": 1 }, 300),
  "효소": R("가마솥", { "키토산": 1, "농축 발효 아미노산": 2 }, 320),
  "천연 호르몬 앰플": R("가마솥", { "효소": 1, "고농축 미네랄": 2, "농축 발효 아미노산": 2 }, 360),
  "강화석": R("가마솥", { "고농축 미네랄": 2, "레알초": 2 }, 400, "S15·S17"),
  "회복제": R("약탕기", { "고농축 타우린": 1, "키토산": 1 }, 300, "S15·S17"),
  "생육개선제": R("미생물 배양기", { "액비": 1, "천연 호르몬 앰플": 1 }, 390, "S15·S17"),
  "액비": R("퇴비발효장", { "MN102(이름 미확인)": 1, "효소": 1 }, 300, "S15", "재료 하나는 원본 계산기에 그림으로만 있어 이름을 확인하지 못했습니다."),
};


// 알림 빠른 등록 틀
// repeat가 days인 것은 바로 넣지 않고 '새 알림' 칸을 채워 준다(며칠마다인지는 이용자가 정한다)
export const reminderPresets = [
  { label: "모아이 새싹 물주기", chip: "모아이 새싹 물주기(매일 밤 9시)", time: "21:00", repeat: "daily" },
  { label: "코티지정원 수리", chip: "코티지정원 수리(며칠마다)", time: "21:00", repeat: "days" },
  { label: "품앗이 다시 채워짐(밤 0시)", time: "00:00", repeat: "daily" },
  { label: "도전 퀘스트 확인", time: "06:00", repeat: "every6h" },
];

// 엑셀 계산기의 상수(입자가속기 단계표, 고옷 기대 개수, 보따 공식)는 core/realfarm.js에 있고 출처는 calcSources를 따른다.
export const calcSources = { tamjak: "S8·S11·S12·S13·S14", make: "S8·S15·S17·S26·S27", bodda: "S9", goot: "S10", craft: "S4·S6·S7·S15·S26·S27", guide: "S1·S2·S3·S4·S8·S19·S20·S23·S24·S28·S29", alarms: "S4·S28·S29·S30", events: "S19·S21", manual: "S4·S22·S25·S26", enhance: "S17", costume: "S8·S18", recipes: "S15·S17·S7" };
