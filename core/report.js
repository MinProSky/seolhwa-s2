// '확인 필요' 표시를 눌렀을 때 고를 값과, 게임에서 보낼 짧은 문장을 만든다. 보내거나 저장하지 않는다.
import { GOOT, cutMinutes } from "./realfarm.js";

export const dur = (min, m = Math.round(min)) => (min == null ? "—" : m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);
const time = (min) => (min == null ? null : dur(min));
const won = (n) => (n == null ? null : `${n.toLocaleString("ko-KR")}골드`);

// kind마다 [이름, [[항목, 지금 앱의 값(없으면 null)]]] 목록. 이름이 빈 글자면 항목만으로 뜻이 통한다
const FACTS = {
  guide: (G, title) => [["", G.guide.find((g) => g.title === title).facts]],
  todo: (G, id) => [["", G.todos.find((t) => t.id === id).facts]],
  crops: (G) => G.crops.map((c) => [c.name, [["재배 시간", time(c.seedMin)], ["모종 시간", time(c.seedlingMin)], ["상급가", won(c.priceHigh)], ["특급가", won(c.priceTop)], ["심는 때", c.season], ["적정 온도", c.temp]]]),
  trees: (G) => {
    const months = {};
    for (const [m, list] of Object.entries(G.treeMonths)) for (const n of list) (months[n] ??= []).push(`${m}월`);
    return Object.entries(months).sort(([a], [b]) => a.localeCompare(b, "ko")).map(([n, m]) => [n, [["심는 달", m.join("·")]]]);
  },
  tamjak: (G, name) => {
    const c = G.tamjakCrops.find((x) => x.name === name), m = cutMinutes(c);
    return [[name, [["특 기준가", won(c.price)], ["기준 시간", time(m.base)], ["3단축 시간", time(m.t3)], ["3단축 요구기술", c.req3 ?? null], ["6단축 시간", time(m.t6)], ["6단축 요구기술", c.req6 ?? null], ["레벨", c.lv ?? null]]]];
  },
  goot: () => [["", [["sun", "썬"], ["shirt", "셔츠"], ["pants", "바지"], ["helm", "헬"], ["shoes", "슛"], ["jjol", "쫄"]].map(([k, n]) => [`레알 ${GOOT.reals / 10000}만 개로 나오는 튼${n}`, `평균 ${GOOT.expect[k]}개`])
    .concat([[`레알 ${GOOT.reals / 10000}만 개에 드는 고옷`, `${GOOT.gootUsed.toLocaleString("ko-KR")}개`]])]],
  craft: () => [["", [["공장에서 재료가 드는 개수", "건물 칸만큼"], ["품앗이로 늘어난 개수의 재료", "안 듦"], ["고양이로 늘어난 개수의 재료", "안 듦"]]]],
  recipes: (G) => Object.entries(G.defaultRecipes).map(([n, r]) => [n, [["재료(1개당)", Object.entries(r.inputs).map(([m, k]) => `${m} ${k}`).join(", ")], ["제조 시설", r.facility]]]),
};
export const factsOf = (G, kind, id) => FACTS[kind](G, id);
export const reportText = (name, [item, value]) => `설화봇 제보: ${name ? `${name} ` : ""}${item}, 앱 ${value ?? "값 없음"}, 게임에서 본 값: `;
