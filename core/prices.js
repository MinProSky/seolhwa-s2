// 내가 적은 시세 기록. log는 [품목, 값(골드), 적은 시각(ms)] 줄을 적은 순서대로 담는다.
const ok = (r) => Array.isArray(r) && r.length === 3 && typeof r[0] === "string" && r[0].trim() && r[0].length <= 40 && r[1] > 0 && Number.isFinite(r[1]) && Number.isInteger(r[2]) && r[2] > 0 && r[2] <= 8.64e15; // 8.64e15: Date가 담을 수 있는 끝
export const cleanLog = (log) => (Array.isArray(log) ? log.filter(ok) : []); // 저장값이 깨져도 화면이 멈추지 않게

// 품목마다 최근 값과 바로 앞 기록과의 차이. 최근에 적은 품목이 먼저.
export function priceItems(log) {
  const by = new Map();
  for (const r of cleanLog(log)) by.has(r[0]) ? by.get(r[0]).push(r) : by.set(r[0], [r]);
  return [...by].map(([name, rows]) => {
    rows.sort((a, b) => a[2] - b[2]);
    const last = rows.at(-1), prev = rows.at(-2), diff = prev ? last[1] - prev[1] : null;
    return { name, rows, price: last[1], at: last[2], diff, rate: prev ? diff / prev[1] : null };
  }).sort((a, b) => b.at - a.at);
}

// 탐작의 '특 시세'에 쓸 이 작물의 최근 기록. 이름에 '특'이 적힌 것을 먼저 쓰고, 없으면 등급 없이 적은 것(top: false).
// 이름은 똑같아야 한다: 빈칸만 다른 작물이 있고('로사 라이트 홍'), '수박 상'처럼 다른 등급을 섞으면 안 된다.
export function topPrice(log, name) {
  const items = priceItems(log), find = (names) => items.find((i) => names.includes(i.name.trim()));
  const top = find([`${name} 특`, `${name}특`, `${name}(특)`, `${name} (특)`, `특 ${name}`]), hit = top ?? find([name]);
  return hit ? { price: hit.price, at: hit.at, top: !!top } : null;
}

// 작은 추이 선의 점 좌표(w×h 안). 가로는 적은 시각, 세로는 값. 값이 모두 같으면 가운데 가로선.
export function sparkPoints(rows, w, h) {
  const t0 = rows[0][2], dt = rows.at(-1)[2] - t0, ps = rows.map((r) => r[1]), lo = Math.min(...ps), dp = Math.max(...ps) - lo;
  return rows.map((r, i) => [dt ? (r[2] - t0) / dt * w : i / (rows.length - 1 || 1) * w, dp ? h - (r[1] - lo) / dp * h : h / 2].map((x) => Math.round(x * 10) / 10));
}

// 다른 기기로 옮기는 파일(JSON). 파일은 남이 고쳤을 수 있으니 줄마다 모양을 확인하고, 하나라도 이상하면 통째로 거절한다.
export const MAX_FILE = 2 * 1024 * 1024; // shortcut: 약 4만 개까지, 넘으면 내보낼 때 알린다. 기록이 그만큼 쌓이면 나눠 담기를 넣는다
const APP = "설화봇", KIND = "시세 기록";
export const exportText = (log) => JSON.stringify({ app: APP, kind: KIND, version: 1, log: cleanLog(log) });

export function parseFile(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error("파일이 깨졌거나 설화봇 시세 파일이 아닙니다."); }
  if (raw?.app !== APP || raw.kind !== KIND || !Array.isArray(raw.log)) throw new Error("설화봇 시세 파일이 아닙니다.");
  if (raw.version !== 1) throw new Error("이 앱이 모르는 새 파일입니다. 설화봇을 새로 연 뒤 다시 해 보세요.");
  const bad = raw.log.length - cleanLog(raw.log).length;
  if (bad) throw new Error(`파일 안에 잘못된 기록이 ${bad}개 있습니다.`);
  return raw.log;
}

// 지금 기록에 없는 것만 고른다(품목·값·적은 시각이 모두 같으면 같은 기록)
export function newRows(log, incoming) {
  const seen = new Set(log.map((r) => JSON.stringify(r)));
  return incoming.filter((r) => { const k = JSON.stringify(r); return !seen.has(k) && seen.add(k); });
}
