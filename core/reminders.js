// 알림 저장(localStorage)과 다음 울릴 시각 계산.
// shortcut: 탭이 열려 있을 때만 울림(setTimeout), 백그라운드 푸시는 서버가 생기면 추가.
export const KEY = "gc.reminders";
const STEP = { daily: 24 * 60, every6h: 6 * 60 };

export function nextFire(r, now = new Date()) {
  if (r.repeat === "once") {
    const at = new Date(r.at);
    return at > now ? at : null;
  }
  const [h, m] = r.time.split(":").map(Number);
  const t = new Date(now);
  t.setHours(h, m, 0, 0);
  if (r.repeat === "daily") { // 날짜로 넘겨야 서머타임이 있는 나라에서도 같은 벽시계 시각
    if (t <= now) { t.setDate(t.getDate() + 1); t.setHours(h, m, 0, 0); }
    return t;
  }
  if (r.repeat === "days") { // 할 날이 되면 '했어요'를 누를 때까지 날마다 그 시각에 울린다
    const at = dueDay(r);
    if (at < t) at.setTime(+t);
    at.setHours(h, m, 0, 0);
    if (at <= now) { at.setDate(at.getDate() + 1); at.setHours(h, m, 0, 0); }
    return at;
  }
  // shortcut: 6시간 반복은 고정 간격이라 서머타임 전환일에 1시간 어긋남, 해외 사용자가 생기면 첫 시각을 저장해 기준으로 삼기
  const step = STEP[r.repeat] * 60000;
  while (t > now) t.setTime(t.getTime() - step); // 기준 시각을 now 이전으로 내린 뒤
  while (t <= now) t.setTime(t.getTime() + step); // now 다음 첫 시각까지 올림
  return t;
}

// 며칠마다 하는 일: 할 날(그날 0시). 오늘이거나 지났으면 '했어요'를 누를 때까지 할 일로 남는다
export const dueDay = (r) => { const [y, m, d] = r.last.split("-").map(Number); return new Date(y, m - 1, d + r.days); };
export const today = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const realDay = (s) => typeof s === "string" && /^20\d\d-\d\d-\d\d$/.test(s) && new Date(`${s}T00:00Z`).toJSON()?.slice(0, 10) === s;

// 저장값이 깨졌거나 칸이 빠진 알림은 버린다(하나 때문에 앱 전체가 안 열리지 않게)
export const valid = (r) => !!r?.id && (r.repeat === "once" ? !Number.isNaN(Date.parse(r.at)) : (r.repeat === "days" ? Number.isInteger(r.days) && r.days >= 1 && r.days <= 365 && realDay(r.last) : Object.hasOwn(STEP, r.repeat)) && /^([01]?\d|2[0-3]):[0-5]\d$/.test(r.time));
export const load = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter(valid) : []; } catch { return []; } };
export const save = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; } }; // 저장하지 못하면 false

const timers = new Map();

export function schedule(list, onFire) {
  timers.forEach(clearTimeout);
  timers.clear();
  // 알림마다 따로 다시 건다(전체를 다시 짜면 같은 시각의 다른 알림이 사라짐)
  const arm = (r, t) => {
    if (!t) return;
    const ms = Math.min(Math.max(0, t - Date.now()), 2 ** 31 - 1); // setTimeout 한도(약 24일)
    timers.set(r.id, setTimeout(() => {
      if (Date.now() < +t) return arm(r, t); // 한도 때문에 일찍 깼으면 다시 기다림
      timers.delete(r.id);
      onFire(r);
      arm(r, nextFire(r));
    }, ms));
  };
  for (const r of list) if (r.on) arm(r, nextFire(r));
}

const TITLE = "설화봇 알림";

export function notify(r) {
  const body = r.text ?? `${r.label} 시간입니다`;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return body;
  const opts = { body, icon: "icons/icon-192.png", tag: String(r.id) };
  const show = () => { try { new Notification(TITLE, opts); } catch { /* 페이지 알림을 막는 브라우저: 화면 안 알림만 */ } };
  // 안드로이드 크롬과 아이폰 홈 화면 앱은 페이지의 new Notification을 막아 서비스 워커로 띄운다
  if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistration().then((reg) => (reg ? reg.showNotification(TITLE, opts) : show())).catch(show);
  else show();
  return body;
}
