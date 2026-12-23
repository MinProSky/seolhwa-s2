// 레알팜 전용 계산. 공식은 지금이양 님(레알팜 네이버 카페)의 엑셀 계산기(사용자 제공)를 참고해 우리 코드로 새로 썼다.
// 엑셀과 같은 입력이면 같은 값이 나오는지 tests/realfarm.test.mjs가 견준다.

export const BULK = 396; // 대량 거래 한 묶음 개수(엑셀 기준)
const xround = (x) => Math.round(Number(x.toPrecision(15))); // 엑셀 ROUND처럼 소수 끝 오차를 먼저 지운다
const pos = (x) => typeof x === "number" && x > 0;

// 심을 때 기준 시간: 모종 → 배양 → 나무 → 단일 → 씨앗 순으로 먼저 있는 값
export const baseMinutes = (c) => [c.seedling, c.culture, c.tree, c.single, c.seed].find(pos) ?? null;

// 3단축(30%)·6단축(60%) 뒤 재배 시간. 표나 실측값이 있으면 그 값, 없으면 엑셀과 같은 방식으로 추정한다.
export function cutMinutes(c) {
  const base = baseMinutes(c);
  const t6 = pos(c.tab6) ? c.tab6 : pos(c.idle6) ? c.idle6 : base ? Math.max(1, xround(base - (pos(c.seed) ? c.seed : base) * 0.6)) : null;
  let t3, how3;
  if (pos(c.tab3)) [t3, how3] = [c.tab3, "3단축 표"];
  else if (!base) [t3, how3] = [null, "3단축 자료 부족"];
  else if (pos(c.seed) && ((!pos(c.tab6) && !pos(c.idle6)) || Math.max(1, xround(base - c.seed * 0.6)) === t6)) [t3, how3] = [Math.max(1, xround(base - c.seed * 0.3)), "씨앗시간 기준"];
  else if (pos(c.tab6) || pos(c.idle6)) [t3, how3] = t6 <= 1 ? [null, "3단축 자료 부족"] : [xround((base + t6) / 2), "6단축에서 역산(추정)"];
  else [t3, how3] = [Math.max(1, xround(base * 0.7)), "기본시간 비례(추정)"];
  return { base, t3, t6, how3, how6: pos(c.tab6) ? "6단축 표" : pos(c.idle6) ? "6단축 실측" : t6 ? (pos(c.seed) ? "씨앗시간 기준" : "기본시간 비례(추정)") : "시간자료 필요" };
}

// 단축 조경을 쓸 수 있는지. req: 숫자(요구 기술), "1001~"(추정), "O"(올기+기옷), "X"(불가)
export function canCut(req, skill) {
  if (req == null || req === "") return "자료 없음";
  if (req === "X") return "불가능";
  if (req === "O") return "올기+기옷";
  if (typeof req === "number") return skill >= req ? "가능" : "부족";
  const n = Number(String(req).replace("~", ""));
  return Number.isNaN(n) ? "자료 없음" : skill >= n ? "가능(추정)" : "부족";
}

// 재배 시간 → 타임 소모 수. 구간표를 넘으면 null(엑셀도 임의로 늘리지 않는다).
export function leavesFor(minutes, brackets) {
  if (!(minutes >= 0) || minutes > brackets.at(-1)[1]) return null;
  return brackets.findLast(([start]) => start <= minutes)[2];
}

// 탐작(타임으로 바로 수확) 밭 하나의 손익
export function tamjak({ crop, cut = 6, skill = 0, bulkPrice, yieldPerField, price, leaves: forced = null, brackets }) {
  const m = cutMinutes(crop);
  const minutes = cut === 0 ? m.base : cut === 3 ? m.t3 : m.t6;
  const req = cut === 0 ? null : cut === 3 ? crop.req3 : crop.req6;
  const able = cut === 0 ? "가능" : canCut(req, skill);
  const limit = brackets.at(-1)[1];
  if (forced != null && !(Number.isInteger(forced) && forced > 0)) forced = null; // 직접 지정은 양의 정수만
  const leaves = forced ?? (cut === 0 && pos(crop.base0) ? crop.base0 : leavesFor(minutes, brackets));
  const prev = forced == null && leaves > 1 && minutes <= limit ? brackets.find((b) => b[2] === leaves - 1) : null;
  const wait = prev ? minutes - prev[1] : 0; // 직접 지정했거나 표 밖이면 절약 시간을 따지지 않는다
  const leafPrice = bulkPrice / BULK;
  const cost = leaves == null ? null : leaves * leafPrice;
  const revenue = yieldPerField * price;
  const net = cost == null ? null : revenue - cost;
  return {
    minutes, able, how: cut === 0 ? "기본시간" : cut === 3 ? m.how3 : m.how6, leaves, wait, leavesAfterWait: leaves == null ? null : Math.max(1, leaves - (wait > 0 ? 1 : 0)),
    leafPrice, cost, revenue, net, rate: cost ? net / cost : null, breakeven: cost == null || !yieldPerField ? null : xround(cost / yieldPerField),
  };
}

// 입자가속기 단계별 [1회 생산품, 1회 생산비(골드)] (S8 엑셀 표). 생산비는 생산품 1개당 180골드와 같다.
export const ACCEL_STAGES = { 1: [5, 900], 2: [5, 900], 3: [6, 1080], 4: [7, 1260], 5: [8, 1440], 6: [9, 1620], 7: [10, 1800], 8: [10, 1800] };

// 품앗이 손 수: 기술 100마다 1손, 최대 10손 (S8 엑셀)
export const hands = (skill) => (skill > 0 ? Math.min(10, Math.floor((skill - 1) / 100) + 1) : 0);

// 공장 제조 수익. 참고한 계산기마다 세부 규칙이 달라 rule로 고른다(모두 공식만 참고, 우리 코드).
//  excel: 지금이양 님 엑셀(S8)  blog: ken8990 블로그(S15)  timefactory: 타임공장 수익 계산기(S16)  farmformation: Farmformation(S17)
export const MAKE_RULES = {
  excel: { name: "지금이양 님 엑셀 방식", source: "S8", note: "알바비 = 손 수 × 1인당, 추가 생산은 기대값, 제조비 = 생산품 1개당 비용 × 기본 생산량" },
  blog: { name: "ken8990 블로그 방식", source: "S15", note: "알바비 = 기계 5대마다 1명, 추가 생산은 내림, 가동비 = 기계 1대당 고정" },
  timefactory: { name: "타임공장 계산기 방식", source: "S16", note: "알바비 = 기계 5대마다 1명, 추가 확률은 항목마다 100%까지, 기술 100 이하도 1손" },
  farmformation: { name: "Farmformation 방식", source: "S17", note: "추가 생산은 기술로 최대 5개, 기계는 모두 기본 5개, 가동비 없음" },
};
const handsBy = {
  excel: hands,
  blog: (s) => Math.ceil(s / 100),
  timefactory: (s) => (s < 101 ? 1 : hands(s)),
  farmformation: (s) => (s > 0 ? Math.min(5, Math.floor((s - 1) / 100) + 1) : 0),
};
// machines: { 기계 1대의 기본 생산 개수(5~10): 대수 }. 값은 골드. price·matEach는 완성품 1개 값과 1개당 재료비, feeEach는 1개당 제조비.
export function makeProfit({ rule = "excel", skill = 0, machines, price, matEach, feeEach = 0, wage = 0, extraPcts = [], minutes = 0, noWage = false }) {
  const h = handsBy[rule](skill);
  let count = 0, base = 0, pumasi = 0;
  for (const [out, n] of Object.entries(machines)) {
    const o = rule === "farmformation" ? 5 : Number(out);
    count += n; base += o * n; pumasi += n * Math.min(o, h); // 품앗이는 기계의 기본 생산 개수를 넘지 못한다
  }
  const pct = extraPcts.reduce((s, p) => s + (rule === "timefactory" ? Math.min(Math.max(p, 0), 100) : Math.max(p, 0)), 0);
  const extra = rule === "farmformation" ? 0 : rule === "blog" ? Math.floor(count * Math.min(pct / 100, 1)) : count * pct / 100;
  const total = base + pumasi + extra;
  const revenue = total * price;
  const material = base * matEach; // 재료는 기본 생산량에만 든다
  const wages = noWage ? 0 : (rule === "excel" ? h : Math.ceil(count / 5)) * wage;
  const run = rule === "farmformation" ? 0 : rule === "blog" ? count * feeEach * 5 : base * feeEach;
  const cost = material + wages + run, net = revenue - cost;
  return { hands: h, machines: count, base, pumasi, extra, total, revenue, material, wages, run, cost, net,
    perHour: minutes > 0 ? net / minutes * 60 : null, onRevenue: revenue ? net / revenue : null, onCost: cost ? net / cost : null };
}

// 강화 도우미(S17 Farmformation 공식): 단계별 성공률(%). 실패는 하락·파괴를 가리지 않고 회수액으로 본다.
export const ENHANCE = { normal: [100, 90, 80, 70, 60, 50, 40, 30, 20, 10], tough: [100, 92, 83, 75, 67, 58, 50, 42, 33, 25], protectBonus: 20 };
export function enhance({ tough = false, from = 0, to, protect = false, start, protectCost = 0, salvage = 0, sell }) {
  if (!(Number.isInteger(from) && Number.isInteger(to) && from >= 0 && to <= 10 && to > from)) return null;
  const rates = tough ? ENHANCE.tough : ENHANCE.normal;
  let p = 1, tries = 0;
  for (let i = from + 1; i <= to; i++) { tries += p; p *= Math.min(100, rates[i - 1] + (protect ? ENHANCE.protectBonus : 0)) / 100; }
  const cost = start + (protect ? protectCost : 0) * tries;
  const net = p * sell + (1 - p) * salvage - cost;
  return { success: p, cost, net, perSuccess: p ? net / p : 0, breakeven: p ? (cost - (1 - p) * salvage) / p : 0 };
}

// 보따 증식: 보따 1개가 하루 1레알을 주고 365레알마다 보따를 1개 더 산다고 볼 때 목표까지 걸리는 날(엑셀 공식)
export const BODDA_MAX = 1e6;
export function boddaDays(have, goal, otherPerDay = 0) {
  if (!(Number.isFinite(have) && Number.isFinite(goal)) || have < 0 || goal - have > BODDA_MAX) return null; // 너무 큰 차이는 계산이 멈추지 않게 막는다
  if (goal <= have) return 0;
  if (have + otherPerDay <= 0) return null;
  let sum = 0;
  for (let k = have; k < goal; k++) sum += 1 / (k + otherPerDay);
  return 365 * sum;
}

// 고옷 도박: 레알 1개의 가치(억 골드). 튼튼 의상 기대 개수와 고옷 3,300개는 엑셀의 상수(9만 레알 기준, 미확인).
export const GOOT = { reals: 90000, expect: { sun: 16.3, shirt: 16.3, pants: 16.3, helm: 17.1, shoes: 17, jjol: 17 }, gootUsed: 3300 };
export function gootValue(prices, gootPrice) {
  const gain = Object.entries(GOOT.expect).reduce((s, [k, e]) => s + (prices[k] ?? 0) * e, 0);
  return (gain - gootPrice * GOOT.gootUsed) / GOOT.reals;
}

// 의상 시뮬레이션(지금이양 님 엑셀의 시트, 원 출처 분충 님): 모자·상의·하의 세 벌의 체력·기술 합.
// table은 games/realfarm/excel.js의 costume. pieces는 [모자, 상의, 하의] 각각 { name, lv(0~10), opt }.
export const COSTUME_SLOTS = ["hat", "top", "bottom"];
export const COSTUME_OPTS = { none: "옵션 없음", 추체: "추체", 추기: "추기", 향추체: "향추체", 향추기: "향추기" };
const row = (rows, k) => rows.find((r) => r[0] === k);
const setTier = (lvs) => { const m = Math.min(...lvs); return m >= 10 ? 10 : m >= 9 ? 9 : m >= 7 ? 7 : m >= 5 ? 5 : 1; };
export function costumeStats(table, pieces, useSet = true) {
  const items = COSTUME_SLOTS.map((s, i) => ({ ...pieces[i], it: table.slots[s].find((x) => x[0] === pieces[i]?.name), slot: s }));
  if (items.some((p) => !p.it)) return { error: "없는 의상" };
  if (items.some((p) => !(Number.isInteger(p.lv) && p.lv >= 0 && p.lv <= 10))) return { error: "강화값오류" };
  if (items.some((p) => p.opt && p.opt !== "none" && p.lv < 5)) return { error: "강화값오류" }; // 옵션은 5강부터
  // 향추체·향추기는 정해진 의상에만(엑셀 I21은 상의 마지막 칸에서 모자를 보는 실수가 있어 바로잡음)
  if (items.some((p) => p.opt?.startsWith("향") && !table.highAllowed[p.slot].includes(p.name))) return { error: "옵션오류" };
  const sum = (f) => items.reduce((a, p) => [a[0] + f(p)[0], a[1] + f(p)[1]], [0, 0]);
  const base = sum((p) => [p.it[1], p.it[2]]);
  const enhance = sum((p) => row(table.enhance, p.lv).slice(1));
  const option = sum((p) => {
    if (!p.opt || p.opt === "none") return [0, 0];
    const v = row(p.opt.startsWith("향") ? table.optHigh : table.opt, p.lv);
    return p.opt.endsWith("체") ? [v[1], 0] : [0, v[2]];
  });
  const ids = items.map((p) => p.it[3]);
  const id = ids[0] && ids.every((x) => x === ids[0]) ? ids[0] : 0;
  let set = [0, 0];
  if (useSet && id) {
    const t = setTier(items.map((p) => p.lv));
    const v = row(id >= 9 ? table.setGomacho : table.set, t);
    set = id === 9 || (id < 9 && id % 2) ? [v[1], 0] : [0, v[2]]; // 홀수·9(고마초)는 체력, 짝수·10은 기술
  }
  return { hp: base[0] + enhance[0] + option[0] + set[0], skill: base[1] + enhance[1] + option[1] + set[1], base, enhance, option, set, setId: id };
}
