// '확인 필요' 표시를 눌렀을 때 고를 값과, 게임에서 보낼 짧은 문장을 만든다. 보내거나 저장하지 않는다.
import { CATS, TOWERS } from "./factory.js";
import { COSTUME_SLOTS, ENHANCE, GOOT, cutMinutes } from "./realfarm.js";

export const dur = (min, m = Math.round(min)) => (min == null ? "—" : m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);
const time = (min) => (min == null ? null : dur(min));
const won = (n) => (n == null ? null : `${n.toLocaleString("ko-KR")}골드`);

// kind마다 [이름, [[항목, 지금 앱의 값(없으면 null)]]] 목록. 이름이 빈 글자면 항목만으로 뜻이 통한다
const FACTS = {
  guide: (G, title) => [["", G.guide.find((g) => g.title === title).facts]],
  todo: (G, id) => [["", G.todos.find((t) => t.id === id).facts]],
  crops: (G) => G.crops.map((c) => [c.name, [["재배 시간", time(c.seedMin)], ["모종 시간", time(c.seedlingMin)], ["상급가", won(c.priceHigh)], ["특급가", won(c.priceTop)], ["심는 때", c.season], ["적정 온도", c.temp]]]),
  levels: (G) => G.crops.map((c) => { const lv = G.tamjakCrops.find((x) => x.name === c.name)?.lv, wiki = G.wikiLevels[c.name]; return [c.name, [["심는 레벨", lv ? `${lv}레벨${wiki ? `(위키는 ${wiki}레벨)` : ""}` : null]]]; }),
  trees: (G) => {
    const months = {};
    for (const [m, list] of Object.entries(G.treeMonths)) for (const n of list) (months[n] ??= []).push(`${m}월`);
    return Object.entries(months).sort(([a], [b]) => a.localeCompare(b, "ko")).map(([n, m]) => [n, [["심는 달", m.join("·")]]]);
  },
  tamjak: (G, name) => {
    const c = G.tamjakCrops.find((x) => x.name === name), m = cutMinutes(c);
    return [[name, [["특 기준가", won(c.price)], ["기준 시간", time(m.base)], ["3단축 시간", time(m.t3)], ["3단축 요구기술", c.req3 ?? null], ["6단축 시간", time(m.t6)], ["6단축 요구기술", c.req6 ?? null], ["레벨", c.lv ?? null]]]];
  },
  tamjaks: (G) => G.tamjakCrops.flatMap((c) => FACTS.tamjak(G, c.name)),
  leaf: (G) => [["", G.timeleafBrackets.map(([from, to, n]) => [`재배 ${dur(from)}~${dur(to)} 타임`, `${n}개`])]],
  goot: () => [["", [["sun", "썬"], ["shirt", "셔츠"], ["pants", "바지"], ["helm", "헬"], ["shoes", "슛"], ["jjol", "쫄"]].map(([k, n]) => [`레알 ${GOOT.reals / 10000}만 개로 나오는 튼${n}`, `평균 ${GOOT.expect[k]}개`])
    .concat([[`레알 ${GOOT.reals / 10000}만 개에 드는 고옷`, `${GOOT.gootUsed.toLocaleString("ko-KR")}개`]])]],
  craft: () => [["", [["공장에서 재료가 드는 개수", "건물 칸만큼"], ["품앗이로 늘어난 개수의 재료", "안 듦"], ["고양이로 늘어난 개수의 재료", "안 듦"],
    ...[["siamese", "샴"], ["russian", "러시안 블루"], ["persian", "페르시안"]].map(([k, n]) => [`${n} 고양이가 한 번에 더 주는 개수`, `${CATS[k].join("~")}개`]),
    ...[["tower", "캣타워"], ["luxury", "럭셔리 캣타워"]].map(([k, n]) => [`${n}가 한 번에 더 주는 개수`, `${TOWERS[k].join("~")}개`])]]],
  recipes: (G) => Object.entries(G.defaultRecipes).map(([n, r]) => [n, [["재료(1개당)", Object.entries(r.inputs).map(([m, k]) => `${m} ${k}`).join(", ")], ["제조 시설", r.facility]]]),
  enhance: () => [["일반 장비", ENHANCE.normal, 10], ["튼튼 장비", ENHANCE.tough, 12]].map(([n, rates, life]) => [n, [...rates.map((p, i) => [`${i + 1}강 성공률`, `${p}%`]), ["내구", String(life)]]])
    .concat([["보호제", [["한 번 쓸 때 더해지는 성공률", `${ENHANCE.protectBonus}%p`]]]]),
  bodda: () => [["", [["보따 1마리가 하루에 주는 레알", "1레알"], ["보따 1마리 사는 값", "365레알"], ["금동이가 하루에 주는 레알", "15 또는 25레알"], ["복박 100개로 받는 레알", "8레알"]]]],
  costume: ({ costume: T }) => {
    const both = (rows) => rows.filter(([, hp, sk]) => hp || sk).map(([lv, hp, sk]) => [`${lv}강`, `체력 ${hp}, 기술 ${sk}`]), either = (rows) => rows.filter(([, hp, sk]) => hp || sk).map(([lv, hp, sk]) => [`${lv}강`, `체력 ${hp} 또는 기술 ${sk}`]);
    return [["의상 강화", both(T.enhance)], ["추체·추기 옵션", either(T.opt)], ["향추체·향추기 옵션", either(T.optHigh)], ["세트 옵션", either(T.set)], ["고마초 세트 옵션", either(T.setGomacho)],
      ["의상 규칙", [["옵션이 붙기 시작하는 강화", "5강"], ["향추체·향추기가 붙는 의상", "머리장식·장갑·부츠 계열, 메카닉, 고마초"], ["세트 옵션이 붙는 조건", "세 벌이 같은 세트"], ["세트 단계를 정하는 강화", "세 벌 중 가장 낮은 강화"]]],
      ...COSTUME_SLOTS.flatMap((s, i) => T.slots[s].map(([n, hp, sk]) => [`${["모자", "상의", "하의"][i]} ${n}`, [["0강 체력", String(hp)], ["0강 기술", String(sk)]]]))];
  },
  // 알바 한 사람이 5대까지 돕는 것(S26)은 확인된 값이라 넣지 않는다
  make: (G) => [["공장", [["기술에 따른 손 수", "1~100은 1손, 100마다 1손씩 늘어 최대 10손"], ["품앗이로 늘어나는 개수의 한도", "기계의 기본 생산 개수까지"], ["재료가 드는 개수", "기본 생산량만큼"], ["기계 1대가 한 번에 만드는 개수", "5~10개"]]], ...FACTS.recipes(G)],
};
export const factsOf = (G, kind, id) => FACTS[kind](G, id);
export const reportText = (name, [item, value]) => `설화봇 제보: ${name ? `${name} ` : ""}${item}, 앱 ${value ?? "값 없음"}, 게임에서 본 값: `;
