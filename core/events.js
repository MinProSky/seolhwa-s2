// 이벤트가 진행 중인지, 며칠 남았는지. 게임이 한국 시간으로 돌아가므로 날짜도 한국 시간으로 센다.
const DAY = 864e5, KST = 9 * 36e5;
const dayNo = (t) => Math.floor((+t + KST) / DAY);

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
