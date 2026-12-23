// 레알팜 자료. 출처 기호는 아래 sources를 따른다.
// 라이선스: 위키(S3·S4·S5·S6)에서 가져온 수치와 그것을 바꾼 부분은 CC BY-NC-SA 2.0 KR로 공개한다(원 저작자: 각 위키 기여자).
//   바꾼 내용: 표를 골라 옮기고 단위를 '분'으로 통일, 문장은 우리 말로 다시 씀. 앱 코드는 이 라이선스와 별개다.
// 가공품 레시피·제조 시간·주문 가격은 공개 자료에서 확인하지 못해 비워 두고 사용자가 채운다.
// verified: "official" = 공식/공공 확인, "wiki" = 커뮤니티 위키(2020년 무렵, 최신과 다를 수 있음)

export const meta = {
  id: "realfarm",
  name: "레알팜",
  guildWord: "두레",
  note: "재배 시간은 위키 값을 실제 시간으로 보고 계산합니다(미확인 가정).",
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

export const crops = rows.map(([name, category, seedMin, seedlingMin, nutSeed, nutSeedling, priceHigh, priceTop, season, temp]) => ({
  name, category, seedMin, seedlingMin, nutSeed, nutSeedling, priceHigh, priceTop, season, temp, source: "S3", verified: "wiki",
}));

// 기준가 배율: 기본농장 특급 = 1. 하급·중급은 확인 못 함(null).
export const grades = [
  { id: "low", name: "하급", mult: null },
  { id: "mid", name: "중급", mult: null },
  { id: "high", name: "상급", usePrice: "priceHigh" },
  { id: "top", name: "특급", mult: 1 },
  { id: "eco-top", name: "친환경 특급", mult: 1.8 },
  { id: "nopest", name: "무농약", mult: 4 },
  { id: "organic", name: "유기농", mult: 6 },
];

export const marketRange = { min: 0.25, max: 4, source: "S5", verified: "unverified" };
export const gradeSource = { source: "S3·S6", verified: "wiki" }; // 위 grades 배율의 출처

export const guide = [
  { title: "등급을 올리는 법", verified: "wiki", source: "S1·S3",
    body: "온도, 양분, 수분을 맞추면 생육치가 올라 좋은 등급이 나올 확률이 커집니다. 물뿌리개, 생육 개선제, 오리 효과, 기술 능력치가 도움이 됩니다. 생육치를 가득 채워도 특급이 꼭 나오지는 않습니다." },
  { title: "언제 팔까", verified: "official", source: "S1·S2",
    body: "시세는 모두가 판 양에 따라 움직입니다. 많이 팔리는 작물은 값이 내려가고, 덜 팔린 작물은 올라갑니다. 창고에 두었다가 기준가보다 높을 때 파세요. 위키에는 기준가의 1/4배에서 4배까지 움직인다고 나오지만 확인하지 못했습니다." },
  { title: "철 맞춰 심기", verified: "official", source: "S1·S3",
    body: "날씨는 실제 지역 기록을 바탕으로 하므로 달마다 노지에서 키울 수 있는 작물이 다릅니다. 작물표의 '노지 시기'와 '적정 온도'를 보세요. 철이 아닐 때는 온실이나 터널을 씁니다." },
  { title: "하루 할 일", verified: "wiki", source: "S4",
    body: "품앗이는 하루 5번이고 밤 0시에 다시 채워집니다. 일일 퀘스트는 받은 때로부터 24시간마다 새로 나옵니다. 도전 퀘스트는 6시간마다 3개씩 나옵니다. 알림 화면에 등록해 두면 놓치지 않습니다." },
  { title: "두레(길드)", verified: "wiki", source: "S4",
    body: "두레를 만들려면 Lv 40 이상, 기본농장 달인 작물 10종 이상, 품앗이 포인트 7000 이상이 필요합니다. 두레 연구소 채종포에서 10세대까지 육종하면 찰벼, 흑미벼, 모시풀, 목화, 닥나무 모종을 얻습니다." },
  { title: "이벤트", verified: "official", source: "S1",
    body: "이벤트는 '잔치'라는 이름으로 돌아가며 열립니다(빙고, 선물공방 등). 정확한 일정은 게임 안 공지를 확인하고, 알림 화면에 직접 등록하세요." },
];

// 출처. 값마다 source에 이 기호를 남긴다(여러 개면 ·). author·date(글 날짜)·checked(우리가 확인한 날)·license·changed(우리가 바꾼 것)
// kind: wiki 위키, official 공식/공공, community 카페·블로그 글, calculator 남의 계산기(공식만 참고, 코드·글·화면은 가져오지 않음)
const C = "2026-12-23";
export const sources = {
  S1: { name: "App Store 레알팜 소개", author: "네오게임즈(개발사)", date: null, checked: C, url: "https://apps.apple.com/kr/app/id1067716366", license: "저작권 개발사", changed: "사실만 우리 말로 요약", kind: "official" },
  S2: { name: "한국콘텐츠진흥원 WelCon 레알팜", author: "한국콘텐츠진흥원", date: null, checked: C, url: "https://welcon.kocca.kr/en/directory/content/real-farm--799", license: "표기 없음", changed: "사실만 우리 말로 요약", kind: "official" },
  S3: { name: "읽기전용위키 레알팜/작물", author: "위키 기여자", date: "2020년 무렵", checked: C, url: "https://readonly.wiki/w/%EB%A0%88%EC%95%8C%ED%8C%9C/%EC%9E%91%EB%AC%BC", license: "CC BY-NC-SA 2.0 KR", changed: "작물표를 골라 옮기고 단위를 분으로 통일", kind: "wiki" },
  S4: { name: "읽기전용위키 레알팜", author: "위키 기여자", date: "2020년 무렵", checked: C, url: "https://readonly.wiki/w/%EB%A0%88%EC%95%8C%ED%8C%9C", license: "CC BY-NC-SA 2.0 KR", changed: "사실만 우리 말로 요약", kind: "wiki" },
  S5: { name: "나무위키 레알팜(검색 요약만)", author: "위키 기여자", date: null, checked: C, url: "https://namu.wiki/w/%EB%A0%88%EC%95%8C%ED%8C%9C", license: "CC BY-NC-SA 2.0 KR", changed: "시세 폭 수치만", kind: "wiki" },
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
  S16: { name: "타임공장 수익 계산기(m.site.naver.com/2kvh7)", author: "runhani-rivi(깃허브)", date: "2026-11-06(마지막 커밋)", checked: C, url: "https://runhani-rivi.github.io/real-farm-calculator/", license: "라이선스 파일 없음(코드 재사용 안 함)", changed: "추가 생산 확률·알바비·제조비 계산 방식만 참고", kind: "calculator" },
  S17: { name: "Farmformation 강화 도우미·제조 수익", author: "Farmformation(ba4sung, 깃허브)", date: "2026-08-06(마지막 커밋)", checked: C, url: "https://ba4sung.github.io/", license: "© Farmformation, 라이선스 파일 없음(코드 재사용 안 함)", changed: "강화 단계별 성공률 표와 계산 방식만 참고", kind: "calculator" },
  S18: { name: "분충 님 의상시뮬레이션(S8 엑셀의 「의상 시뮬레이션」 시트가 출처로 적음)", author: "분충 님", date: null, checked: null, url: null, license: "표기 없음", changed: "S8 엑셀을 거쳐 의상별 체력·기술, 강화·옵션·세트 표와 계산 방식만 참고해 우리 코드로 새로 만듦. 원본은 우리가 직접 보지 못함", kind: "calculator" },
};

// 데이터 라이선스(앱 정보 화면에 보임)
export const dataLicense = {
  name: "CC BY-NC-SA 2.0 KR", url: "https://creativecommons.org/licenses/by-nc-sa/2.0/kr/",
  note: "위키에서 가져온 수치와 그것을 바꾼 부분은 같은 라이선스로 공개합니다. 출처 기호 S3~S6·S11이 붙은 값이 해당됩니다.",
};

// 수확량 배율(위키, 미확인). 사용자가 계산기에서 고칠 수 있다.
export const yieldMultipliers = [
  { id: "field", name: "노지", mult: 1, source: "S6", verified: "wiki" },
  { id: "vinyl", name: "비닐하우스", mult: 1.15, source: "S6", verified: "wiki" },
  { id: "greenhouse", name: "온실(밭 2칸)", mult: 1.35, source: "S6", verified: "wiki" },
  { id: "big-greenhouse", name: "대형온실(밭 4칸)", mult: 1.7, source: "S6", verified: "wiki" },
  { id: "conqueror", name: "정복자의 밭", mult: 1.5, source: "S6", verified: "wiki" },
];

// 제조 규칙(위키, 미확인)
export const craftRules = { perBuilding: 5, perBuildingUpgradedMax: 10, pumasiPerHundredSkill: 1, source: "S4·S6", verified: "wiki" };

// 레시피 책 처음 값. ken8990 블로그 계산기(S15)에서 이름이 확인된 12개. 시간·값은 비우고 사용자가 채운다.
// inputs는 완성품 1개당 재료 수. "골드"는 기계 1회 가동비(5개 기준)를 1개당으로 나눈 값.
const R = (facility, inputs, gold, source = "S15", note) => ({ facility, minutes: null, inputs: { ...inputs, "골드": gold }, price: null, source, verified: "unverified", ...(note && { note }) });
const TIME_NOTE = "제조 시간은 기술에 따라 달라 비워 두었습니다. 내 값을 넣으세요.";
export const defaultRecipes = {
  "타임리프": { ...R("입자가속기", { "시간의 균열": 1, "고농축 미네랄": 3 }, 180, "S7·S8·S15"),
    note: "제조 시간은 기록마다 다릅니다: 기술 250일 때 32분(2012), 3손 29분·5손 약 20분(위키). 내 기술에 맞게 넣으세요. 골드는 입자가속기 1회 900골드(5개)를 1개당으로 나눈 값입니다." },
  "시간의 균열": R("가마솥", { "고농축 미네랄": 1, "밀": 3 }, 200, "S15", TIME_NOTE),
  "고농축 미네랄": R("가마솥", { "미네랄": 3 }, 240, "S15", TIME_NOTE),
  "농축 발효 아미노산": R("가마솥", { "아미노산": 3 }, 120, "S15", TIME_NOTE),
  "키토산": R("가마솥", { "농축 발효 아미노산": 1, "미네랄": 1 }, 280, "S15", TIME_NOTE),
  "고농축 타우린": R("가마솥", { "키토산": 1, "레알초": 1 }, 300, "S15", TIME_NOTE),
  "효소": R("가마솥", { "키토산": 1, "농축 발효 아미노산": 2 }, 320, "S15", TIME_NOTE),
  "천연 호르몬 앰플": R("가마솥", { "효소": 1, "고농축 미네랄": 2, "농축 발효 아미노산": 2 }, 360, "S15", TIME_NOTE),
  "강화석": R("가마솥", { "고농축 미네랄": 2, "레알초": 2 }, 400, "S15·S17", TIME_NOTE),
  "회복제": R("약탕기", { "고농축 타우린": 1, "키토산": 1 }, 300, "S15·S17", TIME_NOTE),
  "생육개선제": R("미생물 배양기", { "액비": 1, "천연 호르몬 앰플": 1 }, 390, "S15·S17", TIME_NOTE),
  "액비": R("퇴비발효장", { "MN102(이름 미확인)": 1, "효소": 1 }, 300, "S15", "재료 하나는 원본 계산기에 그림으로만 있어 이름을 확인하지 못했습니다. " + TIME_NOTE),
};


// 알림 빠른 등록 틀
export const reminderPresets = [
  { label: "품앗이 다시 채워짐(밤 0시)", time: "00:00", repeat: "daily" },
  { label: "도전 퀘스트 확인", time: "06:00", repeat: "every6h" },
];

export { tamjakCrops, timeleafBrackets, timeleafBracketsSource, treeMonths, treeMonthsSource, costume } from "./excel.js";
// 엑셀 계산기의 상수(입자가속기 단계표, 고옷 기대 개수, 보따 공식)는 core/realfarm.js에 있고 출처는 calcSources를 따른다.
export const calcSources = { tamjak: "S8·S11·S12·S13·S14", timeleafMake: "S8·S15·S16·S17", bodda: "S9", goot: "S10", craft: "S4·S6·S7·S15", crop: "S3·S6", enhance: "S17", costume: "S8·S18", recipes: "S15·S17·S7" };
