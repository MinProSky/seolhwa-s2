// 레알팜 전용 계산. 공식은 지금이양 님(레알팜 네이버 카페)의 엑셀 계산기(사용자 제공)를 참고해 우리 코드로 새로 썼다.
// 엑셀과 같은 입력이면 같은 값이 나오는지 tests/realfarm.test.mjs가 견준다.
import { helpersNeeded } from "./factory.js";

export const BULK = 396; // 대량 거래 한 묶음 개수(엑셀 기준)
const xround = (x) => Math.round(Number(x.toPrecision(15))); // 엑셀 ROUND처럼 소수 끝 오차를 먼저 지운다
const pos = (x) => typeof x === "number" && x > 0;

export const isLevel = (n) => Number.isInteger(n) && n > 0 && n < 1000;
// 내 레벨로 심을 수 있나: "ok" 심음, "no" 아직, "maybe" 자료마다 레벨이 다르거나 레벨을 모름
export const canPlant = (mine, ...needs) => (needs.every((n) => n <= mine && n != null) ? "ok" : needs.every((n) => n > mine) ? "no" : "maybe");
// 작물표의 '심는 때' 글(예: "3~4·10월(터널 11~2월)")에서 그 달에 심을 수 있나. 바깥 밭이면 "", 시설이 있어야 하면 시설 이름, 못 심으면 null
export function plantIn(season, month) {
  const [, out, inn = ""] = season.match(/^([^(]*)(?:\((.*)\))?$/);
  const has = (s) => s.includes("상시") || [...s.matchAll(/(\d+)(?:~(\d+))?/g)].some(([, a, b = a]) => (+a <= +b ? month >= a && month <= b : month >= a || month <= b));
  if (has(out)) return out.includes("심기") ? inn : ""; // 나무는 괄호 안이 꼭 있어야 하는 시설
  return has(inn) ? inn.replace(/\s*(상시|\d.*)$/, "") : null;
}

// minutes분 뒤에 다시 올 때 거둘 수 있나. 씨앗과 모종 가운데 그 안에 다 자라면서 더 오래 걸리는 쪽 { min, how }, 없으면 null. 나무는 심고 첫 수확까지의 시간을 몰라 뺀다
export function growIn(c, minutes) {
  const fits = (t) => pos(t) && t <= minutes;
  if (c.by === "나무" || !(fits(c.seedMin) || fits(c.seedlingMin))) return null;
  return fits(c.seedMin) && !(fits(c.seedlingMin) && c.seedlingMin > c.seedMin) ? { min: c.seedMin, how: "" } : { min: c.seedlingMin, how: "모종" };
}

// 게임 속 하루 = 현실 1분, 1년 = 365분이고 4년마다 하루 더(S4 위키, 확인 필요)
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const dayOfYear = (month, day) => MONTH_DAYS.slice(0, month - 1).reduce((a, b) => a + b, 0) + Math.min(Math.max(1, day), MONTH_DAYS[month - 1]) - 1;
// 맞춘 날에서 현실 minutes분이 지난 게임 속 달과 날
export function gameDate(month, day, minutes = 0) {
  let n = (dayOfYear(month, day) + minutes - Math.floor(minutes / 1461)) % 365, m = 0; // 윤년의 하루는 4년에 한 번 뺀다
  while (n >= MONTH_DAYS[m]) n -= MONTH_DAYS[m++];
  return { month: m + 1, day: n + 1 };
}
// 작물을 심을 수 있을 때까지 wait분, 그때부터 심을 수 있는 동안 last분(1년 내내면 null). 바깥 밭에 못 심으면 바깥 밭은 빠지고, 시설 줄은 바깥 밭의 달도 함께 센다
export function plantWait(season, month, day) {
  const by = MONTH_DAYS.map((_, i) => plantIn(season, i + 1)), house = by.find(Boolean), today = dayOfYear(month, day);
  return [["바깥 밭", (p) => p === ""], ...(house ? [[house, (p) => p != null]] : [])].flatMap(([place, ok]) => {
    const open = by.flatMap((p, i) => Array(MONTH_DAYS[i]).fill(ok(p))), at = (k) => open[(today + k) % 365];
    if (!open.includes(true)) return [];
    if (!open.includes(false)) return [{ place, wait: 0, last: null }];
    let wait = 0, last = 0;
    while (!at(wait)) wait++;
    while (at(wait + last)) last++;
    return [{ place, wait, last }];
  });
}

// 게임 속 그날부터 이어지는 열두 달 { month, wait: 몇 분 뒤에 오나, last: 몇 분 동안인가 }. 첫 달은 남은 날만 센다
export function gameMonths(month, day) {
  let wait = 0;
  return Array.from({ length: 12 }, (_, i) => {
    const m = (month - 1 + i) % 12, last = MONTH_DAYS[m] - (i ? 0 : Math.min(Math.max(1, day), MONTH_DAYS[m]) - 1), x = { month: m + 1, wait, last };
    wait += last;
    return x;
  });
}
// 달마다 심는 작물 { name, place(바깥 밭이면 ""), tree, fresh(지난달에는 그 자리에 못 심었다) }. months[0]이 1월. 1년 내내 심는 자리는 always에만 둔다
export function monthCrops(crops) {
  const always = [], months = Array.from({ length: 12 }, () => []);
  for (const c of crops) {
    const by = months.map((_, i) => plantIn(c.season, i + 1)), x = { name: c.name, tree: c.by === "나무" }, house = by.find(Boolean);
    if (by.every((p) => p === "")) { always.push({ ...x, place: "" }); continue; }
    const all = !by.includes(null); // 시설이 있으면 1년 내내
    if (all) always.push({ ...x, place: house });
    by.forEach((p, i) => { if (p === "" || (p && !all)) months[i].push({ ...x, place: p, fresh: p ? by[(i + 11) % 12] === null : by[(i + 11) % 12] !== "" }); });
  }
  return { always, months };
}

// 게임 속 그날 심을 수 있는 작물을 나눈다. minutes: 돌아올 때까지 현실 몇 분(0이면 안 고름). ready: 그 안에 다 자람, later: 그때는 덜 자람(over분 더), unknown: 나무이거나 시간 자료가 없음
// place: 바깥 밭이면 "", 아니면 있어야 하는 시설. left: 그 자리에 심을 수 있는 남은 분(1년 내내면 null). 시설이 필요 없는 것을 먼저 놓는다
export function plantNow(crops, month, day, minutes = 0) {
  const out = { ready: [], later: [], unknown: [] };
  for (const c of crops) {
    const place = plantIn(c.season, month);
    if (place == null) continue;
    const spot = plantWait(c.season, month, day), x = { name: c.name, place, left: spot[place ? spot.length - 1 : 0].last };
    const any = growIn(c, Infinity), fit = growIn(c, minutes || Infinity);
    if (!any) out.unknown.push(x);
    else if (fit) out.ready.push({ ...x, ...fit });
    else { const seed = pos(c.seedMin) && !(c.seedlingMin < c.seedMin && pos(c.seedlingMin)), min = seed ? c.seedMin : c.seedlingMin; out.later.push({ ...x, min, how: seed ? "" : "모종", over: min - minutes }); }
  }
  const by = (sign) => (a, b) => !!a.place - !!b.place || sign * (a.min - b.min);
  out.ready.sort(by(minutes ? -1 : 1)); out.later.sort(by(1)); out.unknown.sort((a, b) => !!a.place - !!b.place);
  return out;
}

// 공략에서 낱말 찾기. 띄어쓰기는 가리지 않고 낱말이 모두 있는 글만, 제목에 있는 것부터(이름이 똑같으면 맨 앞). hit는 제목에 없는 낱말이 나온 줄. 찾을 글자가 없으면 null
export function findGuides(list, q) {
  const flat = (s) => s.replace(/<[^>]*>/g, "").replace(/\s/g, "").toLowerCase();
  const words = q.toLowerCase().split(/\s+/).map((w) => w.replace(/(?<=[^ㄱ-ㅣ])[ㄱ-ㅣ]+$/, "")).filter(Boolean); // 치는 중인 '품앗ㅇ'도 찾게
  if (!words.length) return null;
  return list.flatMap((g) => {
    const head = flat(g.title), lines = g.tips ?? [g.body], text = [head, ...lines.map(flat)];
    if (!words.every((w) => text.some((t) => t.includes(w)))) return [];
    const rest = words.filter((w) => !head.includes(w)), n = (t) => rest.filter((w) => flat(t).includes(w)).length;
    const best = lines.reduce((a, b) => (n(b) > n(a) ? b : a));
    return [{ g, hit: n(best) ? best.replace(/<[^>]*>/g, "") : "", rest: rest.length, same: words.includes(head), words }];
  }).sort((a, b) => a.rest - b.rest || b.same - a.same);
}

// 작물 이름에 낱말이 하나라도 든 작물. '수박 온도'처럼 볼 것을 함께 적어도 찾는다. word는 작물표에서 다시 찾을 낱말
export function findCrops(crops, q) {
  const found = findGuides(crops.map((c) => ({ title: c.name, body: "작물 씨앗 모종 재배 시간 심는 때 달 시기 가격 시세 값 상급가 특급가 적정 온도", c })), q) ?? [];
  return found.filter((x) => x.rest < x.words.length).map((x) => ({ c: x.g.c, word: x.words.find((w) => x.g.title.includes(w)) }));
}

// 한 칸에서 모두 찾기. 하나도 없을 때만 비슷한 것(near)을 찾는다: 붙여 쓴 말, 뒤에 붙은 말, 한 글자 틀린 작물 이름, 설명서의 쓰는 법에만 나오는 말
export function findAll(q, { crops, screens, events, guide }) {
  const text = q.replace(/[^\p{L}\p{N}\s]/gu, " ").toLowerCase(), found = findGuides(guide, text);
  if (!found) return null;
  const all = { crops: findCrops(crops, text), screens: findGuides(screens, text), events: findGuides(events, text), guide: found, near: false };
  if (all.crops.length + all.screens.length + all.events.length + found.length) return all;
  // '언제 심어', '뭐 심지', '돈 버는 법'처럼 묻는 말은 묻는 낱말과 말끝을 떼고 찾는다
  const ask = text.replace(/(^|\s)(뭐|뭘|무엇|무슨|언제|몇|어떻게)/g, " ").replace(/(^|\s)심[어지나을으는냐]\S*/g, " 심").replace(/(^|\s)버[는나]\S*/g, " 벌").replace(/\s법\s*$/, "").trim();
  const words = ask.split(/\s+/).filter((w) => w.length > 1), flat = words.join(""), one = words.length === 1 ? flat : "";
  const typo = (w, name) => name.length > 2 && w.length === name.length && [...name].filter((c, i) => c !== w[i]).length === 1;
  const hit = crops.map((c) => ({ c, word: flat.includes(c.name) && c.name.length > 1 ? c.name : words.find((w) => c.name.includes(w)) ?? (words.some((w) => typo(w, c.name)) ? c.name : null) })).filter((x) => x.word);
  const cuts = [text, ...Array.from({ length: Math.max(0, one.length - 3) }, (_, i) => `${one.slice(0, i + 2)} ${one.slice(i + 2)}`)]; // '공장손익'은 '공장 손익'으로도
  const like = (list) => {
    const title = (g) => g.title.replace(/\s/g, "").toLowerCase(), by = [(findGuides(list, ask) ?? []).filter((x) => ask.length > 1 || !x.rest), ...cuts.map((t) => findGuides(list, t) ?? [])].find((l) => l.length) ?? []; // 한 글자는 제목에 있을 때만
    const stems = words.map((w) => [w, w.slice(0, -1), w.slice(0, -2)].find((s) => s.length > 1 && list.some((g) => title(g).includes(s)))).filter(Boolean); // '보따리'는 '보따'로
    return [...by, ...list.filter((g) => !by.some((x) => x.g === g) && (stems.some((s) => title(g).includes(s)) || (flat && g.group?.replace(/\s/g, "") === flat))).map((g) => ({ g, hit: "" }))].slice(0, 5);
  };
  return { crops: hit.filter((x) => !hit.some((y) => y !== x && y.c.name.includes(x.c.name) && flat.includes(y.c.name))), // '양배추모종'에서 '배추'는 뺀다
    screens: like(screens.map((s) => ({ ...s, tips: [...s.tips, ...s.more] }))), events: like(events), guide: like(guide), near: true };
}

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
  if (minutes == null || !(minutes >= 0) || minutes > brackets.at(-1)[1]) return null;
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

// 공장 1회 손익(지금이양 님 엑셀 S8 방식): 알바비 = 알바 수(비우면 기계 5대에 1명, 엑셀은 손 수) × 1인당, 알바가 모자라면 돕지 못한 기계는 품앗이를 뺀다. 추가 생산은 기대값, 제조비 = 생산품 1개당 비용 × 기본 생산량
export function makeProfit({ skill = 0, machines, price, matEach, feeEach = 0, wage = 0, extraPcts = [], minutes = 0, noWage = false, workers = null }) {
  const h = hands(skill);
  let count = 0, base = 0, pumasi = 0;
  const gains = [];
  for (const [out, n] of Object.entries(machines)) {
    count += n; base += Number(out) * n; gains.push([Math.min(Number(out), h), n]); // 품앗이는 기계의 기본 생산 개수를 넘지 못한다
  }
  const needed = h ? helpersNeeded(count) : 0;
  const w = workers == null ? needed : Math.max(0, Math.floor(workers));
  let helped = w * 5; // 맞품도 사람 수는 같다. 많이 늘어나는 기계부터 돕는다
  for (const [gain, n] of gains.sort((a, b) => b[0] - a[0])) { const k = Math.min(n, helped); pumasi += k * gain; helped -= k; }
  const extra = count * extraPcts.reduce((s, p) => s + Math.max(p, 0), 0) / 100;
  const total = base + pumasi + extra;
  const revenue = total * price;
  const material = base * matEach; // 재료는 기본 생산량에만 든다
  const wages = noWage ? 0 : w * wage;
  const run = base * feeEach;
  const cost = material + wages + run, net = revenue - cost;
  return { hands: h, workers: w, needed, machines: count, base, pumasi, extra, total, revenue, material, wages, run, cost, net,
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

// 목표 모으기: 남은 돈, 필요한 횟수, 걸리는 날. 돈은 모두 골드. 못 모으면 runs가 null, 하루 횟수가 없으면 days가 null
export function goalRuns(want, have, net, perDay = null) {
  const [w, h, n] = [want, have, net].map(Math.round), left = Math.max(0, w - h); // 정수 골드로 맞춰 소수 오차로 한 번 더 세지 않게
  const runs = left === 0 ? 0 : n > 0 ? Math.ceil(left / n) : null;
  return { left, runs, days: runs != null && perDay > 0 ? Math.ceil(runs / perDay) : null };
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
