// 레알팜 공장(제조 건물) 한 번 돌릴 때 나오는 개수. 규칙 출처: 읽기전용위키·우만위키(미확인, CC BY-NC-SA 2.0 KR).
// 유료 칸(slots, 기본 5, 업그레이드 최대 10)은 재료를 쓰고, 품앗이·고양이 추가분은 재료 없이 더 나온다.
const int = (n) => (Number.isFinite(Number(n)) ? Math.floor(Number(n)) : 0);
export const CATS = { none: [0, 0], siamese: [1, 7], russian: [1, 7], persian: [3, 10] };
export const TOWERS = { none: [0, 0], tower: [1, 2], luxury: [1, 3] };

// 품앗이 1번에 더해지는 개수 = 도우미 기술 100마다 1개(1~100은 1개)
const hands = (skill) => (int(skill) > 0 ? Math.ceil(int(skill) / 100) : 0);

// 알바·품앗이 한 사람은 기계 5대를 한 번씩 돕는다(S26). 알바 수, 알바비, 제작 계획의 품앗이 인원이 모두 이 식을 쓴다.
export const helpersNeeded = (runs) => Math.ceil(Math.max(0, int(runs)) / 5);

export function perRun({ slots = 5, helpers = [], cat = "none", tower = "none", extra = 0 } = {}) {
  const paid = Math.min(10, Math.max(1, int(slots) || 1));
  const pumasi = Math.min(paid, helpers.reduce((sum, s) => sum + hands(s), 0)); // 지금 만드는 개수를 넘지 못함
  const sure = paid + pumasi + Math.max(0, int(extra));
  const [cmin, cmax] = CATS[cat] ?? CATS.none;
  const [tmin, tmax] = cat in CATS && cat !== "none" ? TOWERS[tower] ?? TOWERS.none : TOWERS.none;
  return { paid, pumasi, sure, min: sure + cmin + tmin, max: sure + cmax + tmax, avg: sure + (cmin + cmax) / 2 + (tmin + tmax) / 2 };
}

// 공장을 runs번 돌리는 동안 매번 같은 품앗이를 받기에 이웃이 모자랄 수 있으면 { people, hand }: 이 손 수의 이웃이 이만큼이면 충분하다. 충분하면 null
// shortcut: 손 수가 여러 가지로 섞이면 빠듯하게 충분한 경우도 모자랄 수 있다고 본다. 빠지는 경고는 없다. 문구를 확정으로 바꾸려면 모든 조합을 따져야 한다.
export function pumasiLack({ slots = 5, helpers = [] }, runs) {
  const { paid, pumasi } = perRun({ slots, helpers }), list = helpers.map((s) => Math.min(paid, hands(s))).filter((h) => h > 0).sort((a, b) => b - a);
  if (!pumasi || !(runs > 0)) return null;
  const people = (hand) => { const each = Math.ceil(pumasi / hand); return Math.max(each, helpersNeeded(each * runs)); }; // 한 번에 each명씩, 저마다 5번까지
  if (list.some((hand, i) => i + 1 >= people(hand))) return null;
  const teams = Array(Math.min(helpersNeeded(runs), list.length + 1)).fill(0); // 손 수가 다른 이웃끼리 조를 짜 5번씩 맡아도 되는지
  for (const h of list) teams[teams.indexOf(Math.min(...teams))] += h;
  return Math.min(...teams) >= pumasi ? null : { people: people(list[0]), hand: list[0] };
}

// 레시피 책(품목 1개당 재료) + 공장 설정 → craft.js가 쓰는 '한 번 돌릴 때' 레시피. 계획은 확실한 개수(sure)로 세운다.
export function effectiveRecipes(book, facilities = {}) {
  const out = {};
  for (const [name, r] of Object.entries(book)) {
    const run = perRun(facilities[r.facility]);
    out[name] = {
      facility: r.facility, minutes: r.minutes, makes: run.sure,
      inputs: Object.fromEntries(Object.entries(r.inputs ?? {}).map(([m, q]) => [m, int(q) * run.paid])),
    };
  }
  return out;
}

export const machinesOf = (facilities = {}) =>
  Object.fromEntries(Object.entries(facilities).map(([f, v]) => [f, Math.max(1, int(v?.buildings) || 1)]));
