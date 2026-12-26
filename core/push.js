// 푸시 알림 켜고 끄기. 서버에는 알림 주소, 구독 키, 켠 종류, 내 알람의 번호·간격·다음 때만 보낸다. 알람 이름은 보내지 않는다.
import { fine, slot, upcoming, valid, words } from "./alarms.js";
import { PUSH } from "./push-config.js";
export const KEY = "gc.push";
export const KINDS = ["event", "notice", "update"];

export const prep = () => !!PUSH.prep;
export const ready = () => !!(PUSH.url && PUSH.key);
export const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
// 허락이 풀려 있으면 알림이 오지 않으므로 꺼진 것으로 본다
export const shown = () => (supported() && Notification.permission === "granted" ? saved().kinds : []);
export const alarms = () => (supported() && Notification.permission === "granted" ? saved().alarms ?? [] : []);
export const saved = () => { try { const p = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(p?.kinds) ? { ...p, alarms: Array.isArray(p.alarms) ? p.alarms.map(fine).filter(valid) : [] } : { kinds: [] }; } catch { return { kinds: [] }; } };
const write = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)); return true; } catch { return false; } };
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

// 서비스 워커는 localStorage를 못 읽어서, 알람 글을 캐시 저장소에도 둔다. 못 적어도 기본 글로 뜬다
const remember = async (list) => { try { await (await caches.open(`s2-alarms:${new URL("./", location.href)}`)).put("alarms", new Response(JSON.stringify(Object.fromEntries(list.map((a) => [a.id, words(a)]))))); } catch { /* 기본 글 */ } };

async function post(op, sub, more) {
  const { endpoint, keys } = sub.toJSON(), bare = (s) => s.replace(/=+$/, "");
  // text/plain: 구글 Apps Script는 브라우저의 사전 확인(OPTIONS)에 답하지 못한다
  const r = await fetch(PUSH.url, { method: "POST", headers: { "Content-Type": "text/plain" }, credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ op, endpoint, p256dh: bare(keys.p256dh), auth: bare(keys.auth), ...more }) });
  const a = await r.json();
  if (!a?.ok) throw new Error(a?.error === "full" && ["hour", "day", "all"].includes(a.when) ? a.when : a?.error); // 옛 구글 코드는 까닭 없이 full만 답한다
}

// 명단에서 지우고 이 기기의 주소도 없앤다. 둘 중 하나만 돼도 알림은 더 오지 않는다(없앤 주소는 다음에 보낼 때 명단에서 지워진다)
async function drop(sub) {
  const told = await post("off", sub).then(() => true, () => false);
  return await sub.unsubscribe().catch(() => false) || told;
}

// 푸시 회사가 답하지 않으면 화면이 영영 '켜는 중'에 멈추므로 20초만 기다린다. 늦게 만들어진 주소는 다음에 누를 때 버리고 새로 만든다
const limit = (p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(no, 20000, new Error("slow")); })]).finally(() => clearTimeout(t)); };

// 창 두 개에서 함께 눌러도 차례로, 그때의 저장값에서 바꾼다
// shortcut: 다른 창이 방금 저장한 값은 조금 늦게 보여서 0.2초 기다렸다 읽는다, 그래도 어긋나면 저장을 IndexedDB로 옮기기
const alone = (run) => (navigator.locks ? navigator.locks.request(KEY, () => new Promise((ok) => setTimeout(ok, 200)).then(run)) : run());
export const change = (kind, on) => alone(() => apply(KINDS.filter((k) => (k === kind ? on : shown().includes(k))), alarms()));
// 지금 저장된 그 번호의 알람. 다른 창이 바꿨는지 견준다(번호는 끄면 다시 쓰인다)
export const mark = (id) => JSON.stringify(alarms().find((x) => x.id === id) ?? null);
// 내 알람 하나를 넣거나(같은 번호는 바꾸기) 지운다. was: 화면이 보고 있던 mark. 그사이 달라졌으면 아무것도 바꾸지 않고 moved
export const setAlarm = (id, a, was) => alone(() => (mark(id) !== was ? "moved" : apply(shown(), [...alarms().filter((x) => x.id !== id), ...(a ? [a] : [])], [id])));
export const noAlarms = () => alone(() => apply(shown(), [], alarms().map((a) => a.id)));
export const off = () => alone(() => apply([], []));
// 허락이 풀린 동안 꺼진 것으로 보였던 종류가, 하나를 켤 때 함께 살아나지 않게 한다
export const forget = () => write({ kinds: [] });

// 켠 종류와 내 알람을 맞춘다. touch는 이번에 바꾼 알람 번호(나머지는 서버가 아직 안 보낸 차례를 지킨다). 답: ok, 새로 켜는 사람이 많아 막힘(hour 한 시간 몫, day 하루 몫, all 자리 없음, full 까닭 모름, busy 구글이 바쁨), fail
export let at = ""; // 어디까지 갔는지(안 켜질 때 화면에 보이는 확인용 글자)
async function apply(kinds, list, touch = []) {
  const keep = list.filter((a) => upcoming(a) || a.next > slot() - 12); // 끝난 한 번짜리는 늦게 올 수 있어 한 시간은 이름과 번호를 남긴다
  list = list.filter((a) => upcoming(a));
  at = "앱 준비 확인";
  const reg = await navigator.serviceWorker.getRegistration();
  let sub = reg && await limit(reg.pushManager.getSubscription());
  if (!kinds.length && !list.length) {
    if (sub && !(await drop(sub))) return "fail";
    await remember([]);
    return write({ kinds: [] }) ? "ok" : "fail";
  }
  if (!reg) return "fail";
  if (sub && saved().key !== PUSH.key) { await drop(sub); if (await limit(reg.pushManager.getSubscription())) return "fail"; sub = null; } // 공개 키가 바뀌면 옛 주소로는 보낼 수 없다
  const fresh = !sub;
  try {
    at = "기기 등록";
    sub ??= await limit(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(PUSH.key) }));
    at = "명단 적기";
    await post("set", sub, { kinds, alarms: list.map((a) => [a.id, a.every, upcoming(a, slot()) ?? slot() + 1]), touch });
  } catch (e) {
    at += e.message === "slow" ? " 20초 답 없음" : ` 오류 ${e.name}`;
    // 답만 잃어버렸을 수도 있다. 처음 켠 것은 명단에서도 지우고, 쓰던 것은 다음에 열 때 화면에 보이는 대로 다시 맞춘다
    if (!fresh) write({ ...saved(), broken: true });
    else if (sub && !(await drop(sub))) write({ kinds, alarms: keep, key: PUSH.key, endpoint: sub.endpoint, broken: true }); // 되돌리지도 못했으면 켜진 것으로 보여 끌 수 있게
    return ["hour", "day", "all", "full", "busy"].includes(e.message) ? e.message : "fail";
  }
  await remember(keep);
  if (write({ kinds, alarms: keep, key: PUSH.key, endpoint: sub.endpoint })) return "ok";
  await drop(sub); // 켠 것을 기억하지 못하면 끌 수도 없다
  return "fail";
}

// 시험 알림을 이 기기 한 대에만 보내려고 부르는 번호. 주소를 거꾸로 알아낼 수 없다(push/sender/send.mjs와 같은 계산)
export async function code() {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(saved().endpoint)));
  return String((h[0] * 65536 + h[1] * 256 + h[2]) % 1e6).padStart(6, "0");
}

// 앱을 열 때: 브라우저가 주소를 바꿨거나, 공개 키가 바뀌었거나, 지난번에 답을 못 받았으면 다시 등록한다
export const sync = () => alone(async () => {
  const p = saved();
  if (!(p.kinds.length || p.alarms?.length) || !ready() || !supported() || Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker.getRegistration(); // ready는 등록이 없으면 끝나지 않아 끄기까지 막는다
  if (!reg) return;
  const sub = await limit(reg.pushManager.getSubscription());
  if (sub?.endpoint === p.endpoint && p.key === PUSH.key && !p.broken) return;
  if (await apply(p.kinds, p.alarms, p.alarms.map((a) => a.id)) !== "ok") write({ ...p, broken: true });
});
