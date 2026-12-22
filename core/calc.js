// 게임과 무관한 농사 계산. 시간은 분, 가격은 게임 골드.
export function growMinutes(crop, mode) {
  const m = mode === "seedling" ? crop.seedlingMin : crop.seedMin;
  if (m == null) throw new Error(`${crop.name}은(는) 모종이 없습니다`);
  return m;
}

export const harvestAt = (planted, minutes) => new Date(planted.getTime() + minutes * 60000);

// grade.usePrice가 있으면 그 칸 값, mult가 있으면 특급가 × 배율, 둘 다 없으면 사용자가 넣은 값(없으면 null)
export function unitPrice(crop, grade, custom = null) {
  if (grade.usePrice) return crop[grade.usePrice];
  if (grade.mult != null) return Math.round(crop.priceTop * grade.mult);
  return custom;
}

export function goldPerHour({ price, fields, yieldPerField, minutes }) {
  if (price == null || !(minutes > 0)) return null;
  return Math.round((price * fields * yieldPerField * 60) / minutes);
}

export function cropProfit({ priceEach, perField, fields, growMinutes, yieldMul = 1, costPerRun = 0 }) {
  const harvest = Math.floor(perField * fields * yieldMul + 1e-9); // 1.15 같은 배율의 소수 오차 보정
  const revenue = priceEach == null ? null : harvest * priceEach;
  const net = revenue == null ? null : revenue - costPerRun;
  return { revenue, cost: costPerRun, net, perHour: net != null && growMinutes > 0 ? net / growMinutes * 60 : null };
}

// 가공 결과와 납품 보상은 원물 qty개 전체에 해당하는 값이다.
export function compareSale({ qty, rawPrice, processed, order }) {
  const raw = qty == null || rawPrice == null ? null : qty * rawPrice;
  const net = processed?.outQty == null || processed.price == null
    ? null : processed.outQty * processed.price - (processed.cost ?? 0);
  const perHour = net != null && processed.minutes > 0 ? net / processed.minutes * 60 : null;
  return [
    { way: "raw", net: raw, perHour: null },
    { way: "processed", net, perHour },
    { way: "order", net: order?.reward ?? null, perHour: null },
  ].sort((a, b) => (b.net ?? -Infinity) - (a.net ?? -Infinity));
}
