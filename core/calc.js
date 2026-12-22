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
