// 레알팜 공장(제조 건물) 한 번 돌릴 때 나오는 개수. 규칙 출처: 읽기전용위키·우만위키(미확인, CC BY-NC-SA 2.0 KR).
// 유료 칸(slots, 기본 5, 업그레이드 최대 10)은 재료를 쓰고, 품앗이·고양이 추가분은 재료 없이 더 나온다.
const int = (n) => (Number.isFinite(Number(n)) ? Math.floor(Number(n)) : 0);
export const CATS = { none: [0, 0], siamese: [1, 7], russian: [1, 7], persian: [3, 10] };
export const TOWERS = { none: [0, 0], tower: [1, 2], luxury: [1, 3] };

// 품앗이 1번에 더해지는 개수 = 도우미 기술 100마다 1개(1~100은 1개)
const hands = (skill) => (int(skill) > 0 ? Math.ceil(int(skill) / 100) : 0);

export function perRun({ slots = 5, helpers = [], cat = "none", tower = "none", extra = 0 } = {}) {
  const paid = Math.min(10, Math.max(1, int(slots) || 1));
  const pumasi = Math.min(paid, helpers.reduce((sum, s) => sum + hands(s), 0)); // 지금 만드는 개수를 넘지 못함
  const sure = paid + pumasi + Math.max(0, int(extra));
  const [cmin, cmax] = CATS[cat] ?? CATS.none;
  const [tmin, tmax] = cat in CATS && cat !== "none" ? TOWERS[tower] ?? TOWERS.none : TOWERS.none;
  return { paid, pumasi, sure, min: sure + cmin + tmin, max: sure + cmax + tmax, avg: sure + (cmin + cmax) / 2 + (tmin + tmax) / 2 };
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
