// 알림 저장(localStorage)과 다음 울릴 시각 계산.
// shortcut: 탭이 열려 있을 때만 울림(setTimeout), 백그라운드 푸시는 서버가 생기면 추가.
const KEY = "gc.reminders";
const STEP = { daily: 24 * 60, every6h: 6 * 60 };

export function nextFire(r, now = new Date()) {
  if (r.repeat === "once") {
    const at = new Date(r.at);
    return at > now ? at : null;
  }
  const [h, m] = r.time.split(":").map(Number);
  const t = new Date(now);
  t.setHours(h, m, 0, 0);
  const step = STEP[r.repeat] * 60000;
  while (t > now) t.setTime(t.getTime() - step); // 기준 시각을 now 이전으로 내린 뒤
  while (t <= now) t.setTime(t.getTime() + step); // now 다음 첫 시각까지 올림
  return t;
}

export const load = () => JSON.parse(localStorage.getItem(KEY) || "[]");
export const save = (list) => localStorage.setItem(KEY, JSON.stringify(list));

const timers = new Map();

export function schedule(list, onFire) {
  timers.forEach(clearTimeout);
  timers.clear();
  for (const r of list) {
    if (!r.on) continue;
    const t = nextFire(r);
    if (!t) continue;
    const ms = Math.min(t - Date.now(), 2 ** 31 - 1); // setTimeout 한도(약 24일)
    timers.set(r.id, setTimeout(() => { onFire(r); schedule(load(), onFire); }, ms));
  }
}

export function notify(r) {
  const body = `${r.label} 시간입니다`;
  if ("Notification" in window && Notification.permission === "granted") new Notification("게임 보조 알림", { body });
  return body;
}
