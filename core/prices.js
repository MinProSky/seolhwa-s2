// 내가 적은 시세 기록. log는 [품목, 값(골드), 적은 시각(ms)] 줄을 적은 순서대로 담는다.
const ok = (r) => Array.isArray(r) && typeof r[0] === "string" && r[0] && r[1] > 0 && Number.isFinite(r[1]) && Number.isFinite(r[2]);
export const cleanLog = (log) => (Array.isArray(log) ? log.filter(ok) : []); // 저장값이 깨져도 화면이 멈추지 않게

// 품목마다 최근 값과 바로 앞 기록과의 차이. 최근에 적은 품목이 먼저.
export function priceItems(log) {
  const by = new Map();
  for (const r of cleanLog(log)) by.set(r[0], [...(by.get(r[0]) ?? []), r]);
  return [...by].map(([name, rows]) => {
    rows.sort((a, b) => a[2] - b[2]);
    const last = rows.at(-1), prev = rows.at(-2), diff = prev ? last[1] - prev[1] : null;
    return { name, rows, price: last[1], at: last[2], diff, rate: prev ? diff / prev[1] : null };
  }).sort((a, b) => b.at - a.at);
}

// 작은 추이 선의 점 좌표(w×h 안). 가로는 적은 시각, 세로는 값. 값이 모두 같으면 가운데 가로선.
export function sparkPoints(rows, w, h) {
  const t0 = rows[0][2], dt = rows.at(-1)[2] - t0, ps = rows.map((r) => r[1]), lo = Math.min(...ps), dp = Math.max(...ps) - lo;
  return rows.map((r, i) => [dt ? (r[2] - t0) / dt * w : i / (rows.length - 1 || 1) * w, dp ? h - (r[1] - lo) / dp * h : h / 2].map((x) => Math.round(x * 10) / 10));
}
