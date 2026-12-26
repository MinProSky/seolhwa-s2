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

// group: 주제. 초보에게 먼저 필요한 것부터 놓는다. 글은 body(한 문단)나 tips(한 줄씩) 가운데 하나로 쓴다.
export const guide = [
  { group: "처음 시작", title: "처음에 신경 쓸 것", verified: "unverified", source: "S31·S34·S36·S39",
    facts: [["먼저 올릴 능력치", "기술"]],
    tips: ["능력치는 기술부터 올리세요. 기술이 높으면 품앗이를 받을 때 물건이 더 많이 나옵니다.",
      "강화와 쥬얼리박은 운에 달려 있습니다. 초반에는 큰돈을 쓰지 마세요.",
      "친환경 농장은 체력이 많이 들고 거름도 따로 만들어야 합니다. 돈과 레벨이 넉넉해진 뒤에 시작해도 됩니다."] },
  { group: "처음 시작", title: "레알 모으고 쓰기", verified: "wiki", source: "S31·S34",
    facts: [["레벨 45 집에 드는 레알", "636개"], ["레벨 45 연구소에 드는 레알", "310개"], ["레알 쿠폰 1장이 되는 조각", "99개"], ["레알 쿠폰을 쓸 수 있는 날", "60일"]],
    tips: ["레벨 45에 집과 연구소를 올리는 데 레알이 약 946개(집 636, 연구소 310) 듭니다. 미리 모아 두세요.",
      "레알 쿠폰 조각은 99개가 모이면 저절로 쿠폰이 됩니다. 쿠폰은 60일이 지나면 사라지니 그 전에 쓰세요."] },
  { group: "처음 시작", title: "퀘스트 끝낼 때", verified: "unverified", source: "S31·S40",
    facts: [["도전 퀘스트 작물이 있어야 하는 곳", "창고"], ["하루경험·하루레알 장신구를 차는 때", "일일 퀘스트 시작 전부터 끝까지"]],
    tips: ["도전 퀘스트에서 달라는 작물은 창고에 있어야 끝낼 수 있습니다. 거두자마자 팔지 마세요.",
      "하루경험, 하루레알이 붙은 장신구는 일일 퀘스트를 시작하기 전부터 끝낼 때까지 차고 있으라는 글이 있습니다."] },
  { group: "처음 시작", title: "게임 속 시간", verified: "wiki", source: "S4",
    facts: [["게임 속 하루", "현실 1분"], ["게임 속 한 달", "현실 약 30분"], ["게임 속 1년", "현실 6시간 5분(윤년 6시간 6분)"]],
    body: "현실 1분이 게임 속 하루입니다. 현실 1시간이면 약 두 달, 6시간 5분(윤년은 6시간 6분)이면 1년이 지납니다. 현실 약 30분이 게임 속 한 달이니, 심기 전에 게임 속 달을 확인하세요." },
  { group: "처음 시작", title: "초기화 시각", verified: "official", source: "S19·S20·S23",
    body: "광산 일일 미션과 잔치 게임 참여 횟수는 매일 0시에 초기화됩니다. 일일 퀘스트도 0시 기준으로 하루 한 번 새로 나옵니다. 광산 탐사 기록과 월간 미션은 매월 1일 0시이고, 첫 초기화는 2027년 2월 1일입니다(1월 1일에는 그대로)." },
  { group: "돈 벌기", title: "초보는 알바부터", verified: "wiki", source: "S36·S45",
    facts: [["초보에게 먼저 권하는 돈벌이", "알바"]],
    tips: ["농사만으로는 큰돈을 벌기 어렵습니다. 돈이 없을 때는 이웃의 기계에 품앗이를 해 주고 골드를 받는 알바부터 하세요.",
      "모집글에 적힌 기계와 받는 돈, 끝난 뒤 할 일을 먼저 읽으세요. 밭이 아니라 기계에 해 주어야 합니다.",
      "모은 돈으로 재료 얻기, 제작처럼 밑천이 드는 일로 넘어가세요."] },
  { group: "돈 벌기", title: "언제 팔까", verified: "official", source: "S1·S2",
    body: "시세는 모두가 판 양에 따라 움직입니다. 많이 팔리는 작물은 값이 내려가고, 덜 팔린 작물은 올라갑니다. 급하지 않으면 창고에 두었다가 기준가보다 높을 때 파세요." },
  { group: "돈 벌기", title: "시세 폭과 등급별 값", verified: "wiki", source: "S3",
    facts: [["시세가 움직이는 폭", "기준가의 1/4~4배"], ["시세가 바뀌는 간격", null], ["극상 등급 배율", null], ["기본 상급 배율", "0.6배"], ["친환경 상급 배율", "1배"], ["친환경 특급 배율", "1.8배"], ["무농약 배율", "4배"], ["유기농 배율", "6배"]],
    body: "시세는 기준가의 1/4배에서 4배까지 움직입니다. 기본 농장 특급을 1로 보면 기본 상급은 0.6배, 친환경 상급은 1배, 친환경 특급은 1.8배, 무농약은 4배, 유기농은 6배입니다. 시세가 바뀌는 간격과 극상 등급의 배율은 아직 확인하지 못했습니다." },
  { group: "돈 벌기", title: "갈아엎기로 재료 얻기", verified: "unverified", source: "S34·S35·S38·S41·S45",
    facts: [["알로에를 갈아엎으면 나오는 재료", "고농축 미네랄"], ["알로에를 갈아엎는 데 필요한 레벨", "20"]],
    tips: ["심은 작물을 거두지 않고 갈아엎으면 재료가 나올 때가 있습니다. 이 재료를 파는 것을 줄여서 갈엎이라고 합니다.",
      "작물마다 나오는 재료가 다릅니다. 처음에는 고농축 미네랄이 나오는 알로에를 권합니다. 레벨 20부터 할 수 있습니다.",
      "체력이 많이 들고, 재료가 더 나오는 밭 드롭 장비는 비쌉니다. 조금만 해 보고 재료값이 씨앗값과 회복제값보다 큰지 보세요."] },
  { group: "돈 벌기", title: "거래 단위(소덩, 대덩)", verified: "unverified", source: "S27·S35",
    facts: [["소덩 한 묶음", "99개"], ["대덩 한 묶음", "396개"]],
    tips: ["소덩(소량)은 99개, 대덩(대량)은 396개 묶음입니다. 소덩 4개가 대덩 1개입니다.",
      "값을 200/800처럼 적으면 앞은 소덩, 뒤는 대덩 값입니다. 거래를 끝내기 전에 개수와 값을 다시 보세요."] },
  { group: "작물", title: "처음에 심기 쉬운 작물", verified: "unverified", source: "S36·S39·S45",
    facts: [["초보가 키우기 쉬운 작물", "고추"]],
    tips: ["고추는 하급 밑거름만으로도 키울 수 있어 초보에게 권하는 글이 여럿입니다. 다만 큰돈이 되는 작물은 아닙니다.",
      "보일러가 없으면 따뜻해야 자라는 작물은 피하세요. 작물표에서 적정 온도를 먼저 보세요."] },
  { group: "작물", title: "모종으로 심기", verified: "wiki", source: "S3·S39",
    facts: [["모종을 만드는 곳", "육모장"]],
    tips: ["모종은 씨앗보다 자라는 시간이 짧습니다. 좋은 등급을 얻기에도 유리합니다.",
      "상토배합실에서 상토를 만들고, 육모장에서 씨앗과 상토로 모종을 만듭니다."] },
  { group: "작물", title: "철 맞춰 심기", verified: "official", source: "S1·S3",
    body: "날씨는 실제 지역 기록을 바탕으로 하므로 달마다 바깥 밭(노지)에서 키울 수 있는 작물이 다릅니다. 작물표의 '심는 때'와 '적정 온도'를 보세요. 추운 철에는 온실이나 터널을 씁니다." },
  { group: "작물", title: "등급을 올리는 법", verified: "wiki", source: "S1·S3",
    facts: [["좋은 등급이 잘 나오는 조건", "온도·양분·수분 맞추기"], ["생육치를 가득 채웠을 때", "특급이 꼭 나오지는 않음"]],
    body: "온도, 양분, 수분을 맞추면 생육치가 올라 좋은 등급이 나올 확률이 커집니다. 물뿌리개, 생육 개선제, 오리 효과, 기술 능력치가 도움이 됩니다. 생육치를 가득 채워도 특급이 꼭 나오지는 않습니다." },
  { group: "작물", title: "온실과 보온", verified: "wiki", source: "S32·S36",
    facts: [["비닐하우스 레벨", "21"], ["비닐하우스가 지켜 주는 온도", "5℃"], ["온실 레벨", "29"], ["온실이 지켜 주는 온도", "10℃"], ["대형 온실 레벨", "46"]],
    tips: ["비닐하우스는 레벨 21부터이고 5℃까지, 온실은 레벨 29부터이고 10℃까지 지켜 줍니다. 대형 온실은 레벨 46부터입니다.",
      "난방 시설은 설치할 때 레알이 듭니다. 대형 온실을 지을 생각이면 그때까지 아끼라는 글이 있습니다."] },
  { group: "공장과 제작", title: "품앗이 받고 만들기", verified: "wiki", source: "S31·S35",
    facts: [["품앗이로 1개 더 나오는 기술", "100까지"], ["품앗이로 5개 더 나오는 기술", "401부터 500까지"]],
    tips: ["제조 중인 시설에 이웃이 품앗이를 해 주면 더 나옵니다. 기술 100까지는 1개, 그 뒤로 100마다 1개씩 늘어 500까지는 5개입니다.",
      "지금 만드는 개수보다 많이 늘지는 않습니다. 4개를 만들면 품앗이로도 4개까지만 더 나옵니다."] },
  { group: "공장과 제작", title: "처음에 만들기 좋은 것", verified: "wiki", source: "S45",
    facts: [["품앗이 없이도 남는 물건", "상토, 체력 회복제"], ["체력 회복제를 만드는 레벨", "17"]],
    tips: ["상토는 레벨이 낮아도 만들 수 있고, 품앗이를 받지 않아도 남는다고 합니다. 체력 회복제는 레벨 17부터입니다.",
      "시세는 늘 바뀝니다. [계산] 메뉴의 공장 1회 손익에 지금 값을 넣어 보고 만드세요."] },
  { group: "공장과 제작", title: "타임리프 만들기 전에", verified: "wiki", source: "S35·S45",
    facts: [["타임리프를 만들기 시작할 기술", "301부터"]],
    tips: ["입자가속기에서 타임리프 1개를 만드는 데 고농축 미네랄 3개와 시간의 균열 1개가 듭니다.",
      "품앗이를 받지 않으면 손해입니다. 품앗이를 받아도 기술 301은 되어야 남고, 제대로 벌려면 401을 넘기라고 합니다."] },
  { group: "공장과 제작", title: "한 번에 모두 거두기", verified: "official", source: "S42",
    tips: ["일괄 제조를 켠 시설은 다 만든 같은 물건을 한 번 눌러 모두 거둘 수 있습니다.",
      "가방에 모두 들어갈 자리가 있어야 합니다. 모자라면 거둘 수 없으니 먼저 비우세요."] },
  { group: "친환경과 종자", title: "친환경 농장 주의할 점", verified: "wiki", source: "S31·S34",
    facts: [["친환경 농장에 드는 체력", "일반 농장의 두 배 이상"]],
    tips: ["일반 농장의 거름은 쓸 수 없습니다. EM 거름으로 바꾸어 써야 합니다.",
      "장비를 잘 맞춰도 체력이 일반 농장의 두 배 이상 든다고 합니다. 체력 회복제를 넉넉히 준비하세요."] },
  { group: "친환경과 종자", title: "종자 연구", verified: "wiki", source: "S33·S37",
    facts: [["종자를 받을 수 있는 세대", "10세대"], ["종자를 받는 데 필요한 수치", "다섯 가지 모두 95 넘게"], ["남겨 둘 작물 수", "4개 이상"]],
    tips: ["10세대에서 발아율, 연속성, 균일도, 생산력, 적응력이 모두 95를 넘어야 종자를 받아 키울 수 있습니다.",
      "키운 작물은 4개 이상 창고에 남겨 두세요. 다 쓰면 처음부터 다시 연구해야 할 수 있습니다."] },
  { group: "이웃과 두레", title: "알바와 맞품", verified: "wiki", source: "S26·S27·S36·S45",
    facts: [["알바가 끝난 뒤 할 일", "바로 이웃 끊기"], ["이웃 수 한도", "100명"]],
    tips: ["알바는 이웃의 기계에 품앗이를 5번 해 주고 돈을 받는 일입니다. 이웃은 100명까지라서, 끝나면 바로 이웃을 끊어 자리를 비워 줍니다.",
      "맞품은 서로 해 주는 것입니다. 기품은 기계에, 힐품은 죽은 작물에, 막품은 아무 데나 해 주는 품앗이입니다.",
      "방명록을 쓰지 말라는 이웃도 있으니 공지를 먼저 읽으세요."] },
  { group: "이웃과 두레", title: "두레(길드)", verified: "wiki", source: "S4·S36·S46",
    facts: [["두레 만들 때 레벨", "40 이상"], ["두레 만들 때 달인 작물", "10종 이상"], ["두레 만들 때 품앗이 포인트", "7000 이상"], ["채종포에서 모종을 얻는 세대", "10세대"], ["채종포에서 얻는 모종", "찰벼·흑미벼·모시풀·목화·닥나무"], ["직판장 보상을 받는 조건", "한 줄을 모두 채우기"]],
    tips: ["협동 퀘스트에 참여하면 쥬얼리박 같은 보상을 받습니다. 직판장은 한 줄을 모두 채워야 보상이 나오니 두레 사람들과 맞춰 넣으세요.",
      "두레를 직접 만들려면 레벨 40, 기본농장 달인 작물 10종, 품앗이 포인트 7000이 넘어야 합니다.",
      "두레 연구소 채종포에서 10세대까지 연구해 채종에 성공하면 찰벼, 흑미벼, 모시풀, 목화, 닥나무 모종을 얻습니다."] },
  { group: "이벤트와 넓히기", title: "10월 5일 확장 할인", verified: "official", source: "S43·S44",
    tips: ["2024년과 2026년에는 10월 5일 하루 동안 가방, 지하실, 코티지정원을 넓히는 값을 10% 깎아 주었습니다. 해마다 하는지는 공지로 확인하세요."] },
  { group: "이벤트와 넓히기", title: "코티지정원 짓기", verified: "wiki", source: "S32·S34",
    facts: [["코티지정원 레벨", "51"], ["코티지정원 값", "3억 골드"]],
    tips: ["레벨 51부터 3억 골드에 지을 수 있습니다. 한 번 지으면 없앨 수 없습니다.",
      "효과가 있는 조경을 코티지정원으로 옮기면 농장 땅을 아낄 수 있습니다."] },
];

// facts: '확인 필요'를 눌렀을 때 고르는 [항목, 지금 앱의 값(모르면 null)]. 공식으로 확인한 것은 넣지 않는다.
// 하루 할 일. daily: 공식 공지나 설화S2의 확인으로 한국 시간 0시 초기화를 아는 것만 true(날이 바뀌면 저절로 비움). id는 저장에 쓰니 바꾸지 않는다.
export const todos = [
  { id: "mine", name: "광산 일일 미션", daily: true, verified: "official", source: "S19·S20", note: "" },
  { id: "party", name: "잔치 게임 참여", daily: true, verified: "official", source: "S19·S20", note: "잔치가 열릴 때만 있습니다." },
  { id: "pumasi", name: "품앗이 5번", verified: "wiki", source: "S4", note: "0시에 다시 채워진다고 합니다.", facts: [["품앗이 하루 횟수", "5번"], ["품앗이가 다시 채워지는 때", "0시"]] },
  { id: "moai", name: "모아이 새싹 물주기", daily: true, verified: "unverified", source: "S28·S29·S30", note: "한 새싹에게 7일 동안 하루도 빠짐없이 물을 주면 레알을 받고 석상 레벨이 오른다고 합니다.", facts: [["모아이 새싹 하나를 키우는 날수", "7일"]] },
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
  S28: { name: "라운지 글 「모아이석상 잘아시는분~~」의 답글", author: "라운지 이용자", date: "2022-01-11", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/449449", license: "표기 없음", changed: "7일 동안 매일 물주기와 보상만 우리 말로 요약. S29와 내용이 같음. 다시 할 수 있는 시각은 S30에서 봄", kind: "community" },
  S29: { name: "라운지 글 「모아이석상」의 답글", author: "라운지 이용자", date: "2022-01-13", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/450922", license: "표기 없음", changed: "물주기를 거르지 않아야 한다는 것과 보상만 우리 말로 요약", kind: "community" },
  S30: { name: "모아이 초기화 시각(매일 밤 12시)과 코티지정원 수리(적어도 7일 안에 한 번)", author: "설화S2가 게임에서 확인", date: "2026-12-26", checked: C4, url: null, license: "해당 없음", changed: "그대로 씀. 수리하지 않으면 어떻게 되는지는 공개 자료에서 찾지 못함", kind: "owner" },
  S31: { name: "나무위키 레알팜(옮김 사이트 namu.moe)", author: "위키 기여자", date: "2026-11-26", checked: C4, url: "https://www.namu.moe/w/%EB%A0%88%EC%95%8C%ED%8C%9C", license: "CC BY-NC-SA 2.0 KR", changed: "사실만 우리 말로 요약. S4와 같은 글의 새 판이라 둘을 한 곳으로 셈", kind: "wiki" },
  S32: { name: "나무위키 레알팜/건물(옮김 사이트 namu.moe)", author: "위키 기여자", date: "2026-11-30", checked: C4, url: "https://www.namu.moe/w/%EB%A0%88%EC%95%8C%ED%8C%9C/%EA%B1%B4%EB%AC%BC", license: "CC BY-NC-SA 2.0 KR", changed: "시설 레벨, 온도, 값만 옮김", kind: "wiki" },
  S33: { name: "나무위키 레알팜/종자연구(옮김 사이트 namu.moe)", author: "위키 기여자", date: "2026-10-17", checked: C4, url: "https://www.namu.moe/w/%EB%A0%88%EC%95%8C%ED%8C%9C/%EC%A2%85%EC%9E%90%EC%97%B0%EA%B5%AC", license: "CC BY-NC-SA 2.0 KR", changed: "종자를 받는 조건과 남겨 둘 수만 우리 말로 요약", kind: "wiki" },
  S34: { name: "라운지 공략 「레알팜 정착 공략집(4차개정판)」", author: "라운지 이용자", date: "2022-02-09", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/475134", license: "표기 없음", changed: "능력치, 레벨 45 준비, 갈아엎기, 조경 옮기기만 우리 말로 요약", kind: "community" },
  S35: { name: "라운지 공략 「탐공장 공략 및 탐작,갈엎러 전반적인 이야기」", author: "라운지 이용자", date: "2022-02-22", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/487788", license: "표기 없음", changed: "품앗이 개수와 재료 비율만 옮기고 시세는 옮기지 않음", kind: "community" },
  S36: { name: "라운지 공략 「레알팜 할 때 하루 세 번씩 다짐해야 할 십계명」", author: "라운지 이용자", date: "2021-07-18", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/298724", license: "표기 없음", changed: "초보 작물, 강화 주의, 난방, 알바만 우리 말로 요약", kind: "community" },
  S37: { name: "라운지 공략 「나만의 노하우와 계획」", author: "라운지 이용자", date: "2022-10-06", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/953859", license: "표기 없음", changed: "종자 작물을 4개 이상 남긴다는 것만 옮김. S33과 내용이 같음", kind: "community" },
  S38: { name: "인벤 「레알팜의 초반 공략편」", author: "인벤 이용자", date: "2015-06-03", checked: C4, url: "https://www.inven.co.kr/board/mini/4222/739", license: "표기 없음", changed: "갈아엎기로 재료가 나온다는 것과 작물만 옮김", kind: "community" },
  S39: { name: "헝그리앱 「레알팜 초보자를 위한 안내서」", author: "헝그리앱 이용자", date: "2012-08-26", checked: C4, url: "http://m.hungryapp.co.kr/bbs/bbs_view.php?bcode=realfarm&cat=001&pid=26391", license: "표기 없음", changed: "기술 우선, 고추, 모종만 우리 말로 요약. 오래된 숫자는 쓰지 않음", kind: "community" },
  S40: { name: "겜톡톡 「레알팜의 장비에 대해 알아보자! 일반 악세사리 (1) 편」", author: "겜톡톡 이용자", date: null, checked: C4, url: "https://www.gametalktalk.com/talk/view/4668054/index.vt", license: "표기 없음", changed: "장신구를 차고 있어야 하는 때만 옮김", kind: "community" },
  S41: { name: "블로그 「레알팜 갈엎 방법 및 갈엎으로 돈벌기」", author: "블로그 글", date: "2016-10-07", checked: C4, url: "http://wjdqhdmlqhemsrjt.blogspot.com/2016/10/blog-post.html", license: "표기 없음", changed: "갈아엎기에 좋은 작물과 체력만 우리 말로 요약", kind: "community" },
  S42: { name: "공식 라운지 「6/9 (목) 정기점검 및 클라이언트 패치 안내」", author: "네오게임즈(GM이영희)", date: "2022-06-08", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/656185", license: "저작권 개발사", changed: "일괄수거 조건만 우리 말로 요약", kind: "official" },
  S43: { name: "공식 라운지 「10월 05일 (토) 레알리 12주년 하루 잔치 예고」", author: "네오게임즈(운영자)", date: "2024-09-25", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/4814500", license: "저작권 개발사", changed: "확장 할인만 우리 말로 요약", kind: "official" },
  S44: { name: "공식 라운지 「10월 05일 (월) 레알리 14주년 하루 잔치 예고」", author: "네오게임즈(운영자)", date: "2026-10-02", checked: C4, url: "https://game.naver.com/lounge/REAL_FARM/board/detail/8276326", license: "저작권 개발사", changed: "확장 할인만 우리 말로 요약", kind: "official" },
  S45: { name: "나무위키 레알팜/돈벌이(옮김 사이트 namu.moe)", author: "위키 기여자", date: "2026-10-14", checked: C4, url: "https://www.namu.moe/w/%EB%A0%88%EC%95%8C%ED%8C%9C/%EB%8F%88%EB%B2%8C%EC%9D%B4", license: "CC BY-NC-SA 2.0 KR", changed: "알바, 갈아엎기, 제작의 조건만 우리 말로 요약하고 시세는 옮기지 않음", kind: "wiki" },
  S46: { name: "나무위키 레알팜/두레 시스템(옮김 사이트 namu.moe)", author: "위키 기여자", date: "2026-07-15", checked: C4, url: "https://www.namu.moe/w/%EB%A0%88%EC%95%8C%ED%8C%9C/%EB%91%90%EB%A0%88%20%EC%8B%9C%EC%8A%A4%ED%85%9C", license: "CC BY-NC-SA 2.0 KR", changed: "협동 퀘스트, 직판장, 채종포의 조건만 우리 말로 요약", kind: "wiki" },
};

// 데이터 라이선스(앱 정보 화면에 보임)
export const dataLicense = {
  name: "CC BY-NC-SA 2.0 KR", url: "https://creativecommons.org/licenses/by-nc-sa/2.0/kr/",
  note: "출처 기호 S3·S4·S6·S11·S22·S31·S32·S33·S45·S46이 붙은 값이 해당됩니다.",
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


// 내 알람 틀. id 1(모아이)과 2(코티지정원)는 core/alarms.js와 푸시 서버가 아는 번호라 바꾸지 않는다. time은 30분 칸(42는 21:00), every는 몇 칸마다(48이 하루)
export const reminderPresets = [
  { id: 1, name: "모아이", time: 42, every: 48 },
  { id: 2, name: "코티지정원 수리", time: 42, every: 336 },
  { name: "품앗이 다시 채워짐", time: 0, every: 48 },
  { name: "도전 퀘스트 확인", time: 12, every: 12 },
];

// 엑셀 계산기의 상수(입자가속기 단계표, 고옷 기대 개수, 보따 공식)는 core/realfarm.js에 있고 출처는 calcSources를 따른다.
export const calcSources = { tamjak: "S8·S11·S12·S13·S14", make: "S8·S15·S17·S26·S27", bodda: "S9", goot: "S10", craft: "S4·S6·S7·S15·S26·S27", guide: "S1·S2·S3·S4·S8·S19·S20·S23·S24·S26·S27·S28·S29·S30·S31·S32·S33·S34·S35·S36·S37·S38·S39·S40·S41·S42·S43·S44·S45·S46", alarms: "S4·S28·S29·S30", events: "S19·S21", manual: "S4·S22·S25·S26", enhance: "S17", costume: "S8·S18", recipes: "S15·S17·S7" };
