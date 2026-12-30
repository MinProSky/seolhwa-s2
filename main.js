import { games } from "./games/index.js";
import { manual, manualFirst, manualWords } from "./games/realfarm/manual.js";
import { expand, schedule } from "./core/craft.js";
import { perRun, pumasiLack, effectiveRecipes, machinesOf } from "./core/factory.js";
import * as rem from "./core/reminders.js";
import * as push from "./core/push.js";
import * as al from "./core/alarms.js";
import { createStore } from "./core/store.js";
import * as rf from "./core/realfarm.js";
import { alarmIcs, deadline, daysTo, dueEvents, ending, icsText, isDay, remindAt, syncEvents, today as koreaToday, todoDone, upcoming } from "./core/events.js";
import { cleanLog, priceItems, sparkPoints, topPrice } from "./core/prices.js";
import { MAX_FILE, OWN_NAME, ownId, exportAll, mergeAll, parseAll, parseBook } from "./core/transfer.js";
import { dur, factsOf, reportText } from "./core/report.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => (n == null || Number.isNaN(n) ? "—" : Math.round(n).toLocaleString("ko-KR"));
const hm = (d) => d.toLocaleString("ko-KR", { month: "numeric", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });
const num = (v) => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const BADGE = { official: "공식 확인", wiki: "위키(확인 필요)", unverified: "확인 필요", mine: "사용자 입력" };
const badge = (v) => `<span class="badge ${v}">${BADGE[v]}</span>`;
// 누르면 제보 안내가 뜨는 '확인 필요' 표시. key는 종류:이름:항목(core/report.js), what은 화면 읽기에 들려줄 이름
const ask = (v, key, what) => `<button class="ask" type="button" data-ask="${esc(key)}" aria-haspopup="dialog" aria-label="${esc(what)}, ${BADGE[v]}. 본 값 알려 주기">${badge(v)}</button>`;
let toastTimer;
const toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), Math.max(2500, msg.length * 110)); }; // 긴 글은 더 오래
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

const store = createStore();
let warned = false;
const checkSaved = () => { if (!store.saved && !warned) { warned = true; toast("이 기기에 저장되지 않습니다. 창을 닫으면 넣은 값이 사라집니다."); } };
let G; // 레알팜 자료

// 되돌릴 수 없는 일 앞에 확인 창을 띄운다
function confirmBox(title, body, yes = "지우기", look = "danger", no = "취소") {
  return new Promise((done) => {
    const d = document.createElement("dialog");
    d.className = "confirm";
    d.innerHTML = `<h3>${esc(title)}</h3><p>${esc(body)}</p><div class="row"><button class="btn ghost" value="no">${esc(no)}</button><button class="btn ${look}" value="yes">${esc(yes)}</button></div>`;
    document.body.append(d);
    d.addEventListener("click", (e) => { if (e.target.value) d.close(e.target.value); });
    d.addEventListener("close", () => { done(d.returnValue === "yes"); d.remove(); });
    d.showModal();
  });
}

// 제보 안내: 문장을 만들어 복사만 한다. 보내기는 이용자가 게임에서 직접 한다
const NAME_LABEL = { crops: "작물", tamjaks: "작물", levels: "작물", trees: "나무", recipes: "레시피", enhance: "장비나 보호제", costume: "의상이나 옵션", make: "공장이나 레시피" };
async function askBox(key) {
  const [kind, id, item] = key.split(":");
  if ((kind === "trees" || kind === "levels") && !G.treeMonths) return toast("자료를 불러오는 중입니다. 잠시 뒤 다시 눌러 주세요");
  const facts = factsOf(G, kind, id), many = facts.length > 1;
  const d = document.createElement("dialog");
  d.className = "report"; d.setAttribute("aria-labelledby", "k-title"); d.setAttribute("aria-describedby", "k-why");
  d.innerHTML = `<h2 id="k-title">본 값을 알려 주세요</h2>
    <p id="k-why">아직 확인하지 못한 값입니다. 보셨다면 게임 안에서 <b>설화S2</b>에게 팜쪽지로 알려 주세요.</p>
    ${many ? `<label class="f" for="k-name">${NAME_LABEL[kind]}</label><select id="k-name"><option value="">고르세요</option>${facts.map(([n], i) => `<option value="${i}"${n === id ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>` : ""}
    <label class="f" for="k-item">어떤 값</label><select id="k-item"></select>
    <label class="f" for="k-text">보낼 문장</label><textarea id="k-text" rows="3" readonly aria-describedby="k-how"></textarea>
    <p class="muted notice" id="k-how">설화봇에서 바로 보낼 수는 없습니다. 복사한 문장을 게임의 팜쪽지에 직접 붙여 넣고, 맨 끝에 본 값을 적어 보내세요.</p>
    <p id="k-msg" role="status"></p>
    <div class="row"><button class="btn ghost" id="k-close" type="button">닫기</button><button class="btn accent" id="k-copy" type="button">문장 복사</button></div>`;
  document.body.append(d);
  const box = $("#k-text"), msg = $("#k-msg");
  const draw = () => {
    const i = many ? $("#k-name").value : 0, pick = $("#k-item"), was = pick.selectedOptions[0]?.textContent ?? item;
    pick.innerHTML = i === "" ? "" : facts[i][1].map(([n], x) => `<option value="${x}"${n === was ? " selected" : ""}>${esc(n)}</option>`).join(""); // 이름마다 고를 값이 다르다. 같은 항목이 있으면 그대로 둔다
    pick.disabled = i === "";
    box.value = i === "" ? "" : reportText(facts[i][0], facts[i][1][pick.value]);
    box.placeholder = `${NAME_LABEL[kind]}부터 고르세요`;
    $("#k-copy").disabled = i === ""; msg.textContent = "";
  };
  d.onchange = draw; draw();
  $("#k-copy").onclick = async () => {
    const text = box.value, same = () => box.value === text; // 복사하는 사이 다른 값을 골랐으면 안내하지 않는다
    try { await navigator.clipboard.writeText(text); if (same()) msg.textContent = "복사했습니다. 게임의 팜쪽지에 붙여 넣고, 맨 끝에 본 값을 적으세요."; }
    catch { if (!same()) return; box.focus(); box.select(); msg.textContent = "자동으로 복사하지 못했습니다. 위 문장을 길게 눌러 직접 복사하세요."; }
  };
  $("#k-close").onclick = () => d.close();
  d.onclose = () => { d.remove(); [...document.querySelectorAll("[data-ask]")].find((b) => b.dataset.ask === key)?.focus({ preventScroll: true }); }; // 뒤 화면이 다시 그려졌어도 누른 표시로
  d.showModal();
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-ask]"); if (b) askBox(b.dataset.ask); });

const resetBtn = (label) => `<button class="btn danger reset" id="reset" type="button">${label}</button>`;
const fold = (name, body, sum = "", attr = "") => `<details class="step"${attr}><summary><h3 class="st-title">${name}</h3><span class="st-sum">${sum}</span></summary><div class="step-body">${body}</div></details>`;
function onReset(section, rerender, what, ask = `${what}에 저장된 값을 모두 지울까요?`) {
  const btn = $("#reset");
  btn.onclick = async () => {
    if (!(await confirmBox(`${what} 초기화`, `${ask} 되돌릴 수 없습니다.`))) return;
    if (section === "alarms") {
      if (push.alarms().length && await push.noAlarms().catch(() => "fail") !== "ok") return toast("켜 둔 알람을 끄지 못해 지우지 않았습니다. 인터넷을 확인하고 다시 눌러 주세요");
      rem.save([]); rem.schedule([], fire);
    } else store.reset(section);
    toast(`${what} 초기화를 마쳤습니다`);
    if (btn.isConnected) rerender(); // 확인 창이 열린 사이 뒤로 가기 등으로 화면이 바뀌었으면 다시 그리지 않는다
  };
}

// data-k가 붙은 입력칸을 저장값으로 채우고, 바뀔 때마다 자동 저장한다
function persist(root, section) {
  const saved = store.get(section);
  root.querySelectorAll("[data-k]").forEach((el) => {
    if (saved[el.dataset.k] != null) el.type === "checkbox" ? (el.checked = saved[el.dataset.k]) : (el.value = saved[el.dataset.k]);
  });
  root.addEventListener("input", (e) => {
    const el = e.target.closest("[data-k]");
    if (el) { store.patch(section, { [el.dataset.k]: el.type === "checkbox" ? el.checked : el.value }); checkSaved(); }
  });
}

// 화면 안의 쪽 나누기 버튼(주소 #화면?쪽)
let subFocus = null; // 쪽을 바꾼 뒤 키보드 초점을 그 버튼에 돌려준다
const subtabs = (label, list, tab) => `<div class="subtabs" role="group" aria-label="${label}">${list.map(([k, n]) => `<button type="button" data-st="${k}" aria-pressed="${k === tab}">${n}</button>`).join("")}</div>`;
function onSubtabs(screen) {
  if (subFocus) { $(`.subtabs [data-st="${subFocus}"]`)?.focus(); subFocus = null; }
  $(".subtabs").onclick = (e) => { const t = e.target.dataset.st; if (t && e.target.ariaPressed !== "true") { subFocus = t; location.hash = `#${screen}?${t}`; } };
}

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const isInstalled = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
// 카페·카카오톡 같은 앱 안에서 연 화면. 푸시 알림과 파일 저장이 안 된다
const inApp = () => !isInstalled() && (/KAKAOTALK|NAVER\(inapp|; wv\)/i.test(navigator.userAgent) || (/iPhone|iPad|iPod/.test(navigator.userAgent) && !/Safari\//.test(navigator.userAgent)));
const IN_APP_FILE = "카페나 카카오톡 앱 안에서는 파일이 저장되지 않을 수 있습니다. 크롬이나 Safari로 열어 다시 해 주세요";
// 기기 안에서 만든 파일을 건넨다. share면 공유 창을 먼저 쓴다(아이폰의 홈 화면 앱은 내려받기가 잘 안 됨)
async function handFile(file, share) {
  if (share && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return "shared"; }
    catch (e) { if (e.name === "AbortError") return "cancelled"; }
  }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return inApp() ? "inapp" : "saved";
}

const screens = {
  guide: { name: "공략", render: renderGuide },
  manual: { name: "설명서", render: renderManual },
  calc: { name: "계산", render: renderCalc },
  craft: { name: "제작", render: renderCraft },
  alarms: { name: "알림", render: renderAlarms },
  sources: { name: "출처", render: renderSources },
};

// ---------- 공략 ----------
let treeObserver;
async function withExcel(target, render) {
  if (!G.tamjakCrops) {
    try {
      G = { ...G, ...await import("./games/realfarm/excel.js") };
    } catch {
      const box = target.closest("section, #pane"); if (!box.querySelector(".no-data")) box.insertAdjacentHTML("beforeend", `<p class="no-data">자료를 불러오지 못했습니다. 연결을 확인하고 새로고침해 주세요.</p>`);
      return;
    }
  }
  if (target.isConnected) render();
}

const GUIDE_TABS = [["guide", "기본"], ["crops", "작물표"], ["events", "이벤트"], ["prices", "시세"]];
function renderGuide(view, focus) {
  const tab = GUIDE_TABS.some(([k]) => k === focus) ? focus : "guide";
  view.innerHTML = subtabs("공략 쪽", GUIDE_TABS, tab) + `<div id="page"></div>`;
  onSubtabs("guide");
  ({ guide: guidePage, crops: cropsPage, events: eventsPage, prices: pricesPage })[tab]($("#page"));
}
const grows = (c) => c.by === "나무" ? [] : [[c.by === "배양" ? "배양" : "씨앗", c.seedMin], ["모종", c.seedlingMin]].filter((x) => x[1]);
const growTime = (c) => c.by === "나무" ? "첫 수확까지 시간 모름" : grows(c).map(([how, min]) => `${how} ${dur(min)}`).join(" · ") || "시간 모름";
// 검색에서 찾는 화면: 설명서의 이름과 소개를 그대로 쓴다. 공략 첫 화면에 있는 것과, 누를 화면이 따로 없는 '틀린 값 알려 주기'는 뺀다
const FIND_SCREENS = manual.flatMap((m) => m.items).filter((i) => i.to !== "guide" && i.name !== "틀린 값 알려 주기").map((i) => ({ title: i.name, tips: i.what.split(/(?<=\.) /), more: [...i.how, ...i.care].map((s) => s.replace(/[[\]]/g, "")), to: i.to }))
  .concat({ title: "계산기 고르기", tips: ["계산기를 모두 모아 둔 목록입니다."], more: [], to: "calc" });
let guideQ = ""; // 공략에서 찾던 글자. 다른 화면에 갔다 와도 남지만 저장하지 않는다
function guidePage(view) {
  const text = (g) => (g.tips ? `<ul class="tips">${g.tips.map((t) => `<li>${t}</li>`).join("")}</ul>` : `<p>${g.body}</p>`) + (g.to ? `<a class="pane-link" href="#${g.to[0]}">${g.to[1]}</a>` : "");
  const row = (g) => fold(g.title, text(g) + (g.facts ? `<p>${ask(g.verified, `guide:${g.title}`, g.title)}</p>` : ""), g.verified === "official" ? badge("official") : "");
  const groups = [...new Set(G.guide.map((g) => g.group))];
  view.innerHTML = `<input id="g-q" type="search" maxlength="40" placeholder="검색(예: 수박, 의상)" aria-label="검색: 작물, 계산기, 공략" autocomplete="off"><p class="muted notice" id="g-n" role="status"></p><nav class="topics" aria-label="공략 주제 바로 가기"><div class="chips">${groups.map((n) => `<button type="button">${n}</button>`).join("")}</div></nav><div class="duo"><section class="card" id="todo"></section><div><div id="g-more"></div><p class="muted notice" id="g-note">제목 옆에 '공식 확인'이 없는 글은 위키와 이용자 글을 옮긴 것이라 지금 게임과 다를 수 있습니다. 글을 펴면 맨 아래에 '확인 필요' 표시가 있습니다.</p><div id="g-list"></div></div></div>`;
  const all = `${groups.map((n) => `<h2 class="guide-group" tabindex="-1">${n}</h2>${G.guide.filter((g) => g.group === n).map(row).join("")}`).join("")}`, out = $("#g-list"); out.innerHTML = all;
  // 찾는 동안에는 주제 버튼과 하루 할 일을 접고 찾은 글만 보인다. 찾은 글자는 저장하지 않는다
  const find = $("#g-q"), events = () => { const { now, soon } = upcoming(G.events); return [...now, ...soon].map((e) => ({ title: e.name, tips: [`${e.left} · ${e.period}`, ...e.note.split(/(?<=\.) /)], to: "guide?events", e })); };
  find.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing && matchMedia("(pointer:coarse)").matches) find.blur(); }; // 휴대폰 글자판의 '검색'을 누르면 글자판이 내려가 결과가 보인다
  find.oninput = () => {
    guideQ = find.value;
    const got = rf.findAll(guideQ, { crops: G.crops, screens: FIND_SCREENS, events: events(), guide: G.guide }), list = got?.guide, crops = got?.crops ?? [], go = got?.screens ?? [], ev = got?.events ?? [];
    const n = [["작물", crops.length], ["계산기와 화면", go.length], ["이벤트", ev.length], ["공략", list?.length]].filter((x) => x[1]);
    $(".hero").hidden = !!list; // 휴대폰에서 결과가 글자판에 덜 가리게 큰 그림을 잠시 접는다
    $(".topics").hidden = $("#todo").hidden = !!list; $("#g-n").textContent = n.length ? `${got.near ? "똑같은 말은 없어 비슷한 것을 보여 드려요. " : ""}${n.map(([k, c]) => `${k} ${c}개`).join(", ")}를 찾았습니다.` : list ? "맞는 것이 없습니다." : "";
    const item = (to, name, small, more = "") => `<li><a class="calc-item" href="#${to}"${more}><span class="ci-text"><b>${name}</b><small>${small}</small></span><span class="ci-go" aria-hidden="true">›</span></a></li>`, part = (title, rows, end = "") => (rows.length ? `<h2 class="guide-group">${title}</h2><ul class="calc-list">${rows.join("")}</ul>${end}` : "");
    const word = crops[0]?.word, table = (w) => ` data-crop="${esc(w)}"`;
    $("#g-more").innerHTML = part("작물", crops.slice(0, 5).map(({ c }) => item("guide?crops", c.name, `${growTime(c)}<br>심는 때: ${c.season.replace(" 심기", "").replace("노지 ×", "바깥 밭에는 못 심음")}`, table(c.name))), `<p class="muted notice">재배 시간과 심는 때는 지금 게임과 다를 수 있습니다. ${ask("wiki", "crops", "작물표")}</p>${crops.length > 5 ? `<a class="pane-link" href="#guide?crops"${table(word)}>작물표에서 ${crops.length}개 모두 보기</a>` : ""}`)
      + part("계산기와 화면", go.map(({ g, hit }) => item(g.to, g.title, (got.near && hit) || calcOf(g.to.split("?")[1])?.[2] || hit || g.tips[0])))
      + part("이벤트", ev.map(({ g }) => item(g.to, g.title, `${leftBadge(g.e)} ${g.e.period}`)))
      + (n.length > 1 && list.length ? `<h2 class="guide-group">공략</h2>` : "");
    $("#g-note").hidden = !!list && !list.length;
    out.innerHTML = list ? list.map(({ g, hit }) => row(g) + (hit ? `<p class="muted hit">${hit}</p>` : "")).join("") || (n.length ? "" : `<section class="card"><p>짧은 낱말로 다시 찾아보세요.</p><p><a href="#guide?crops">작물표</a>에 없는 작물은 <a href="#calc?tamjak">탐작</a>의 작물 칸에서 찾으세요.</p><p>줄임말과 쓰는 법은 <a href="#manual">설명서</a>에서 볼 수 있습니다.</p></section>`) : all;
  };
  $("#g-more").onclick = (e) => { const q = e.target.closest("[data-crop]")?.dataset.crop; if (q && !e.ctrlKey && !e.metaKey && !e.shiftKey) cropPick = { month: 0, away: 0, q }; }; // 작물표를 그 작물로 연다. 저장해 둔 검색은 그대로. 새 탭으로 열 때는 이 창에 남기지 않는다
  if (guideQ) { find.value = guideQ; find.oninput(); }
  todoCard($("#todo"));
  const bar = $(".topics"), row1 = bar.firstChild, edge = () => { // 옆에 더 있는 쪽만 화살표와 흐림으로 밀 수 있음을 보인다
    bar.classList.toggle("l", row1.scrollLeft > 4); bar.classList.toggle("r", row1.scrollLeft + row1.clientWidth < row1.scrollWidth - 4);
  };
  row1.onclick = (e) => {
    const i = [...row1.children].indexOf(e.target), h = document.querySelectorAll(".guide-group")[i];
    if (h) { h.scrollIntoView({ block: "start" }); h.focus({ preventScroll: true }); }
  };
  // 글자판으로 옮긴 버튼이 흐린 곳에 걸리지 않게. 손으로 누를 때는 버튼이 움직이면 안 된다
  row1.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) e.target.scrollIntoView({ block: "nearest", inline: "nearest" }); });
  row1.onscroll = edge; new ResizeObserver(edge).observe(row1);
}

// 하루 할 일: 표시한 시각을 저장하고, 비울 때가 됐는지는 볼 때마다 따진다(며칠 만에 열어도 맞게)
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
function todoCard(box) {
  const state = () => { const s = store.get("todo"); return { done: { ...s.done }, hide: Array.isArray(s.hide) ? s.hide : [], own: Array.isArray(s.own) ? s.own : [] }; };
  box.innerHTML = `<div></div><form novalidate><label class="sr-only" for="todo-name">내 할 일 이름</label><input id="todo-name" maxlength="${OWN_NAME}" placeholder="내 할 일(예: 두레 출석)" autocomplete="off" enterkeyhint="done"><label class="sr-only" for="todo-when">언제 하는 일인지</label><select id="todo-when"><option value="">매일 하는 일</option>${[1, 2, 3, 4, 5, 6, 0].map((d) => `<option value="${d}">매주 ${WEEK[d]}요일</option>`).join("")}<option value="by">정한 날짜까지</option></select><input id="todo-by" type="date" aria-label="언제까지" hidden><button class="btn ghost" type="submit">넣기</button></form><div></div>`;
  const [list, form, rest] = box.children;
  let last, open = false;
  const draw = () => {
    const { done, hide, own } = state(), show = [...G.todos.filter((t) => !hide.includes(t.id)), ...own.map((t) => ({ ...t, name: esc(t.name), daily: t.week == null && !t.by, own: true })).sort((a, b) => (a.by ?? "9") < (b.by ?? "9") ? -1 : (a.by ?? "9") > (b.by ?? "9") ? 1 : 0)]; // 날짜를 정한 일은 가까운 것부터
    const row = (t) => {
      const on = todoDone(t, done[t.id]);
      const days = t.by && !on ? daysTo(t.by) : null, when = t.week != null ? `매주 ${WEEK[t.week]}요일 0시에 표시가 풀립니다.` : t.by ? `${Number(t.by.slice(5, 7))}월 ${Number(t.by.slice(8))}일(${WEEK[new Date(t.by).getUTCDay()]})까지.` : "";
      const note = [t.note, when, on && !t.daily ? `${hm(new Date(done[t.id]))}에 표시함.` : ""].filter(Boolean).join(" ");
      return `<li><div class="todo-row"><label class="check"><input type="checkbox" data-todo="${esc(t.id)}"${on ? " checked" : ""}${note ? ` aria-describedby="todo-${t.id}"` : ""}> <span>${t.name}</span>${days != null ? ` <span class="badge ${days > 0 ? "official" : "timer"}">${days > 0 ? `${days}일 남음` : days ? "날짜 지남" : "오늘까지"}</span>` : t.facts || t.own ? "" : badge(t.verified)}</label>${t.own ? `<button class="btn ghost del" type="button" data-del="${esc(t.id)}" aria-label="${t.name} 지우기">지우기</button>` : t.facts ? ask(t.verified, `todo:${t.id}`, t.name) : ""}</div>${note ? `<p class="muted notice" id="todo-${t.id}">${note}</p>` : ""}</li>`;
    };
    const soon = hide.includes("events") ? [] : ending(G.events); // "events": '보일 항목 고르기'에서 껐다
    const top = `${soon.length ? `<h3>곧 끝나는 이벤트</h3><div class="ending">${soon.map((e) => `<a href="#guide?events" data-ending="${esc(e.id)}"><b>${esc(e.name)}</b><span class="badge ${e.days ? "official" : "timer"}">${e.left}</span></a>`).join("")}</div>` : ""}<h3>하루 할 일</h3>${show.length ? `<ul class="todo">${show.map(row).join("")}</ul>` : `<p class="muted">모든 항목을 숨겼습니다.</p>`}`, html = `<p class="muted notice">마친 일을 눌러 표시하세요. '공식 확인'이 붙은 일, 모아이 새싹 물주기, 내가 넣은 매일 하는 일은 밤 12시(한국 시간)에 표시가 저절로 풀립니다. 매주 하는 일은 그 요일이 시작되는 밤 12시에 풀립니다. 나머지는 직접 풀어 주세요.</p>
      <details${open ? " open" : ""}><summary>보일 항목 고르기</summary>${[{ id: "events", name: "곧 끝나는 이벤트" }, ...G.todos].map((t) => `<label class="check"><input type="checkbox" data-show="${t.id}"${hide.includes(t.id) ? "" : " checked"}> ${t.name}</label>`).join("")}</details>`;
    if (top + html === last) return;
    const el = document.activeElement, f = el?.dataset ?? {}, sel = rest.contains(el) && el.matches("summary") ? "summary" : f.todo ? `[data-todo="${CSS.escape(f.todo)}"]` : f.show ? `[data-show="${f.show}"]` : f.ask ? `[data-ask="${f.ask}"]` : f.ending ? `[data-ending="${CSS.escape(f.ending)}"]` : null;
    list.innerHTML = top; rest.innerHTML = html; last = top + html;
    if (sel) $(sel, box)?.focus(); // 다시 그려도 키보드 위치를 잃지 않게
  };
  const save = (s) => { open = $("details", rest).open; store.set("todo", s); checkSaved(); draw(); };
  box.onchange = (e) => {
    const { todo, show } = e.target.dataset, s = state();
    if (!todo && !show) return;
    if (todo) e.target.checked ? (s.done[todo] = Date.now()) : delete s.done[todo];
    if (show) s.hide = e.target.checked ? s.hide.filter((x) => x !== show) : [...s.hide, show];
    save(s);
  };
  list.onclick = (e) => {
    const id = e.target.dataset.del, s = state();
    if (!id) return;
    s.own = s.own.filter((t) => t.id !== id); delete s.done[id];
    save(s); ($("[data-del]", list) ?? $("summary", rest)).focus({ preventScroll: true }); // 입력칸에 두면 휴대폰 글자판이 올라온다
  };
  const when = $("#todo-when", form), by = $("#todo-by", form);
  when.onchange = () => { by.hidden = when.value !== "by"; by.min = koreaToday(); };
  form.onsubmit = (e) => {
    e.preventDefault();
    const input = $("input", form), dated = when.value === "by", name = input.value.trim(), s = state();
    const why = !name ? "할 일 이름을 넣어 주세요" : [...G.todos, ...s.own].some((t) => t.name === name) ? "이미 있는 할 일입니다" : s.own.length >= 10 ? "내 할 일은 10개까지 넣을 수 있습니다" : "";
    if (!why && dated && !(isDay(by.value) && daysTo(by.value) >= 0)) { by.focus({ preventScroll: true }); return toast("오늘이나 그 뒤의 날짜를 골라 주세요"); }
    input.focus({ preventScroll: true });
    if (why) return toast(why);
    s.own.push({ id: ownId(), name, ...(dated ? { by: by.value } : when.value && { week: Number(when.value) }) }); input.value = when.value = by.value = ""; by.hidden = true;
    save(s); toast("내 할 일에 넣었습니다");
  };
  draw();
  eventTick = setInterval(() => { open = $("details", rest).open; draw(); }, 1000); // 켜 둔 채 0시가 지나도 비운다
}

let eventTick;
const leftBadge = (e) => `<span class="badge ${e.left.startsWith("오늘") ? "timer" : e.state === "now" ? "official" : ""}">${e.left}</span>`;
function eventsPage(view) {
  const alarm = (e) => (remindAt(e) <= Date.now() ? "" : `<div class="row"><button class="btn ghost" type="button" data-cal="${esc(e.id)}" aria-label="${esc(e.name)} 휴대폰 달력에 넣기">휴대폰 달력에 넣기</button></div>`);
  const card = (e) => `<section class="card event"><h3>${esc(e.name)} ${leftBadge(e)}</h3><p>${esc(e.period)}</p><p class="muted">${esc(e.note)}</p>${alarm(e)}</section>`;
  let last;
  const draw = () => {
    const { now, soon } = upcoming(G.events);
    const html = (now.length ? `<h3 class="list-title">진행 중</h3>${now.map(card).join("")}` : "") + (soon.length ? `<h3 class="list-title">예정</h3>${soon.map(card).join("")}` : "")
      || `<section class="card"><p>지금 확인된 일정이 없습니다.</p></section>`;
    if (html !== last) view.innerHTML = last = html;
  };
  view.insertAdjacentHTML("afterend", `<p class="muted notice">${G.eventsChecked} 공식 공지 기준입니다. 그 뒤 소식은 게임 안 공지에서 확인하세요.</p><section class="card" id="push"></section>`);
  pushPanel($("#push"), ["event"]);
  view.onclick = (e) => {
    const cal = G.events.find((x) => x.id === e.target.dataset.cal);
    if (cal) toCalendar(cal.name, icsText(cal));
  };
  draw();
  eventTick = setInterval(draw, 1000); // 화면을 켜 둔 채 날이 바뀌어도 끝난 이벤트가 남지 않게
}

// 시세 기록: 내가 본 값을 적어 두고 앞 기록과 견준다
function pricesPage(view) {
  const log = () => cleanLog(store.get("prices").log);
  const save = (l, done) => { const saved = store.set("prices", { log: l }); toast(saved ? done : "이 기기에 저장하지 못했습니다. 창을 닫으면 사라집니다."); return saved; };
  view.innerHTML = `<div class="duo"><form class="card" id="p-form"><h3>시세 적기</h3>
      <label class="f" for="p-name">품목</label><input id="p-name" list="p-list" maxlength="40" autocomplete="off" required placeholder="예: 수박 특"><datalist id="p-list"></datalist>
      <label class="f" for="p-price">값(골드)</label><input id="p-price" type="number" min="0.01" max="10000000000" step="0.01" inputmode="decimal" required aria-describedby="p-help">
      <p class="muted notice" id="p-help">1개 값으로 적으세요. 등급도 적으면 탐작에서 바로 쓰기 좋습니다. 이 기기에만 저장됩니다. <a href="#sources?about">다른 기기로 옮기기</a></p>
      <button class="btn" type="submit">적기</button></form><div id="p-items"></div></div>` + resetBtn("시세 기록 모두 지우기");
  const spark = (rows) => {
    const pts = sparkPoints(rows, 88, 28), [x, y] = pts.at(-1);
    return `<svg class="spark" viewBox="-5 -5 98 38" aria-hidden="true"><polyline points="${pts.join(" ")}"/><circle cx="${x}" cy="${y}" r="4"/></svg>`;
  };
  const change = (i) => (i.diff == null ? "첫 기록" : i.diff === 0 ? "앞 기록과 같음" : `앞 기록보다 ${i.diff > 0 ? "▲" : "▼"} ${price(Math.abs(i.diff))} (${i.diff > 0 ? "+" : "−"}${pct(Math.abs(i.rate))})`);
  const price = (n) => n.toLocaleString("ko-KR", { maximumFractionDigits: 2 });
  const draw = () => {
    const items = priceItems(log()), open = new Set([...view.querySelectorAll("#p-items details[open]")].map((d) => d.dataset.name));
    $("#p-list").innerHTML = [...new Set([...items.map((i) => i.name), ...G.crops.map((c) => c.name)])].map((n) => `<option value="${esc(n)}">`).join("");
    $("#p-items").innerHTML = items.map((i) => `<section class="card price"><div class="price-top"><div><h3>${esc(i.name)}</h3><b class="big">${price(i.price)} 골드</b></div>${i.rows.length > 1 ? spark(i.rows) : ""}</div>
        <p>${change(i)}</p>
        <details data-name="${esc(i.name)}"${open.has(i.name) ? " open" : ""}><summary>기록 ${i.rows.length}개</summary><ul class="price-log">${[...i.rows].reverse().map((r) =>
          `<li><span>${hm(new Date(r[2]))}</span><b>${price(r[1])}</b><button class="btn ghost del" type="button" data-n="${esc(i.name)}" data-p="${r[1]}" data-t="${r[2]}" aria-label="${esc(i.name)} ${hm(new Date(r[2]))} ${price(r[1])} 골드 기록 지우기">지우기</button></li>`).join("")}</ul></details></section>`).join("")
      || `<section class="card"><p class="muted">적은 시세가 없습니다. 품목과 값을 적으면 여기에 변화가 보입니다.</p></section>`;
    $("#reset").hidden = !items.length;
  };
  $("#p-form").onsubmit = (e) => {
    e.preventDefault();
    const name = $("#p-name").value.trim(), p = Math.round((num($("#p-price").value) ?? 0) * 100) / 100; // 화면에 보이는 소수 둘째 자리까지
    if (!name || !(p > 0)) return toast("품목과 0보다 큰 값을 넣어 주세요");
    save([...log(), [name, p, Date.now()]], `${name} 시세를 적었습니다`);
    $("#p-price").value = ""; draw();
  };
  $("#p-items").onclick = (e) => {
    const { n, p, t } = e.target.dataset;
    if (!t) return;
    const l = log(), k = l.findIndex((r) => r[0] === n && r[1] === Number(p) && r[2] === Number(t));
    if (k >= 0) { l.splice(k, 1); save(l, "기록을 지웠습니다"); }
    draw();
    ([...view.querySelectorAll("#p-items details")].find((d) => d.dataset.name === n)?.querySelector("summary") ?? $("#p-name")).focus(); // 지운 뒤에도 키보드 위치를 잃지 않게
  };
  onReset("prices", () => pricesPage(view), "시세 기록", "적어 둔 시세를 모두 지울까요? 남겨 두려면 먼저 출처의 '앱 정보'에서 내보내세요.");
  draw();
}

let cropPick = null; // '지금 심을 것'에서 넘어올 때 고를 달과 다시 올 때 { month, away }, 검색에서 넘어올 때 찾을 이름 q. 한 번 쓰고 비운다. back: 뒤로 와서 고르던 종류까지 그대로
let nowAway = 0; // '지금 심을 것'에서 고른 다시 올 때. 다른 화면에 갔다 와도 남지만 저장하지 않는다
const AWAY = `<option value="0">다시 올 때</option>${[10, 30, 60, 120, 180, 240, 360, 480, 720, 1440].map((n) => `<option value="${n}">${dur(n)} 뒤</option>`).join("")}`; // 작물표와 '지금 심을 것'이 함께 쓴다
// 작물마다 심는 레벨 [이용자 엑셀, 다르면 위키]. 엑셀 자료를 불러온 뒤에 쓴다. 내 레벨은 작물표에서 넣고 '지금 심을 것'도 쓴다
const levelNeeds = () => { const m = new Map(G.tamjakCrops.map((c) => [c.name, c.lv])); return new Map(G.crops.map((c) => [c.name, [m.get(c.name), G.wikiLevels[c.name]].filter((n, i) => !i || n)])); };
const needText = ([user, wiki], br = " ") => (wiki ? `자료마다 다름${br}위키 ${wiki}, 엑셀 ${user}레벨` : user ? `${user}레벨부터` : "레벨 모름");
const LV_RANK = { ok: 0, maybe: 1, no: 2 };
const myLevel = () => { const n = store.get("guide").lv; return rf.isLevel(n) ? n : 0; };
function cropsPage(view) {
  const st = store.get("guide");
  const favs = new Set(st.favs ?? []);
  const cats = ["전체", "★ 즐겨찾기", ...new Set(G.crops.map((c) => c.category))];
  let { month, away, back, q: name } = cropPick ?? { month: 0, away: 0 }; cropPick = null; // away: 몇 분 뒤에 다시 오나. 저장하지 않는다. month: 게임 속 달. 현실 30분이면 바뀌므로 저장하지 않는다
  let q = month ? "" : name ?? st.q ?? "", cat = !q && (back || !month) && cats.includes(st.cat) ? st.cat : "전체", sortKey = null, lv = myLevel(), needs = null; // needs: 작물마다 심는 레벨. 찾기와 종류는 한 번에 하나만: 다른 종류에 있는 작물을 못 찾는 일이 없게
  view.innerHTML = `<section class="card"><h3>작물표${ask("wiki", "crops", "작물표")}</h3><p class="muted"><b>심은 작물의 이름을 누르면 수확 알림을 켤 수 있습니다.</b><span class="swipe"> 표를 옆으로 밀면 값과 심는 때가 보입니다.</span> <a href="#calc?now">지금 심을 것만 보기</a></p>
      <div class="find"><input id="q" type="search" placeholder="작물 이름 검색" aria-label="작물 이름 검색" value="${esc(q)}">
      <select id="q-cat" aria-label="종류">${cats.map((c) => `<option value="${c}"${c === cat ? " selected" : ""}>${c === "전체" ? "모든 종류" : c}</option>`).join("")}</select>
      <select id="q-month" aria-label="심는 달" aria-describedby="month-note"><option value="0">심는 달</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${i + 1 === month ? " selected" : ""}>${i + 1}월</option>`).join("")}</select>
      <select id="q-away" aria-label="다시 올 때" aria-describedby="month-note">${AWAY}</select>
      <input id="q-lv" type="number" inputmode="numeric" min="1" max="999" step="1" autocomplete="off" placeholder="내 레벨" aria-label="내 레벨" aria-describedby="lv-note" value="${lv || ""}"></div>
      <p class="muted notice lv-note"><span id="lv-note" role="status"></span> <span id="lv-ask"></span></p>
      <p class="muted notice" id="month-note" role="status" hidden${month ? ' data-land tabindex="-1"' : ""}></p>
      <div class="table-wrap"><table class="crops"><thead><tr><th>★</th>
      ${[["name","작물"],["seedMin","재배 시간"],["seedlingMin","모종"],["priceHigh","상급가"],["priceTop","특급가"]].map(([k, t]) => `<th data-k="${k}"><button type="button" class="sort">${t}</button></th>`).join("")}<th>심는 때</th><th>적정 온도</th>
      </tr></thead><tbody id="rows"></tbody></table></div><p class="muted notice">재배 시간은 현실 시간이고, 지금 게임과 다를 수 있습니다. 공식 공지로 확인한 것은 벼(씨앗 200분, 모종 170분)와 상추 모종(2분)뿐입니다.</p></section>`
    + `<section class="card"><h3>나무 심는 달${ask("unverified", "trees", "나무 심는 달")}</h3><div class="table-wrap"><table><thead><tr><th>달</th><th>심는 나무</th></tr></thead><tbody id="trees"></tbody></table></div></section>`
    + resetBtn("작물표 초기화(즐겨찾기·검색·레벨)");
  $("#q-away").value = away;
  const trees = $("#trees");
  const showTrees = () => withExcel(trees, () => {
    trees.innerHTML = `${Object.entries(G.treeMonths).map(([m, list]) => `<tr><td>${m}월</td><td class="wrap">${list.map(esc).join(", ")}</td></tr>`).join("")}`;
  });
  treeObserver?.disconnect();
  if ("IntersectionObserver" in window) {
    treeObserver = new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      showTrees();
    }, { rootMargin: "500px" });
    treeObserver.observe(trees.closest("section"));
  } else showTrees();
  const save = () => store.set("guide", { favs: [...favs], cat, q, ...(lv && { lv }) }); // 레벨은 이 기기에만 둔다
  const pick = (c) => { $("#q-cat").value = cat = c; };
  const say = (t) => { if ($("#lv-note").textContent !== t) $("#lv-note").textContent = t; };
  const levels = () => (lv && !needs ? withExcel($("#rows"), () => { needs = levelNeeds(); draw(); }) : draw());
  const draw = () => {
    let list = G.crops.filter((c) => (cat === "전체" || (cat === "★ 즐겨찾기" ? favs.has(c.name) : c.category === cat)) && c.name.includes(q.replace(/\s/g, ""))).map((c) => ({ ...c, place: month ? rf.plantIn(c.season, month) : "", grow: away ? rf.growIn(c, away) : {} })).filter((c) => c.place != null && c.grow);
    const house = "적힌 시설이 있어야 심습니다.";
    $("#month-note").hidden = !month && !away;
    $("#month-note").textContent = away ? `${month ? `게임 속 ${month}월에 심어 ` : "지금 심으면 "}${dur(away)} 안에 다 자라는 작물 ${list.length}종${sortKey || !list.length ? "입니다." : "을 오래 걸리는 것부터 보입니다."}${list.some((c) => c.grow.how) ? " '모종'은 모종을 심었을 때의 시간입니다." : ""} 나무는 뺐습니다. ${month ? house : ""}`
      : month ? `게임 속 ${month}월에 심는 작물 ${list.length}종입니다. ${house} 게임 속 한 달은 현실 약 30분입니다.` : "";
    if (away && !sortKey) list.sort((a, b) => b.grow.min - a.grow.min);
    if (sortKey) list = [...list].sort((a, b) => (a[sortKey] == null) - (b[sortKey] == null) || (sortKey === "name" ? a.name.localeCompare(b.name, "ko") : a[sortKey] - b[sortKey]));
    if (lv && needs) {
      const count = { ok: 0, maybe: 0, no: 0 };
      for (const c of list) count[c.can = rf.canPlant(lv, ...needs.get(c.name))]++;
      list = [...list].sort((a, b) => LV_RANK[a.can] - LV_RANK[b.can]);
      say(`내 레벨 ${lv}: 심을 수 있는 것 ${count.ok}종${count.no ? `, 레벨이 모자란 것 ${count.no}종` : ""}${count.maybe ? `, 자료마다 다른 것 ${count.maybe}종` : ""}. 이용자 자료라 게임과 다를 수 있습니다.`);
    } else say($("#q-lv").validity.valid ? "" : "내 레벨에는 1부터 999까지 숫자만 넣어 주세요.");
    if (!lv || !needs) $("#lv-ask").textContent = ""; else if (!$("#lv-ask .ask")) $("#lv-ask").innerHTML = ask("unverified", "levels", "작물을 심는 레벨"); // 숫자를 고칠 때마다 새로 만들지 않는다
    $("#rows").innerHTML = list.map((c) => `<tr${c.can === "no" ? ' class="locked"' : ""}><td><button class="fav" type="button" data-fav="${esc(c.name)}" aria-pressed="${favs.has(c.name)}" aria-label="${esc(c.name)} 즐겨찾기">★</button></td><td>${c.by === "나무" ? c.name : `<button class="grow" type="button" data-grow="${esc(c.name)}" aria-haspopup="dialog" aria-label="${esc(c.name)}, 심고 수확 알림 받기">${c.name}</button>`}${c.by ? ` <small class="muted">${c.by}</small>` : ""}${c.grow.min ? `<br><small class="muted">${c.grow.how} ${dur(c.grow.min)}</small>` : ""}${c.place ? ` <small class="place">${c.place}</small>` : ""}${c.can === "no" || c.can === "maybe" ? `<br><small class="place">${needText(needs.get(c.name), "<br>")}</small>` : ""}</td><td>${dur(c.seedMin)}</td><td>${dur(c.seedlingMin)}</td><td>${fmt(c.priceHigh)}</td><td>${fmt(c.priceTop)}</td><td>${c.season}</td><td>${c.temp ?? ask("unverified", `crops:${c.name}:적정 온도`, `${c.name} 적정 온도`)}</td></tr>`).join("")
      || `<tr><td colspan="8" class="muted">${cat === "★ 즐겨찾기" && !favs.size ? "★를 눌러 즐겨찾기를 만드세요." : "맞는 작물이 없습니다."}</td></tr>`;
  };
  $("#q-lv").oninput = (e) => { const n = Number(e.target.value); lv = rf.isLevel(n) ? n : 0; save(); levels(); };
  $("#q-cat").onchange = (e) => { pick(e.target.value); $("#q").value = q = ""; save(); draw(); };
  $("#q").oninput = (e) => { q = e.target.value.trim(); if (q) { pick("전체"); $("#q-month").value = month = 0; $("#q-away").value = away = 0; } save(); draw(); };
  $("#q-month").onchange = (e) => { month = Number(e.target.value); if (month) $("#q").value = q = ""; save(); draw(); };
  $("#q-away").onchange = (e) => { // 고르면 가까운 것부터 보이게 표 제목으로 정한 차례는 푼다
    away = Number(e.target.value); if (away) { $("#q").value = q = ""; sortKey = null; heads.forEach((h) => h.toggleAttribute("aria-sort", false)); }
    save(); draw();
  };
  $("#rows").onclick = (e) => { const n = e.target.dataset.fav; if (!n) return; favs.has(n) ? favs.delete(n) : favs.add(n); if (favs.size === 1 && favs.has(n)) toast("즐겨찾기에 넣었습니다. '모든 종류' 칸에서 '★ 즐겨찾기'를 고르면 모아 봅니다"); save(); draw(); };
  const heads = view.querySelectorAll("th[data-k]");
  heads.forEach((th) => (th.querySelector("button").onclick = () => { sortKey = th.dataset.k; heads.forEach((h) => h.toggleAttribute("aria-sort", false)); th.setAttribute("aria-sort", "ascending"); draw(); }));
  onReset("guide", () => cropsPage(view), "작물표");
  draw(); if (lv) levels();
}

// ---------- 설명서 ----------
function renderManual(view) {
  view.onclick = (e) => { if (e.target.closest('a[href="#guide"]')) guideQ = ""; }; // 찾던 글자가 남아 하루 할 일이 숨어 있지 않게
  const rich = (s) => esc(s).replace(/\[(.+?)\]/g, "<b>$1</b>"); // [ ]는 화면에 있는 글자
  const list = (tag, l) => (l.length ? `<${tag}>${l.map((x) => `<li>${rich(x)}</li>`).join("")}</${tag}>` : "");
  const box = (name, body, open = "") => `<details class="step"${open}><summary><span class="st-title">${name}</span><span class="st-sum"></span></summary><div class="step-body man">${body}</div></details>`;
  view.innerHTML = box("먼저 알아 두세요", list("ul", manualFirst), " open")
    + box("게임 줄임말", `<dl>${manualWords.map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`).join("")}</dl>`)
    + manual.map((g) => `<h3 class="list-title">${g.group}</h3>` + g.items.map((i) => box(i.name, `<p>${rich(i.what)}</p>
      <h4>쓰는 순서</h4>${list("ol", i.how)}${i.care.length ? `<h4>주의할 점</h4>${list("ul", i.care)}` : ""}
      ${i.name === "업데이트 내역" ? "" : `<a class="pane-link" href="#${i.to}" aria-label="${i.name} 화면 열기">화면 열기</a>`}`)).join("")).join("");
}

// ---------- 계산 ----------
// 큰 골드 값을 '3억 4715만 골드'처럼
const gold = (n) => {
  if (n == null || Number.isNaN(n)) return "—";
  const s = n < 0 ? "-" : "", a = Math.abs(n);
  const m = Math.round(a / 1e4); // 만 단위 반올림
  if (m >= 1e4) return `${s}${Math.floor(m / 1e4)}억${m % 1e4 ? ` ${m % 1e4}만` : ""} 골드`;
  if (a >= 1e4) return `${s}${m}만 골드`;
  return `${s}${fmt(a)} 골드`;
};
const pct = (x) => (x == null ? "—" : `${(x * 100).toFixed(1)}%`);
const MAN = 10000;
const keysOf = (s) => String(s ?? "").split("·").filter(Boolean);
function fill(root, section) {
  const saved = store.get(section);
  root.querySelectorAll("[data-k]").forEach((el) => {
    if (saved[el.dataset.k] != null) el.type === "checkbox" ? (el.checked = saved[el.dataset.k]) : (el.value = saved[el.dataset.k]);
  });
}
const v = (id) => num($(id)?.value);

// 화면 조각: 한 줄 입력, 단계 묶음, 큰 결과
const field = (id, label, attrs, unit = "") => `<div class="field"><label for="${id}">${label}${unit ? `<span class="sr-only"> (${unit})</span>` : ""}</label>${attrs.startsWith("<") ? attrs : `<input id="${id}" data-k="${id}" ${attrs}>`}${unit ? `<span class="unit">${unit}</span>` : ""}</div>`;
// 만 골드 칸에 넣은 값이 얼마인지 바로 읽어 준다
const manNote = (id) => `<p class="muted notice" id="${id}-man" data-man="${id}"></p>`;
const drawMan = (pane) => pane.querySelectorAll("[data-man]").forEach((p, i) => { const n = v(`#${p.dataset.man}`); p.textContent = [i ? "" : "1억 골드는 10000으로 넣습니다.", n > 0 ? `지금 넣은 값은 ${gold(n * MAN)}입니다.` : ""].filter(Boolean).join(" "); $(`#${p.dataset.man}`).setAttribute("aria-describedby", p.id); });
const numIn = (val, extra = "") => `type="number" min="0" inputmode="numeric" value="${val}" ${extra}`;
const step = (n, title, body, open = false) => `<details class="step"${open ? " open" : ""}><summary><span class="num">${n}</span><span class="st-title">${title}</span><span class="st-sum"></span></summary><div class="step-body">${body}</div></details>`;
const hero = (id, label, sub = "") => `<section class="result-hero" aria-live="polite"><span class="rh-label">${label}</span><b class="rh-num" id="${id}">—</b><span class="rh-sub" id="${id}-sub">${sub}</span></section>`;
// 태블릿에서는 입력 옆에 결과를 둔다. 조건은 style.css의 '태블릿'과 같아야 한다(기기 크기를 봐서 눕힌 휴대폰은 빼고, 화면 키보드가 떠도 배치가 안 바뀐다)
const wide = matchMedia("(min-width:720px) and (min-device-width:600px) and (min-device-height:600px)");
// 큰 결과 칸만 옮긴다: 휴대폰은 맨 위, 태블릿은 입력 다음. 입력칸은 그대로라 화면을 돌려도 값과 초점이 남는다
const placeHero = (pane = $("#pane.duo")) => pane && (wide.matches ? $(".side", pane) : pane).prepend($(".result-hero", pane));
wide.addEventListener("change", () => placeHero());
function sideBySide(pane) {
  if (!$(".result-hero", pane)) return;
  const kids = [...pane.children].slice(1), cut = kids.indexOf([...pane.querySelectorAll(":scope > .step")].at(-1)) + 1;
  const inputs = document.createElement("div"), side = document.createElement("div");
  side.className = "side"; pane.classList.add("duo");
  inputs.append(...kids.slice(0, cut)); side.append(...kids.slice(cut)); pane.append(inputs, side);
  placeHero(pane);
}
// 닫힌 단계에 넣은 값을 짧게 보여 준다
function sumSteps(pane) {
  pane.querySelectorAll("details.step").forEach((d) => {
    if (!d.querySelector(".field")) return; // 심을 때 알람은 켜짐과 꺼짐을 스스로 적는다
    const vals = [...d.querySelectorAll(".field")].slice(0, 3).map((f) => {
      const el = f.querySelector("input, select"); if (!el || el.value === "") return null;
      return el.tagName === "SELECT" ? el.selectedOptions[0]?.textContent : `${el.value}${f.querySelector(".unit")?.textContent.replace(/^만 골드$/, "만") ?? ""}`;
    }).filter(Boolean);
    $(".st-sum", d).textContent = vals.join(" · ");
  });
}
// 계산할 수 없는 값이 든 첫 칸의 이유. 비워도 되는 칸에는 placeholder를, 정수만 되는 칸에는 step="1"을 적어 둔다
function badNum(root, only = "") {
  for (const el of root.querySelectorAll(`input[type=number]${only}`)) {
    if (el.readOnly) continue; // 저절로 채우는 칸
    const label = el.closest(".field") ? el.labels[0].firstChild : el.labels[0], n = num(el.value), max = el.max === "" ? 1e8 : Number(el.max);
    const name = `'${(label?.textContent ?? el.ariaLabel).trim()}' 칸`;
    if (el.validity.badInput) return `${name}에는 숫자만 넣어 주세요`;
    if (n == null) { if (el.placeholder) continue; return `${name}을 채워 주세요`; }
    if (el.min !== "" && n < Number(el.min)) return `${name}에는 ${el.min} 이상을 넣어 주세요`;
    if (n > max) return el.max === "" ? `${name}의 값이 너무 큽니다. 다시 확인해 주세요` : `${name}에는 ${fmt(max)} 이하를 넣어 주세요`;
    if (el.step === "1" && !Number.isInteger(n)) return `${name}에는 소수점 없는 수를 넣어 주세요`;
  }
  return "";
}
// 결과를 비우고 맨 위에 이유를 보인다
function stopAt(pane, why) {
  if (!why) return false;
  setNum(".rh-num", "—"); $(".rh-sub", pane).innerHTML = `<span class="short">${esc(why)}</span>`;
  pane.querySelectorAll(".stat b").forEach((b) => (b.textContent = "—"));
  return true;
}
const setNum = (id, text, bad = false) => { const el = $(id); el.textContent = text; el.classList.toggle("neg", bad); };

const CALCS = [
  ["now", "지금 심을 것", "지금 심을 수 있는 작물 모두 보기", nowPane, true],
  ["plant", "심는 시각", "작물 하나를 골라 몇 시부터 심는지 보기", plantPane],
  ["months", "게임 달력", "나중에 접속하면 몇 월이고 무엇을 심나", monthsPane],
  ["tamjak", "탐작", "타임으로 바로 거둘 때 밭 1개에서 남는 돈", tamjakPane, true],
  ["versus", "탐작 견주기", "작물 두세 개의 남는 돈을 나란히 보기", versusPane, true],
  ["make", "공장 1회 손익", "공장 기계를 한 번 돌릴 때 남는 돈", makePane],
  ["goal", "목표 모으기", "목표한 골드까지 몇 번, 며칠 걸리나", goalPane],
  ["enhance", "강화", "목표 강까지 성공 확률과 평균 남는 돈", enhancePane],
  ["bodda", "보따 증식", "하루 1레알 보따, 모으는 데 며칠 걸리나", boddaPane],
  ["goot", "고옷 도박", "고옷으로 의상을 뽑을 때 레알 1개의 가치", gootPane],
  ["costume", "의상", "의상을 바꾸면 체력·기술이 얼마가 되나", costumePane, true],
];
const CALC_GROUPS = [["심기", 0, 3], ["돈 벌기", 3, 7], ["장비와 레알", 7]]; // CALCS의 몇 번째부터 몇 번째 앞까지
const PER_ITEM = { tamjak: /^tPrice(At)?:/, make: /^(mMat|mPrice|mMin):/, plant: /^pw-at$/, now: /^pw-at$/, months: /^pw-at$/ }; // 작물·품목마다 따로 저장하는 값, 게임 날짜를 맞춘 때
const NO_EXAMPLE = ["make", "goal", "plant", "now", "months", "versus"]; // 견주기는 예시인 칸 이름을 스스로 적는다. 공장과 심는 시각, 지금 심을 것은 값을 넣어야 결과가 나오고, 목표 모으기는 순이익을 가져온 뒤에도 보이는 안내가 따로 있다
const calcOf = (k) => CALCS.find((c) => c[0] === k);
function renderCalc(view, focus) {
  const c = calcOf(focus);
  if (!c) {
    view.innerHTML = `<section class="card"><h2 class="list-title">계산기 고르기</h2><p class="muted notice">칸의 처음 값은 예시입니다. 바꾸면 저절로 저장됩니다. 작물의 시간과 값은 <a href="#guide?crops">작물표</a>에 있습니다.</p><div class="calc-groups">${CALC_GROUPS.map(([title, from, to]) => `<section><h3>${title}</h3><ul class="calc-list">${CALCS.slice(from, to).map(([k, n, d]) => `<li><a class="calc-item" href="#calc?${k}"><img class="ci-icon" src="icons/calc-${k}.svg" alt=""><span class="ci-text"><b>${n}</b><small>${d}</small></span><span class="ci-go" aria-hidden="true">›</span></a></li>`).join("")}</ul></section>`).join("")}</div></section>`
      + resetBtn("모든 계산기 초기화");
    onReset("calc", () => renderCalc(view), "모든 계산기");
    return;
  }
  const [k, , , pane, excel] = c;
  view.innerHTML = `<div id="pane" data-calc="${k}"></div>` + resetBtn("이 계산기 초기화");
  const el = $("#pane");
  const versus = k === "versus"; // 견주기는 고른 작물만 지운다. 조건과 시세는 탐작 것이다
  const mine = (key) => versus ? /^vs\d$/.test(key) : el.querySelector(`[data-k="${CSS.escape(key)}"]`) || PER_ITEM[k]?.test(key); // 이 계산기에 저장된 칸인가
  const render = () => {
    pane(el); sideBySide(el); sumSteps(el); drawMan(el);
    if (!NO_EXAMPLE.includes(k) && !Object.keys(store.get("calc")).some(mine)) $(".result-hero", el).insertAdjacentHTML("beforeend", `<span class="rh-ex">예시로 셈한 결과입니다. 모두 내 값으로 바꾸세요.</span>`);
    el.addEventListener("input", () => { sumSteps(el); drawMan(el); $(".rh-ex", el)?.remove(); });
  };
  excel ? withExcel(el, render) : render();
  // 이 계산기의 칸만 지운다(다른 계산기 값은 남김)
  $("#reset").onclick = async () => {
    if (!(await confirmBox(`${c[1]} 초기화`, versus ? "고른 작물을 지울까요? 시세와 내 조건은 탐작에 그대로 남습니다." : `${c[1]}에 넣은 값을 지울까요? 되돌릴 수 없습니다.`))) return;
    const rest = Object.fromEntries(Object.entries(store.get("calc")).filter(([key]) => !mine(key)));
    store.set("calc", rest); toast(`${c[1]} 초기화를 마쳤습니다`);
    if (el.isConnected) renderCalc(view, focus);
  };
}

// 탐작: 타임리프로 바로 수확할 때 밭당 손익
function findCrop(q) {
  q = (q ?? "").trim();
  return G.tamjakCrops.find((c) => c.name === q) ?? (q ? G.tamjakCrops.find((c) => c.name.includes(q)) : null);
}
// 탐작과 견주기가 함께 쓰는 칸과 셈. 셈은 여기 하나뿐이라 두 화면의 값이 늘 같다
const T_SKILL = () => field("t-skill", "내 기술", `<input id="t-skill" data-k="tSkill" ${numIn(901)}>`)
      + field("t-cut", "단축", `<select id="t-cut" data-k="tCut"><option value="0">0단축</option><option value="3">3단축</option><option value="6" selected>6단축</option></select>`);
const T_VALUES = () => field("t-bulk", "타임 396개 값", `<input id="t-bulk" data-k="tBulk" ${numIn(10000)}>`, "만 골드") + manNote("t-bulk")
      + field("t-yield", "밭당 수확량", `<input id="t-yield" data-k="tYield" ${numIn(1300)}>`, "개");
const T_FORCE = () => field("t-force", "타임 수 직접", `<input id="t-force" data-k="tForce" type="number" min="1" step="1" inputmode="numeric" placeholder="자동">`, "개");
const cropList = () => `<datalist id="t-list">${G.tamjakCrops.map((c) => `<option value="${esc(c.name)}">`).join("")}</datalist>`;
const tamjakOf = (crop, price, leaves = v("#t-force")) => rf.tamjak({ crop, cut: Number($("#t-cut").value), skill: v("#t-skill") ?? 0, bulkPrice: (v("#t-bulk") ?? 0) * MAN, yieldPerField: v("#t-yield") ?? 0, price: price ?? 0, leaves, brackets: G.timeleafBrackets });
// 시세와 함께 적은 때를 'tPriceAt:작물'에 '값@때'로 둔다. 값이 다르면(옛 판에서 고침, 옛 파일 가져옴) 때를 모르는 것으로 본다
const savePrice = (key, value, at = Date.now()) => store.patch("calc", { [key]: value, [key.replace(":", "At:")]: `${value}@${at}` });
const priceAt = (name) => { const c = store.get("calc"), [was, at] = String(c[`tPriceAt:${name}`] ?? "").split("@"); return was === String(c[`tPrice:${name}`]) && at > 0 && at < Date.now() + 864e5 ? Number(at) : null; };
const logBtn = (seen, id) => (seen ? `<button class="btn ghost" id="${id}" type="button" data-price="${seen.price}" data-at="${seen.at}" aria-describedby="${id}-note">적어 둔 시세 ${seen.price.toLocaleString("ko-KR", { maximumFractionDigits: 2 })} 골드 넣기</button><p class="muted notice" id="${id}-note">${hm(new Date(seen.at))}에 ${seen.top ? "특으로 적음. 1개 값인지" : "등급 없이 적음. 1개의 특 시세가 맞는지"} 확인하세요.</p>` : "");
function moveOldPrice() {
  const { tPrice, ...rest } = store.get("calc");
  const was = tPrice != null && findCrop(rest.tCrop ?? "연수");
  if (was) store.set("calc", { [`tPrice:${was.name}`]: tPrice, ...rest }); // 옛 판의 하나뿐인 시세를 그 작물 것으로 옮긴다. 작물별로 새로 적은 것이 있으면 그것이 먼저
}
function tamjakPane(pane) {
  pane.innerHTML = hero("t-net", "밭당 순이익")
    + step(1, "작물·내 조건", field("t-crop", "작물", `<input id="t-crop" data-k="tCrop" list="t-list" value="연수" autocomplete="off" aria-describedby="t-info">`)
      + cropList() + `<p id="t-info" class="muted crop-info"></p>`
      + T_SKILL(), true)
    + step(2, "값·수확량", T_VALUES()
      + field("t-price", "특 시세", `<input id="t-price" ${numIn("", 'placeholder="값 넣기"')}>`, "골드")
      + `<div id="t-log"></div>`
      + `<a class="pane-link" id="t-tomake" href="#calc?make">타임리프를 직접 만들 때 원가 보기</a> <a class="pane-link" href="#calc?versus">작물 두세 개 나란히 견주기</a> ${goalLink("t")}`, true)
    + step(3, "더 보기", T_FORCE()
      + `<button class="btn ghost" id="t-rank" type="button">기준가로 본 순위 20개</button><div id="t-ranks"></div>`)
    + `<section class="card" aria-live="polite"><div class="stat-grid">
      <div class="stat"><span>최종 재배시간</span><b id="t-min">—</b></div><div class="stat"><span>타임 소모</span><b id="t-leaf">—</b></div>
      <div class="stat"><span>손익분기 특 시세</span><b id="t-be">—</b></div><div class="stat"><span>수익률</span><b id="t-rate">—</b></div></div>
      <p id="t-warn"></p><p id="t-tip"></p>
      <p class="muted" id="t-wait"></p><div id="t-done"></div>
      <p class="muted notice">씨앗·상토·회복제 등 다른 비용은 넣지 않았습니다. 재배시간 구간표(1~17개)를 넘는 작물은 '더 보기'에서 타임 수를 직접 넣으세요. ${ask("unverified", "leaf", "재배 시간별 타임 개수")}</p></section>`;
  moveOldPrice();
  fill(pane, "calc");
  $("#t-crop").onfocus = (e) => e.target.select(); // 적힌 이름이 남아 있으면 목록이 그 작물만 보인다
  let waitMin = null;
  const drawDone = doneAlarm($("#t-done"), "t-alarm", () => waitMin && { minutes: waitMin, name: `${findCrop($("#t-crop").value)?.name ?? "작물"} 수확` });
  const calc = () => {
    toGoal("t", null);
    const crop = findCrop($("#t-crop").value), box = $("#t-price");
    if (crop && box.dataset.k !== `tPrice:${crop.name}`) { // 작물마다 시세를 따로 둔다. 처음 값은 기준가
      box.dataset.k = `tPrice:${crop.name}`;
      box.value = store.get("calc")[box.dataset.k] ?? crop.price ?? "";
    }
    if (!crop) { delete box.dataset.k; $("#t-log").innerHTML = ""; $("#t-info").textContent = "맞는 작물이 없습니다."; ["#t-min", "#t-leaf", "#t-be", "#t-rate", "#t-net"].forEach((id) => ($(id).textContent = "—")); $("#t-net-sub").textContent = "맞는 작물이 없습니다. 작물 이름을 확인해 주세요"; $("#t-warn").textContent = $("#t-tip").textContent = $("#t-wait").textContent = ""; $("#t-ranks").innerHTML = ""; waitMin = null; drawDone(); return; }
    const seen = topPrice(store.get("prices").log, crop.name); // 시세 쪽에 적어 둔 값. 누를 때만 넣는다
    $("#t-log").innerHTML = logBtn(seen, "t-uselog");
    const reqText = (req) => (req == null ? "요구기술 자료 없음" : `요구기술 ${esc(req)}, ${rf.canCut(req, v("#t-skill") ?? 0)}`);
    const m = rf.cutMinutes(crop);
    $("#t-info").innerHTML = `<b>${esc(crop.name)}</b> · Lv ${crop.lv ?? "—"} · ${esc(crop.cat ?? "")} · 기준 ${dur(m.base)} · 특 기준가 ${fmt(crop.price)} G<br>
      3단축 ${dur(m.t3)} (${reqText(crop.req3)}) · 6단축 ${dur(m.t6)} (${reqText(crop.req6)})${crop.note ? `<br>메모: ${esc(crop.note.replace("농촌진흥청 우리작물 / ", ""))}` : ""} ${ask("unverified", `tamjak:${crop.name}`, `${crop.name} 자료`)}`;
    if (stopAt(pane, badNum(pane))) { $("#t-warn").textContent = $("#t-tip").textContent = $("#t-wait").textContent = ""; $("#t-ranks").innerHTML = ""; waitMin = null; drawDone(); return; }
    const r = tamjakOf(crop, v("#t-price"));
    const noPrice = v("#t-price") == null;
    setNum("#t-net", noPrice ? "—" : gold(r.net), !noPrice && r.net < 0); toGoal("t", noPrice ? null : r.net);
    $("#t-net-sub").textContent = r.leaves == null ? "타임을 몇 개 쓰는지 자료가 없습니다. '더 보기'의 '타임 수 직접'에 넣어 주세요" : noPrice ? "특 시세를 넣으면 순이익이 나옵니다" : `매출 ${gold(r.revenue)} − 타임 비용 ${gold(r.cost)}`;
    $("#t-min").textContent = r.minutes == null ? "시간자료 필요" : `${dur(r.minutes)} (${r.how})`;
    $("#t-leaf").textContent = r.leaves == null ? "직접 지정 필요" : `${r.leaves}개`;
    $("#t-be").textContent = r.breakeven == null ? "—" : `${fmt(r.breakeven)} G`; $("#t-rate").textContent = noPrice ? "—" : pct(r.rate);
    $("#t-warn").innerHTML = ({ "가능": "", "가능(추정)": "", "자료 없음": `<span class="short">이 단축의 요구기술 자료가 없어 쓸 수 있는지 모릅니다.</span>`, "올기+기옷": `<span class="short">올기와 기옷이 있어야 합니다.</span>` }[r.able] ?? `<span class="short">이 단축은 ${r.able}입니다.</span>`);
    $("#t-tip").textContent = r.wait > 0 ? `${r.wait}분 기다리면 타임 1개를 아낍니다(${r.leavesAfterWait}개).` : "";
    waitMin = r.minutes;
    $("#t-wait").innerHTML = waitMin ? `타임을 안 쓰면 지금 심을 때 <span data-ms="${waitMin * 6e4}"></span>에 수확합니다.` : "";
    drawDone();
  };
  pane.addEventListener("input", (e) => { const el = e.target.closest("[data-k]"); if (el) { el.id === "t-price" ? savePrice(el.dataset.k, el.value) : store.patch("calc", { [el.dataset.k]: el.value }); checkSaved(); } calc(); });
  $("#t-log").onclick = (e) => {
    if (!e.target.dataset.price) return;
    $("#t-price").value = e.target.dataset.price;
    $("#t-price").dispatchEvent(new Event("input", { bubbles: true })); // 직접 넣은 것과 똑같이 저장하고 계산한다
    savePrice($("#t-price").dataset.k, e.target.dataset.price, Number(e.target.dataset.at)); // 적은 때는 시세를 적어 둔 그날로
    $("#t-uselog").focus(); toast("특 시세에 넣었습니다");
  };
  $("#t-tomake").onclick = () => store.patch("calc", { mItem: "타임리프" }); // 링크로 가면 타임리프를 골라 둔다
  $("#t-rank").onclick = () => {
    const bad = badNum(pane, ":not(#t-force, #t-price)"); if (bad) return toast(bad);
    const list = G.tamjakCrops.filter((c) => c.price).map((c) => ({ c, r: tamjakOf(c, c.price, null) }))
      .filter(({ r }) => r.net != null && (r.able === "가능" || r.able === "가능(추정)")).sort((a, b) => b.r.net - a.r.net).slice(0, 20);
    $("#t-ranks").innerHTML = `<p class="muted notice">각 작물의 특 기준가로 계산한 순위입니다(실제 시세와 다름). 내 기술로 이 단축을 쓸 수 있다고 확인된 작물만 넣었습니다.</p><ol class="rank">${list.map(({ c, r }) => `<li><b>${esc(c.name)}</b> ${gold(r.net)} · 타임 ${r.leaves}개</li>`).join("")}</ol>`;
  };
  calc();
}

// 탐작 견주기: 고른 작물만 이 화면 것이고, 조건과 시세는 탐작에 저장된 것을 함께 쓴다
function versusPane(pane) {
  const N = [1, 2, 3];
  moveOldPrice();
  pane.innerHTML = hero("vs-n", "탐작 견주기")
    + step(1, "견줄 작물", N.map((i) => field(`vs-${i}`, `작물 ${i}`, `<input id="vs-${i}" data-k="vs${i}" list="t-list" value="${i === 1 ? esc(store.get("calc").tCrop ?? "연수") : ""}" placeholder="이름" autocomplete="off">`)
      + `<div id="vs-b${i}" hidden>${field(`vs-p${i}`, "특 시세", `<input id="vs-p${i}" ${numIn("", 'placeholder="값 넣기"')}>`, "골드")}<div id="vs-l${i}"></div></div>`).join("") + cropList(), true)
    + step(2, "내 조건", `<p class="muted notice">탐작과 함께 쓰는 값입니다. 여기서 바꾸면 탐작에서도 바뀝니다.</p>` + T_SKILL() + T_VALUES() + T_FORCE())
    + `<section><p class="muted notice" id="vs-ex"></p><div class="vs-wrap"><ul class="vs" id="vs-out"></ul></div>
      <p class="muted notice">넣은 값으로 셈한 결과입니다. 어느 작물이 좋다고 권하는 것이 아닙니다. 씨앗·상토·회복제 등 다른 비용은 넣지 않았습니다.</p>
      <p class="muted notice">재배 시간과 요구 기술 ${ask("unverified", "tamjaks", "재배 시간과 요구 기술")}, 타임 개수 ${ask("unverified", "leaf", "재배 시간별 타임 개수")}는 이용자가 정리한 자료라 지금 게임과 다를 수 있습니다.</p>
      <a class="pane-link" href="#calc?tamjak">탐작에서 한 작물 자세히 보기</a></section>`;
  fill(pane, "calc");
  N.forEach((i) => { $(`#vs-${i}`).onfocus = (e) => e.target.select(); });
  const calc = () => {
    const names = N.map((i) => $(`#vs-${i}`).value.trim()), all = names.map(findCrop), crops = all.filter((c, i) => c && all.indexOf(c) === i), saved = store.get("calc");
    N.forEach((i) => {
      const crop = all[i - 1], box = $(`#vs-p${i}`), show = crop && all.indexOf(crop) === i - 1;
      $(`#vs-b${i}`).hidden = !show;
      if (!show) { delete box.dataset.k; box.value = ""; return put($(`#vs-l${i}`), ""); }
      if (box.dataset.k !== `tPrice:${crop.name}`) {
        box.dataset.k = `tPrice:${crop.name}`; box.value = saved[box.dataset.k] ?? "";
        box.labels[0].firstChild.data = `${crop.name} 특 시세`;
      }
      put($(`#vs-l${i}`), logBtn(topPrice(store.get("prices").log, crop.name), `vs-u${i}`));
    });
    $("#vs-n").textContent = `${crops.length}종`;
    const ex = [["tSkill", "내 기술"], ["tCut", "단축"], ["tBulk", "타임 396개 값"], ["tYield", "밭당 수확량"]].filter(([k]) => saved[k] == null).map(([, n]) => n), forced = v("#t-force");
    $("#vs-ex").textContent = [ex.length ? `아직 예시인 값: ${ex.join(", ")}. '내 조건'을 펴서 내 값으로 바꾸세요.` : "", forced ? `'타임 수 직접'에 넣은 ${fmt(forced)}개를 모든 작물에 똑같이 썼습니다. 작물마다 다르면 비우세요.` : ""].filter(Boolean).join(" ");
    if (stopAt(pane, badNum(pane))) return put($("#vs-out"), "");
    const lost = names.find((n, i) => n && !all[i]);
    $("#vs-n-sub").textContent = lost ? `'${lost}'에 맞는 작물이 없습니다. 이름을 확인해 주세요` : all.filter(Boolean).length > crops.length ? "같은 작물은 한 번만 보입니다. 다른 작물을 골라 주세요"
      : crops.length > 1 ? "넣은 값으로 셈한 밭당 순이익입니다" : crops.length ? "작물을 하나 더 고르면 나란히 보입니다" : "견줄 작물을 골라 주세요";
    const row = (name, val, small = "") => `<p><span>${name}</span><b>${val}</b>${small ? `<small class="muted">${small}</small>` : ""}</p>`;
    put($("#vs-out"), crops.map((c) => {
      const price = num(saved[`tPrice:${c.name}`]), r = tamjakOf(c, price), at = priceAt(c.name), year = at && new Date(at).getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {};
      return `<li><h3>${esc(c.name)}</h3>`
        + row("밭당 순이익", price == null ? `<i>시세를 넣어 주세요</i>` : r.net == null ? `<i>타임 수를 몰라 못 셈</i>` : `<span class="${r.net < 0 ? "short" : ""}">${gold(r.net)}</span>`)
        + row("특 시세", price == null ? "안 넣음" : `${price.toLocaleString("ko-KR", { maximumFractionDigits: 2 })} 골드`, price == null ? (c.price ? `예시 기준가 ${fmt(c.price)}` : "") : at ? `${new Date(at).toLocaleDateString("ko-KR", { ...year, month: "long", day: "numeric" })}에 적음` : "적은 날 모름")
        + row("내 기술로", r.able)
        + row("재배 시간", r.minutes == null ? "자료 없음" : dur(r.minutes))
        + row("타임", r.leaves == null ? "자료 없음" : `${r.leaves}개`) + `</li>`;
    }).join(""));
  };
  pane.addEventListener("input", (e) => {
    const el = e.target.closest("[data-k]"), k = el?.dataset.k;
    if (el) { k.startsWith("tPrice:") ? savePrice(k, el.value) : store.patch("calc", /^vs/.test(k) ? Object.fromEntries(N.map((i) => [`vs${i}`, $(`#vs-${i}`).value])) : { [k]: el.value }); checkSaved(); } // 세 칸을 함께 둔다: 안 만진 작물 1이 탐작에서 보던 작물을 따라 바뀌지 않게
    calc();
  });
  pane.addEventListener("click", (e) => {
    const b = e.target.closest("[data-price]"); if (!b) return;
    const box = $(`#vs-p${b.id.at(-1)}`); box.value = b.dataset.price;
    savePrice(box.dataset.k, box.value, Number(b.dataset.at)); checkSaved(); calc(); sumSteps(pane); toast("특 시세에 넣었습니다");
  });
  calc();
}

// 공장 1회 손익(지금이양 님 엑셀 방식 하나만)
function makePane(pane) {
  const b = book();
  const names = Object.keys(b).sort((x, y) => x.localeCompare(y, "ko"));
  const old = store.get("calc");
  if (old.mP2 != null || old.mP3 != null || old.mRule != null) { // 옛 판(확률 3칸·방식 선택) 저장값을 한 번 옮긴다
    const { mP2, mP3, mRule, ...rest } = old;
    store.set("calc", { ...rest, mP1: String((num(old.mP1) ?? 0) + (num(mP2) ?? 0) + (num(mP3) ?? 0)) });
  }
  if (!names.length) { pane.innerHTML = `<section class="card"><p>먼저 <a href="#craft?recipes">레시피 책</a>에 만들 것을 넣어 주세요.</p></section>`; return; }
  pane.innerHTML = hero("m-net", "한 번 순이익")
    + step(1, "만들 것·기계", field("m-item", "만들 것", `<select id="m-item" data-k="mItem">${names.map((n) => `<option ${n === "타임리프" ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`)
      + field("m-skill", "내 기술", `<input id="m-skill" data-k="mSkill" ${numIn(401)}>`)
      + field("m-min", "제조 시간", `<input id="m-min" ${numIn("", 'placeholder="모르면 비움"')}>`, "분")
      + `<p class="f">기계 대수(1대가 한 번에 만드는 기본 개수별)</p><div class="price-grid three">${[5, 6, 7, 8, 9, 10].map((o) => `<label class="f">${o}개짜리<input type="number" min="0" inputmode="numeric" data-k="mM${o}" value="${o === 5 ? 1 : ""}" placeholder="0"></label>`).join("")}</div>`, true)
    + step(2, "값(396개 한 묶음)", field("m-price", "완성품", `<input id="m-price" type="number" min="0" inputmode="numeric">`, "만 골드") + manNote("m-price")
      + `<div id="m-mats"></div>${goalLink("m")}`, true)
    + step(3, "알바·추가 생산", field("m-wage", "1인당 한 번 알바비", `<input id="m-wage" data-k="mWage" ${numIn(0, 'placeholder="0"')}>`, "만 골드") + manNote("m-wage")
      + `<label class="check"><input type="checkbox" id="m-nowage" data-k="mNoWage"> 맞품(알바비 0)</label>`
      + `<label class="check"><input type="checkbox" id="m-sync" data-k="mSync" aria-describedby="m-sync-help"> 알바 수를 기계 대수에 맞추기</label>`
      + field("m-workers", "알바 수", `<input id="m-workers" data-k="mWorkers" type="number" min="0" step="1" placeholder="자동" inputmode="numeric" aria-describedby="m-sync-help">`, "명")
      + `<p class="muted notice" id="m-sync-help">한 사람이 기계 5대까지 돕습니다(6대면 2명). 맞추기를 켜거나 알바 수를 비워 두면 저절로 계산합니다.</p>`
      + `<div class="step-sep"></div>` + field("m-p1", "추가 생산 확률 합", `<input id="m-p1" data-k="mP1" type="number" min="0" max="1000" value="0" placeholder="0" inputmode="decimal">`, "%")
      + `<p class="muted notice">의상·물뿌리개·조경의 제조+1 확률을 더해 넣습니다.</p>`)
    + `<section class="card" aria-live="polite"><div class="stat-grid">
      <div class="stat wide"><span>1회 생산량(기본+품앗이+추가)</span><b id="m-qty">—</b></div><div class="stat"><span>매출</span><b id="m-rev">—</b></div>
      <div class="stat"><span>재료비</span><b id="m-mat">—</b></div><div class="stat"><span>알바비</span><b id="m-wages">—</b></div>
      <div class="stat"><span>제조비</span><b id="m-run">—</b></div><div class="stat"><span>총 비용</span><b id="m-cost">—</b></div><div class="stat"><span>1개당 원가</span><b id="m-unit">—</b></div><div class="stat"><span>396개 원가</span><b id="m-bulk">—</b></div><div class="stat"><span>비용 대비 수익률</span><b id="m-roi">—</b></div></div>
      <p class="muted" id="m-hour"></p>
      <p class="muted notice">재료비는 기본 생산량에만 듭니다. 레시피의 '골드'는 1개당 제조비입니다. 여러 단계 재료는 <a href="#craft">제작</a>에서 봅니다. ${ask("unverified", "make", "공장 규칙과 재료 개수")}</p></section>`;
  const drawMats = () => {
    const item = $("#m-item").value, r = b[item], saved = store.get("calc"), price = $("#m-price"), min = $("#m-min");
    price.dataset.k = `mPrice:${item}`; min.dataset.k = `mMin:${item}`; // 품목마다 값과 시간을 따로 둔다
    price.value = saved[price.dataset.k] ?? ""; price.placeholder = r?.price != null ? "레시피 값" : "값 넣기";
    min.value = saved[min.dataset.k] ?? r?.minutes ?? (item === "타임리프" ? 30 : "");
    $("#m-mats").innerHTML = Object.keys(r?.inputs ?? {}).filter((m) => m !== "골드").map((m, i) => field(`m-mat${i}`, `재료: ${esc(m)}`, `<input id="m-mat${i}" type="number" min="0" inputmode="numeric" data-k="mMat:${esc(m)}" placeholder="0">`, "만 골드")).join("") || `<p class="muted">재료가 없는 레시피입니다.</p>`;
    fill($("#m-mats"), "calc"); // 새로 그린 재료 칸만(품목 선택을 되돌리지 않게)
  };
  const calc = () => {
    const r = b[$("#m-item").value];
    if (!r) return;
    toGoal("m", null);
    if (stopAt(pane, badNum(pane))) return void ($("#m-hour").textContent = "");
    const machines = {};
    for (const o of [5, 6, 7, 8, 9, 10]) { const n = num(pane.querySelector(`[data-k="mM${o}"]`).value); if (n > 0) machines[o] = Math.floor(n); }
    const wk = $("#m-workers"), sync = $("#m-sync").checked;
    wk.readOnly = sync;
    const matEach = Object.entries(r.inputs ?? {}).filter(([m]) => m !== "골드").reduce((s, [m, k]) => s + k * (num(pane.querySelector(`[data-k="mMat:${CSS.escape(m)}"]`)?.value) ?? 0) * MAN / rf.BULK, 0);
    const res = rf.makeProfit({ skill: v("#m-skill") ?? 0, machines, price: v("#m-price") != null ? v("#m-price") * MAN / rf.BULK : r.price ?? 0, matEach, feeEach: r.inputs?.["골드"] ?? 0,
      wage: (v("#m-wage") ?? 0) * MAN, noWage: $("#m-nowage").checked, workers: sync ? null : v("#m-workers"), extraPcts: [v("#m-p1") ?? 0], minutes: v("#m-min") ?? 0 });
    if (sync) wk.value = res.workers; // 저장값(mWorkers)은 그대로 두어 끄면 돌아온다
    wk.placeholder = `자동 ${res.needed}`;
    const noPrice = v("#m-price") == null && r.price == null;
    setNum("#m-net", noPrice ? "—" : gold(res.net), !noPrice && res.net < 0); toGoal("m", noPrice ? null : res.net);
    $("#m-net-sub").textContent = noPrice ? "완성품과 재료 값을 넣으세요. 빈 재료는 0으로 셈합니다" : res.perHour == null ? "제조 시간을 넣으면 시간당 순이익이 나옵니다" : `시간당 ${gold(res.perHour)}`;
    $("#m-qty").textContent = `${fmt(res.base)}+${fmt(res.pumasi)}+${Math.round(res.extra * 100) / 100} = ${Math.round(res.total * 100) / 100}개 (${res.hands}손, ${$("#m-nowage").checked ? "맞품" : `알바 ${res.workers}명`})`;
    $("#m-rev").textContent = noPrice ? "—" : gold(res.revenue); $("#m-mat").textContent = gold(res.material); $("#m-wages").textContent = gold(res.wages);
    $("#m-run").textContent = gold(res.run); $("#m-cost").textContent = gold(res.cost); $("#m-roi").textContent = noPrice ? "—" : pct(res.onCost);
    const unit = res.total > 0 ? res.cost / res.total : null; // 알바비·제조비까지 넣은 원가
    $("#m-unit").textContent = unit == null ? "생산량 0" : gold(unit); $("#m-bulk").textContent = unit == null ? "—" : gold(unit * rf.BULK);
    const emptyMat = [...pane.querySelectorAll('[data-k^="mMat:"]')].filter((el) => el.value === "").map((el) => el.dataset.k.slice(5));
    $("#m-hour").textContent = [emptyMat.length && `재료 값이 비어 0으로 계산: ${emptyMat.join(", ")}.`,
      res.workers < res.needed && `사람이 모자라 돕지 못한 기계는 품앗이를 뺐습니다. 기계 ${fmt(res.machines)}대에는 ${fmt(res.needed)}명이 필요합니다.`].filter(Boolean).join(" ");
  };
  fill(pane, "calc");
  if (!b[$("#m-item").value]) $("#m-item").value = b["타임리프"] ? "타임리프" : names[0] ?? ""; // 저장된 품목이 레시피 책에서 지워졌으면 기본값
  drawMats();
  pane.addEventListener("input", (e) => {
    const el = e.target.closest("[data-k]");
    if (el && !el.readOnly) { store.patch("calc", { [el.dataset.k]: el.type === "checkbox" ? el.checked : el.value }); checkSaved(); }
    if (e.target.id === "m-item") drawMats();
    if (e.target.id === "m-sync" && !e.target.checked) $("#m-workers").value = store.get("calc").mWorkers ?? ""; // 끄면 내가 넣었던 값으로
    calc();
  });
  pane.addEventListener("change", (e) => { // 칸을 떠날 때 계산에 쓴 정수(음수는 0, 소수는 내림)로 보이고 저장한다
    const el = e.target;
    if (el.readOnly || !/^(mM\d+|mWorkers)$/.test(el.dataset.k ?? "") || num(el.value) == null) return;
    const n = String(Math.max(0, Math.floor(num(el.value))));
    if (n !== el.value) { el.value = n; el.dispatchEvent(new Event("input", { bubbles: true })); }
  });
  calc();
}

// 강화 도우미
function enhancePane(pane) {
  const eokIn = (id, k, val, step) => `<input id="${id}" data-k="${k}" type="number" min="0" step="${step}" value="${val}" inputmode="decimal">`;
  pane.innerHTML = hero("e-net", "기대 순이익")
    + step(1, "장비·강", field("e-kind", "장비", `<select id="e-kind" data-k="eKind"><option value="normal">일반(내구 10)</option><option value="tough">튼튼(내구 12)</option></select>`)
      + field("e-from", "시작 강", `<input id="e-from" data-k="eFrom" type="number" min="0" max="9" step="1" value="0" placeholder="0" inputmode="numeric">`, "강")
      + field("e-to", "목표 강", `<input id="e-to" data-k="eTo" type="number" min="1" max="10" step="1" value="5" inputmode="numeric">`, "강")
      + `<label class="check"><input type="checkbox" id="e-prot" data-k="eProt"> 보호제 사용(+20%p)</label>`, true)
    + step(2, "값", field("e-start", "시작 장비 값", eokIn("e-start", "eStart", 40, 0.1), "억") + field("e-pc", "보호제 한 번", eokIn("e-pc", "ePc", 1.5, 0.1), "억")
      + field("e-salv", "실패 때 회수", eokIn("e-salv", "eSalv", 20, 0.1), "억") + field("e-sell", "목표 장비 판매가", eokIn("e-sell", "eSell", 150, 0.1), "억"), true)
    + `<section class="card" aria-live="polite"><div class="stat-grid">
      <div class="stat"><span>성공 확률</span><b id="e-succ">—</b></div><div class="stat"><span>한 번 도전 비용</span><b id="e-cost">—</b></div>
      <div class="stat"><span>성공 1개당 순이익</span><b id="e-ps">—</b></div><div class="stat"><span>손익분기 판매가</span><b id="e-be">—</b></div></div>
      <p class="muted notice">실패는 하락과 파괴를 가리지 않고 '실패 때 회수'에 넣은 값을 돌려받는 것으로 봅니다. ${ask("unverified", "enhance", "강화 성공률")}</p></section>`;
  persist(pane, "calc");
  const eok = (x) => `${(Math.round(x * 100) / 100).toLocaleString("ko-KR")}억`;
  const calc = () => {
    $("#e-pc").placeholder = $("#e-prot").checked ? "" : "0"; // 보호제를 안 쓰면 비워도 된다
    if (stopAt(pane, badNum(pane))) return;
    const r = rf.enhance({ tough: $("#e-kind").value === "tough", from: v("#e-from") ?? 0, to: v("#e-to") ?? 1, protect: $("#e-prot").checked, start: v("#e-start") ?? 0, protectCost: v("#e-pc") ?? 0, salvage: v("#e-salv") ?? 0, sell: v("#e-sell") ?? 0 });
    if (!r) return stopAt(pane, "목표 강은 시작 강보다 높아야 합니다");
    $("#e-succ").textContent = `${(r.success * 100).toFixed(1)}%`; $("#e-cost").textContent = eok(r.cost);
    $("#e-ps").textContent = eok(r.perSuccess); $("#e-be").textContent = eok(r.breakeven); setNum("#e-net", `${eok(r.net)} 골드`, r.net < 0);
    $("#e-net-sub").textContent = `여러 번 했을 때 한 번 평균 · 성공 확률 ${(r.success * 100).toFixed(1)}%`;
  };
  pane.addEventListener("input", calc); calc();
}

// 보따 증식
// 탐작과 공장 결과의 순이익을 목표 모으기로 가져가는 링크. 순이익이 안 나왔으면 숨긴다
const goalLink = (id) => `<a class="pane-link" id="${id}-goal" href="#calc?goal" hidden>이 순이익으로 목표 모으기</a>`;
const toGoal = (id, net) => { const a = $(`#${id}-goal`); a.hidden = net == null; a.onclick = () => store.patch("calc", { "goal-net": String(Math.round(net) / MAN) }); };

// 목표 모으기: 한 번 순이익으로 목표 골드까지 몇 번, 며칠
function goalPane(pane) {
  pane.innerHTML = hero("goal-out", "목표까지")
    + step(1, "목표와 순이익", `<p class="muted notice">처음 들어 있는 값은 예시입니다. 목표 돈과 하루 횟수도 내 값으로 바꾸세요.</p>` + field("goal-want", "목표 돈", numIn(10000, 'step="any"'), "만 골드") + manNote("goal-want") + field("goal-have", "가진 돈", numIn("", 'step="any" placeholder="0"'), "만 골드") + manNote("goal-have")
      + field("goal-net", "한 번 순이익", `type="number" step="any" inputmode="decimal" value="10"`, "만 골드") + manNote("goal-net")
      + `<p class="muted notice">탐작은 밭 1개, 공장은 기계 전체를 한 번 돌린 것이 한 번입니다. 하루에 밭 100개를 하면 100번입니다.</p>` + field("goal-day", "하루 횟수", `type="number" min="1" step="1" inputmode="numeric" value="20" placeholder="비워도 됨"`, "번")
      + `<p class="f">순이익을 모르면 아래에서 계산하고 '이 순이익으로 목표 모으기'를 누르세요.</p><a class="pane-link" href="#calc?tamjak">탐작 순이익 계산</a> <a class="pane-link" href="#calc?make">공장 순이익 계산</a>`, true)
    + `<section class="card" aria-live="polite"><div class="stat-grid"><div class="stat"><span>남은 돈</span><b id="goal-left">—</b></div><div class="stat"><span>필요한 횟수</span><b id="goal-runs">—</b></div></div>
      <p class="muted notice">시세가 바뀌면 순이익도 달라지니 어림값으로 보세요.</p></section>`;
  persist(pane, "calc");
  const calc = () => {
    if (stopAt(pane, badNum(pane))) return;
    const net = v("#goal-net"), day = v("#goal-day"), r = rf.goalRuns(v("#goal-want") * MAN, (v("#goal-have") ?? 0) * MAN, net * MAN, day), none = r.runs == null;
    setNum("#goal-out", none ? "모을 수 없음" : r.runs === 0 ? "다 모음" : r.days == null ? `${fmt(r.runs)}번` : `${fmt(r.days)}일`, none);
    $("#goal-out-sub").innerHTML = none ? `<span class="short">한 번 순이익이 0 이하라 이대로는 모을 수 없습니다.</span>` : r.runs === 0 ? "이미 목표만큼 모았습니다." : r.days == null ? "하루 횟수를 넣으면 며칠 걸리는지 나옵니다." : `하루 ${fmt(day)}번씩 할 때 · 어림값`;
    $("#goal-left").textContent = gold(r.left); $("#goal-runs").textContent = none ? "—" : `${fmt(r.runs)}번`;
  };
  pane.addEventListener("input", calc); calc();
}

// 게임 날짜: 달과 날을 한 번 맞추면 1분에 하루씩 이어 센다. '지금 심을 것', '심는 시각', '게임 달력'이 같은 저장값을 쓴다
const dateFields = () => `<p class="notice">오늘 날짜가 아니라, 게임에 보이는 달과 날을 적으세요.</p>` + field("pw-month", "게임 속 달", `<select id="pw-month" data-k="pw-month"><option value="">고르세요</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}월</option>`).join("")}</select>`)
  + field("pw-day", "게임 속 날", `<input id="pw-day" data-k="pw-day" type="number" min="1" max="31" step="1" inputmode="numeric" placeholder="비워도 됨">`, "일");
const put = (el, html) => { if (el.innerHTML !== html) el.innerHTML = html; }; // 같은 글은 다시 쓰지 않아 화면 읽기가 되풀이하지 않는다
// draw(now): now는 지금 게임 날짜 { month, day, from(그날이 시작된 현실 때), exact(날도 넣음) }나 { why }(아직 셀 수 없는 까닭). 1초마다, 칸을 고칠 때마다 부른다
function gameClock(pane, need, draw) {
  const month = $("#pw-month"), day = $("#pw-day"), dates = [month, day], saved = store.get("calc");
  // 맞춘 날짜와 그때. 날을 비우면 달의 가운데로 본다
  const base = () => ({ month: Number(month.value), day: v("#pw-day") ?? 15, at: Date.now() });
  let set = { ...base(), at: Math.min(num(saved["pw-at"]) ?? Date.now(), Date.now()) }, fresh = false, touched = 0; // touched: 날짜 칸을 마지막으로 만진 때. fresh: 이 화면에서 방금 맞췄다
  const tick = () => {
    const past = Math.floor(Math.max(0, Date.now() - set.at) / 6e4), why = badNum(pane) || (set.month ? "" : need);
    $("#pw-set").textContent = why ? "날을 모르면 비워 두세요. 달이 막 바뀌었을 때 1일로 맞추면 가장 정확합니다." : `${fresh ? "맞췄습니다. 이제 달과 날이 1분에 하루씩 저절로 넘어갑니다." : `${hm(new Date(set.at))}에 맞춘 뒤로 1분에 하루씩 저절로 넘겼습니다. 게임과 다르면 위 칸을 고치세요.`}${day.value === "" ? " 날을 비워 두어 15분쯤 틀릴 수 있습니다." : ""}`;
    if (why) { stopAt(pane, why); if (!badNum(pane)) $(".short", pane).className = ""; /* 아직 안 고른 것은 잘못이 아니다 */ return draw({ why }); }
    const now = rf.gameDate(set.month, set.day, past);
    if (!dates.includes(document.activeElement) || Date.now() - touched > 6e4) { month.value = now.month; if (day.value !== "") day.value = now.day; } // 고치는 중이 아니면 칸도 지금 날짜로. 고른 뒤 초점이 남아 있어도 1분이 지나면 넘긴다
    draw({ ...now, from: set.at + past * 6e4, exact: day.value !== "" });
  };
  pane.addEventListener("focusin", () => { touched = Date.now(); });
  pane.addEventListener("input", (e) => {
    touched = Date.now();
    if (dates.includes(e.target)) { set = base(); fresh = true; store.patch("calc", { "pw-month": month.value, "pw-day": day.value, "pw-at": set.at }); }
    tick();
  });
  tick();
  clearInterval(eventTick); eventTick = setInterval(() => { tick(); sumSteps(pane); }, 1000);
}

// 지금 심을 것: 게임 날짜에 심을 수 있는 작물을 다시 올 때에 맞춰 나눈다. 다시 올 때는 저장하지 않는다
function nowPane(pane) {
  const open = { ready: true, h1: true }, all = new Map(G.crops.map((c) => [c.name, c])), needs = levelNeeds(), mine = myLevel(), can = (x) => (mine ? rf.canPlant(mine, ...needs.get(x.name)) : "ok");
  pane.innerHTML = hero("now-n", "지금 심을 것") + fold("게임 날짜", dateFields() + `<p class="muted notice" id="pw-set"></p>`, "", store.get("calc")["pw-month"] ? "" : " open")
    + `<div class="step">${field("now-away", "다시 올 때", `<select id="now-away">${AWAY.replace("다시 올 때", "안 고름")}</select>`)}<p class="muted notice">고르면 그때까지 다 자라는 작물부터 보입니다.</p></div>`
    + (mine ? `<p class="muted notice"><span id="now-lv"></span><a href="#guide?crops">작물표에서 레벨 바꾸기</a></p>` : "") + `<div id="now-list"></div><section class="card"><p class="muted notice">수확 때는 지금 시각에 위키의 재배 시간을 더한 것입니다. 재배 시간과 심는 때는 위키에서, 레벨은 이용자가 정리한 글에서 옮겨 지금 게임과 다를 수 있습니다. 점검 뒤에는 위에서 날짜를 다시 맞추세요. ${ask("wiki", "crops", "재배 시간과 심는 때, 레벨")}</p>
      <p class="muted notice">값은 셈하지 않았습니다. 빨리 자라거나 오래 걸린다고 더 버는 것은 아닙니다.</p>
      <div class="done-more"><a class="pane-link" id="now-crops" href="#guide?crops">작물표에서 값과 온도 보기</a><a class="pane-link" href="#calc?months">다른 달에 심을 것 보기</a><a class="pane-link" href="#calc?plant">다른 작물을 심는 시각 보기</a></div></section>`;
  persist(pane, "calc");
  $("#now-away").value = nowAway;
  const list = $("#now-list");
  const row = (x, exact) => {
    const c = all.get(x.name), end = exact && x.left != null && x.left <= 10;
    const [user, wiki] = needs.get(x.name), no = can(x) === "no", lv = wiki || !user ? needText([user, wiki], ": ") : no ? needText([user]) : `${user}레벨`;
    return `<li${no ? ' class="locked"' : ""}><b>${x.name}</b><span>${growTime(c)}</span><small class="muted">${x.place ? `<span class="place">${x.place} 필요</span>` : "바깥 밭"} · ${no ? `<span class="place">${lv}</span>` : lv}${x.over ? ` · 돌아올 때보다 ${dur(x.over)} 더 걸림` : ""}${end ? ` · <b class="place">심을 때 ${x.left}분쯤 남음</b>` : ""}${no || !grows(c).length ? "" : `<br><span class="done-at">${grows(c).map(([how, min]) => `${how} ${clockAt((at + min) * 6e4)}`).join(", ")}쯤 수확</span>`}</small></li>`;
  };
  const group = (key, name, items, exact, none = "") => items.length || none ? fold(name, items.length ? `<ul class="now-list">${(mine ? [...items].sort((a, b) => LV_RANK[can(a)] - LV_RANK[can(b)]) : items).map((x) => row(x, exact)).join("")}</ul>` : `<p>${none}</p>`, `${items.length}종`, ` data-g="${key}"${open[key] ? " open" : ""}`) : "";
  let html = "", month = 0, at = 0; // at: 지금(분). 초는 올려 적힌 때보다 늦게 자라지 않게
  $("#now-crops").onclick = () => { cropPick = month ? { month, away: nowAway } : null; }; // 작물표를 같은 조건으로 걸러 연다
  gameClock(pane, "게임 속 달을 고르면 심을 작물이 나옵니다", (now) => {
    const away = nowAway = Number($("#now-away").value);
    for (const d of list.querySelectorAll("[data-g]")) open[d.dataset.g] = d.open; // toggle 소식은 늦게 와서, 펴자마자 다시 그리면 접혔다. 글을 만들기 전에 읽어야 1초마다 접혔다 펴졌다 하지 않는다
    let next = ""; month = now.month ?? 0; at = Math.ceil(Date.now() / 6e4);
    if (now.why) $(".rh-label", pane).textContent = "지금 심을 것";
    else {
      const { ready, later, unknown } = rf.plantNow(G.crops, now.month, now.day, away), g = (...a) => group(...a.slice(0, 3), now.exact, a[3]), in_ = (a, b) => ready.filter((x) => x.min > a && x.min <= b);
      put($(".rh-label", pane), `게임 속 ${now.month}월${now.exact ? ` ${now.day}일` : ""}에 심기`);
      const shown = [...ready, ...(away ? [] : unknown)], fits = (k) => shown.filter((x) => can(x) === k).length, no = fits("no"), maybe = fits("maybe");
      put($("#now-n"), `${fits("ok")}종`); // 레벨을 안 넣었으면 모두 ok
      put($("#now-n-sub"), `${mine ? `내 레벨 ${mine}에서 ` : ""}${away ? `지금 심으면 ${dur(away)} 안에 다 자라는 작물${mine ? "" : " 수"}입니다` : "지금 심을 수 있는 작물입니다"}`);
      if (mine) put($("#now-lv"), `모두 ${shown.length}종입니다. ${no ? `레벨이 모자란 것 ${no}종은 묶음마다 아래에 흐리게 나옵니다. ` : ""}${maybe ? `자료마다 레벨이 다른 것 ${maybe}종은 게임에서 확인하세요. ` : ""}`);
      next = (away ? g("ready", "그때까지 다 자라는 것", ready, `${dur(away)} 안에 다 자라는 작물이 없습니다. 아래에서 덜 걸리는 것을 고르거나 더 늦게 오세요.`) + g("later", "그때까지 다 못 자라는 것", later)
        : g("h1", "1시간 안에 자라는 것", in_(0, 60)) + g("h4", "4시간 안에 자라는 것", in_(60, 240)) + g("long", "4시간 넘게 걸리는 것", in_(240, Infinity))) + g("unknown", "시간을 모르는 것", unknown);
    }
    if (next === html) return;
    const held = list.contains(document.activeElement) && document.activeElement.closest("[data-g]")?.dataset.g;
    list.innerHTML = html = next;
    if (held) $(`[data-g="${held}"] summary`, list)?.focus({ preventScroll: true }); // 다시 그려도 글자판 자리를 잃지 않게
  });
}

// 현실 때를 '내일 오전 12:03쯤'으로. 게임 날짜로 센 때는 1~2분 틀릴 수 있어 '쯤'을 붙인다
const clockAt = (t) => { const d = new Date(t), day = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toDateString(); }; return `${d.toDateString() === day(0) ? "" : d.toDateString() === day(1) ? "내일 " : `${d.getMonth() + 1}월 ${d.getDate()}일 `}${d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" }).replace("오후 12:", "낮 12:")}`; };
const about = (t) => `${clockAt(t)}쯤`;

// 게임 달력: 접속할 때부터 열두 달이 현실 몇 시에 오는지와 달마다 심는 작물. 접속할 시각은 저장하지 않는다
function monthsPane(pane) {
  const { always, months } = rf.monthCrops(G.crops), first = new Date().getHours() + 1, open = {};
  const names = (list) => list.map((x) => `${x.name}${x.tree ? "(나무)" : ""}`).join(", ");
  const lines = (list) => [...new Set(list.map((x) => x.place))].map((place) => `<br>${place ? `<span class="place">${place}:</span> ` : ""}${names(list.filter((x) => x.place === place))}`).join("");
  const part = (title, list) => (list.length ? `<p><b>${title}</b>${lines(list)}</p>` : "");
  pane.innerHTML = hero("mo-day", "게임 달력") + fold("게임 날짜", dateFields() + `<p class="muted notice" id="pw-set"></p>`, "", store.get("calc")["pw-month"] ? "" : " open")
    + `<div class="step">${field("mo-at", "접속할 시각", `<select id="mo-at"><option value="">지금</option>${Array.from({ length: 24 }, (_, i) => (first + i) % 24).map((h) => `<option value="${h}">${h < 12 ? "오전" : "오후"} ${h % 12 || 12}시</option>`).join("")}</select>`)}<p class="muted notice">시각을 고르면 그때의 게임 날짜부터 차례로 보입니다.</p></div>`
    + `<div id="mo-list"></div>
    <section class="card"><h3>1년 내내 심는 것</h3>${part("바깥 밭", always.filter((x) => !x.place))}${part("시설이 있으면", always.filter((x) => x.place))}<p class="muted notice">위의 달마다 적은 종 수에는 넣지 않았습니다.</p></section>
    <section class="card"><p class="muted notice">게임 속 하루를 현실 1분으로 셉니다. 점검 뒤에는 어긋날 수 있으니 위에서 날짜를 다시 맞추세요. ${badge("official")}</p>
      <p class="muted notice">심는 때는 위키에서 옮겨 지금 게임과 다를 수 있습니다. ${ask("wiki", "crops", "심는 때")}</p>
      <div class="done-more"><a class="pane-link" href="#calc?now">지금 심을 것 보기</a><a class="pane-link" href="#calc?plant">작물 하나의 심는 시각 보기</a></div></section>`;
  persist(pane, "calc");
  const list = $("#mo-list");
  list.onclick = (e) => { const m = e.target.dataset.crops; if (m) cropPick = { month: Number(m), away: 0 }; }; // 작물표를 그 달로 걸러 연다
  let html = "", top = 0;
  gameClock(pane, "게임 속 달을 고르면 달력이 나옵니다", (now) => {
    for (const d of list.querySelectorAll("[data-m]")) open[d.dataset.m] = d.open;
    let next = "";
    if (now.why) $(".rh-label", pane).textContent = "게임 달력";
    else {
      const pick = $("#mo-at").value, at = new Date();
      if (pick !== "") { at.setHours(Number(pick), 0, 0, 0); if (at <= Date.now()) at.setDate(at.getDate() + 1); }
      const past = pick === "" ? 0 : Math.floor((at - now.from) / 6e4), day = rf.gameDate(now.month, now.day, past), from = now.from + past * 6e4, year = rf.gameMonths(day.month, day.day);
      put($(".rh-label", pane), pick === "" ? "지금 게임 속 날짜" : `${about(at).slice(0, -1)}에 접속하면 게임 속`);
      put($("#mo-day"), now.exact ? `${day.month}월 ${day.day}일` : `${day.month}월쯤`);
      put($("#mo-day-sub"), `${year[1].month}월은 ${about(from + year[1].wait * 6e4)}부터`);
      if (top !== day.month) { delete open[top]; open[top = day.month] = true; } // 첫 달은 펴서 보인다
      next = year.map((x, i) => {
        const l = months[x.month - 1], out = l.filter((c) => !c.place);
        return fold(`${x.month}월`, (part("이달부터 심는 것", out.filter((c) => c.fresh)) + part("지난달부터 이어 심는 것", out.filter((c) => !c.fresh)) + part("시설이 있으면 심는 것", l.filter((c) => c.place)))
          + `<a class="pane-link" href="#guide?crops" data-crops="${x.month}">작물표에서 ${x.month}월 작물 보기</a>`, `${i ? `${about(from + x.wait * 6e4)}부터` : `${about(from + x.last * 6e4)}까지`} · ${l.length}종`, ` data-m="${x.month}"${open[x.month] ? " open" : ""}`);
      }).join("");
    }
    if (next === html) return;
    const on = document.activeElement, held = list.contains(on) && on.closest("[data-m]")?.dataset.m;
    list.innerHTML = html = next;
    if (held) $(`[data-m="${held}"] ${on.matches("a") ? "a" : "summary"}`, list)?.focus({ preventScroll: true });
  });
}

// 심는 시각: 고른 작물을 심을 수 있는 달이 현실로 언제 오는지 보인다
function plantPane(pane) {
  const cats = [...new Set(G.crops.map((c) => c.category))];
  const hours = (on) => Array.from({ length: 24 }, (_, h) => `<option value="${h}"${h === on ? " selected" : ""}>${h < 12 ? "오전" : "오후"} ${h % 12 || 12}시</option>`).join("");
  pane.innerHTML = hero("pw-when", "심는 시각")
    + step(1, "게임 날짜와 작물", dateFields()
      + field("pw-crop", "심을 작물", `<select id="pw-crop" data-k="pw-crop">${cats.map((c) => `<optgroup label="${c}">${G.crops.filter((x) => x.category === c).map((x) => `<option${x.name === "수박" ? " selected" : ""}>${x.name}</option>`).join("")}</optgroup>`).join("")}</select>`)
      + `<p class="muted notice" id="pw-set"></p>`, true)
    + step(2, "심을 때 알람", `<label class="check"><input type="checkbox" id="pw-quiet" data-k="pw-quiet" checked> 밤에는 울리지 않기</label>
      <div class="row" id="pw-night"><label class="f">몇 시부터<select id="pw-q1" data-k="pw-q1">${hours(23)}</select></label><label class="f">몇 시까지<select id="pw-q2" data-k="pw-q2">${hours(8)}</select></label></div>
      <div id="pw-bell"><p></p>${keeps("알람 번호와 반복, 울릴 때를", "작물 이름과 밤 시간은", NO_SEND)}<button class="btn accent" id="pw-on" type="button">심을 때 푸시 알람 받기</button><button class="btn ghost" id="pw-off" type="button">이 알람 끄기</button><p class="muted perm-help" role="status"></p><div class="done-more"></div></div>
      <p class="muted notice">한 번 울리면 저절로 꺼집니다. 심을 때 알람은 한 번에 1개만 켤 수 있고, 하루 3번까지 울립니다.</p>`)
    + `<section class="card"><div class="stat-grid" id="pw-places"></div><p class="muted" id="pw-season"></p><div class="done-more"><a class="pane-link" id="pw-crops" href="#calc?now">지금 심을 것 보기</a><a class="pane-link" href="#calc?months">다른 달에 심을 것 보기</a></div>
      <p class="muted notice">게임 속 하루를 현실 1분으로 셉니다. 점검 뒤에는 어긋날 수 있으니 위에서 다시 맞추세요. ${badge("official")}</p></section>`;
  persist(pane, "calc");
  let old = "";
  const bell = plantAlarm($("#pw-bell"), about);
  gameClock(pane, "지금 게임 속 달을 고르면 심을 시각이 나옵니다", (now) => {
    const crop = G.crops.find((c) => c.name === $("#pw-crop").value) ?? G.crops[0], from = now.from;
    if (old !== crop.name) { old = crop.name; $("#pw-season").innerHTML = `${crop.name} 심는 때: ${crop.season} ${ask("wiki", `crops:${crop.name}:심는 때`, `${crop.name} 심는 때`)}`; }
    if (now.why) { $(".rh-label", pane).textContent = "심는 시각"; $("#pw-places").innerHTML = ""; return bell(null); }
    const list = rf.plantWait(crop.season, now.month, now.day), [r] = list, end = (x) => about(from + (x.wait + x.last) * 6e4);
    put($(".rh-label", pane), `${r.place}에 심기`);
    put($("#pw-when"), r.wait ? `${about(from + r.wait * 6e4)}부터` : "지금 가능");
    put($("#pw-when-sub"), r.last == null ? "1년 내내 심을 수 있습니다" : r.wait && list[1]?.wait === 0 ? `${end(r)}까지 · ${list[1].place}이 있으면 지금 가능` : `${end(r)}까지 심을 수 있습니다`);
    put($("#pw-places"), list.map((x) => `<div class="stat"><span>${x.place === "바깥 밭" ? x.place : `${x.place}${list.length > 1 ? " 포함" : ""}`}</span><b>${x.wait ? `${dur(x.wait)} 뒤` : "지금 가능"}</b><span>${x.last == null ? "1년 내내" : `${dur(x.last)} 동안`}</span></div>`).join(""));
    bell({ crop: crop.name, place: r.place, start: from + r.wait * 6e4, now: !r.wait });
  });
}

function boddaPane(pane) {
  pane.innerHTML = hero("b-days", "걸리는 기간")
    + step(1, "보따와 레알", field("b-have", "가진 보따", `<input id="b-have" data-k="bHave" ${numIn(100, 'step="1" placeholder="0"')}>`, "개")
      + field("b-goal", "목표 보따", `<input id="b-goal" data-k="bGoal" type="number" min="1" step="1" value="365" inputmode="numeric">`, "개")
      + field("b-other", "보따 말고 하루 레알", `<input id="b-other" data-k="bOther" type="number" min="0" value="15" placeholder="0" inputmode="decimal">`, "개")
      + `<p class="muted notice">보따 1개가 하루 1레알을 주고, 365레알마다 1개 더 산다고 보고 계산합니다. 다른 레알 예: 금동이(15 또는 25), 퀘스트, 현조, 복박(100개당 8레알), 결제. ${ask("unverified", "bodda", "보따와 레알 수")}</p>`, true);
  persist(pane, "calc");
  const calc = () => {
    if (stopAt(pane, badNum(pane))) return;
    const have = v("#b-have") ?? 0, goal = v("#b-goal"), d = rf.boddaDays(have, goal, v("#b-other") ?? 0);
    if (d == null) return stopAt(pane, goal - have > rf.BODDA_MAX ? `목표가 가진 보따보다 ${fmt(rf.BODDA_MAX)}개 넘게 많으면 계산하지 못합니다` : "하루에 받는 레알이 없습니다. '가진 보따'나 '보따 말고 하루 레알'을 넣어 주세요");
    const days = Math.round(d), y = Math.floor(days / 365);
    $("#b-days").textContent = y ? `${y}년 ${days % 365}일` : `${days}일`;
    $("#b-days-sub").textContent = d ? `${fmt(d)}일 · 오늘부터 세면 ${new Date(Date.now() + days * 864e5).toLocaleDateString("ko-KR")} 무렵` : "이미 목표에 닿았습니다.";
  };
  pane.addEventListener("input", calc); calc();
}

// 고옷 도박: 레알 1개의 가치
function gootPane(pane) {
  const items = [["sun", "튼썬"], ["shirt", "튼셔츠"], ["pants", "튼바지"], ["helm", "튼헬"], ["shoes", "튼슛"], ["jjol", "튼쫄"]];
  pane.innerHTML = hero("g-val", "레알 1개의 가치")
    + step(1, "튼튼 의상 값", items.map(([k, n]) => field(`g-${k}`, n, `<input id="g-${k}" type="number" min="0" step="0.1" inputmode="decimal" data-k="g-${k}" value="${["sun", "shirt", "pants"].includes(k) ? 70 : 10}" placeholder="0">`, "억")).join(""), true)
    + step(2, "고옷 값", field("g-goot", "고옷 1개", `<input id="g-goot" data-k="g-goot" type="number" min="0" step="0.01" value="0.75" inputmode="decimal">`, "억"), true)
    + `<section class="card"><p class="muted notice">레알 ${fmt(rf.GOOT.reals)}개를 쓸 때 튼튼 의상이 썬·셔츠·바지 ${rf.GOOT.expect.sun}개씩, 헬 ${rf.GOOT.expect.helm}개, 슛·쫄 ${rf.GOOT.expect.shoes}개씩 나오고 고옷 ${fmt(rf.GOOT.gootUsed)}개가 든다고 보고 계산합니다. ${ask("unverified", "goot", "고옷 도박에서 나오는 개수")}</p></section>`;
  persist(pane, "calc");
  const calc = () => {
    if (stopAt(pane, badNum(pane))) return;
    const prices = Object.fromEntries(items.map(([k]) => [k, num(pane.querySelector(`[data-k="g-${k}"]`).value) ?? 0]));
    const r = rf.gootValue(prices, v("#g-goot") ?? 0);
    setNum("#g-val", gold(r * 1e8), r < 0);
    $("#g-val-sub").textContent = r > 0 ? `이보다 레알을 싸게 살 수 있으면 도박이 이득입니다.` : "나오는 의상 값보다 드는 고옷 값이 커서 도박이 손해입니다.";
  };
  pane.addEventListener("input", calc); calc();
}

// 의상: 의상을 바꾸면 체력·기술이 얼마가 되나
function costumePane(pane) {
  const SLOT = { hat: "모자", top: "상의", bottom: "하의" }, T = G.costume;
  const DEF = { c: ["체고마초", 10, "향추체"], n: ["기고마초", 10, "향추기"] };
  const side = (w) => rf.COSTUME_SLOTS.map((s) => `<div class="row three-col">
      <div><label class="f" for="u-${w}-${s}">${SLOT[s]}<span class="sr-only"> (${w === "c" ? "지금 입은" : "바꿀"} 의상)</span></label><select id="u-${w}-${s}" data-k="u-${w}-${s}">${T.slots[s].map(([n]) => `<option ${n === DEF[w][0] ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
      <div><label class="f" for="u-${w}-${s}-lv">강화<span class="sr-only"> (${w === "c" ? "지금" : "바꿀"} ${SLOT[s]})</span></label><input id="u-${w}-${s}-lv" data-k="u-${w}-${s}-lv" type="number" min="0" max="10" step="1" value="${DEF[w][1]}" inputmode="numeric"></div>
      <div><label class="f" for="u-${w}-${s}-opt">옵션<span class="sr-only"> (${w === "c" ? "지금" : "바꿀"} ${SLOT[s]})</span></label><select id="u-${w}-${s}-opt" data-k="u-${w}-${s}-opt">${Object.entries(rf.COSTUME_OPTS).map(([k, t]) => `<option value="${k}" ${k === DEF[w][2] ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>`).join("")
    + `<label class="check"><input type="checkbox" id="u-${w}-set" data-k="u-${w}-set" checked> 세트 옵션 적용</label><p class="muted" id="u-${w}-sum"></p>`;
  pane.innerHTML = hero("u-new-hp", "바꾼 뒤 체력", `바꾼 뒤 기술 <b id="u-new-sk">—</b>`)
    + step(1, "지금 내 스탯(의상 포함)", field("u-hp", "체력", `<input id="u-hp" data-k="u-hp" ${numIn(1850)}>`) + field("u-sk", "기술", `<input id="u-sk" data-k="u-sk" ${numIn(539)}>`), true)
    + step(2, "지금 입은 의상", side("c"), true) + step(3, "바꿀 의상", side("n"), true)
    + `<section class="card"><p class="muted notice">옵션(추체·추기·향추체·향추기)은 5강부터 붙습니다. 향추는 머리장식·장갑·부츠 계열과 메카닉·고마초 의상에만 붙습니다. 세 벌의 세트 번호가 같으면 가장 낮은 강화로 세트 옵션 단계(1·5·7·9·10)를 정합니다. ${ask("unverified", "costume", "의상의 체력과 기술")}</p></section>`;
  persist(pane, "calc");
  const read = (w) => rf.COSTUME_SLOTS.map((s) => ({ name: $(`#u-${w}-${s}`).value, lv: num($(`#u-${w}-${s}-lv`).value), opt: $(`#u-${w}-${s}-opt`).value }));
  const calc = () => {
    const c = rf.costumeStats(T, read("c"), $("#u-c-set").checked), n = rf.costumeStats(T, read("n"), $("#u-n-set").checked);
    const sum = (r) => (r.error ? `<span class="short">강화나 옵션을 확인하세요</span>` : `의상 합: 체력 ${fmt(r.hp)} · 기술 ${fmt(r.skill)}${r.set[0] || r.set[1] ? ` (세트 +${r.set[0] || r.set[1]})` : ""}`);
    $("#u-c-sum").innerHTML = sum(c); $("#u-n-sum").innerHTML = sum(n);
    const bad = c.error ? "지금 입은 의상" : n.error ? "바꿀 의상" : "", low = v("#u-hp") < c.hp ? "체력" : v("#u-sk") < c.skill ? "기술" : "";
    if (stopAt(pane, badNum(pane) || (bad ? `${bad}을 확인하세요. 옵션은 5강부터, 향추는 정해진 의상에만 붙습니다.` : low && `${low}이 지금 입은 의상의 합보다 작습니다. 의상을 입은 채로 보이는 값을 넣어 주세요`))) return;
    const hp = v("#u-hp") - c.hp + n.hp, sk = v("#u-sk") - c.skill + n.skill;
    const d = (x) => (x > 0 ? ` (+${fmt(x)})` : x < 0 ? ` (${fmt(x)})` : "");
    $("#u-new-hp").textContent = fmt(hp) + d(n.hp - c.hp); $("#u-new-hp-sub").innerHTML = `바꾼 뒤 기술 <b id="u-new-sk">${fmt(sk)}${d(n.skill - c.skill)}</b>`;
  };
  pane.addEventListener("input", calc); calc();
}

// ---------- 제작(제작 계획 + 레시피 책) ----------
const CRAFT_TABS = [["plan", "제작 계획"], ["recipes", "레시피 책"]];
function renderCraft(view, focus) {
  const tab = focus === "recipes" ? focus : "plan";
  view.innerHTML = subtabs("제작 쪽", CRAFT_TABS, tab) + `<div id="page"></div>`;
  onSubtabs("craft");
  ({ plan: planPage, recipes: recipesPage })[tab]($("#page"));
}

// ---------- 레시피 책 ----------
let draft = null, shareText = ""; // 저장 전 레시피 칸과 붙여 넣은 글자. 제작 계획을 보고 와도 남는다(창을 닫으면 사라짐)
const book = () => store.get("recipes").book ?? structuredClone(G.defaultRecipes);
const saveBook = (b) => store.patch("recipes", { book: b });

function recipesPage(view) {
  const st = store.get("recipes");
  const favs = new Set(st.favs ?? []);
  let q = st.q ?? "", onlyFav = !!st.onlyFav, editing = null;
  view.innerHTML = `<section class="card"><p class="muted notice">제조 시간은 기술마다 달라 비워 두었습니다. '고치기'로 내 값을 넣으세요. 기본 레시피의 재료와 개수는 아직 확인하지 못한 값입니다. ${ask("unverified", "recipes", "기본 레시피")}</p>
      <input id="r-q" type="search" placeholder="레시피 검색" aria-label="레시피 검색" value="${esc(q)}">
      <div class="chips"><button id="r-fav" aria-pressed="${onlyFav}">★ 즐겨찾기만</button><button id="r-new" class="accent">+ 레시피 추가</button></div></section>
    <div id="r-form"></div><div id="r-list"></div>
    ${fold("다른 사람과 나누기", `<button class="btn ghost" id="r-export" type="button">내보내기(글자 복사)</button>
      <label class="f" for="r-json">가져올 글자를 붙여 넣으세요</label><textarea id="r-json" rows="4" placeholder='{"품목": {"facility": "...", "minutes": 20, "inputs": {"재료": 1}}}'>${esc(shareText)}</textarea>
      <button class="btn" id="r-import" type="button">가져오기</button>`, "", shareText ? " open" : "")}`
    + resetBtn("레시피 책 초기화");
  const save = () => store.patch("recipes", { favs: [...favs], q, onlyFav });
  const draw = () => {
    const b = book();
    const names = Object.keys(b).filter((n) => n.replace(/\s/g, "").includes(q.replace(/\s/g, "")) && (!onlyFav || favs.has(n))).sort((x, y) => favs.has(y) - favs.has(x) || x.localeCompare(y, "ko"));
    $("#r-list").innerHTML = names.map((n) => {
      const r = b[n];
      return `<section class="card recipe"><h3><button class="fav" type="button" data-fav="${esc(n)}" aria-pressed="${favs.has(n)}" aria-label="${esc(n)} 즐겨찾기">★</button> ${esc(n)} ${r.verified === "unverified" ? "" : badge(r.mine ? "mine" : r.verified ?? "mine")}<button class="btn ghost" data-edit="${esc(n)}" type="button" aria-label="${esc(n)} 고치기">고치기</button></h3>
        <p>${esc(r.facility || "시설 비어 있음")} · ${r.minutes ? dur(r.minutes) : "<span class=\"muted\">시간 비어 있음</span>"}${r.price != null ? ` · 개당 ${fmt(r.price)} G` : ""}</p>
        <p class="muted">재료(1개당): ${Object.entries(r.inputs ?? {}).map(([m, k]) => `${esc(m)} ${fmt(k)}`).join(", ") || "없음"}</p>
        ${r.note ? `<p class="muted notice">${esc(r.note)}</p>` : ""}</section>`;
    }).join("") || `<section class="card"><p class="muted">${onlyFav ? (q && Object.keys(b).some((n) => favs.has(n)) ? "즐겨찾기에는 맞는 레시피가 없습니다." : "즐겨찾기한 레시피가 없습니다.") : "맞는 레시피가 없습니다. '+ 레시피 추가'로 넣어 보세요."}</p></section>`;
  };
  const keep = () => {
    draft = { editing, name: $("#f-name").value, facility: $("#f-fac").value, minutes: $("#f-min").value, price: $("#f-price").value,
      rows: [...$("#f-inputs").querySelectorAll(".row")].map((row) => [$("input", row).value, $("input[type=number]", row).value]) };
  };
  const close = () => { $("#r-form").innerHTML = ""; editing = draft = null; };
  const form = (name, kept = null) => {
    editing = name; draft = kept;
    const r = kept ?? (name ? book()[name] : { facility: "", minutes: null, inputs: { "": 1 }, price: null });
    const rows = kept?.rows ?? Object.entries(r.inputs ?? {});
    $("#r-form").innerHTML = `<section class="card"><h3>${name ? "레시피 고치기" : "새 레시피"}</h3>
      <label class="f" for="f-name">완성품 이름</label><input id="f-name" maxlength="40" value="${esc(kept?.name ?? name ?? "")}" required>
      <div class="row wrap"><div><label class="f" for="f-fac">제조 시설</label><input id="f-fac" maxlength="40" value="${esc(r.facility)}" placeholder="예: 입자가속기"></div>
      <div><label class="f" for="f-min">한 번 제조 시간(분)</label><input id="f-min" type="number" min="0" inputmode="numeric" value="${r.minutes ?? ""}"></div></div>
      <label class="f" for="f-price">완성품 개당 값(공장 1회 손익의 기본값, 모르면 비움)</label><input id="f-price" type="number" min="0" inputmode="numeric" value="${r.price ?? ""}">
      <span class="f">재료(완성품 1개당)</span><div id="f-inputs">${(kept || rows.length ? rows : [["", 1]]).map(([m, k]) => inputRow(m, k)).join("")}</div>
      <button class="btn ghost" id="f-add" type="button">+ 재료 줄</button>
      <div class="row"><button class="btn ghost" id="f-cancel" type="button">취소</button><button class="btn accent" id="f-save" type="button">저장</button></div>${name ? `<button class="btn ghost del" id="f-del" type="button">이 레시피 지우기</button>` : ""}</section>`;
    $("#f-add").onclick = () => { $("#f-inputs").insertAdjacentHTML("beforeend", inputRow("", 1)); keep(); };
    $("#f-inputs").onclick = (e) => { if (e.target.dataset.rm != null) { e.target.closest(".row").remove(); keep(); } };
    $("#f-cancel").onclick = close;
    if (name) $("#f-del").onclick = async () => {
      if (!(await confirmBox("레시피 지우기", `'${name}' 레시피를 지울까요?`)) || !view.isConnected) return;
      const b = book(); delete b[name]; saveBook(b); close(); draw(); $("#r-new").focus();
    };
    $("#f-save").onclick = () => {
      const n = $("#f-name").value.trim();
      if (!n || n === "__proto__") return toast("완성품 이름을 넣어 주세요");
      const inputs = {}, b = book();
      if (n !== editing && Object.hasOwn(b, n)) return toast(`'${n}' 레시피가 이미 있습니다. 목록에서 '고치기'를 눌러 주세요`);
      for (const row of $("#f-inputs").querySelectorAll(".row")) {
        const m = $("input", row).value.trim().slice(0, 40), k = num($("input[type=number]", row).value);
        if (!m || m === "__proto__") continue;
        if (!(k > 0 && (m === "골드" || Number.isInteger(k)))) return toast(`'${m}' 개수는 1 이상의 정수로 넣어 주세요`);
        if (Object.hasOwn(inputs, m)) return toast(`'${m}' 재료가 두 줄입니다. 한 줄로 합쳐 주세요`);
        inputs[m] = k;
      }
      if (num($("#f-min").value) < 0 || num($("#f-price").value) < 0) return toast("시간과 값은 0 이상으로 넣어 주세요");
      if (editing && editing !== n) { delete b[editing]; if (favs.delete(editing)) { favs.add(n); save(); }
        const c = store.get("calc"), move = (k) => (c[`${k}:${editing}`] != null ? { [`${k}:${n}`]: c[`${k}:${editing}`] } : {});
        store.patch("calc", { ...move("mPrice"), ...move("mMin") }); // 공장에 넣어 둔 값도 새 이름으로
        const { targets, stock = {} } = store.get("craft"); // 제작 계획도. 옛 이름은 다른 레시피의 재료일 수 있어 보유량을 지우지 않고 베낀다
        if (targets) store.patch("craft", { targets: targets.map(([x, k]) => [x === editing ? n : x, k]), stock: stock[editing] != null ? { [n]: stock[editing], ...stock } : stock });
      }
      b[n] = { facility: $("#f-fac").value.trim(), minutes: num($("#f-min").value), price: num($("#f-price").value), inputs, mine: true };
      saveBook(b); close(); toast("저장했습니다"); draw();
    };
    if (!kept) $("#f-name").focus();
  };
  $("#r-form").oninput = keep;
  const inputRow = (m, k) => `<div class="row"><input aria-label="재료 이름" placeholder="재료 이름" value="${esc(m)}"><input type="number" min="0" inputmode="numeric" aria-label="개수" value="${k ?? ""}"><button class="btn ghost" type="button" data-rm aria-label="이 재료 줄 지우기">×</button></div>`;
  $("#r-q").oninput = (e) => { q = e.target.value.trim(); save(); draw(); };
  $("#r-fav").onclick = (e) => { onlyFav = !onlyFav; e.target.setAttribute("aria-pressed", onlyFav); save(); draw(); };
  $("#r-new").onclick = () => form(null);
  $("#r-list").onclick = (e) => {
    const { fav, edit } = e.target.dataset;
    if (fav) { favs.has(fav) ? favs.delete(fav) : favs.add(fav); save(); draw(); }
    if (edit) form(edit);
  };
  $("#r-export").onclick = async () => {
    const text = JSON.stringify(book(), null, 1);
    $("#r-json").value = text;
    try { await navigator.clipboard.writeText(text); toast("복사했습니다. 메신저에 붙여 넣어 나누세요"); } catch { toast("아래 칸의 글자를 길게 눌러 복사하세요"); }
  };
  $("#r-json").oninput = (e) => { shareText = e.target.value; };
  $("#r-import").onclick = async () => {
    let got;
    try { got = parseBook($("#r-json").value); } catch (err) { return toast(`가져오지 못했습니다: ${err.message}`); }
    const n = Object.keys(got).length;
    if (!(await confirmBox("레시피 가져오기", `${n}개를 가져옵니다. 같은 이름은 덮어씁니다.`, "가져오기", "accent"))) return;
    saveBook({ ...book(), ...got }); $("#r-json").value = shareText = ""; toast(`${n}개를 가져왔습니다`); draw();
  };
  onReset("recipes", () => { draft = null; recipesPage(view); }, "레시피 책", "내가 넣거나 고친 레시피와 즐겨찾기를 지우고 기본 레시피만 남길까요?");
  draw();
  if (draft && (!draft.editing || Object.hasOwn(book(), draft.editing))) form(draft.editing, draft);
}


// ---------- 제작 계획(공장 제조 계산기) ----------
function planPage(view) {
  const b = book();
  const names = Object.keys(b).sort((x, y) => x.localeCompare(y, "ko"));
  if (!names.length) {
    view.innerHTML = `<section class="card"><h3>제작 계획</h3><p>먼저 <a href="#craft?recipes">레시피 책</a>에 만들 것을 넣어 주세요.</p></section>` + resetBtn("제작 계획 초기화");
    onReset("craft", () => planPage(view), "제작 계획");
    return;
  }
  const st = store.get("craft");
  let targets = (st.targets ?? [[names[0], 10]]).filter(([n]) => Object.hasOwn(b, n));
  if (!targets.length) targets = [[names[0], 10]];
  const facilities = st.facilities ?? {}, stock = st.stock ?? {};
  let buy = new Set(st.buy ?? []);
  const save = () => store.patch("craft", { targets, facilities, stock, buy: [...buy] });
  view.innerHTML = `<div class="duo"><div><section class="card"><h3>만들 것</h3><div id="c-targets"></div><button class="btn ghost" id="c-add" type="button">+ 만들 것 추가</button> <button class="btn ghost" id="c-jump" type="button">구해야 할 재료 보기</button></section>
    <section class="card"><h3>공장 설정</h3><p class="muted notice">건물당 칸만 재료를 쓰고, 품앗이와 고양이로 늘어난 개수는 재료 없이 더 나옵니다. 고양이처럼 운에 달린 개수는 계획에 넣지 않습니다. ${ask("unverified", "craft", "재료가 드는 규칙과 고양이·캣타워 개수")}</p><div id="c-fac"></div></section>
    <section class="card"><h3>창고 보유량</h3><p class="muted notice">중간 재료를 사서 쓸 거면 '사서 씀'을 켜세요.</p><div id="c-stock"></div></section></div>
    <section class="card side" aria-live="polite"><h3>결과</h3><div id="c-out" tabindex="-1"></div></section></div>` + resetBtn("제작 계획 초기화");
  const drawTargets = () => {
    $("#c-targets").innerHTML = targets.map(([n, k], i) => `<div class="row target"><select data-ti="${i}" aria-label="만들 것">${names.map((x) => `<option ${x === n ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>
      <span class="pair"><input type="number" min="1" max="1000000" step="1" inputmode="numeric" data-tq="${i}" value="${k}" aria-label="만들 개수"><button class="btn ghost" type="button" data-trm="${i}" aria-label="이 줄 지우기">×</button></span></div>`).join("");
  };
  let lastKeys = "";
  const compute = () => {
    const goal = {};
    for (const [n, k] of targets) goal[n] = (goal[n] ?? 0) + (Number(k) || 0);
    // 필요한 시설 목록을 먼저 알아야 공장 설정 칸을 그린다(재료 트리 전체)
    const used = new Set(), seen = new Set();
    const walk = (n) => { if (seen.has(n) || !b[n] || buy.has(n)) return; seen.add(n); if (b[n].facility) used.add(b[n].facility); Object.keys(b[n].inputs ?? {}).forEach(walk); };
    Object.keys(goal).forEach(walk);
    for (const f of used) facilities[f] ??= { buildings: 1, slots: 5, helpers: "", cat: "none", tower: "none", extra: 0 };
    const facOpt = Object.fromEntries([...used].map((f) => [f, { ...facilities[f], helpers: String(facilities[f].helpers ?? "").split(/[,\s]+/).filter(Boolean).map(Number) }]));
    const eff = effectiveRecipes(Object.fromEntries([...seen].map((n) => [n, b[n]])), facOpt);
    const plan = expand(eff, goal, stock, [...buy]);
    // 창고 칸은 트리에 나오는 모든 품목으로 고정한다(보유량을 넣는 동안 칸이 사라져 포커스를 잃지 않게)
    const items = new Set(Object.keys(goal));
    for (const n of seen) Object.keys(b[n].inputs ?? {}).forEach((m) => items.add(m));
    buy.forEach((n) => items.add(n));
    const keys = [...used].join("|") + "#" + [...items].join("|") + "#" + Object.keys(goal).join("|");
    if (keys !== lastKeys) {
      lastKeys = keys;
      const f = document.activeElement, attr = f && ["data-stock", "data-buy", "data-fk"].find((a) => f.hasAttribute?.(a));
      const sel = attr && `[${attr}="${CSS.escape(f.getAttribute(attr))}"]` + (attr === "data-fk" ? "" : "");
      const fac = attr === "data-fk" ? f.closest("[data-fac]")?.dataset.fac : null;
      drawFac(used); drawStock([...items], goal);
      (fac ? $(`[data-fac="${CSS.escape(fac)}"] ${sel}`) : sel && $(sel))?.focus();
    }
    drawOut(plan, eff, facOpt, goal, seen);
    save();
  };
  const drawFac = (used) => {
    $("#c-fac").innerHTML = [...used].map((f) => { const v = facilities[f]; return `<fieldset class="card" data-fac="${esc(f)}"><legend>${esc(f)}</legend>
      <div class="row"><div><label class="f">건물 수<input type="number" min="1" step="1" inputmode="numeric" data-fk="buildings" value="${v.buildings}"></label></div>
      <div><label class="f">건물당 칸(5~10)<input type="number" min="5" max="10" step="1" inputmode="numeric" data-fk="slots" value="${v.slots}"></label></div></div>
      <label class="f">품앗이 받은 이웃 기술(쉼표로, 예: 450, 320)<input inputmode="numeric" data-fk="helpers" value="${esc(v.helpers)}" placeholder="비우면 품앗이 없음"></label>
      <div class="row wrap"><div><label class="f">고양이<select data-fk="cat">${[["none","없음"],["siamese","샴(1~7)"],["russian","러시안 블루(1~7)"],["persian","페르시안(3~10)"]].map(([k, t]) => `<option value="${k}" ${v.cat === k ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>
      <div><label class="f">캣타워<select data-fk="tower">${[["none","없음"],["tower","캣타워(+1~2)"],["luxury","럭셔리(+1~3)"]].map(([k, t]) => `<option value="${k}" ${v.tower === k ? "selected" : ""}>${t}</option>`).join("")}</select></label></div></div>
      <label class="f">한 번에 직접 더할 개수(의상 옵션 등)<input type="number" min="0" step="1" inputmode="numeric" data-fk="extra" value="${v.extra ?? 0}" placeholder="0"></label>
      <p class="muted" data-runinfo></p></fieldset>`; }).join("") || `<p class="muted">필요한 시설이 없습니다(모두 사서 씀).</p>`;
  };
  const drawStock = (list, goal) => {
    $("#c-stock").innerHTML = list.sort((x, y) => (x === "골드") - (y === "골드") || x.localeCompare(y, "ko")).map((n) => `<div class="row stock"><label class="f">${n === "골드" ? "골드(제조비)" : esc(n)}<input type="number" min="0" inputmode="numeric" data-stock="${esc(n)}" value="${stock[n] ?? ""}" placeholder="0"></label>
      ${b[n] && (!(n in goal) || buy.has(n)) ? `<label class="check"><input type="checkbox" data-buy="${esc(n)}" ${buy.has(n) ? "checked" : ""}> 사서 씀</label>` : ""}</div>`).join("");
  };
  const drawOut = (plan, eff, facOpt, goal, crafted) => {
    $("#c-fac").querySelectorAll("fieldset[data-fac]").forEach((fs) => {
      const r = perRun(facOpt[fs.dataset.fac]);
      $("[data-runinfo]", fs).textContent = `건물 1채가 한 번에 확실히 ${r.sure}개(재료 ${r.paid}칸분${r.pumasi ? `, 품앗이 +${r.pumasi}` : ""})${r.max > r.sure ? `, 고양이 운에 따라 ${r.min}~${r.max}개(평균 ${r.avg}개)` : ""}.`;
    });
    const odd = [...view.querySelectorAll("[data-fk=helpers]")].some((el) => /[^\d,\s]/.test(el.value));
    const bad = badNum(view) || (odd && "품앗이 이웃 기술은 숫자를 쉼표로 나눠 넣어 주세요. 예: 450, 320");
    if (bad) { $("#c-out").innerHTML = `<p class="short">${esc(bad)}</p>`; return; }
    if (plan.cycle) { $("#c-out").innerHTML = `<p class="short">레시피가 돌고 돕니다: ${plan.cycle.map(esc).join(" → ")}. 한 품목을 '사서 씀'으로 바꾸거나 레시피를 고치세요.</p>`; return; }
    const noTime = Object.keys(plan.runs).filter((n) => !(eff[n]?.minutes > 0));
    const lack = Object.entries(facOpt).map(([f, o]) => {
      const runs = Object.entries(plan.runs).reduce((s, [n, k]) => s + (eff[n]?.facility === f ? k : 0), 0), need = pumasiLack(o, runs);
      return need ? `${esc(f)} ${fmt(runs)}번에 ${need.hand}손(기술 ${(need.hand - 1) * 100 + 1} 이상) 이웃 ${fmt(need.people)}명` : "";
    }).filter(Boolean);
    const start = new Date();
    const sch = schedule(eff, plan.runs, machinesOf(facOpt), start);
    const tree = (n, depth = 0) => {
      const need = plan.need[n] ?? 0, from = plan.fromStock[n] ?? 0, get = plan.toGet[n] ?? 0, runs = plan.runs[n];
      const kids = crafted.has(n) && !buy.has(n) && b[n] ? Object.keys(b[n].inputs ?? {}).filter((m) => m !== "골드") : []; // 골드(제조비)는 노드마다 합계가 반복되니 트리에서 뺀다
      const line = `<b>${esc(n)}</b> ${fmt(need)}개${from ? ` · 창고 ${fmt(from)}` : ""}${runs ? ` · ${fmt(runs)}번 돌림` : ""}${get ? ` · <span class="short">구할 것 ${fmt(get)}</span>` : need && !runs ? ` · <span class="ok">충분</span>` : ""}`;
      return kids.length && depth < 12 ? `<li><details ${depth < 2 ? "open" : ""}><summary>${line}</summary><ul>${kids.map((k) => tree(k, depth + 1)).join("")}</ul></details></li>` : `<li>${line}</li>`;
    };
    const toGet = Object.entries(plan.toGet);
    $("#c-out").innerHTML = `<div class="stat-grid">
        <div class="stat"><span>모두 끝나는 시각</span><b>${noTime.length ? "시간 비어 있음" : `<span data-ms="${sch.end - start}"></span>`}</b></div>
        <div class="stat"><span>걸리는 시간</span><b>${noTime.length ? "—" : dur(sch.minutes)}</b></div>
        <div class="stat"><span>공장 가동</span><b>${fmt(Object.values(plan.runs).reduce((a, k) => a + k, 0))}번</b></div>
        <div class="stat"><span>구해야 할 재료</span><b>${toGet.length}종</b></div></div>
      ${noTime.length ? `<p class="short">제조 시간이 비어 있는 레시피: ${noTime.map(esc).join(", ")}. <a href="#craft?recipes">레시피 책</a>에서 넣으세요.</p>` : ""}
      ${lack.length ? `<p class="short">품앗이 이웃이 모자랄 수 있습니다. 한 사람은 기계 돌리기를 5번까지만 돕습니다. ${lack.join(", ")}이면 이 결과대로 만들 수 있습니다.</p>` : ""}
      <h3 id="c-need" tabindex="-1">구해야 할 재료</h3>${toGet.length ? `<ul class="shortage">${toGet.map(([m, k]) => `<li><span class="short">${m === "골드" ? `골드(제조비 합계) ${fmt(k)} G` : `${esc(m)} ${fmt(k)}`}</span></li>`).join("")}</ul>` : `<p class="ok">창고에 다 있습니다.</p>`}
      <h3>재료 트리</h3><ul class="tree">${Object.keys(goal).map((n) => tree(n)).join("")}</ul>
      <h3>공장 시간표</h3><ul class="plan">${Object.entries(sch.items).map(([n, t]) => `<li><b>${esc(n)}</b> ${esc(eff[n].facility)} · ${fmt(plan.runs[n])}번 · ${t.minutes ? `<span data-ms="${t.start - start}"></span> → <span data-ms="${t.end - start}"></span>` : "시간 비어 있음"}</li>`).join("")}</ul>
      ${Object.keys(plan.leftover).length ? `<p class="muted">남는 것: ${Object.entries(plan.leftover).map(([n, k]) => `${esc(n)} ${fmt(k)}`).join(", ")}</p>` : ""}
      <div id="c-done"></div>
      <p class="muted notice">같은 시설에서 다른 품목을 기다리는 시간은 빠져 있습니다.</p>
      <a class="pane-link" id="c-tomake" href="#calc?make">${esc(Object.keys(goal)[0] ?? "")} 공장 1회 손익 보기</a>`;
    $("#c-tomake").onclick = () => store.patch("calc", { mItem: Object.keys(goal)[0] });
    const made = Object.keys(goal), ready = !noTime.length && sch.minutes;
    doneAlarm($("#c-done"), "c-alarm", () => ready && { minutes: (sch.end - start) / 6e4, name: `${made[0]}${made.length > 1 ? ` 외 ${made.length - 1}개` : ""} 제작`, old: `${made.join("·")} 제작 끝` });
  };
  drawTargets();
  $("#c-jump").onclick = () => { const el = $("#c-need") ?? $("#c-out"); el.scrollIntoView(); el.focus({ preventScroll: true }); };
  $("#c-add").onclick = () => { targets.push([names[0], 1]); drawTargets(); compute(); };
  $("#c-targets").oninput = (e) => { // change까지 받으면 포커스가 빠질 때 다시 그려져 알림 버튼의 첫 클릭을 놓친다
    const { ti, tq } = e.target.dataset;
    if (ti != null) targets[ti][0] = e.target.value;
    if (tq != null) targets[tq][1] = Math.max(0, Number(e.target.value) || 0);
    compute();
  };
  $("#c-targets").onclick = (e) => { const i = e.target.dataset.trm; if (i == null) return; targets.splice(i, 1); if (!targets.length) targets.push([names[0], 1]); drawTargets(); compute(); };
  $("#c-fac").oninput = (e) => { const fs = e.target.closest("[data-fac]"), k = e.target.dataset.fk; if (!fs || !k) return; facilities[fs.dataset.fac][k] = e.target.value; compute(); };
  $("#c-stock").oninput = (e) => {
    const s = e.target.dataset.stock, bb = e.target.dataset.buy;
    if (s != null) { const v = num(e.target.value); v == null || v <= 0 ? delete stock[s] : (stock[s] = v); }
    if (bb != null) { e.target.checked ? buy.add(bb) : buy.delete(bb); lastKeys = ""; }
    compute();
  };
  onReset("craft", () => planPage(view), "제작 계획");
  compute();
}

// ---------- 알림 ----------
async function toCalendar(name, text) {
  const how = await handFile(new File([text], `설화봇-${name.replace(/[^\p{L}\p{N}]+/gu, "-")}.ics`, { type: "text/calendar" }), isIOS() && isInstalled());
  toast({ shared: "달력 파일을 넘겼습니다. 달력에 들어갔는지 확인하세요", cancelled: "달력에 넣기를 취소했습니다", inapp: IN_APP_FILE, saved: "달력 파일을 만들었습니다. 내려받은 파일을 열어 달력에 넣으세요" }[how]);
}

const PUSH_KINDS = { event: ["이벤트 마감", "마감 전날 저녁 7시쯤"], notice: ["새 공지", "하루 한 번까지"], update: ["앱 업데이트", "하루 한 번까지"] };
// 묻는 창이 뜨지 않을 때 풀 곳
// 삼성 인터넷 31 신고: 옛 콜백으로만 답하거나, 창도 답도 없는 일이 있다(삼성의 공식 답은 아님). 콜백도 받게 한 v37부터 주인 휴대폰의 삼성 인터넷에서 켜진다. 설치한 아이콘은 확인하지 못했다
// https://github.com/wk501875/young_adult/pull/30 https://github.com/leotalero2018/moneyKids/pull/63 https://github.com/SamsungInternet/support/issues/123
const isSamsung = () => /SamsungBrowser/.test(navigator.userAgent);
const permHow = () => isSamsung() ? "크롬으로 열어 켜 주세요." : (isIOS() ? "아이폰 설정 → 알림 → 설화봇에서 '알림 허용'을 켜고"
  : /Android/.test(navigator.userAgent) ? "휴대폰 설정 → 앱(애플리케이션)에서 지금 쓰는 브라우저의 알림을 켜고, 홈 화면에 설치했으면 설화봇의 알림도 켜세요. 그다음 브라우저의 사이트 설정 → 알림에서 이 사이트를 허용하고"
  : "주소창 왼쪽 단추의 사이트 설정에서 알림을 허용하고") + " 설화봇을 다시 여세요.";
// 휴대폰이 창을 띄우지 않고 답도 주지 않을 수 있어, 묻는 동안 할 일을 먼저 보여 준다
function askNotify(out) {
  if (out.textContent) toast("다시 묻고 있습니다. 창이 안 뜨면 화면의 안내대로 해 주세요"); // 또 눌렀을 때도 반응이 보이게
  const say = "알림을 묻는 창이 뜨면 '허용'을 눌러 주세요.", how = " 창이 안 뜨면 이렇게 하세요.\n" + permHow(), wait = isSamsung() && !noAnswer;
  if (Notification.permission === "default") out.textContent = say + (wait && !isInstalled() ? "" : how);
  const tapped = { true: "누름 인정", false: "누름 인정 안 됨" }[navigator.userActivation?.isActive] ?? "누름 모름";
  askStep = `허용 요청 중, ${tapped}`;
  // Promise, 옛 콜백, 권한 값 가운데 먼저 온 답을 쓴다
  return new Promise((ok, no) => {
    clearInterval(out.look); // 다시 눌렀으면 앞의 것은 그만 본다
    const look = out.look = setInterval(() => Notification.permission !== "default" && done(Notification.permission), 500);
    const late = isSamsung() && setTimeout(() => { noAnswer = true; askStep = `허용 요청에 8초 답 없음, ${tapped}`; out.textContent = say + how; drawChrome(); }, 8000);
    let over = false;
    const stop = () => { over = true; clearInterval(look); clearTimeout(late); }, done = (p) => { if (over) return; stop(); askStep = `허용 요청 답 ${p}, ${tapped}`; if (p !== "granted") noAnswer = isSamsung(); ok(p); };
    const fail = (e) => { if (over) return; stop(); askStep = `허용 요청 오류 ${e?.name ?? ""}, ${tapped}`; noAnswer = isSamsung(); no(e); };
    try { Notification.requestPermission(done)?.then(done, fail); } catch (e) { fail(e); }
  });
}
// 삼성 인터넷의 크롬 안내: 설치한 아이콘은 처음부터, 일반 탭은 켜 보다 안 됐을 때만
let noAnswer = false, askStep = "누르기 전";
// 원인을 가를 글자. 개인정보와 알림 주소는 넣지 않는다
const askInfo = () => `확인용: 권한 ${window.Notification?.permission ?? "없음"} · ${isInstalled() ? "설치 아이콘" : "일반 탭"} · 삼성 인터넷 ${/SamsungBrowser\/([\d.]+)/.exec(navigator.userAgent)?.[1] ?? "?"} · ${askStep}`;
function drawChrome() {
  const box = $("#chrome-box"), perm = window.Notification?.permission, app = inApp() && !isIOS();
  if (!box) return;
  box.innerHTML = app || isSamsung() && (noAnswer || perm === "denied" || (isInstalled() && perm !== "granted")) ? `${app ? "" : `<p class="notice perm-help">${isInstalled() ? "홈 화면 아이콘에서는 알림이 안 켜질 수 있습니다. 크롬으로 열어 켜 주세요." : "여기서 안 켜지면 크롬으로 열어 다시 켜 보세요."}</p>`}<a class="btn" id="to-chrome" href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end">크롬으로 열기</a><p class="muted">주소: ${location.host}${location.pathname}\n안 열리면 크롬 주소창에 직접 입력하세요. 설화봇에 적어 둔 내용은 크롬으로 옮겨지지 않습니다.</p>${!app && (noAnswer || perm === "denied") ? `<p class="muted" id="ask-info">${askInfo()}</p>` : ""}` : "";
}
const askAgain = () => (Notification.permission === "default" ? "아직 허용되지 않았습니다. 다시 눌러 '허용'을 골라 주세요. 창이 안 뜨면 이렇게 하세요.\n" + permHow() : "");
// 푸시 알림을 켤 수 없는 까닭. 켤 수 있으면 빈 글
const pushWhy = () => (inApp() ? `카페나 카카오톡 같은 앱 안에서 연 화면이라 알림을 켤 수 없습니다. ${isIOS() ? `이 화면의 메뉴나 공유 버튼에서 Safari로 열어 주세요. 안 보이면 Safari 주소창에 아래 주소를 입력하세요.\n주소: ${location.host}${location.pathname}\nSafari에서 공유 버튼(네모에 위쪽 화살표) → '홈 화면에 추가'를 누른 뒤, 새로 생긴 설화봇 아이콘으로 열어 켜세요(iOS 16.4 이상).` : "크롬이나 삼성 인터넷으로 열어 켜 주세요."}`
  : isIOS() && !isInstalled() ? "지금 이 화면에서는 켤 수 없습니다. 아이폰·아이패드는 Safari로 열어 공유 버튼(네모에 위쪽 화살표) → '홈 화면에 추가'를 누른 뒤, 새로 생긴 설화봇 아이콘으로 열어 켜세요(iOS 16.4 이상)."
  : !push.ready() ? "푸시 알림은 아직 준비하고 있습니다."
  : !push.supported() ? "이 브라우저는 푸시 알림을 받지 못합니다. 안드로이드는 크롬이나 삼성 인터넷으로 열어 주세요."
  : Notification.permission === "denied" ? "알림이 막혀 있습니다. 그래서 허용을 묻는 창이 뜨지 않습니다.\n" + permHow() : "");
// 켜기 단추 바로 위에 두는 저장 안내. 접혀 있어도 무엇을 어디에 적는지는 보인다. mine: 이 기기에만 두는 것
const keeps = (what, mine, more = "") => `<details class="muted keeps"><summary>켜면 알림 주소와 키, ${what} 운영자의 구글 저장 칸에 적습니다. <u>자세히</u></summary><p>주소와 키는 이 기기로 알림을 보내는 데만 씁니다. 한 번 울리는 알람은 보내거나 끄면 지우고, 반복하는 알람은 끄면 지웁니다. 켠 것이 하나도 없으면 주소와 키도 지웁니다. ${mine} 이 기기에만 둡니다.${more}</p></details>`;
const NO_SEND = " 달력에 넣으면 운영자에게 아무것도 보내지 않습니다.";
let pushBusy = false, pushTap = 0, pushNow;
function pushPanel(el, kinds, changed) {
  const why = pushWhy(), on = push.shown();
  pushNow = [el, kinds, changed];
  el.innerHTML = `<h3>새 소식 알림</h3><p class="muted">설화봇을 닫아 두어도 새 소식을 알려 줍니다. 가끔 늦거나 오지 않을 수 있으니 중요한 마감은 달력에도 넣으세요.</p>${push.prep() ? `<p class="notice" id="push-prep"><b>아직 준비 중이라 지금은 켜도 알림이 오지 않습니다. 시작하면 업데이트 내역에 적겠습니다.</b></p>` : ""}`
    + (why ? `<p class="notice perm-help">${why}</p><div id="chrome-box"></div>` : `<div id="chrome-box"></div>` + kinds.map((k) => `<label class="check"><input type="checkbox" data-push="${k}"${on.includes(k) ? " checked" : ""}> <span>${PUSH_KINDS[k][0]} <span class="muted">${PUSH_KINDS[k][1]}</span></span></label>`).join("")
      + `<p class="muted perm-help" role="status">${on.length && push.saved().broken ? "알림 연결을 확인하지 못했습니다. 인터넷을 확인하고 설화봇을 다시 여세요." : ""}</p>${keeps("고른 종류를", "알람 이름은")}${push.prep() && on.length ? `<p class="muted">시험용 기기 번호 <b id="push-code"></b></p>` : ""}`);
  drawChrome();
  const num = $("#push-code", el);
  if (num) push.code().then((c) => { num.textContent = c; });
  el.onchange = async (e) => {
    const kind = e.target.dataset.push, on = e.target.checked;
    if (pushBusy) { e.target.checked = !on; return pushWait(); }
    if (on && Notification.permission !== "granted") e.target.checked = false;
    const got = await pushDo(() => push.change(kind, on), on, $("[role=status]", el), `${PUSH_KINDS[kind][0]} 알림을`);
    if (!got) return;
    if (!el.isConnected) return pushNow[0].isConnected && pushPanel(...pushNow); // 그사이 새로 그린 화면에도 켠 것이 보이게
    pushPanel(el, kinds, changed); const st = $("[role=status]", el); if (st && !st.textContent) st.textContent = got.help; $(`[data-push="${kind}"]`, el)?.focus(); changed?.();
  };
}
// 새로 켜는 사람이 몰려 막혔을 때의 까닭
const MOVED = "다른 창에서 알람이 바뀌었습니다. 켜 둔 알람을 확인하고 다시 눌러 주세요";
const MANY = "지금 알림을 켜는 분이 많아 잠시 막았습니다.", REST = "공략과 계산은 그대로 쓸 수 있습니다.";
const pushWait = () => toast("앞에 누른 것을 처리하고 있습니다. 잠시 기다려 주세요");
// 허락을 묻고 명단을 바꾼다. 푸시 종류와 내 알람이 같이 쓴다. 답: { r, help }, 다시 눌러 밀려났으면 null
async function pushDo(run, on, out, what) {
  let r, msg, help = ""; const tap = ++pushTap;
  try {
    // 아이폰은 누른 바로 그때만 허락을 물을 수 있어 다른 일보다 먼저 묻는다. 답이 없어도 다시 누를 수 있게 아직 잠그지 않는다
    if (on && Notification.permission !== "granted") push.forget();
    const perm = !on || await askNotify(out);
    if (tap !== pushTap) return null; // 답을 기다리다 다시 눌렀으면 마지막 것만 처리한다
    if (on && perm !== "granted") { msg = "알림을 허용해야 켤 수 있습니다"; help = askAgain(); }
    else {
      pushBusy = true;
      out.textContent = on ? "켜는 중입니다" : "끄는 중입니다";
      r = await run();
      if (r === "ok" && on) startAlarms();
      noAnswer = r === "fail" && on && isSamsung(); askStep = push.at; // 허용한 뒤 등록이 멈추는 일도 있다
      msg = { ok: `${what} ${on ? "켰습니다" : "껐습니다"}`, hour: `${MANY} 1시간쯤 뒤에 다시 눌러 주세요. ${REST}`, full: `${MANY} 1시간쯤 뒤에 다시 눌러 주세요. 그래도 안 되면 내일 다시 눌러 주세요. ${REST}`, day: `오늘 새로 켤 수 있는 인원이 찼습니다. 내일 다시 눌러 주세요. ${REST}`,
        all: `알림을 받을 수 있는 자리가 모두 찼습니다. ${REST}`, busy: "지금 누르는 사람이 많습니다. 1분쯤 뒤에 다시 눌러 주세요", moved: MOVED, fail: `${on ? "켜지" : "끄지"} 못했습니다. 인터넷을 확인하고 다시 눌러 주세요` }[r];
      if (r !== "ok") help = msg;
    }
  } catch { if (tap !== pushTap) return null; if (pushBusy) { noAnswer = on && isSamsung(); askStep = push.at; } msg = help = "바꾸지 못했습니다. 잠시 뒤 다시 눌러 주세요"; }
  pushBusy = false; out.textContent = help; toast(msg);
  return { r, help };
}

let alarmTick, doneTick;
// 탐작과 제작이 끝나는 때를 한 번짜리 내 알람으로 켠다. get: 지금 시작하면 걸릴 분과 이름. 켤 것이 없으면 null
function doneAlarm(box, id, get) {
  box.innerHTML = `<p class="muted perm-help"></p>${keeps("알람 번호와 반복, 울릴 때를", "알람 이름은", NO_SEND)}<button class="btn accent" id="${id}" type="button">끝나면 푸시 알람 받기</button><p class="muted perm-help" role="status"></p><div class="done-more"></div>`;
  const [note, keep, btn, out, more] = box.children;
  const plan = () => { const x = get(), end = Date.now() + x?.minutes * 6e4; return x && { ...x, end, next: al.after(end) }; };
  const draw = () => {
    const x = plan(), mine = push.alarms();
    document.querySelectorAll("#view [data-ms]").forEach((e) => { e.textContent = hm(new Date(Date.now() + Number(e.dataset.ms))); }); // 화면을 켜 두어도 '지금 시작하면'이 맞게
    const no = !x ? "" : pushWhy() ? "여기서는 푸시 알람을 켤 수 없습니다. 까닭과 켜는 방법을 확인해 주세요."
      : x.next > al.slot() + al.FAR ? "8일 안에 끝나는 것만 알람을 켤 수 있습니다. 달력에 넣어 주세요."
      : !al.free(mine) ? "켤 수 있는 알람 6개가 모두 찼습니다. 켜 둔 알람에서 하나를 끄고 다시 눌러 주세요." : "";
    btn.disabled = !x || !!no; btn.hidden = keep.hidden = !!no;
    note.textContent = !x ? "" : no || `지금 시작하면 알람은 ${hm(al.time(x.next))}입니다. ${x.minutes < 10 ? "곧 끝나는 일이라 끝난 뒤 10분쯤 늦게 올 수 있습니다." : "5분마다 보내서 끝난 뒤 가까운 시각에 맞췄고, 몇 분 늦게 올 수 있습니다."}`;
    const html = (no ? `<button class="btn ghost" type="button">달력에 넣기</button>` : "") + (no || mine.some((a) => a.timer && al.upcoming(a)) ? `<a class="pane-link" href="#alarms">${no && pushWhy() ? "켜는 방법 보기" : "켜 둔 알람 보기"}</a>` : "");
    if (more.dataset.html !== html) { more.dataset.html = html; more.innerHTML = html; }
  };
  more.onclick = (e) => { const x = e.target.matches("button") && plan(); if (x) toCalendar(x.name, alarmIcs({ id: crypto.randomUUID(), repeat: "once", label: `${x.name} 끝` }, new Date(x.end))); };
  btn.onclick = async () => {
    if (pushBusy) return pushWait();
    const x = plan(), mine = push.alarms(), n = al.free(mine), was = push.mark(n);
    if (!x || !n) return draw();
    if (mine.some((a) => a.name === x.name && a.next === x.next)) return toast("이미 켜 둔 알람입니다");
    const next = () => Math.max(x.next, al.after(Date.now())); // 허락을 묻는 사이 지나갔으면 바로 다음 칸
    let at;
    const got = await pushDo(() => push.setAlarm(n, { id: n, name: x.name, every: 0, next: at = next(), timer: true }, was), true, out, `'${x.name}' 알람을`);
    if (got?.r === "ok") {
      out.textContent = `${hm(al.time(at))} 알람을 켰습니다. 설화봇을 닫아 두어도 옵니다.`;
      // 예전 판에서 켠 같은 타이머가 함께 울리지 않게 꺼 둔다(지우지는 않는다)
      const old = rem.load(), same = (r) => r.on && r.repeat === "once" && r.label === (x.old ?? x.name) && Math.abs(Date.parse(r.at) - x.end) < 6e5;
      if (old.some(same)) { const list = old.map((r) => (same(r) ? { ...r, on: false } : r)); rem.save(list); rem.schedule(list, fire); }
    }
    draw();
  };
  clearInterval(doneTick);
  doneTick = setInterval(() => (box.isConnected ? draw() : clearInterval(doneTick)), 15000);
  draw();
  return draw;
}

// 심는 시각의 '심을 때 알람'. 누른 사람만, 한 번에 하나. clock: 시각을 '오후 3:20쯤'으로. 답은 화면을 새로 그리는 함수: { crop, place, start, now }나 null(날짜를 아직 안 맞춤)
function plantAlarm(box, clock) {
  const [note, keep, btn, off, out, more] = box.children, put = (el, t) => { if (el.innerHTML !== t) el.innerHTML = t; };
  let x = null;
  const log = () => { let l; try { l = JSON.parse(localStorage.getItem(al.PLANT_KEY)); } catch { /* 처음처럼 */ } return al.plantLog(Array.isArray(l) ? l : [], push.alarms()); };
  const mine = () => push.alarms().find((a) => a.plant && al.upcoming(a));
  const plan = (y = x) => y && !y.now && al.plantAt(y.start, $("#pw-quiet").checked ? [Number($("#pw-q1").value), Number($("#pw-q2").value)] : null);
  const full = (p) => p && al.sameDay(log(), p.next) >= al.PLANT_MAX;
  const draw = (to = x) => {
    x = to;
    const p = plan(), on = mine();
    put(box.closest(".step").querySelector(".st-sum"), on ? "켜짐" : "꺼짐");
    const no = pushWhy() ? "여기서는 푸시 알람을 켤 수 없습니다. 까닭과 켜는 방법을 확인해 주세요." : full(p) ? `심을 때 알람은 하루 ${al.PLANT_MAX}번까지라 그날은 더 켤 수 없습니다. 대신 휴대폰 달력에 넣을 수 있습니다.`
      : !al.free(push.alarms()) ? "켤 수 있는 알람 6개가 모두 찼습니다. 켜 둔 알람에서 하나를 끄고 다시 눌러 주세요." : "";
    $("#pw-night").hidden = !$("#pw-quiet").checked;
    btn.hidden = keep.hidden = !p || !!on || !!no; off.hidden = !on;
    put(note, on ? `'${esc(on.name)}' 알람이 켜져 있습니다. ${clock(al.time(on.next))} 한 번 울립니다.${p && x.crop === on.name.replace(/ 심기$/, "") && Math.abs(p.next - on.next) > 2 ? " 지금 셈한 때와 다릅니다. 끄고 다시 켜면 맞춰집니다." : " 다른 작물로 바꾸려면 먼저 끄세요."}`
      : !x ? "위에서 게임 속 달을 고르면 켤 수 있습니다." : x.now ? "지금 심을 수 있어 알람이 필요 없습니다." : !p ? "밤으로 고른 시간이 너무 길어 울릴 때가 없습니다. 시간을 줄여 주세요."
      : no || `${x.place}에 심을 수 있게 되면 ${clock(al.time(p.next))} 한 번 알립니다.${p.skipped ? ` 가장 가까운 때(${clock(x.start)})는 밤이라 그다음에 오는 때로 골랐습니다.` : ""} 알람은 5분 단위이고, 몇 분 늦게 올 수 있습니다.`);
    put(more, (p ? `<button class="btn ghost" type="button">${on ? `${esc(x.crop)} 심기를 ` : ""}휴대폰 달력에 넣기</button>` : "") + (on || no && p ? `<a class="pane-link" href="#alarms">${pushWhy() ? "켜는 방법 보기" : "켜 둔 알람 보기"}</a>` : ""));
  };
  more.onclick = (e) => { const p = e.target.matches("button") && plan(); if (p) toCalendar(`${x.crop} 심기`, alarmIcs({ id: crypto.randomUUID(), repeat: "once", label: `${x.crop} 심기(${x.place})` }, new Date(p.t))); };
  btn.onclick = async () => {
    if (pushBusy) return pushWait();
    const y = x, n = al.free(push.alarms()), was = push.mark(n);
    if (!plan() || !n || mine()) return draw();
    let at;
    const run = () => { const p = plan(y); if (!p || full(p) || mine()) return "moved"; at = p.next; return push.setAlarm(n, { id: n, name: `${y.crop} 심기`, every: 0, next: at, timer: true, plant: y.place }, was); }; // 허락을 묻는 사이 시간이 갔을 수 있어 밤과 횟수를 여기서 다시 본다
    const got = await pushDo(run, true, out, `'${y.crop} 심기' 알람을`);
    if (got?.r === "ok") try { localStorage.setItem(al.PLANT_KEY, JSON.stringify([...log(), at])); } catch { /* 횟수를 못 적어도 알람은 켜졌다 */ }
    if (box.isConnected) { draw(); if (got?.r === "ok") off.focus(); }
  };
  off.onclick = async () => {
    if (pushBusy) return pushWait();
    const on = mine(); if (!on) return draw();
    const got = await pushDo(() => push.setAlarm(on.id, null, push.mark(on.id)), false, out, `'${esc(on.name)}' 알람을`);
    if (box.isConnected) { draw(); if (got?.r === "ok" && !btn.hidden) btn.focus(); }
  };
  return draw;
}

let onS2;
// 작물표의 '지금 심었어요': 다 자랄 때 한 번 울리는 내 알람을 켜고, 고치고, 끈다. id는 고칠 알람 번호. 서버에는 번호와 울릴 때만 간다
function growBox(name, id, key) {
  const c = G.crops.find((x) => x.name === name);
  if (!c) return toast("작물표에 없는 작물입니다. 알람을 끄고 다시 켜 주세요");
  const kinds = [[c.by === "배양" ? "배양" : "씨앗", c.seedMin], ["모종", c.seedlingMin]].filter(([, t]) => t);
  const live = () => push.alarms().filter((a) => a.grow?.crop === name && al.upcoming(a)).sort((a, b) => a.next - b.next);
  let edit = null, was, start = null, seen = {}; // start: 심은 때. null이면 누르는 그때(방금)
  const d = document.createElement("dialog");
  d.className = "report"; d.setAttribute("aria-labelledby", "w-title");
  d.innerHTML = `<h2 id="w-title">${esc(name)} 수확 알림</h2><div id="w-on"></div>
    <label class="f">심은 것<select id="w-kind">${kinds.map(([k, t]) => `<option value="${k}">${k} (${dur(t)})</option>`).join("")}</select></label>
    <label class="f">몇 분 전에 심었나요? 방금이면 0<input id="w-ago" type="number" inputmode="numeric" min="0" max="11520" step="1" value="0"></label>
    <label class="f" for="w-min">다 자라는 데 걸리는 시간(분)</label><input id="w-min" type="number" inputmode="numeric" min="1" max="11520" step="1" aria-describedby="w-tip">
    <p class="muted notice" id="w-tip">위키에서 옮긴 시간입니다. 게임과 다르거나, 시간을 줄여 주는 조경을 썼으면 고치세요. ${ask("wiki", `crops:${name}:재배 시간`, `${name} 재배 시간`)}</p>
    <p class="perm-help" id="w-when"></p><p class="muted notice">알림은 5분마다(6:00, 6:05처럼) 보내서, 다 자란 뒤 가까운 시각에 맞춥니다. 보통 10분 안쪽으로 늦고, 드물게 오지 않을 수 있습니다.</p>
    ${keeps("알람 번호와 반복, 울릴 때를", "작물 이름과 심은 때는", NO_SEND)}<p class="perm-help" id="w-msg" role="status"></p>
    <button class="btn accent" id="w-go" type="button"></button><button class="btn ghost" id="w-cal" type="button">휴대폰 달력에 넣기</button><a class="pane-link" id="w-how" href="#alarms">켜는 방법 보기</a>
    <button class="btn ghost" id="w-close" type="button">닫기</button>`;
  document.body.append(d);
  const [on, kind, ago, min, whenBox, out, go, cal, how] = ["on", "kind", "ago", "min", "when", "msg", "go", "cal", "how"].map((x) => $(`#w-${x}`, d));
  const num = (el) => (/^\d+$/.test(el.value) ? Number(el.value) : NaN);
  const plan = () => { const now = Date.now(), from = start ?? now; return { ...al.growPlan(num(min), from, now), from, min: num(min) }; };
  const standard = () => { min.value = kinds.find(([k]) => k === kind.value)[1]; };
  const draw = () => {
    const p = plan(), list = live(), no = p.why ? { bad: "분은 숫자로 넣어 주세요. 심은 때는 0부터, 걸리는 시간은 1부터입니다.", done: "벌써 다 자랐을 때입니다. 심은 때나 걸리는 시간을 확인해 주세요.", far: "8일 안에 다 자라는 것만 켤 수 있습니다." }[p.why]
      : pushWhy() ? "여기서는 푸시 알림을 켤 수 없습니다. 달력에 넣거나, 켜는 방법을 확인해 주세요."
      : !edit && !al.free(push.alarms()) ? "켤 수 있는 알람 6개가 모두 찼습니다. '알림'에서 하나를 끄거나 달력에 넣어 주세요." : "";
    seen = Object.fromEntries(list.map((a) => [a.id, push.mark(a.id)]));
    const html = list.map((a) => `<div class="alarm row-box"><div><b>${a.grow.kind}</b><br><span class="muted">${hm(al.time(a.next))}에 알림</span></div><button class="btn ghost" type="button" data-w-fix="${a.id}" aria-label="${hm(al.time(a.next))} 알림 고치기">고치기</button><button class="btn ghost del" type="button" data-w-off="${a.id}" aria-label="${hm(al.time(a.next))} 알림 끄기">끄기</button></div>`).join("");
    if (on.dataset.html !== html) { on.dataset.html = html; on.innerHTML = html; } // 읽고 있는 단추를 까닭 없이 다시 만들지 않는다
    const text = (p.why ? "" : `다 자라는 때: ${hm(new Date(p.end))}쯤\n알림 오는 때: ${hm(al.time(p.next))} 한 번${p.min <= 10 ? "\n금방 자라서 알림이 늦을 수 있으니 직접 보는 것이 좋습니다." : ""}${no && "\n"}`) + no;
    if (whenBox.textContent !== text) whenBox.textContent = text;
    go.textContent = edit ? "고쳐서 저장하기" : start == null ? "지금 심었어요(알림 켜기)" : "알림 켜기";
    go.disabled = !!no; cal.disabled = !!p.why; how.hidden = !pushWhy();
  };
  const load = (a) => { edit = a; was = push.mark(a.id); start = a.grow.start; if (kinds.some(([k]) => k === a.grow.kind)) kind.value = a.grow.kind; ago.value = Math.max(0, Math.round((Date.now() - start) / 6e4)); min.value = a.grow.min; draw(); };
  const fresh = () => { edit = null; start = null; ago.value = 0; standard(); draw(); };
  kind.onchange = () => { standard(); draw(); };
  ago.oninput = () => { start = num(ago) === 0 ? null : Date.now() - num(ago) * 6e4; draw(); }; // 적은 그때부터 센다. 늦게 눌러도 심은 때가 밀리지 않는다
  min.oninput = draw;
  go.onclick = async () => {
    if (pushBusy) return void (out.textContent = "앞에 누른 것을 처리하고 있습니다. 잠시 기다려 주세요.");
    const old = edit, p = plan(), n = old?.id ?? al.free(push.alarms()), mark = old ? was : push.mark(n), k = kind.value;
    if (p.why || !n) return draw();
    if (live().some((a) => a.id !== old?.id && a.next === p.next && a.grow.kind === k)) return void (out.textContent = "같은 때 울리는 알림이 이미 켜져 있습니다. 함께 심은 밭은 하나면 됩니다.");
    let at;
    const run = () => push.setAlarm(n, { id: n, name: `${name} 수확`, every: 0, next: at = al.after(p.end), timer: true, grow: { crop: name, kind: k, start: p.from, min: p.min } }, mark); // 허락을 묻는 사이 지나갔으면 바로 다음 칸
    const got = await pushDo(run, true, out, `'${name} 수확' 알림을`); told();
    if (!got) return;
    if (got.r === "ok" || got.r === "moved") fresh();
    draw();
    if (got.r === "ok") out.textContent = `${hm(al.time(at))}에 알립니다. 설화봇을 닫아 두어도 옵니다.`;
  };
  on.onclick = async (e) => {
    const { wFix, wOff } = e.target.dataset, a = push.alarms().find((x) => x.id === Number(wFix ?? wOff));
    if (!wFix && !wOff) return;
    if (!a || push.mark(a.id) !== seen[a.id]) { draw(); return void (out.textContent = MOVED); } // 다른 창에서 끄거나 바꾼 알람
    if (wFix) { load(a); out.textContent = ""; return ago.focus(); }
    if (pushBusy) return void (out.textContent = "앞에 누른 것을 처리하고 있습니다. 잠시 기다려 주세요.");
    const got = await pushDo(() => push.setAlarm(a.id, null, seen[a.id]), false, out, `'${name} 수확' 알림을`); told();
    if (got?.r === "ok") { if (edit?.id === a.id) fresh(); draw(); out.textContent = "알림을 껐습니다."; kind.focus(); }
  };
  cal.onclick = async () => { const p = plan(); if (p.why) return draw(); await toCalendar(`${name} 수확`, alarmIcs({ id: crypto.randomUUID(), repeat: "once", label: `${name} 수확` }, new Date(p.end))); out.textContent = $("#toast").textContent; }; // 잠깐 뜨는 글은 창에 가린다
  const told = () => { if (!d.isConnected) dispatchEvent(new Event("s2-alarms")); }; // 창을 닫은 뒤에 끝난 것도 알림 목록에 보이게
  const shut = () => d.close(), tick = setInterval(draw, 15000);
  $("#w-close", d).onclick = how.onclick = shut;
  addEventListener("hashchange", shut);
  d.onclose = () => {
    clearInterval(tick); removeEventListener("hashchange", shut); d.remove();
    dispatchEvent(new Event("s2-alarms")); // 알림 화면에서 열었으면 목록을 새로 그린다
    (key?.isConnected ? key : document.querySelector(`[data-grow="${CSS.escape(name)}"]`))?.focus({ preventScroll: true });
  };
  const old = id && push.alarms().find((a) => a.id === id && a.grow?.crop === name && al.upcoming(a));
  standard(); old ? load(old) : draw();
  d.showModal();
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-grow]"); if (b) growBox(b.dataset.grow, Number(b.dataset.growId), b); });

function fire(r) { if (r.event) remindEvents(true); else toast(rem.notify(r)); }

// 고른 이벤트의 마감이 다가왔으면 창으로 한 번 알린다. 시각이 됐을 때와, 그때 닫혀 있었다면 앱을 열 때 부른다.
async function remindEvents(system) {
  const list = rem.load(), due = dueEvents(list, G.events);
  if (!due.length) return;
  if (system) due.forEach((e) => rem.notify({ id: `event-${e.name}`, text: `곧 마감: ${e.name}` }));
  const body = due.map((e) => `${e.name}: ${hm(new Date(deadline(e) - 6e4))}까지`).join(" / ");
  rem.save(list.map((r) => (due.some((e) => e.name === r.event) ? { ...r, done: true } : r)));
  if (await confirmBox("이벤트 마감이 다가왔습니다", body, "이벤트 보기", "accent", "닫기")) location.hash = "#guide?events";
}

function renderAlarms(view) {
  const perm = "Notification" in window ? Notification.permission : "unsupported";
  const ready = !("serviceWorker" in navigator) || !!navigator.serviceWorker.controller;
  const permText = { granted: ready ? "브라우저 알림이 켜져 있습니다." : "알림은 허용됐지만 앱 준비가 덜 됐습니다. 앱을 한 번 닫았다 다시 열면 휴대폰 알림이 뜹니다.", denied: "브라우저 알림이 막혀 있습니다. 그동안은 화면 안 알림만 뜹니다.", default: "", unsupported: "이 브라우저는 알림을 지원하지 않아 화면 안 알림만 뜹니다." }[perm];
  const pick = (n, step, unit) => Array.from({ length: n }, (_, i) => `<option value="${i}">${String(i * step).padStart(2, "0")}${unit}</option>`).join(""), today = al.dayOf(), timers = rem.load().length > 0;
  view.innerHTML = `<div class="duo"><div><section class="card" id="m-card"><h3>켜 둔 알람</h3><div id="m-list"></div><p class="muted perm-help" id="m-msg" role="status"></p></section>
  <section class="card" id="push"></section></div>
  <div><section class="card"><h3>알람 더하기</h3>
    <p class="muted">내가 정한 시각에 알려 줍니다. 하나를 누르면 시각을 고릅니다. 새 소식 알림과 따로 켤 수 있습니다.</p>
    <div class="chips" id="presets">${G.reminderPresets.map((p, i) => `<button data-i="${i}" type="button">${p.name}</button>`).join("")}<button data-i="-1" type="button">직접 추가</button></div>
    <div id="a-form" hidden><label class="f" for="a-label">이름</label><input id="a-label" maxlength="30" placeholder="예: 두레 출석">
    <div class="row"><div><label class="f" for="a-time">시(한국 시간)</label><select id="a-time">${pick(24, 1, "시")}</select></div>
    <div><label class="f" for="a-min">분</label><select id="a-min">${pick(12, 5, "분")}</select></div></div>
    <p class="muted" id="a-late">5분마다 확인해 보내므로 몇 분 늦게 올 수 있습니다. 조금 여유 있게 맞춰 주세요.</p>
    <label class="f" for="a-rep">반복</label><select id="a-rep">${al.EVERY.map(([n, t]) => `<option value="${n}">${t}</option>`).join("")}</select>
    <div id="a-every" hidden><label class="f" for="a-last">마지막으로 한 날(이날부터 셉니다)</label><input id="a-last" type="date" min="2026-01-01" max="${today}" value="${today}"></div>
    <p class="muted notice" id="a-note" hidden></p>${keeps("알람 번호와 반복, 울릴 때를", "알람 이름은")}
    <button class="btn" id="a-add" type="button">알람 켜기</button></div><p class="muted perm-help" id="a-msg" role="status"></p></section>
  <section class="card"${timers ? "" : " hidden"}><h3>전에 켠 타이머</h3>
    <p class="muted">예전 판에서 켠 것입니다. 설화봇이 열려 있을 때만 울립니다. 이제 탐작과 제작에서는 닫아 두어도 오는 알람을 켤 수 있습니다.</p>
    ${isIOS() && !isInstalled() ? "" : perm === "default" ? `<button class="btn" id="perm" type="button">타이머 알림 허용하기</button><p class="muted perm-help" id="perm-msg" role="status"></p>` : `<p>${permText}</p>`}<div id="a-list"></div></section></div></div>` + resetBtn(timers ? "알람과 타이머 모두 지우기" : "알람 모두 지우기");
  const left = (t) => { const m = Math.max(0, Math.round((t - Date.now()) / 60000)); return `${dur(m)} 남음`; };
  const noReset = () => { $("#reset").hidden = !document.querySelector("#m-list .alarm") && !rem.load().length; }; // 지울 것이 없으면 지우기 단추도 없다
  const draw = () => {
    if (!$("#a-list")) return clearInterval(alarmTick);
    const list = rem.load(); noReset();
    $("#a-list").innerHTML = list.length ? list.map((r) => {
      const n = rem.nextFire(r);
      const rep = { once: "한 번", daily: "매일", every6h: "6시간마다" }[r.repeat];
      return `<div class="alarm row-box"><div><b>${esc(r.label)}</b><br><span class="muted">${rep} · ${n ? `다음 ${hm(n)} · ${r.on ? "켜짐" : "꺼짐"}` : "끝남"}</span>${n && r.on ? `<br><span class="timer" data-at="${n.toISOString()}">${left(n)}</span>` : ""}</div>
        ${n ? `<button class="btn ghost" type="button" data-toggle="${esc(r.id)}" aria-label="${esc(r.label)} ${r.on ? "끄기" : "켜기"}">${r.on ? "끄기" : "켜기"}</button><button class="btn ghost" type="button" data-ics="${esc(r.id)}" aria-label="${esc(r.label)} 달력에 넣기">달력에 넣기</button>` : ""}<button class="btn ghost del" type="button" data-del="${esc(r.id)}" aria-label="${esc(r.label)} 삭제">삭제</button></div>`;
    }).join("") : `<p class="muted">켜 둔 타이머가 없습니다.</p>`;
  };
  clearInterval(alarmTick);
  alarmTick = setInterval(() => {
    const timers = [...document.querySelectorAll("#a-list .timer[data-at]")];
    if (timers.some((t) => new Date(t.dataset.at) <= Date.now())) return draw(); // 울린 알림은 '끝남'이나 다음 시각으로
    timers.forEach((t) => (t.textContent = left(new Date(t.dataset.at)))); // 평소에는 남은 시간만 갱신(버튼은 그대로)
  }, 30000);
  $("#perm") && ($("#perm").onclick = async () => { try { await askNotify($("#perm-msg")); } catch { toast("알림 권한을 요청하지 못했습니다"); } if (!$("#perm")) return; renderAlarms(view); if ($("#perm-msg")) { $("#perm-msg").textContent = askAgain(); toast("아직 허용되지 않았습니다"); } });
  let id = 0, turn = 0, was = "null", seen = {}; // 고치는 알람의 번호(0은 새로 더하는 것), 칸을 펼친 횟수, 펼칠 때 저장돼 있던 알람, 목록을 그릴 때 저장돼 있던 알람들
  // 모아이는 늦으면 밤 12시를 넘기므로 23시 45분까지만
  const minutes = () => { const late = id === al.MOAI && $("#a-time").value === "23"; [...$("#a-min").options].forEach((o, i) => { o.hidden = o.disabled = late && i > 9; }); if (late && Number($("#a-min").value) > 9) $("#a-min").value = "9"; };
  const every = () => { $("#a-every").hidden = Number($("#a-rep").value) <= al.DAY; };
  // 칸을 채워 펼친다. 모아이는 매일만, 코티지정원은 7일 안에서만 고른다
  const fill = (a) => {
    id = a.id ?? 0; turn++; was = push.mark(id);
    document.querySelectorAll("#presets button").forEach((b) => { const p = G.reminderPresets[b.dataset.i]; b.setAttribute("aria-pressed", p ? (p.id ?? p.name) === (id === al.MOAI || id === al.COTTAGE ? id : a.name) : !G.reminderPresets.some((x) => x.id === id && id || x.name === a.name)); });
    $("#a-label").value = a.name ?? ""; $("#a-label").readOnly = id === al.MOAI || id === al.COTTAGE;
    [...$("#a-rep").options].forEach((o) => { o.hidden = o.disabled = id === al.MOAI ? Number(o.value) !== al.DAY : id === al.COTTAGE && Number(o.value) < al.DAY; });
    $("#a-time").value = Math.floor((a.time ?? 252) / 12); $("#a-min").value = (a.time ?? 0) % 12; minutes();
    $("#a-rep").value = a.every ?? al.DAY; $("#a-last").value = a.last ?? al.dayOf();
    const note = id === al.MOAI ? "모아이는 매일 밤 12시에 초기화됩니다. 23시 45분까지 고를 수 있습니다." : id === al.COTTAGE ? "적어도 7일 안에 한 번은 수리해야 합니다. 며칠 전에 했다면 '마지막으로 한 날'에서 그날을 고르세요." : "";
    $("#a-note").textContent = note; $("#a-note").hidden = !note;
    $("#a-add").textContent = push.alarms().some((x) => x.id === id) ? "알람 바꾸기" : "알람 켜기"; every();
    $("#a-form").hidden = false; $(a.name ? "#a-time" : "#a-label").focus({ preventScroll: true }); $("#presets").scrollIntoView();
  };
  const close = () => { id = 0; $("#a-form").hidden = true; document.querySelectorAll("#presets button").forEach((b) => b.setAttribute("aria-pressed", "false")); };
  const why = pushWhy();
  if (why) { $("#a-add").disabled = true; $("#a-msg").textContent = "'새 소식 알림' 칸의 안내대로 하면 알람을 켤 수 있습니다."; }
  const mine = () => {
    if (!$("#m-list")) return;
    const list = push.alarms().map((a) => ({ ...a, on: al.upcoming(a) })).filter((a) => a.on).sort((a, b) => a.on - b.on);
    seen = Object.fromEntries(list.map((a) => [a.id, push.mark(a.id)]));
    $("#m-list").innerHTML = list.map((a) => { const name = esc(a.name), did = a.id === al.COTTAGE ? "수리했어요" : "오늘 했어요";
      return `<div class="alarm row-box"><div><b>${name}</b><br><span class="muted">${al.EVERY.find(([n]) => n === a.every)[1]} · ${a.every ? "다음 " : ""}${al.when(a.on)}</span></div>
        ${a.every > al.DAY ? `<button class="btn ghost" type="button" data-did="${a.id}" aria-label="${name} ${did}">${did}</button>` : ""}${a.grow ? `<button class="btn ghost" type="button" data-grow="${esc(a.grow.crop)}" data-grow-id="${a.id}" aria-haspopup="dialog" aria-label="${name} 고치기">고치기</button>` : a.timer ? "" : `<button class="btn ghost" type="button" data-fix="${a.id}" aria-label="${name} 고치기">고치기</button>`}<button class="btn ghost del" type="button" data-off="${a.id}" aria-label="${name} 끄기">끄기</button></div>`; }).join("") || `<p class="muted">켜 둔 알람이 없습니다. 켜면 여기에 보이고, 여기서 끕니다.</p>`;
    noReset();
  };
  onS2 && removeEventListener("s2-alarms", onS2); addEventListener("s2-alarms", onS2 = mine);
  // a가 없으면 끄기. 바꾼 뒤 화면을 새로 그린다
  const put = async (n, a, what, out, was) => {
    if (pushBusy) return pushWait();
    const got = await pushDo(() => push.setAlarm(n, a, was), !!a, out, what);
    if (got?.r === "ok" && location.hash.startsWith("#alarms")) { pushNow[0].isConnected && pushPanel(...pushNow); mine(); }
    if (got && got.r !== "ok") drawChrome();
    if (got?.r === "moved") { mine(); if (id === n) close(); }
    return got?.r === "ok";
  };
  $("#a-rep").onchange = every; $("#a-time").onchange = minutes;
  $("#a-add").onclick = async () => {
    const name = $("#a-label").value.trim(), time = Number($("#a-time").value) * 12 + Number($("#a-min").value), rep = Number($("#a-rep").value), last = $("#a-last").value;
    const stop = (why, el) => { toast(why); $("#a-msg").textContent = why; el?.focus(); }; // 잠깐 뜨는 글을 놓쳐도 단추 아래에 남게
    if (!name) return stop("이름을 넣어 주세요", $("#a-label"));
    if (rep > al.DAY && !(last && last <= al.dayOf())) return stop(last ? "마지막으로 한 날은 오늘까지만 넣을 수 있습니다" : "마지막으로 한 날을 골라 주세요", $("#a-last"));
    const n = id || al.free(push.alarms()), mark = id ? was : push.mark(n), tap = turn, form = $("#a-form");
    if (!n) return stop("직접 추가한 것과 탐작, 제작, 심을 때, 수확 알람을 더해 6개까지 켤 수 있습니다");
    if (await put(n, { id: n, name, every: rep, next: al.first({ every: rep, time, last }) }, `'${name}' 알람을`, $("#a-msg"), mark) && form.isConnected && tap === turn) { close(); const b = $(`[data-off="${n}"]`); b?.focus({ preventScroll: true }); b?.closest(".alarm").scrollIntoView({ block: "center" }); } // 켠 알람과 다음 시각을 바로 보여 준다. 그사이 다른 칸을 열었으면 그대로 둔다
  };
  $("#presets").onclick = (e) => {
    const i = e.target.dataset.i; if (i == null) return;
    const p = G.reminderPresets[i] ?? {}, old = p.id && push.alarms().find((a) => a.id === p.id);
    $("#a-msg").textContent = why && $("#a-msg").textContent; old ? fix(old) : fill(p);
  };
  const fix = (a) => fill({ ...a, time: a.next % al.DAY, last: a.every > al.DAY ? [al.dayOf(al.upcoming(a) - a.every), al.dayOf()].sort()[0] : undefined });
  $("#m-list").onclick = async (e) => {
    const d = e.target.dataset, a = push.alarms().find((x) => x.id === Number(d.did ?? d.fix ?? d.off));
    if (!d.did && !d.fix && !d.off) return;
    if (!a || push.mark(a.id) !== seen[a.id]) { mine(); return toast(MOVED); } // 다른 창에서 끄거나 바꾼 알람
    if (d.fix) return fix(a);
    if (d.off) { if (await put(a.id, null, `'${a.name}' 알람을`, $("#m-msg"), seen[a.id]) && $("#a-form")) { if (id === a.id) close(); ($("#m-list [data-off]") ?? $("#presets button")).focus(); } return; }
    const next = al.first({ every: a.every, time: a.next % al.DAY, last: al.dayOf() });
    if (await put(a.id, { ...a, next }, `'${a.name}' 알람을`, $("#m-msg"), seen[a.id])) { toast(`다음 알람은 ${al.when(next)}입니다`); $(`[data-did="${a.id}"]`)?.focus(); }
  };
  $("#a-list").onclick = (e) => {
    const list = rem.load();
    const tid = e.target.dataset.toggle, did = e.target.dataset.del, cal = list.find((x) => x.id === e.target.dataset.ics);
    if (cal) return toCalendar(cal.label, alarmIcs(cal, rem.nextFire(cal)));
    const i = list.findIndex((x) => x.id === (tid || did));
    if (i < 0) return draw(); // 다른 창에서 이미 지운 알림
    if (tid) list[i].on = !list[i].on; else list.splice(i, 1);
    rem.save(list); rem.schedule(list, fire); draw();
    (tid ? $(`[data-toggle="${CSS.escape(tid)}"]`) : $("#presets button"))?.focus(); // 삭제 뒤에도 키보드 위치를 잃지 않게
  };
  onReset("alarms", () => renderAlarms(view), "알림", timers ? "켜 둔 알람과 타이머를 모두 지울까요? 새 소식 알림의 이벤트·공지·업데이트는 그대로 둡니다." : "켜 둔 알람을 모두 지울까요? 새 소식 알림의 이벤트·공지·업데이트는 그대로 둡니다.");
  draw(); mine(); close();
  pushPanel($("#push"), push.KINDS, () => { draw(); mine(); if (Notification.permission !== "default") { $("#perm")?.remove(); $("#perm-msg")?.remove(); } });
}

// ---------- 출처 ----------
// 원작자·출처는 이 탭에만 모은다(화면 곳곳에 적지 않음)
const EXCEL = "원작: 레알팜 카페 지금이양 님의 엑셀 계산기, 사용자 제공";
const CALC_NAMES = { tamjak: "탐작", versus: "탐작 견주기", make: "공장 1회 손익", enhance: "강화", bodda: "보따 증식", goot: "고옷 도박", costume: "의상", now: "지금 심을 것", plant: "심는 시각", months: "게임 달력", craft: "제작 계획", recipes: "레시피 책 기본값", manual: "설명서", guide: "공략·작물표", events: "이벤트", alarms: "알림" };
const SRC_TABS = [["calc", "계산기별"], ["all", "자료별"], ["about", "앱 정보"]];
function sourceItem(k) {
  const s = G.sources[k];
  const link = s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name);
  return `<li class="src-item" id="src-all-${k}" tabindex="-1"><b>${k}</b> ${link}
    <p class="src-meta">${esc(s.author)} · 글 날짜 ${esc(s.date ?? "모름")} · ${s.checked ? `확인한 날 ${esc(s.checked)}` : "직접 열지 않음"}<br>라이선스: ${esc(s.license)}<br>바꾼 것: ${esc(s.changed)}</p></li>`;
}
function renderSources(view, focus) {
  const tab = SRC_TABS.some(([k]) => k === focus) ? focus : focus?.startsWith("all-") ? "all" : "calc";
  const fromExcel = (k) => keysOf(G.calcSources[k]).some((x) => ["S8", "S9", "S10"].includes(x));
  const body = {
    calc: () => `<p class="notice">${EXCEL} (${Object.keys(CALC_NAMES).filter(fromExcel).map((k) => CALC_NAMES[k]).join(", ")})</p>
      <p class="muted notice">공식과 게임 수치(사실)만 참고해 우리 코드로 새로 만들었습니다. 알바 한 사람이 기계 5대까지 돕는 것과 단축 조경이 재배 시간을 줄이는 셈(공식 공지) 말고는 앱에 들어 있는 계산 값과 규칙이 모두 확인 필요입니다.</p>
      <section class="card" id="src-report"><h3>틀린 값 알려 주기</h3><p>게임에서 본 값이 다르면 '확인 필요' 표시를 눌러 문장을 복사한 뒤, 게임에서 <b>설화S2</b>에게 팜쪽지로 보내 주세요. 표시가 없는 값은 화면 이름과 본 값을 적어 보내면 됩니다.</p><p class="muted notice">운영자가 게임에서 직접 확인했거나, 서로 다른 두 사람이 같은 값을 알려 줬을 때 고칩니다.</p></section>`
      + `<div class="duo">` + Object.entries(CALC_NAMES).map(([k, n]) => fold(n, `${k === "costume" ? `<p class="muted notice">원래 엑셀은 상의 향추체를 검사할 때 모자 칸을 보는 실수가 있어, 이 앱은 상의 칸을 봅니다.</p>` : ""}<ul class="src-links">${keysOf(G.calcSources[k]).map((x) => `<li><a href="#sources?all-${x}"><b>${x}</b><span>${esc(G.sources[x].name)} · ${esc(G.sources[x].author)}</span></a></li>`).join("")}</ul>`, `자료 ${keysOf(G.calcSources[k]).length}개`, ` id="src-${k}" tabindex="-1"`)).join("") + "</div>",
    all: () => `<section class="card"><ul class="plain src-list">${Object.keys(G.sources).map(sourceItem).join("")}</ul>
      <p class="muted notice">아이디어만 본 공개 계산기(코드는 가져오지 않음): Stardew Profits, MineCalc, MatCraft, FactorioLab, Craft Calc(MIT), Factorio Calculator(Apache-2.0), ResourceCalculator(GPL-3.0), Hay Day 계산기 2종(라이선스 없음).</p></section>`,
    about: () => `<section class="card"><h3>설화봇</h3><p>레알팜 이용자를 위한 <b>비공식 팬 도구</b>입니다. 개발사 네오게임즈와 관계가 없고, 게임 그림·로고는 쓰지 않습니다. 광고와 유료 기능은 없습니다.</p>
      <p class="muted notice">넣은 값은 이 기기의 브라우저에만 저장됩니다. 새 소식 알림이나 알람을 켜면 이 기기의 알림 주소와 키, 켠 종류, 알람의 번호와 반복, 울릴 때만 운영자의 구글 저장 칸에 적습니다. 심은 작물 이름과 심은 때는 보내지 않습니다. 한 번 울리는 알람은 보내거나 끄면 지우고, 켠 것이 하나도 없으면 주소와 키도 지웁니다.</p></section>
      <section class="card"><h3>다른 기기로 옮기기</h3>
      <p class="muted notice" id="x-io">시세 기록, 즐겨찾기, 레시피, 계산 입력값, 제작 계획, 하루 할 일, 전에 켠 타이머를 파일 하나에 담습니다. 알람은 옮겨지지 않으니 새 기기에서 다시 켜세요. 그 파일을 다른 기기의 설화봇에서 가져오세요. 겹치는 값은 파일 것으로 바뀝니다.</p>
      <div class="row"><button class="btn" id="x-export" type="button" aria-describedby="x-io">내보내기</button><button class="btn" id="x-import" type="button" aria-describedby="x-io">가져오기</button></div>
      <input id="x-file" type="file" accept=".json,application/json,text/plain,application/octet-stream" hidden aria-label="설화봇 파일">
      <p id="x-msg" role="status"></p></section>
      <section class="card"><h3>라이선스</h3><ul class="plain">
      <li><b>앱 코드</b>: MIT 라이선스, © 2026 MinProSky</li>
      <li><b>데이터</b>: 커뮤니티 위키에서 가져온 수치와 그것을 바꾼 부분은 <a href="${G.dataLicense.url}" target="_blank" rel="noopener">${G.dataLicense.name}</a>로 공개합니다(원 저작자: 각 위키 기여자). ${esc(G.dataLicense.note)}</li>
      <li><b>설화 그림</b>(사용자 그림): 모든 권리 보유, 이 앱 안에서만 사용합니다.</li></ul></section>
      <button class="btn danger reset" id="reset-all" type="button">전체 초기화</button>`,
  }[tab];
  view.innerHTML = subtabs("출처 쪽", SRC_TABS, tab) + body();
  onSubtabs("sources");
  if (tab === "about") transfer(view);
  const all = $("#reset-all");
  if (all) all.onclick = async () => {
    if (!(await confirmBox("전체 초기화", "즐겨찾기, 시세 기록, 모든 입력값, 레시피, 할 일, 알림을 모두 지울까요? 남겨 두려면 먼저 내보내세요. 되돌릴 수 없습니다."))) return;
    if (push.supported() && await push.off().catch(() => "fail") !== "ok") return toast("푸시 알림을 끄지 못해 초기화하지 않았습니다. 인터넷을 확인하고 다시 눌러 주세요");
    draft = null; guideQ = ""; store.resetAll([rem.KEY, push.KEY, al.PLANT_KEY]); rem.schedule([], fire);
    toast("모두 초기화했습니다");
    location.hash = "#guide";
  };
}

// 저장값 전체를 파일로 내보내고, 가져올 때는 바뀌는 것을 보여 준 뒤 한꺼번에 바꾼다
function transfer(view) {
  const msg = (text, bad = false) => { const m = $("#x-msg", view); m.textContent = text; m.classList.toggle("short", bad); };
  const keep = " 지금 값은 그대로입니다.";
  $("#x-export").onclick = async () => {
    const text = exportAll(store.all, rem.load());
    let got;
    try { got = parseAll(text); } catch (err) { return msg(`내보내지 못했습니다. ${err.message}`, true); } // 다시 못 읽을 파일은 만들지 않는다
    if (!mergeAll({}, [], got, G.defaultRecipes).lines.length) return msg("아직 내보낼 값이 없습니다.");
    const file = new File([text], `설화봇-전체-${nowLocal().slice(0, 10)}.json`, { type: "application/json" });
    if (file.size > MAX_FILE) return msg("값이 너무 많아 한 파일에 담지 못합니다. 안 보는 시세 기록을 지운 뒤 다시 해 주세요.", true);
    msg({ shared: "파일을 넘겼습니다.", cancelled: "내보내기를 취소했습니다.", inapp: IN_APP_FILE + ".", saved: "파일로 만들었습니다. 다운로드 폴더에서 '설화봇-전체'를 찾으세요." }[await handFile(file, isIOS())]);
  };
  $("#x-import").onclick = () => $("#x-file").click();
  $("#x-file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    let got;
    try {
      if (file.size > MAX_FILE) throw new Error("파일이 너무 큽니다. 2MB보다 작은 파일을 골라 주세요.");
      got = parseAll(await file.text().catch(() => { throw new Error("파일을 읽지 못했습니다."); }));
    } catch (err) { return msg(err.message + keep, true); }
    finally { e.target.value = ""; } // 같은 파일을 다시 골라도 반응하게
    if (!view.isConnected) return;
    const merged = () => mergeAll(store.all, rem.load(), got, G.defaultRecipes), { lines } = merged();
    if (!lines.length) return msg("새로 바뀔 것이 없습니다." + keep);
    if (!(await confirmBox("이렇게 바뀝니다", `${lines.join("\n")}\n\n파일에 없는 값은 그대로 남습니다. 바꾼 뒤에는 되돌릴 수 없습니다.`, "가져오기", "accent"))) return msg("가져오기를 취소했습니다." + keep);
    const now = merged(); // 확인하는 사이 다른 창에서 바뀌었을 수 있어 다시 견준다
    if (now.lines.join() !== lines.join()) return msg("그사이 저장된 값이 달라졌습니다. 가져오기를 다시 눌러 주세요." + keep, true);
    const saved = store.swap(now.state, { [rem.KEY]: JSON.stringify(now.alarms) });
    if (!saved) return msg("이 기기에 저장하지 못했습니다." + (saved === null ? " 알림은 바뀌었을 수 있으니 알림 화면을 확인해 주세요." : keep), true);
    startAlarms();
    if (!view.isConnected) return route(); // 확인하는 사이 옮겨 간 화면이 옛 값을 다시 저장하지 않게
    msg(`가져오기를 마쳤습니다.\n${now.lines.join("\n")}`);
  };
}

// 켜 둔 앱에도 새 판이 들어가게: 앱으로 돌아올 때 새 판을 확인하고, 받았으면 다음에 화면을 옮길 때 새로 연다(쓰던 칸은 건드리지 않음)
let stale = false;
function watchUpdates() {
  const sw = navigator.serviceWorker;
  let had = !!sw.controller; // 처음 설치될 때는 새로 열 필요가 없다
  sw.addEventListener("controllerchange", () => { stale = had; had = true; });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) sw.getRegistration().then((r) => r?.update()).catch(() => {}); });
  sw.register("sw.js").catch(() => {}); // 오프라인용, 실패해도 앱은 동작
}

// 뒤로 가기: 화면마다 몇 번째로 연 것인지 적어 두고(n), 돌아오면 펴 둔 글과 보던 자리를 되살린다. 저장하지 않는다
let cur = -1;
const seen = new Map();
let lastY = 0; // 뒤로 갈 때는 브라우저가 route()보다 먼저 자리를 옮기므로, 떠나는 화면의 자리는 마지막 scroll 때 적은 것을 쓴다
addEventListener("scroll", () => (lastY = scrollY), { passive: true });
$("#back").onclick = (e) => { if (cur > 0) { e.preventDefault(); history.back(); } }; // 주소로 바로 연 화면이면 계산 목록으로

function route() {
  const was = cur, folds = () => [...document.querySelectorAll("#view details")];
  if (was >= 0) seen.set(was, { y: lastY, open: folds().map((d) => d.open), crop: $("#q-away") && { month: Number($("#q-month").value), away: Number($("#q-away").value), q: $("#q").value.trim(), back: true } });
  const kept = history.state?.n, back = kept != null && kept !== was && seen.get(kept);
  cur = kept ?? was + 1;
  if (back) cropPick = back.crop;
  history.replaceState({ n: cur }, "");
  if (stale) return location.reload();
  let [hash, focus] = location.hash.slice(1).split("?");
  if (hash === "info") hash = "sources"; // 옛 주소
  if (hash === "updates") { hash = "guide"; history.replaceState(history.state, "", "#guide"); if (!$("#updates").open) $("#updates").showModal(); } // 업데이트 푸시를 눌렀을 때
  if (hash === "recipes") { hash = "craft"; focus = "recipes"; history.replaceState(history.state, "", "#craft?recipes"); } // 옛 주소. 바꿔 적어 뒤로 가기에 두 번 걸리지 않게
  const id = Object.hasOwn(screens, hash) ? hash : "guide";
  const sub = id === "calc" && calcOf(focus); // 계산기 하나를 연 하위 화면
  document.querySelectorAll(".tabs a").forEach((a) => (a.dataset.tab === id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  $("#screen-name").textContent = sub ? sub[1] : screens[id].name;
  $("#screen-h2").textContent = id === "calc" && !sub ? "" : $("#screen-name").textContent;
  $("#screen-h2").hidden = id === "calc" && !sub;
  $("#back").hidden = !sub; $(".brand-wrap").hidden = !!sub;
  document.title = sub ? `${sub[1]} · 설화봇` : "설화봇";
  treeObserver?.disconnect();
  clearInterval(alarmTick); clearInterval(eventTick);
  const old = $("#view"), view = old.cloneNode(false); // 이전 화면의 이벤트를 남기지 않게 새 칸으로 바꾼다
  old.replaceWith(view);
  $(".hero").hidden = !((id === "guide" && (!focus || focus === "guide")) || (id === "calc" && !sub));
  screens[id].render(view, focus);
  const target = focus && document.getElementById(`src-${focus}`);
  if (back) { const d = folds(); if (d.length === back.open.length) d.forEach((x, i) => (x.open = back.open[i])); scrollTo(0, back.y); }
  else if (target) { if (target.tagName === "DETAILS") target.open = true; target.scrollIntoView({ block: "start" }); target.focus(); } else { scrollTo(0, 0); const land = $("[data-land]", view); land?.scrollIntoView(); land?.focus({ preventScroll: true }); } // data-land: 찾은 것이 바로 보이게 여기부터 보인다
}

$("#up-open").onclick = () => $("#updates").showModal();

async function start() {
  G = await games[0].load();
  const { mPrice, mMin, ...kept } = store.get("calc");
  if (mPrice != null || mMin != null) { // 옛 판의 하나뿐인 값·시간을 그때 고른 품목 것으로 옮긴다(링크가 품목을 바꾸기 전에)
    const item = kept.mItem ?? "타임리프";
    store.set("calc", { ...kept, ...(mPrice != null && { [`mPrice:${item}`]: mPrice }), ...(mMin != null && { [`mMin:${item}`]: mMin }) });
  }
  if ("serviceWorker" in navigator) watchUpdates();
  window.addEventListener("hashchange", route);
  startAlarms();
  route();
  push.sync().catch(() => {});
}
// 저장된 알림을 지금 이벤트 날짜에 맞춰 건다
function startAlarms() {
  const old = rem.load(), pushed = !push.prep() && push.shown().includes("event"); // 푸시가 오기 시작하면 옛 마감 알림은 겹치지 않게 치운다
  const list = syncEvents(old, G.events).filter((r) => !(pushed && r.event));
  if (list.length !== old.length || list.some((r, i) => r !== old[i])) rem.save(list);
  rem.schedule(list, fire);
  remindEvents(false);
}
start();
