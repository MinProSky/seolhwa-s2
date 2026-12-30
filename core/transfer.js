// 저장값 전체를 한 파일로 옮긴다. 파일은 남이 고쳤을 수 있으니 하나라도 이상하면 통째로 거절한다.
import { cleanLog, newRows, parseFile } from "./prices.js";
import { isDay } from "./events.js";
import { valid as validAlarm } from "./reminders.js";

export const MAX_FILE = 2 * 1024 * 1024; // shortcut: 시세 약 4만 개까지, 넘으면 내보낼 때 알린다. 기록이 그만큼 쌓이면 나눠 담기를 넣는다
export const OWN_NAME = 30; // 내 할 일 이름의 글자 수
export const ownId = () => `my-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const APP = "설화봇", KIND = "전체";
const plain = (o) => !!o && typeof o === "object" && !Array.isArray(o);
const text = (s) => typeof s === "string" && s.length > 0 && s.length <= 200 && s !== "__proto__";
const time = (t) => Number.isInteger(t) && t > 0 && t <= 8.64e15; // Date가 담을 수 있는 끝
const numeric = (v) => (typeof v === "number" ? Number.isFinite(v) : typeof v === "string" && v.length <= 30 && /^[-+.\de]*$/i.test(v)); // 숫자 칸의 값
const names = (l) => (Array.isArray(l) ? [...new Set(l.filter(text))] : []);
const keep = (o, ok) => Object.fromEntries(Object.entries(plain(o) ? o : {}).filter(([k, v]) => text(k) && ok(v)));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 칸마다 쓸 수 있는 값만 남긴다. 내보낼 때는 이것으로 다듬고, 가져올 때는 다듬어 달라지면 거절한다.
const CLEAN = {
  log: cleanLog,
  crops: names,
  recipeFavs: names,
  calc: (o) => keep(o, (v) => typeof v === "boolean" || (typeof v === "string" ? v.length <= 200 : Number.isFinite(v))),
  craft: (o) => (plain(o) && Object.keys(o).length ? {
    targets: (Array.isArray(o.targets) ? o.targets : []).filter((t) => Array.isArray(t) && t.length === 2 && text(t[0]) && Number.isFinite(t[1]) && t[1] >= 0),
    facilities: Object.fromEntries(Object.entries(keep(o.facilities, (f) => plain(f) && [f.buildings, f.slots, f.extra ?? 0].every(numeric) && ["none", "siamese", "russian", "persian"].includes(f.cat) && ["none", "tower", "luxury"].includes(f.tower)))
      .map(([k, f]) => [k, { buildings: f.buildings, slots: f.slots, helpers: String(f.helpers ?? "").slice(0, 200), cat: f.cat, tower: f.tower, extra: f.extra ?? 0 }])),
    stock: keep(o.stock, (v) => Number.isFinite(v) && v > 0),
    buy: names(o.buy),
  } : null),
  todo: (o) => { // own: 내가 넣은 할 일(week: 매주 그 요일, by: 그 날짜까지, 둘 다 없으면 매일). 없으면 칸을 만들지 않아 예전 파일과 모양이 같다
    const own = (Array.isArray(o?.own) ? o.own : []).filter((t, i, l) => plain(t) && typeof t.id === "string" && /^my-[\w-]{1,40}$/.test(t.id) && typeof t.name === "string" && t.name && t.name.length <= OWN_NAME && l.findIndex((x) => x?.id === t.id) === i).map(({ id, name, week, by }) => ({ id, name, ...([0, 1, 2, 3, 4, 5, 6].includes(week) ? { week } : isDay(by) && { by }) }));
    return { done: keep(o?.done, time), hide: names(o?.hide), ...(own.length && { own }) };
  },
  alarms: (l) => (Array.isArray(l) ? l.filter((r) => plain(r) && validAlarm(r) && typeof r.id === "string" && typeof r.label === "string" && r.label && typeof r.on === "boolean" && Object.values(r).every((v) => typeof v === "boolean" || (typeof v === "string" && v.length <= 2000))) : []),
};
const LABEL = { log: "시세 기록", crops: "작물 즐겨찾기", recipeFavs: "레시피 즐겨찾기", calc: "계산 입력값", craft: "제작 계획", todo: "하루 할 일", alarms: "알림" };

// 레시피는 내가 넣거나 고친 것만 담는다(기본 레시피는 어느 기기에나 있다). 검색어처럼 화면에만 쓰는 값은 담지 않는다.
export function exportAll(state, alarms) {
  const raw = { log: state.prices?.log, crops: state.guide?.favs, recipeFavs: state.recipes?.favs, calc: state.calc, craft: state.craft, todo: state.todo, alarms };
  const out = { app: APP, kind: KIND, version: 1, book: Object.fromEntries(Object.entries(state.recipes?.book ?? {}).filter(([, r]) => r.mine)) };
  for (const k in CLEAN) out[k] = CLEAN[k](raw[k]);
  return JSON.stringify(out);
}

export function parseAll(str) {
  let raw;
  try { raw = JSON.parse(str); } catch { throw new Error("파일이 깨졌거나 설화봇 파일이 아닙니다."); }
  const got = { book: {} };
  if (raw?.app === APP && raw.kind === "시세 기록") { // 예전 판에서 내보낸 시세 파일
    for (const k in CLEAN) got[k] = CLEAN[k]();
    return { ...got, log: parseFile(str) };
  }
  if (raw?.app !== APP || raw.kind !== KIND) throw new Error("설화봇에서 내보낸 파일이 아닙니다.");
  if (raw.version !== 1) throw new Error("이 앱이 모르는 새 파일입니다. 설화봇을 새로 연 뒤 다시 해 보세요.");
  for (const k in CLEAN) {
    got[k] = CLEAN[k](raw[k]);
    if (!same(got[k], raw[k])) throw new Error(`파일 안의 '${LABEL[k]}'에 잘못된 값이 있습니다.`);
  }
  if (!plain(raw.book)) throw new Error("파일 안의 '레시피'에 잘못된 값이 있습니다.");
  if (Object.keys(raw.book).length) try { got.book = parseBook(JSON.stringify(raw.book)); } catch (e) { throw new Error(`레시피를 읽지 못했습니다. ${e.message}.`); }
  return got;
}

const recipeKey = (r) => JSON.stringify([r?.facility ?? "", r?.minutes ?? null, r?.price ?? null, Object.entries(r?.inputs ?? {}).sort()]);
const alarmKey = (r) => JSON.stringify(r.event ? [r.event] : [r.label, r.repeat, r.time, r.at]); // 이벤트 알림은 날짜가 고쳐져도 같은 알림
const sorted = (v) => (plain(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v);

// 파일(got)을 지금 값에 합친 결과와, 무엇이 바뀌는지 적은 줄들. 겹치면 파일 것을 쓰고 파일에 없는 것은 그대로 둔다.
export function mergeAll(state, alarms, got, defaults) {
  const next = { ...state }, lines = [];
  const say = (what, add, change = 0) => { if (add || change) lines.push(`${what}: ${[add && `${add.toLocaleString("ko-KR")}개 추가`, change && `${change.toLocaleString("ko-KR")}개 바뀜`].filter(Boolean).join(", ")}`); return add || change; };

  const log = cleanLog(state.prices?.log), rows = newRows(log, got.log);
  if (say("시세 기록", rows.length)) next.prices = { ...state.prices, log: [...log, ...rows] };

  const favs = (section, list, what) => {
    const old = names(state[section]?.favs), add = list.filter((n) => !old.includes(n));
    if (say(what, add.length)) next[section] = { ...next[section], favs: [...old, ...add] };
  };
  favs("guide", got.crops, "작물 즐겨찾기");

  const book = state.recipes?.book ?? defaults, own = Object.keys(got.book);
  const added = own.filter((n) => !Object.hasOwn(book, n)), changed = own.filter((n) => Object.hasOwn(book, n) && recipeKey(book[n]) !== recipeKey(got.book[n]));
  if (say("레시피", added.length, changed.length)) {
    if (changed.length) lines[lines.length - 1] += `(${changed.slice(0, 3).join(", ")}${changed.length > 3 ? " 등" : ""})`;
    next.recipes = { ...state.recipes, book: { ...book, ...Object.fromEntries([...added, ...changed].map((n) => [n, got.book[n]])) } };
  }
  favs("recipes", got.recipeFavs, "레시피 즐겨찾기");

  const calc = plain(state.calc) ? state.calc : {}, keys = Object.keys(got.calc), fresh = keys.filter((k) => !Object.hasOwn(calc, k));
  if (say("계산 입력값", fresh.length, keys.filter((k) => Object.hasOwn(calc, k) && calc[k] !== got.calc[k]).length)) next.calc = { ...calc, ...got.calc };

  if (got.craft && !same(sorted(got.craft), sorted(CLEAN.craft(state.craft)))) { // 만들 것과 공장 설정이 서로 맞물려 있어 통째로 바꾼다
    next.craft = got.craft;
    lines.push(state.craft ? "제작 계획: 지금 계획을 지우고 파일 것으로 바뀜" : "제작 계획: 추가");
  }

  const todo = CLEAN.todo(state.todo), hide = got.todo.hide.filter((x) => !todo.hide.includes(x)), done = { ...todo.done }, later = new Set();
  const ours = [...(todo.own ?? [])], had = ours.length, ids = {}; let moved = 0; // 같은 이름의 내 할 일은 하나로 보고, 파일의 표시는 이 기기의 id로 옮긴다
  for (const { id, name, ...when } of got.todo.own ?? []) {
    const i = ours.findIndex((x) => x.name === name); let to = ours[i]?.id;
    if (!to) ours.push({ id: to = ours.some((x) => x.id === id) ? ownId() : id, name, ...when });
    else if (Object.keys(when).length && !same({ id: to, name, ...when }, ours[i])) { ours[i] = { id: to, name, ...when }; delete done[to]; moved++; } // 요일과 날짜를 모르는 옛 파일은 지금 것을 지우지 않는다. 바뀌면 전에 한 표시는 새 날짜의 것이 아니다
    ids[id] = to;
  }
  for (const [k, t] of Object.entries(got.todo.done)) { const id = ids[k] ?? k; if (!(done[id] >= t)) { done[id] = t; later.add(id); } } // 옛 파일이 오늘 한 표시를 지우지 않게 더 늦은 표시를 쓴다
  if (later.size || hide.length || ours.length > had || moved) {
    next.todo = { done, hide: [...todo.hide, ...hide], ...(ours.length && { own: ours }) };
    lines.push(`하루 할 일: ${[ours.length > had && `내 할 일 ${ours.length - had}개 추가`, moved && `내 할 일 ${moved}개의 요일이나 날짜 바뀜`, later.size && `표시 ${later.size}개 추가`, hide.length && `숨긴 항목 ${hide.length}개 추가`].filter(Boolean).join(", ")}`);
  }

  // 같은 알림도 기기마다 id가 달라 내용으로 견준다
  const list = [...alarms]; let more = 0, turned = 0;
  for (const r of got.alarms) {
    const i = list.findIndex((x) => alarmKey(x) === alarmKey(r));
    if (i < 0) { list.push(list.some((x) => x.id === r.id) ? { ...r, id: crypto.randomUUID() } : r); more++; }
    else if (!same(sorted({ ...list[i], id: 0 }), sorted({ ...r, id: 0 }))) { list[i] = { ...r, id: list[i].id }; turned++; }
  }
  say("알림", more, turned);
  return { state: next, alarms: list, lines };
}

// 가져오기는 남이 준 글자라 모양을 확인하고 필요한 칸만 남긴다
export function parseBook(text) {
  if (!text.trim()) throw new Error("먼저 내보낸 글자를 붙여 넣어 주세요");
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error("내보낸 글자가 아니거나 일부가 빠졌습니다"); }
  const name = (x) => String(x).trim().slice(0, 40);
  const okNum = (x) => (x === null || x === "" || x === undefined ? null : Number.isFinite(Number(x)) && Number(x) >= 0 ? Number(x) : NaN);
  if (!plain(raw)) throw new Error("레시피 묶음 모양이 아닙니다");
  const out = Object.create(null), bad = [];
  for (const [rawName, r] of Object.entries(raw)) {
    const n = name(rawName);
    if (!n || n === "__proto__" || !plain(r) || (r.inputs != null && !plain(r.inputs))) { bad.push(rawName); continue; }
    const inputs = {};
    let ok = true;
    for (const [m, k] of Object.entries(r.inputs ?? {})) {
      if (!name(m) || name(m) === "__proto__" || Object.hasOwn(inputs, name(m)) || !(Number.isFinite(Number(k)) && Number(k) > 0 && (name(m) === "골드" || Number.isInteger(Number(k))))) { ok = false; break; }
      inputs[name(m)] = Number(k);
    }
    const minutes = okNum(r.minutes), price = okNum(r.price);
    if (!ok || Number.isNaN(minutes) || Number.isNaN(price)) { bad.push(rawName); continue; }
    if (n in out) throw new Error(`이름이 겹칩니다: ${n}`);
    out[n] = { facility: name(r.facility ?? ""), minutes, price, inputs, mine: true };
  }
  if (bad.length) throw new Error(`모양이 맞지 않는 레시피 ${bad.length}개(재료 수는 양의 정수, 시간·값은 0 이상): ${bad.slice(0, 3).map(name).join(", ")}`);
  if (!Object.keys(out).length) throw new Error("레시피가 없습니다");
  return { ...out };
}
