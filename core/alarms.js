// 푸시로 오는 내 알람. 때는 한국 시간 5분 칸의 번호로 센다(서버 push/server/Code.gs와 같은 셈).
// 알람 하나: { id, name, every, next }. every는 몇 칸마다(0은 한 번, 288이 하루), next는 울릴 칸. 이름은 이 기기에만 둔다. timer: 탐작·제작·작물표에서 켠 것. grow: 작물표에서 심은 것 { crop, kind, start, min }, 이 기기에만 둔다
const SLOT = 3e5, KST = 9 * 36e5;
export const DAY = 288, MAX = 8, MOAI = 1, COTTAGE = 2;
export const EVERY = [[0, "한 번"], [72, "6시간마다"], [DAY, "매일"], ...[2, 3, 4, 5, 6, 7].map((n) => [n * DAY, `${n}일마다`])];

export const slot = (t = Date.now()) => Math.floor((t + KST) / SLOT);
export const dayOf = (s = slot()) => new Date(Math.floor(s / DAY) * 864e5).toISOString().slice(0, 10); // 한국 날짜
export const clock = (n) => `${String(Math.floor(n / 12)).padStart(2, "0")}:${String(n % 12 * 5).padStart(2, "0")}`;

// 끝나는 때(t)를 알릴 칸. 다 되기 전에 울리지 않게 올리고, 켜는 사이 지나가지 않게 30초는 남긴다
export const after = (t, now = Date.now()) => Math.max(Math.ceil((t + KST) / SLOT), slot(now + 3e4) + 1);
export const time = (s) => new Date(s * SLOT - KST);
export const FAR = 2304; // 서버는 8일(2304칸) 안의 것만 받는다

// 심은 때(start)와 재배 시간(분)으로 수확을 알릴 칸. 못 켜면 why: bad 값이 틀림, done 벌써 다 자람, far 8일 넘음
export function growPlan(min, start, now = Date.now()) {
  if (!Number.isInteger(min) || min < 1 || !Number.isFinite(start) || start > now) return { why: "bad" };
  const end = start + min * 6e4, next = after(end, now);
  return { end, next, why: end <= now ? "done" : next > slot(now) + FAR ? "far" : "" };
}

export const when = (s) => `${Number(dayOf(s).slice(5, 7))}월 ${Number(dayOf(s).slice(8))}일 ${clock(s % DAY)}`; // 휴대폰 시간대와 상관없이 한국 시간

// 다음에 울릴 칸. 한 번짜리가 지났으면 null
export const upcoming = (a, now = slot()) => (a.next > now ? a.next : a.every ? a.next + (Math.floor((now - a.next) / a.every) + 1) * a.every : null);

// 처음 울릴 칸. time은 하루 가운데 몇 번째 칸(0~287), last는 마지막으로 한 날(며칠마다일 때만). 할 날이 이미 지났으면 가장 가까운 그 시각
export function first({ every, time, last }, now = slot()) {
  const today = Math.floor(now / DAY) * DAY, soon = every === 72 ? upcoming({ next: today + time % 72, every }, now) : upcoming({ next: today + time, every: DAY }, now);
  return every > DAY ? Math.max(soon, Date.parse(last) / 864e5 * DAY + every + time) : soon;
}

// 직접 추가와 탐작·제작 알람이 쓸 번호(3~8). 방금 때가 된 번호를 다시 쓰면 아직 못 보낸 알람이 사라지므로 빈 번호, 10분 넘게 지난 번호 차례로 고른다. 없으면 undefined
export const free = (list, now = slot()) => [3, 4, 5, 6, 7, 8].find((n) => !list.some((a) => a.id === n)) ?? list.filter((a) => a.id > 2 && !upcoming(a, now) && a.next < now - 1).sort((a, b) => a.next - b.next)[0]?.id;

// 심을 때 알람(심는 시각에서 켠 것, plant: 심는 곳). 한 번에 하나, 같은 날 울리는 것은 셋까지. 밤과 횟수는 이 기기에서만 센다
export const PLANT_KEY = "gc.plant", PLANT_MAX = 3, YEAR = 365.25; // 게임 1년 = 현실 365.25분(S4 위키, 확인 필요)
const night = (t, [from, to]) => { const h = new Date(t).getHours(); return from < to ? h >= from && h < to : from > to && (h >= from || h < to); };
// 심을 수 있게 되는 때(start) 가운데 밤에 울리지 않는 가장 가까운 것. 몇 분 늦게 와도 밤이 되지 않게 10분 뒤도 본다. 없으면 null
export function plantAt(start, quiet, now = Date.now()) {
  for (let k = 0; k < 30; k++) {
    const t = start + YEAR * k * 6e4, next = after(t, now), ring = +time(next);
    if (!quiet || !(night(ring, quiet) || night(ring + 6e5, quiet))) return { t, next, skipped: k };
  }
  return null;
}
// 켠 적 있는 심을 때 알람의 칸(log)에서 남길 것: 이미 울렸거나 지금 켜져 있는 것. 끈 것과 이틀 지난 것은 뺀다
export const plantLog = (log, list, now = slot()) => [...new Set(log)].filter((s) => Number.isInteger(s) && s > now - 2 * DAY && (s <= now || list.some((a) => a.plant && a.next === s)));
export const sameDay = (log, s) => log.filter((x) => time(x).toDateString() === time(s).toDateString()).length;

// 예전에 30분 칸으로 저장한 것(다음이 100만쯤)은 5분 칸(600만쯤)으로 바꿔 읽는다
export const fine = (a) => (a?.next < 2e6 ? { ...a, every: a.every * 6, next: a.next * 6 } : a);
export const valid = (a) => !!a && Number.isInteger(a.id) && a.id >= 1 && a.id <= MAX && typeof a.name === "string" && EVERY.some(([n]) => n === a.every) && Number.isInteger(a.next);
// 알림에 띄울 글(서비스 워커가 읽는다)
export const words = (a) => (a.id === MOAI ? "모아이를 누를 시간입니다. 밤 12시에 초기화됩니다." : a.plant ? `${a.name.replace(/ 심기$/, "")} 심을 때가 됐습니다(${a.plant}).` : a.timer ? a.name + (a.name.endsWith("제작") ? "이 끝났습니다." : "할 때가 됐습니다.") : `${a.name} 할 시간입니다.`);
