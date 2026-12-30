// 이벤트가 진행 중인지, 며칠 남았는지. 게임이 한국 시간으로 돌아가므로 날짜도 한국 시간으로 센다.
const DAY = 864e5, KST = 9 * 36e5;
const dayNo = (t) => Math.floor((+t + KST) / DAY);

// 하루 할 일 표시가 아직 살아 있나. t는 표시한 시각(ms). daily면 한국 날짜가 바뀔 때, week(0 일요일 ~ 6 토요일)면 한국의 그 요일 0시에 풀린다
const weekNo = (t, week) => Math.floor((dayNo(t) + 4 - week) / 7); // 1970-01-01은 목요일
export const todoDone = (item, t, now = new Date()) => Number.isFinite(t) && (item.week != null ? weekNo(t, item.week) === weekNo(now, item.week) : !item.daily || dayNo(t) === dayNo(now));
// 내 할 일의 날짜(by, "2027-01-14" 꼴)까지 한국 날짜로 며칠 남았나. 지났으면 음수
export const daysTo = (by, now = new Date()) => dayNo(Date.parse(`${by}T00:00+09:00`)) - dayNo(now);
export const isDay = (s) => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
export const today = (now = new Date()) => new Date(+now + KST).toISOString().slice(0, 10); // 한국의 오늘

// e.start·e.end는 시간대가 붙은 시각이고, end는 끝난 바로 그 시각이다(23:59까지면 다음 날 0시).
export function eventState(e, now = new Date()) {
  const start = new Date(e.start), end = new Date(e.end);
  if (now >= end) return { state: "past" };
  if (now < start) { const d = dayNo(start) - dayNo(now); return { state: "soon", left: d ? `${d}일 뒤` : "오늘" }; }
  const d = dayNo(end - 1) - dayNo(now);
  return { state: "now", left: d ? `${d}일 남음` : e.oneDay ? "오늘" : "오늘까지" };
}

// 지난 것은 빼고, 진행 중은 먼저 끝나는 순서, 예정은 먼저 시작하는 순서
export function upcoming(events, now = new Date()) {
  const list = events.map((e) => ({ ...e, ...eventState(e, now) }));
  const by = (k) => (a, b) => new Date(a[k]) - new Date(b[k]);
  return { now: list.filter((e) => e.state === "now").sort(by("end")), soon: list.filter((e) => e.state === "soon").sort(by("start")) };
}

// 마감 알림: 마감 12시간 전(자정에 끝나면 마지막 날 낮 12시). 하루짜리 일정은 시작하기 전이 마감이다.
export const deadline = (e) => new Date(e.oneDay ? e.start : e.end);
export const remindAt = (e) => new Date(deadline(e) - 12 * 36e5);
// 첫 화면에 보일 곧 끝나는 것: 챙길 수 있는 마지막 날까지 7일이 안 남은 것만, 먼저 끝나는 순서. days가 0이면 오늘이 그 마지막 날
export const ending = (events, now = new Date()) => events.map((e) => ({ ...e, ...eventState(e, now), days: dayNo(deadline(e) - 1) - dayNo(now) }))
  .filter((e) => (e.state === "now" || e.oneDay) && now < deadline(e) && e.days < 7).sort((a, b) => deadline(a) - deadline(b));
// 새 판에서 이벤트 날짜가 바뀌면 알림 시각도 맞춘다
export const syncEvents = (list, events) => list.map((r) => {
  const e = r.event && events.find((x) => x.name === r.event), at = e && remindAt(e).toISOString();
  return e && r.at !== at ? { ...r, at, done: false } : r;
});
// 알림 시각은 지났고 마감은 남았는데 아직 알리지 않은 것
export const dueEvents = (list, events, now = new Date()) => events.filter((e) => remindAt(e) <= now && now < deadline(e) && list.some((r) => r.event === e.name && r.on && !r.done));

// 휴대폰 달력에 넣을 파일(.ics). 시각을 UTC로 적어 어느 시간대 기기에서도 같은 순간이다.
// 일정을 알림 시각에 시작해 마감에 끝나게 둔다: 파일 속 알림을 무시하는 달력도 기본 알림이 그 무렵 울린다.
const utc = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
const text = (s) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
const bytes = (s) => new TextEncoder().encode(s).length;
function fold(line) { // 한 줄은 75바이트까지. 글자 중간을 자르지 않는다
  let out = "", n = 0;
  for (const c of line) { if (n + bytes(c) > 75) { out += "\r\n "; n = 1; } out += c; n += bytes(c); }
  return out;
}
const ics = (items, now) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Seolhwabot//Events//KO", "CALSCALE:GREGORIAN",
  ...items.flatMap(({ uid, start, end, title, note, rule }) => ["BEGIN:VEVENT", `UID:${uid}@seolhwa-s2`, `DTSTAMP:${utc(now)}`, `SEQUENCE:${Math.floor(now / 6e4)}`, // UID는 고정, 순번은 늘 커져서 다시 넣으면 새 날짜로 바뀐다
    `DTSTART:${start}`, `DTEND:${end}`, ...(rule ? [rule] : []), `SUMMARY:${text(title)}`, ...(note ? [`DESCRIPTION:${text(note)}`] : []), "TRANSP:TRANSPARENT",
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${text(title)}`, "TRIGGER:PT0S", "END:VALARM", "END:VEVENT"]), "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
export function icsText(e, now = new Date()) {
  const title = `${e.oneDay ? `내일(${deadline(e).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" })})` : "오늘 마감"}: ${e.name}`;
  return ics([{ uid: e.id, start: utc(remindAt(e)), end: utc(deadline(e)), title, note: `${e.period}\n${e.note}` }], now);
}
// 이용자가 직접 정한 알림. first는 다음 울릴 시각. 반복은 시간대 없는 벽시계 시각으로 적는다.
export function alarmIcs(r, first, now = new Date()) {
  const wall = (d) => utc(new Date(d - d.getTimezoneOffset() * 6e4)).replace("Z", ""), once = r.repeat === "once", at = once ? utc : wall;
  // 6시간마다는 매일 울리는 일정 넷으로 나눈다(시간 단위 반복을 모르는 달력이 많다)
  return ics((r.repeat === "every6h" ? [0, 6, 12, 18] : [0]).map((h) => {
    const t = new Date(+first + h * 36e5);
    return { uid: `${r.id}-${h}`, start: at(t), end: at(new Date(+t + 6e5)), title: r.label, rule: once ? "" : "RRULE:FREQ=DAILY" };
  }), now);
}
