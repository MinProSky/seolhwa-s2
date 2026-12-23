import { games } from "./games/index.js";
import { growMinutes, harvestAt, unitPrice, cropProfit, compareSale } from "./core/calc.js";
import { expand, schedule } from "./core/craft.js";
import { perRun, effectiveRecipes, machinesOf } from "./core/factory.js";
import * as rem from "./core/reminders.js";
import { createStore } from "./core/store.js";
import * as rf from "./core/realfarm.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => (n == null || Number.isNaN(n) ? "—" : Math.round(n).toLocaleString("ko-KR"));
const hm = (d) => d.toLocaleString("ko-KR", { month: "numeric", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });
const dur = (m) => (m == null ? "—" : m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${Math.round(m % 60)}분` : ""}` : `${Math.round(m)}분`);
const num = (v) => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const BADGE = { official: "공식 확인", wiki: "위키(미확인)", unverified: "미확인", mine: "사용자 입력" };
const badge = (v) => `<span class="badge ${v}">${BADGE[v]}</span>`;
const toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2500); };
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

const store = createStore();
let warned = false;
const checkSaved = () => { if (!store.saved && !warned) { warned = true; toast("이 기기에 저장되지 않습니다. 창을 닫으면 넣은 값이 사라집니다."); } };
let G; // 레알팜 자료

// 실수로 지우지 않게 확인 창을 띄운다
function confirmBox(title, body) {
  return new Promise((done) => {
    const d = document.createElement("dialog");
    d.className = "confirm";
    d.innerHTML = `<h3>${esc(title)}</h3><p>${esc(body)}</p><div class="row"><button class="btn ghost" value="no">취소</button><button class="btn danger" value="yes">지우기</button></div>`;
    document.body.append(d);
    d.addEventListener("click", (e) => { if (e.target.value) d.close(e.target.value); });
    d.addEventListener("close", () => { done(d.returnValue === "yes"); d.remove(); });
    d.showModal();
  });
}

const resetBtn = (label = "이 화면 초기화") => `<section class="card"><button class="btn danger" id="reset" type="button">${label}</button>
  <p class="muted notice">이 화면에 넣은 값과 결과를 처음 상태로 되돌립니다. 다른 화면은 그대로입니다.</p></section>`;
function onReset(section, rerender, what) {
  const btn = $("#reset");
  btn.onclick = async () => {
    if (!(await confirmBox(`${what} 초기화`, `${what}에 저장된 값을 모두 지울까요? 되돌릴 수 없습니다.`))) return;
    if (section === "alarms") { rem.save([]); rem.schedule([], fire); } else store.reset(section);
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

const screens = {
  guide: { name: "공략", render: renderGuide },
  calc: { name: "계산", render: renderCalc },
  craft: { name: "제작", render: renderCraft },
  recipes: { name: "레시피 책", render: renderRecipes },
  alarms: { name: "알림", render: renderAlarms },
  info: { name: "정보", render: renderInfo },
};

// ---------- 공략 ----------
let treeObserver;
async function withExcel(target, render) {
  if (!G.tamjakCrops) {
    try {
      G = { ...G, ...await import("./games/realfarm/excel.js") };
    } catch {
      target.closest("section, #pane").insertAdjacentHTML("beforeend", "<p>자료를 불러오지 못했습니다. 연결을 확인하고 새로고침해 주세요.</p>");
      return;
    }
  }
  if (target.isConnected) render();
}

function renderGuide(view) {
  const st = store.get("guide");
  const favs = new Set(st.favs ?? []);
  const cats = ["전체", "★ 즐겨찾기", ...new Set(G.crops.map((c) => c.category))];
  let cat = cats.includes(st.cat) ? st.cat : "전체", q = st.q ?? "", sortKey = null;
  const src = (s) => s.split("·").map((k) => `<a href="${G.sources[k].url}" target="_blank" rel="noopener">${k}</a>`).join("·");
  view.innerHTML = G.guide.map((g) => `<section class="card"><h3>${g.title}${badge(g.verified)}</h3><p>${g.body}</p><p class="muted">출처 ${src(g.source)}</p></section>`).join("")
    + `<section class="card"><h3>작물표${badge("wiki")}</h3><p class="muted">${G.meta.note} 2020년 무렵 위키 값입니다(출처 ${src("S3")}, CC BY-NC-SA 2.0 KR).</p>
      <div class="chips" id="cats">${cats.map((c) => `<button aria-pressed="${c === cat}">${c}</button>`).join("")}</div>
      <input id="q" type="search" placeholder="작물 이름 검색" aria-label="작물 이름 검색" value="${esc(q)}">
      <div class="table-wrap"><table><thead><tr><th>★</th>
      ${[["name","작물"],["seedMin","씨앗"],["seedlingMin","모종"],["priceHigh","상급가"],["priceTop","특급가"]].map(([k, t]) => `<th data-k="${k}"><button type="button" class="sort">${t}</button></th>`).join("")}<th>노지 시기</th><th>적정 온도</th>
      </tr></thead><tbody id="rows"></tbody></table></div></section>`
    + `<section class="card"><h3>나무 심는 달${badge("unverified")}</h3><div class="table-wrap"><table><thead><tr><th>달</th><th>심는 나무</th></tr></thead><tbody id="trees"></tbody></table></div>
      <p class="muted">출처: ${esc(G.sources.S8.name)}, 지금이양 님. <a href="#info?tamjak">출처 보기</a></p></section>`
    + resetBtn("공략 화면 초기화(즐겨찾기·검색)");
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
  const save = () => store.set("guide", { favs: [...favs], cat, q });
  const draw = () => {
    let list = G.crops.filter((c) => (cat === "전체" || (cat === "★ 즐겨찾기" ? favs.has(c.name) : c.category === cat)) && c.name.includes(q));
    if (sortKey) list = [...list].sort((a, b) => (a[sortKey] ?? Infinity) > (b[sortKey] ?? Infinity) ? 1 : -1);
    $("#rows").innerHTML = list.map((c) => `<tr><td><button class="fav" type="button" data-fav="${esc(c.name)}" aria-pressed="${favs.has(c.name)}" aria-label="${esc(c.name)} 즐겨찾기">★</button></td><td>${c.name}</td><td>${dur(c.seedMin)}</td><td>${dur(c.seedlingMin)}</td><td>${fmt(c.priceHigh)}</td><td>${fmt(c.priceTop)}</td><td>${c.season}</td><td>${c.temp}</td></tr>`).join("")
      || `<tr><td colspan="8" class="muted">${cat === "★ 즐겨찾기" ? "★를 눌러 즐겨찾기를 만드세요." : "맞는 작물이 없습니다."}</td></tr>`;
  };
  $("#cats").onclick = (e) => { if (e.target.tagName !== "BUTTON") return; cat = e.target.textContent; $("#cats").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === e.target)); save(); draw(); };
  $("#q").oninput = (e) => { q = e.target.value.trim(); save(); draw(); };
  $("#rows").onclick = (e) => { const n = e.target.dataset.fav; if (!n) return; favs.has(n) ? favs.delete(n) : favs.add(n); save(); draw(); };
  const heads = view.querySelectorAll("th[data-k]");
  heads.forEach((th) => (th.querySelector("button").onclick = () => { sortKey = th.dataset.k; heads.forEach((h) => h.toggleAttribute("aria-sort", false)); th.setAttribute("aria-sort", "ascending"); draw(); }));
  onReset("guide", () => renderGuide(view), "공략 화면");
  draw();
}

// ---------- 계산 ----------
// 큰 골드 값을 '3억 4715만 골드'처럼
const gold = (n) => {
  if (n == null || Number.isNaN(n)) return "—";
  const s = n < 0 ? "-" : "", a = Math.abs(n);
  if (a >= 1e8) return `${s}${Math.floor(a / 1e8)}억${Math.floor((a % 1e8) / 1e4) ? ` ${Math.floor((a % 1e8) / 1e4)}만` : ""} 골드`;
  if (a >= 1e4) return `${s}${Math.floor(a / 1e4)}만 골드`;
  return `${s}${fmt(a)} 골드`;
};
const pct = (x) => (x == null ? "—" : `${(x * 100).toFixed(1)}%`);
const MAN = 10000;
// 계산기마다 참고한 자료와 출처 화면 바로가기
const EXCEL = "원작: 레알팜 카페 지금이양 님의 엑셀 계산기, 사용자 제공";
const srcLine = (key) => `<p class="muted notice src-line">${keysOf(G.calcSources[key]).some((x) => ["S8", "S9", "S10"].includes(x)) ? `[${EXCEL}] ` : ""}참고: ${keysOf(G.calcSources[key]).map((k) => esc(G.sources[k].name)).join(", ")}. 공식을 참고해 우리 코드로 새로 만들었습니다. 값은 미확인입니다. <a href="#info?${key}">출처 보기</a></p>`;
const keysOf = (s) => String(s ?? "").split("·").filter(Boolean);
function fill(root, section) {
  const saved = store.get(section);
  root.querySelectorAll("[data-k]").forEach((el) => {
    if (saved[el.dataset.k] != null) el.type === "checkbox" ? (el.checked = saved[el.dataset.k]) : (el.value = saved[el.dataset.k]);
  });
}
const v = (id) => num($(id)?.value);

const CALCS = [
  ["crop", "작물 재배", cropPane], ["tamjak", "탐작(타임 수확)", tamjakPane], ["make", "공장 1회 손익", makePane],
  ["enhance", "강화", enhancePane], ["bodda", "보따 증식", boddaPane], ["goot", "고옷 도박", gootPane], ["costume", "의상", costumePane], ["sale", "판매 비교", salePane],
];
function renderCalc(view) {
  const saved = store.get("calc").tab;
  const tab = CALCS.some(([k]) => k === saved) ? saved : "crop";
  view.innerHTML = `<div class="chips calc-kinds" id="seg" role="group" aria-label="계산 종류">
      ${CALCS.map(([k, name]) => `<button data-t="${k}" aria-pressed="${tab === k}">${name}</button>`).join("")}</div>
    <div id="pane"></div>` + resetBtn("계산 화면 초기화(모든 계산기)");
  $("#seg").onclick = (e) => { const t = e.target.dataset.t; if (!t) return; store.patch("calc", { tab: t }); history.replaceState(null, "", `#calc?${t}`); renderCalc(view); $(`#seg [data-t="${t}"]`).focus(); };
  onReset("calc", () => renderCalc(view), "계산 화면");
  const pane = $("#pane");
  const render = () => CALCS.find(([k]) => k === tab)[2](pane);
  if (["tamjak", "costume"].includes(tab)) withExcel(pane, render);
  else render();
  $(`#seg [data-t="${tab}"]`).scrollIntoView?.({ inline: "center", block: "nearest" });
}

// 탐작: 타임리프로 바로 수확할 때 밭당 손익(지금이양 님 엑셀)
function findCrop(q) {
  q = (q ?? "").trim();
  return G.tamjakCrops.find((c) => c.name === q) ?? (q ? G.tamjakCrops.find((c) => c.name.includes(q)) : null);
}
function tamjakPane(pane) {
  pane.innerHTML = `<div class="split"><section class="card"><h3>탐작(타임 수확) 손익</h3><p class="muted pane-desc">타임리프를 써서 바로 수확할 때 밭 1개의 손익입니다. </p><a class="pane-link" href="#calc?crop">그냥 키울 때 → 작물 재배</a>
    <label class="f" for="t-crop">작물(일부만 써도 됨, 예: 엉겅 → 고려엉겅퀴)</label>
    <input id="t-crop" data-k="tCrop" list="t-list" value="연수" autocomplete="off"><datalist id="t-list">${G.tamjakCrops.map((c) => `<option value="${esc(c.name)}">`).join("")}</datalist>
    <div class="row"><div><label class="f" for="t-skill">내 기술 수치</label><input id="t-skill" data-k="tSkill" type="number" min="0" value="901" inputmode="numeric"></div>
    <div><label class="f" for="t-cut">적용 단축</label><select id="t-cut" data-k="tCut"><option value="0">0단축</option><option value="3">3단축(30%)</option><option value="6" selected>6단축(60%)</option></select></div></div>
    <div class="row"><div><label class="f" for="t-bulk">타임 396개 값(만 골드)</label><input id="t-bulk" data-k="tBulk" type="number" min="0" value="10000" inputmode="numeric"></div>
    <div><label class="f" for="t-yield">1밭 평균 수확량</label><input id="t-yield" data-k="tYield" type="number" min="0" value="1300" inputmode="numeric"></div></div>
    <a class="pane-link" id="t-tomake" href="#calc?make">타임리프를 직접 만들 때 원가 → 공장 1회 손익</a>
    <div class="row"><div><label class="f" for="t-price">현재 특 시세(골드)</label><input id="t-price" data-k="tPrice" type="number" min="0" value="4000" inputmode="numeric"></div>
    <div><label class="f" for="t-force">타임 수 직접 지정(선택)</label><input id="t-force" data-k="tForce" type="number" min="1" inputmode="numeric" placeholder="자동"></div></div>
    <div id="t-info" class="muted crop-info"></div></section>
  <section class="card" aria-live="polite"><div class="stat-grid">
      <div class="stat"><span>최종 재배시간</span><b id="t-min">—</b></div><div class="stat"><span>타임 소모</span><b id="t-leaf">—</b></div>
      <div class="stat"><span>밭당 매출</span><b id="t-rev">—</b></div><div class="stat"><span>타임 비용</span><b id="t-cost">—</b></div>
      <div class="stat"><span>손익분기 특 시세</span><b id="t-be">—</b></div><div class="stat"><span>수익률</span><b id="t-rate">—</b></div></div>
    <div class="muted">밭당 순익</div><div class="big" id="t-net">—</div><p id="t-warn"></p><p id="t-tip"></p>
    <p class="muted notice">씨앗·상토·회복제 등 다른 비용은 넣지 않았습니다. 재배시간 구간표(1~17개)를 넘는 작물은 타임 수를 직접 지정하세요.</p>
    <button class="btn ghost" id="t-rank" type="button">기준가로 본 순위 20개</button><div id="t-ranks"></div></section></div>${srcLine("tamjak")}`;
  fill(pane, "calc");
  const calc = () => {
    const crop = findCrop($("#t-crop").value), cut = Number($("#t-cut").value);
    if (!crop) { $("#t-info").textContent = "맞는 작물이 없습니다."; ["#t-min", "#t-leaf", "#t-rev", "#t-cost", "#t-be", "#t-rate", "#t-net"].forEach((id) => ($(id).textContent = "—")); $("#t-tip").textContent = ""; $("#t-ranks").innerHTML = ""; return; }
    const reqText = (req) => (req == null ? "요구기술 자료 없음" : `요구기술 ${esc(req)}, ${rf.canCut(req, v("#t-skill") ?? 0)}`);
    const m = rf.cutMinutes(crop);
    $("#t-info").innerHTML = `<b>${esc(crop.name)}</b> · Lv ${crop.lv ?? "—"} · ${esc(crop.cat ?? "")} · 기준 ${dur(m.base)} · 농사수첩 특 기준가 ${fmt(crop.price)} G<br>
      3단축 ${dur(m.t3)} (${reqText(crop.req3)}) · 6단축 ${dur(m.t6)} (${reqText(crop.req6)})
      ${crop.note ? `<br>메모: ${esc(crop.note)}` : ""}${crop.via ? `<br>엑셀 안 출처: ${esc(crop.via)}` : ""} ${badge("unverified")}`;
    const r = rf.tamjak({ crop, cut, skill: v("#t-skill") ?? 0, bulkPrice: (v("#t-bulk") ?? 0) * MAN, yieldPerField: v("#t-yield") ?? 0, price: v("#t-price") ?? 0, leaves: v("#t-force"), brackets: G.timeleafBrackets });
    $("#t-min").textContent = r.minutes == null ? "시간자료 필요" : `${dur(r.minutes)} (${r.how})`;
    $("#t-leaf").textContent = r.leaves == null ? "직접 지정 필요" : `${r.leaves}개`;
    $("#t-rev").textContent = gold(r.revenue); $("#t-cost").textContent = gold(r.cost);
    $("#t-be").textContent = r.breakeven == null ? "—" : `${fmt(r.breakeven)} G`; $("#t-rate").textContent = pct(r.rate);
    $("#t-net").textContent = gold(r.net);
    $("#t-warn").innerHTML = ({ "가능": "", "가능(추정)": "", "자료 없음": `<span class="short">이 단축의 요구기술 자료가 없어 쓸 수 있는지 모릅니다.</span> `, "올기+기옷": `<span class="short">올기와 기옷이 있어야 합니다.</span> ` }[r.able] ?? `<span class="short">이 단축은 ${r.able}입니다.</span> `);
    $("#t-tip").textContent = r.wait > 0 ? `${r.wait}분 기다리면 타임 1개를 아낍니다(${r.leavesAfterWait}개).` : "";
  };
  pane.addEventListener("input", (e) => { const el = e.target.closest("[data-k]"); if (el) store.patch("calc", { [el.dataset.k]: el.value }); calc(); });
  $("#t-tomake").onclick = () => store.patch("calc", { mItem: "타임리프" }); // 링크로 가면 타임리프를 골라 둔다
  $("#t-rank").onclick = () => {
    const cut = Number($("#t-cut").value), skill = v("#t-skill") ?? 0;
    const list = G.tamjakCrops.filter((c) => c.price).map((c) => ({ c, r: rf.tamjak({ crop: c, cut, skill, bulkPrice: (v("#t-bulk") ?? 0) * MAN, yieldPerField: v("#t-yield") ?? 0, price: c.price, brackets: G.timeleafBrackets }) }))
      .filter(({ r }) => r.net != null && (r.able === "가능" || r.able === "가능(추정)")).sort((a, b) => b.r.net - a.r.net).slice(0, 20);
    $("#t-ranks").innerHTML = `<p class="muted notice">각 작물의 농사수첩 특 기준가로 계산한 순위입니다(실제 시세와 다름). 내 기술로 이 단축을 쓸 수 있다고 확인된 작물만 넣었습니다.</p><ol class="rank">${list.map(({ c, r }) => `<li><b>${esc(c.name)}</b> ${gold(r.net)} · 타임 ${r.leaves}개</li>`).join("")}</ol>`;
  };
  calc();
}

// 공장 제조 수익: 참고한 계산기 네 곳의 방식 중 하나를 고른다
function makePane(pane) {
  const b = book();
  const names = Object.keys(b).sort((x, y) => x.localeCompare(y, "ko"));
  if (!names.length) { pane.innerHTML = `<section class="card"><h3>공장 1회 손익</h3><p>먼저 <a href="#recipes">레시피 책</a>에 만들 것을 넣어 주세요.</p></section>`; return; }
  pane.innerHTML = `<div class="split"><section class="card"><h3>공장 1회 손익</h3><p class="muted pane-desc">공장 기계를 한 번 돌릴 때 매출·비용·순이익입니다. 이 앱의 공장 손익은 여기 한 곳에서만 계산합니다.</p><a class="pane-link" href="#craft">여러 단계 재료의 양·시간표 → 제작 계획</a>
    <label class="f" for="m-rule">계산 방식</label><select id="m-rule" data-k="mRule">${Object.entries(rf.MAKE_RULES).map(([k, r]) => `<option value="${k}">${r.name}</option>`).join("")}</select>
    <p class="muted notice" id="m-rule-note"></p>
    <label class="f" for="m-item">만들 것(레시피 책)</label><select id="m-item" data-k="mItem">${names.map((n) => `<option ${n === "타임리프" ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
    <div class="row"><div><label class="f" for="m-skill">내 기술 수치</label><input id="m-skill" data-k="mSkill" type="number" min="0" value="401" inputmode="numeric"></div>
    <div><label class="f" for="m-min">제조 시간(분)</label><input id="m-min" data-k="mMin" type="number" min="0" value="30" inputmode="numeric"></div></div>
    <span class="f">기계 대수(1대가 한 번에 만드는 기본 개수별)</span>
    <div class="price-grid three">${[5, 6, 7, 8, 9, 10].map((o) => `<label class="f">${o}개짜리<input type="number" min="0" inputmode="numeric" data-k="mM${o}" value="${o === 5 ? 1 : ""}" placeholder="0"></label>`).join("")}</div>
    <label class="f" for="m-price">완성품 396개 값(만 골드, 비우면 레시피 책의 개당 값)</label><input id="m-price" data-k="mPrice" type="number" min="0" inputmode="numeric">
    <span class="f">재료 396개 값(만 골드)</span><div class="price-grid" id="m-mats"></div>
    <div class="row"><div><label class="f" for="m-wage">1인당 알바비(만 골드)</label><input id="m-wage" data-k="mWage" type="number" min="0" value="0" inputmode="numeric"></div>
    <div><label class="check"><input type="checkbox" id="m-nowage" data-k="mNoWage"> 맞품(알바비 0)</label></div></div>
    <div class="row"><div><label class="f" for="m-p1">의상 제조+1 확률(%)</label><input id="m-p1" data-k="mP1" type="number" min="0" value="0" inputmode="decimal"></div>
    <div><label class="f" for="m-p2">물뿌리개 +1 확률(%)</label><input id="m-p2" data-k="mP2" type="number" min="0" value="0" inputmode="decimal"></div></div>
    <label class="f" for="m-p3">조경 제조+1 확률(%)</label><input id="m-p3" data-k="mP3" type="number" min="0" value="0" inputmode="decimal">
  </section><section class="card" aria-live="polite"><div class="stat-grid">
      <div class="stat wide"><span>전체 기계 1회 예상 생산량(기본+품앗이+추가)</span><b id="m-qty">—</b></div><div class="stat"><span>매출</span><b id="m-rev">—</b></div>
      <div class="stat"><span>재료비</span><b id="m-mat">—</b></div><div class="stat"><span>알바비</span><b id="m-wages">—</b></div>
      <div class="stat"><span>제조비·가동비</span><b id="m-run">—</b></div><div class="stat"><span>총 비용</span><b id="m-cost">—</b></div><div class="stat"><span>1개당 원가</span><b id="m-unit">—</b></div><div class="stat"><span>396개 원가</span><b id="m-bulk">—</b></div><div class="stat"><span>비용 대비 수익률</span><b id="m-roi">—</b></div></div>
    <div class="muted">한 번 순이익</div><div class="big" id="m-net">—</div><p class="muted" id="m-hour"></p>
    <p class="muted notice">재료비는 기본 생산량에만 듭니다. 레시피의 '골드'는 생산품 1개당 제조비로 씁니다.</p></section></div>${srcLine("timeleafMake")}`;
  const drawMats = () => {
    const r = b[$("#m-item").value];
    $("#m-mats").innerHTML = Object.keys(r?.inputs ?? {}).filter((m) => m !== "골드").map((m) => `<label class="f">${esc(m)}<input type="number" min="0" inputmode="numeric" data-k="mMat:${esc(m)}" placeholder="0"></label>`).join("") || `<p class="muted">재료가 없는 레시피입니다.</p>`;
    fill(pane, "calc");
  };
  const calc = () => {
    const rule = $("#m-rule").value, r = b[$("#m-item").value];
    $("#m-rule-note").textContent = rf.MAKE_RULES[rule].note;
    if (!r) return;
    const machines = {};
    for (const o of [5, 6, 7, 8, 9, 10]) { const n = num(pane.querySelector(`[data-k="mM${o}"]`).value); if (n > 0) machines[o] = Math.floor(n); }
    const matEach = Object.entries(r.inputs ?? {}).filter(([m]) => m !== "골드").reduce((s, [m, k]) => s + k * (num(pane.querySelector(`[data-k="mMat:${CSS.escape(m)}"]`)?.value) ?? 0) * MAN / rf.BULK, 0);
    const res = rf.makeProfit({ rule, skill: v("#m-skill") ?? 0, machines, price: v("#m-price") != null ? v("#m-price") * MAN / rf.BULK : r.price ?? 0, matEach, feeEach: r.inputs?.["골드"] ?? 0,
      wage: (v("#m-wage") ?? 0) * MAN, noWage: $("#m-nowage").checked, extraPcts: [v("#m-p1") ?? 0, v("#m-p2") ?? 0, v("#m-p3") ?? 0], minutes: v("#m-min") ?? 0 });
    $("#m-qty").textContent = `${fmt(res.base)}+${fmt(res.pumasi)}+${Math.round(res.extra * 100) / 100} = ${Math.round(res.total * 100) / 100}개 (${res.hands}손)`;
    $("#m-rev").textContent = gold(res.revenue); $("#m-mat").textContent = gold(res.material); $("#m-wages").textContent = gold(res.wages);
    $("#m-run").textContent = gold(res.run); $("#m-cost").textContent = gold(res.cost); $("#m-roi").textContent = pct(res.onCost); $("#m-net").textContent = gold(res.net);
    const unit = res.total > 0 ? res.cost / res.total : null; // 알바비·가동비까지 넣은 원가
    $("#m-unit").textContent = unit == null ? "생산량 0" : gold(unit); $("#m-bulk").textContent = unit == null ? "—" : gold(unit * rf.BULK);
    const emptyMat = [...pane.querySelectorAll('[data-k^="mMat:"]')].filter((el) => el.value === "").map((el) => el.dataset.k.slice(5));
    $("#m-hour").textContent = (res.perHour == null ? "제조 시간을 넣으면 시간당 순이익이 나옵니다." : `시간당 순이익 ${gold(res.perHour)}`) + (emptyMat.length ? ` 재료 값이 비어 0으로 계산: ${emptyMat.join(", ")}.` : "");
  };
  fill(pane, "calc");
  if (!b[$("#m-item").value]) $("#m-item").value = b["타임리프"] ? "타임리프" : names[0] ?? ""; // 저장된 품목이 레시피 책에서 지워졌으면 기본값
  drawMats();
  pane.addEventListener("input", (e) => {
    const el = e.target.closest("[data-k]");
    if (el) store.patch("calc", { [el.dataset.k]: el.type === "checkbox" ? el.checked : el.value });
    if (e.target.id === "m-item") drawMats();
    calc();
  });
  calc();
}

// 강화 도우미(Farmformation 공식)
function enhancePane(pane) {
  pane.innerHTML = `<div class="split"><section class="card"><h3>강화</h3><p class="muted pane-desc">장비를 목표 강까지 올릴 때 성공 확률과 기대 순익입니다.</p>
    <div class="row"><div><label class="f" for="e-kind">장비</label><select id="e-kind" data-k="eKind"><option value="normal">일반(내구 10)</option><option value="tough">튼튼(내구 12)</option></select></div>
    <div><label class="check"><input type="checkbox" id="e-prot" data-k="eProt"> 보호제 사용(+20%p)</label></div></div>
    <div class="row"><div><label class="f" for="e-from">시작 강</label><input id="e-from" data-k="eFrom" type="number" min="0" max="9" value="0" inputmode="numeric"></div>
    <div><label class="f" for="e-to">목표 강</label><input id="e-to" data-k="eTo" type="number" min="1" max="10" value="5" inputmode="numeric"></div></div>
    <div class="row"><div><label class="f" for="e-start">시작 장비 값(억)</label><input id="e-start" data-k="eStart" type="number" min="0" step="0.1" value="40" inputmode="decimal"></div>
    <div><label class="f" for="e-pc">보호제 한 번 값(억)</label><input id="e-pc" data-k="ePc" type="number" min="0" step="0.1" value="1.5" inputmode="decimal"></div></div>
    <div class="row"><div><label class="f" for="e-salv">실패 때 회수(억)</label><input id="e-salv" data-k="eSalv" type="number" min="0" step="0.1" value="20" inputmode="decimal"></div>
    <div><label class="f" for="e-sell">목표 장비 판매가(억)</label><input id="e-sell" data-k="eSell" type="number" min="0" step="0.1" value="150" inputmode="decimal"></div></div>
  </section><section class="card" aria-live="polite"><div class="stat-grid">
      <div class="stat"><span>성공 확률</span><b id="e-succ">—</b></div><div class="stat"><span>한 번 도전 비용</span><b id="e-cost">—</b></div>
      <div class="stat"><span>성공 1개당 순익</span><b id="e-ps">—</b></div><div class="stat"><span>손익분기 판매가</span><b id="e-be">—</b></div></div>
    <div class="muted">기대 순익</div><div class="big" id="e-net">—</div>
    <p class="muted notice">실패는 하락과 파괴를 가리지 않고 '돌려받는 값'으로 봅니다(원래 계산기와 같은 가정).</p></section></div>${srcLine("enhance")}`;
  persist(pane, "calc");
  const eok = (x) => `${(Math.round(x * 100) / 100).toLocaleString("ko-KR")}억`;
  const calc = () => {
    const from = v("#e-from") ?? 0, to = v("#e-to") ?? 1;
    const r = rf.enhance({ tough: $("#e-kind").value === "tough", from, to, protect: $("#e-prot").checked, start: v("#e-start") ?? 0, protectCost: v("#e-pc") ?? 0, salvage: v("#e-salv") ?? 0, sell: v("#e-sell") ?? 0 });
    if (!r) { ["#e-cost", "#e-ps", "#e-be", "#e-net"].forEach((id) => ($(id).textContent = "—")); $("#e-succ").textContent = "시작 0~9강, 목표는 시작보다 높고 10강 이하(정수)"; return; }
    $("#e-succ").textContent = `${(r.success * 100).toFixed(1)}%`; $("#e-cost").textContent = eok(r.cost);
    $("#e-ps").textContent = eok(r.perSuccess); $("#e-be").textContent = eok(r.breakeven); $("#e-net").textContent = eok(r.net);
  };
  pane.addEventListener("input", calc); calc();
}

// 보따 증식(지금이양 님 엑셀)
function boddaPane(pane) {
  pane.innerHTML = `<div class="split"><section class="card"><h3>보따 증식</h3><p class="muted pane-desc">보따에서 나온 레알로 보따를 계속 사 모을 때 목표 개수까지 걸리는 기간입니다.</p>
    <div class="row"><div><label class="f" for="b-have">가진 보따 수</label><input id="b-have" data-k="bHave" type="number" min="0" value="100" inputmode="numeric"></div>
    <div><label class="f" for="b-goal">목표 보따 수</label><input id="b-goal" data-k="bGoal" type="number" min="1" value="365" inputmode="numeric"></div></div>
    <label class="f" for="b-other">보따 말고 하루 평균 레알</label><input id="b-other" data-k="bOther" type="number" min="0" value="15" inputmode="decimal">
    <p class="muted notice">보따 말고 받는 레알 예: 금동이(15 또는 25), 일일·도전 퀘스트, 현조, 복박(100개당 8레알), 직접 결제(원래 엑셀의 메모).</p>
  </section><section class="card" aria-live="polite"><div class="muted">걸리는 기간</div><div class="big" id="b-days">—</div><p id="b-when" class="muted"></p>
    <p class="muted notice">보따 1개가 하루 1레알을 주고, 레알 365개가 모일 때마다 보따를 1개 더 산다고 보고 계산합니다(원래 엑셀의 공식).</p></section></div>${srcLine("bodda")}`;
  persist(pane, "calc");
  const calc = () => {
    const d = rf.boddaDays(v("#b-have") ?? 0, v("#b-goal") ?? 0, v("#b-other") ?? 0);
    if (d == null) { $("#b-days").textContent = "계산 불가"; $("#b-when").textContent = `가진 보따와 다른 레알이 모두 0이거나, 목표와 가진 수의 차이가 ${fmt(rf.BODDA_MAX)}개를 넘습니다.`; return; }
    $("#b-days").textContent = `${Math.floor(d / 365)}년 ${Math.round(d % 365)}일 (${fmt(d)}일)`;
    $("#b-when").textContent = d ? `오늘부터 세면 ${new Date(Date.now() + d * 864e5).toLocaleDateString("ko-KR")} 무렵` : "이미 목표에 닿았습니다.";
  };
  pane.addEventListener("input", calc); calc();
}

// 고옷 도박(지금이양 님 엑셀): 레알 1개의 가치
function gootPane(pane) {
  const items = [["sun", "튼썬"], ["shirt", "튼셔츠"], ["pants", "튼바지"], ["helm", "튼헬"], ["shoes", "튼슛"], ["jjol", "튼쫄"]];
  pane.innerHTML = `<div class="split"><section class="card"><h3>고옷 도박</h3><p class="muted pane-desc">고옷 도박으로 따져 본 레알 1개의 가치입니다.</p><span class="f">튼튼 의상 값(억 골드)</span>
    <div class="price-grid">${items.map(([k, n]) => `<label class="f">${n}<input type="number" min="0" step="0.1" inputmode="decimal" data-k="g-${k}" value="${["sun", "shirt", "pants"].includes(k) ? 70 : 10}"></label>`).join("")}</div>
    <label class="f" for="g-goot">고옷 1개 값(억 골드)</label><input id="g-goot" data-k="g-goot" type="number" min="0" step="0.01" value="0.75" inputmode="decimal">
  </section><section class="card" aria-live="polite"><div class="muted">레알 1개의 가치</div><div class="big" id="g-val">—</div><p class="muted" id="g-man"></p>
    <p class="muted notice">레알 ${fmt(rf.GOOT.reals)}개를 쓸 때 튼튼 의상이 썬·셔츠·바지 ${rf.GOOT.expect.sun}개씩, 헬 ${rf.GOOT.expect.helm}개, 슛·쫄 ${rf.GOOT.expect.shoes}개씩 나오고 고옷 ${fmt(rf.GOOT.gootUsed)}개가 든다고 보는 원래 엑셀의 상수로 계산합니다(미확인).</p></section></div>${srcLine("goot")}`;
  persist(pane, "calc");
  const calc = () => {
    const prices = Object.fromEntries(items.map(([k]) => [k, num(pane.querySelector(`[data-k="g-${k}"]`).value) ?? 0]));
    const r = rf.gootValue(prices, v("#g-goot") ?? 0);
    $("#g-val").textContent = `${r.toFixed(4)}억 골드`;
    $("#g-man").textContent = `= 약 ${gold(r * 1e8)}. 이 값보다 레알을 싸게 살 수 있으면 도박이 이득입니다.`;
  };
  pane.addEventListener("input", calc); calc();
}

// 의상 시뮬레이션(지금이양 님 엑셀, 원 출처 분충 님): 의상을 바꾸면 체력·기술이 얼마가 되나
function costumePane(pane) {
  const SLOT = { hat: "모자", top: "상의", bottom: "하의" }, T = G.costume;
  const DEF = { c: ["체고마초", 10, "향추체"], n: ["기고마초", 10, "향추기"] };
  const side = (w, title) => `<fieldset class="card"><legend>${title}</legend>${rf.COSTUME_SLOTS.map((s) => `<div class="row three-col">
      <div><label class="f" for="u-${w}-${s}">${SLOT[s]}</label><select id="u-${w}-${s}" data-k="u-${w}-${s}">${T.slots[s].map(([n]) => `<option ${n === DEF[w][0] ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
      <div><label class="f" for="u-${w}-${s}-lv">강화</label><input id="u-${w}-${s}-lv" data-k="u-${w}-${s}-lv" type="number" min="0" max="10" value="${DEF[w][1]}" inputmode="numeric"></div>
      <div><label class="f" for="u-${w}-${s}-opt">옵션</label><select id="u-${w}-${s}-opt" data-k="u-${w}-${s}-opt">${Object.entries(rf.COSTUME_OPTS).map(([k, t]) => `<option value="${k}" ${k === DEF[w][2] ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>`).join("")}
      <label class="check"><input type="checkbox" id="u-${w}-set" data-k="u-${w}-set" checked> 세트 옵션 켬</label>
      <p class="muted" id="u-${w}-sum" aria-live="polite"></p></fieldset>`;
  pane.innerHTML = `<div class="split"><section class="card"><h3>의상 시뮬레이션</h3><p class="muted pane-desc">지금 입은 의상을 다른 의상으로 바꾸면 체력·기술이 얼마가 되는지 봅니다.</p>
    <div class="row"><div><label class="f" for="u-hp">지금 내 체력</label><input id="u-hp" data-k="u-hp" type="number" min="0" value="1850" inputmode="numeric"></div>
    <div><label class="f" for="u-sk">지금 내 기술</label><input id="u-sk" data-k="u-sk" type="number" min="0" value="539" inputmode="numeric"></div></div>
    ${side("c", "지금 입은 의상")}${side("n", "바꿀 의상")}</section>
  <section class="card" aria-live="polite"><div class="stat-grid"><div class="stat"><span>바꾼 뒤 체력</span><b id="u-new-hp">—</b></div><div class="stat"><span>바꾼 뒤 기술</span><b id="u-new-sk">—</b></div></div>
    <p id="u-err"></p>
    <p class="muted notice">옵션(추체·추기·향추체·향추기)은 5강부터 붙습니다. 향추는 머리장식·장갑·부츠 계열과 메카닉·고마초 의상에만 붙습니다. 세 벌의 세트 번호가 같으면 가장 낮은 강화로 세트 옵션 단계(1·5·7·9·10)를 정합니다. 원래 엑셀이 상의 향추체를 검사할 때 모자 칸을 보는 실수가 있어 이 앱은 상의 칸을 봅니다.</p></section></div>${srcLine("costume")}`;
  persist(pane, "calc");
  const read = (w) => rf.COSTUME_SLOTS.map((s) => ({ name: $(`#u-${w}-${s}`).value, lv: num($(`#u-${w}-${s}-lv`).value), opt: $(`#u-${w}-${s}-opt`).value }));
  const calc = () => {
    const c = rf.costumeStats(T, read("c"), $("#u-c-set").checked), n = rf.costumeStats(T, read("n"), $("#u-n-set").checked);
    const sum = (r) => (r.error ? `<span class="short">${esc(r.error)}</span>` : `의상 합: 체력 ${fmt(r.hp)} · 기술 ${fmt(r.skill)}${r.set[0] || r.set[1] ? ` (세트 +${r.set[0] || r.set[1]})` : ""}`);
    $("#u-c-sum").innerHTML = sum(c); $("#u-n-sum").innerHTML = sum(n);
    const bad = c.error ? `지금 입은 의상: ${c.error}` : n.error ? `바꿀 의상: ${n.error}` : "";
    $("#u-err").innerHTML = bad ? `<span class="short">${esc(bad)}. 옵션은 5강부터, 향추는 정해진 의상에만 붙습니다.</span>` : "";
    if (bad) { $("#u-new-hp").textContent = $("#u-new-sk").textContent = "—"; return; }
    const hp = (v("#u-hp") ?? 0) - c.hp + n.hp, sk = (v("#u-sk") ?? 0) - c.skill + n.skill;
    const d = (x) => (x > 0 ? ` (+${fmt(x)})` : x < 0 ? ` (${fmt(x)})` : "");
    $("#u-new-hp").textContent = fmt(hp) + d(n.hp - c.hp); $("#u-new-sk").textContent = fmt(sk) + d(n.skill - c.skill);
  };
  pane.addEventListener("input", calc); calc();
}

function cropPane(pane) {
  pane.innerHTML = `<div class="split"><section class="card"><h3>작물 재배 수익</h3><p class="muted pane-desc">씨앗·모종으로 그냥 키울 때 밭 수익과 수확 시각입니다. </p><a class="pane-link" href="#calc?tamjak">타임리프로 바로 수확할 때 → 탐작(타임 수확)</a>
    <label class="f" for="crop">작물</label><select id="crop" data-k="crop">${G.crops.map((c, i) => `<option value="${i}">${c.name} (${c.category})</option>`).join("")}</select>
    <span class="f">등급</span><div class="chips" id="grades">${G.grades.map((g, i) => `<button data-i="${i}">${g.name}</button>`).join("")}</div>
    <div id="custom-wrap" hidden><label class="f" for="custom">이 등급의 개당 가격(직접 입력, 배율 미확인)</label><input id="custom" data-k="custom" type="number" min="0" inputmode="numeric"></div>
    <div class="row"><div><label class="f" for="mode">심는 것</label><select id="mode" data-k="mode"><option value="seed">씨앗</option><option value="seedling">모종</option></select></div>
    <div><label class="f" for="fields">밭 수</label><input id="fields" data-k="fields" type="number" min="1" value="10" inputmode="numeric"></div></div>
    <div class="row"><div><label class="f" for="yield">밭당 수확량(미확인)</label><input id="yield" data-k="yield" type="number" min="0" step="0.1" value="1" inputmode="decimal"></div>
    <div><label class="f" for="mult">재배 장소(배율, 위키)</label><select id="mult" data-k="mult">${G.yieldMultipliers.map((m) => `<option value="${m.id}">${m.name} ×${m.mult}</option>`).join("")}</select></div></div>
    <label class="f" for="cost">한 번 키우는 비용(씨앗·거름 등, 골드)</label><input id="cost" data-k="cost" type="number" min="0" value="0" inputmode="numeric">
    <label class="f" for="planted">심은 시각</label><input id="planted" data-k="planted" type="datetime-local" value="${nowLocal()}">
  </section>
  <section class="card" aria-live="polite">
    <div class="stat-grid">
      <div class="stat"><span>수확 시각</span><b id="r-time">—</b></div>
      <div class="stat"><span>개당 판매 기준가</span><b id="r-price">—</b></div>
      <div class="stat"><span>수확량</span><b id="r-qty">—</b></div>
      <div class="stat"><span>순이익</span><b id="r-net">—</b></div>
    </div>
    <div class="muted">시간당 순이익</div><div class="big" id="r-gph">—</div>
    <p class="muted" id="r-note"></p>
    <button class="btn accent" id="add-alarm" type="button">수확 알림 등록</button>
    <p class="muted notice">${G.meta.note} 시세는 기준가의 1/4~4배로 움직인다는 위키 설명이 있습니다(미확인). 배율 출처: 우만위키(CC BY-NC-SA 2.0 KR).</p></section></div>${srcLine("crop")}`;
  persist(pane, "calc");
  const saved = store.get("calc");
  let gi = saved.grade != null ? Number(saved.grade) : G.grades.findIndex((g) => g.id === "top");
  const markGrade = () => $("#grades").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.i) === gi));
  let harvest = null;
  const calc = () => {
    const crop = G.crops[$("#crop").value] ?? G.crops[0], grade = G.grades[gi];
    $("#custom-wrap").hidden = !(grade.mult == null && !grade.usePrice);
    let minutes;
    try { minutes = growMinutes(crop, $("#mode").value); $("#r-note").textContent = ""; }
    catch (e) { $("#r-note").textContent = e.message + " 씨앗으로 계산합니다."; minutes = crop.seedMin; }
    const price = unitPrice(crop, grade, num($("#custom").value));
    const mult = G.yieldMultipliers.find((m) => m.id === $("#mult").value)?.mult ?? 1;
    const r = cropProfit({ priceEach: price, perField: Number($("#yield").value) || 0, fields: Number($("#fields").value) || 0, growMinutes: minutes, yieldMul: mult, costPerRun: Number($("#cost").value) || 0 });
    const planted = new Date($("#planted").value);
    harvest = isNaN(planted) ? null : harvestAt(planted, minutes);
    $("#r-time").textContent = harvest ? hm(harvest) : "—";
    $("#r-price").textContent = price == null ? "가격을 넣으세요" : `${fmt(price)} G`;
    $("#r-qty").textContent = `${fmt(Math.floor((Number($("#yield").value) || 0) * (Number($("#fields").value) || 0) * mult + 1e-9))}개`;
    $("#r-net").textContent = r.net == null ? "—" : `${fmt(r.net)} G`;
    $("#r-gph").textContent = r.perHour == null ? "—" : `${fmt(r.perHour)} G/시간`;
  };
  pane.addEventListener("input", calc);
  $("#grades").onclick = (e) => { if (!e.target.dataset.i) return; gi = Number(e.target.dataset.i); store.patch("calc", { grade: gi }); markGrade(); calc(); };
  $("#add-alarm").onclick = () => {
    if (!harvest || harvest <= new Date()) return toast("수확 시각이 이미 지났습니다");
    addAlarm({ label: `${G.crops[$("#crop").value].name} 수확`, repeat: "once", at: harvest.toISOString() });
    toast("알림에 등록했습니다");
  };
  markGrade(); calc();
}

function salePane(pane) {
  pane.innerHTML = `<div class="split"><section class="card"><h3>판매 비교</h3><p class="muted pane-desc">같은 원물을 그대로 팔 때, 가공해서 팔 때, 주문으로 낼 때를 견줍니다.</p>
    <div class="row"><div><label class="f" for="s-qty">원물 수량</label><input id="s-qty" data-k="sQty" type="number" min="0" value="100" inputmode="numeric"></div>
    <div><label class="f" for="s-raw">원물 개당 시세</label><input id="s-raw" data-k="sRaw" type="number" min="0" inputmode="numeric" placeholder="골드"></div></div>
    <h3>가공해서 팔 때</h3>
    <div class="row"><div><label class="f" for="s-out">가공품 수량</label><input id="s-out" data-k="sOut" type="number" min="0" inputmode="numeric"></div>
    <div><label class="f" for="s-price">가공품 개당 값</label><input id="s-price" data-k="sPrice" type="number" min="0" inputmode="numeric"></div></div>
    <div class="row"><div><label class="f" for="s-cost">다른 재료비·알바비</label><input id="s-cost" data-k="sCost" type="number" min="0" value="0" inputmode="numeric"></div>
    <div><label class="f" for="s-min">가공 시간(분)</label><input id="s-min" data-k="sMin" type="number" min="0" inputmode="numeric"></div></div>
    <h3>주문(납품)으로 낼 때</h3>
    <label class="f" for="s-reward">받는 보상(골드로 환산)</label><input id="s-reward" data-k="sReward" type="number" min="0" inputmode="numeric">
  </section><section class="card" aria-live="polite"><h3>비교 결과</h3><ol class="rank" id="s-list"></ol>
    <p class="muted notice">값은 모두 직접 넣습니다. 가공품 값·주문 보상은 공개 자료에서 확인하지 못했습니다.</p></section></div>`;
  persist(pane, "calc");
  const NAME = { raw: "원물로 팔기", processed: "가공해서 팔기", order: "주문으로 내기" };
  const calc = () => {
    const list = compareSale({
      qty: num($("#s-qty").value), rawPrice: num($("#s-raw").value),
      processed: { outQty: num($("#s-out").value), price: num($("#s-price").value), cost: num($("#s-cost").value) ?? 0, minutes: num($("#s-min").value) },
      order: num($("#s-reward").value) == null ? null : { reward: num($("#s-reward").value) },
    });
    $("#s-list").innerHTML = list.map((r, i) => `<li class="card${i === 0 && r.net != null ? " best" : ""}"><b>${NAME[r.way]}</b> <span class="big">${r.net == null ? "값을 넣으세요" : `${fmt(r.net)} G`}</span>${r.perHour != null ? `<span class="muted"> · ${fmt(r.perHour)} G/시간</span>` : ""}</li>`).join("");
  };
  pane.addEventListener("input", calc);
  calc();
}

// ---------- 레시피 책 ----------
const book = () => store.get("recipes").book ?? structuredClone(G.defaultRecipes);
const saveBook = (b) => store.patch("recipes", { book: b });

function renderRecipes(view) {
  const st = store.get("recipes");
  const favs = new Set(st.favs ?? []);
  let q = st.q ?? "", onlyFav = !!st.onlyFav, editing = null;
  view.innerHTML = `<section class="card"><h3>레시피 책</h3>
      <p class="muted notice">가공품 레시피·제조 시간·값은 공개 자료에 거의 없어 직접 채웁니다. 이 기기에만 저장되고, 재료 시세와 손익은 계산 › 공장 1회 손익에서 넣습니다. 아래 '내보내기'로 다른 사람과 나눌 수 있습니다.</p>
      <input id="r-q" type="search" placeholder="레시피 검색" aria-label="레시피 검색" value="${esc(q)}">
      <div class="chips"><button id="r-fav" aria-pressed="${onlyFav}">★ 즐겨찾기만</button><button id="r-new" class="accent">+ 레시피 추가</button></div></section>
    <div id="r-form"></div><div id="r-list"></div>
    <section class="card"><h3>내보내기 · 가져오기</h3>
      <button class="btn ghost" id="r-export" type="button">내보내기(글자 복사)</button>
      <label class="f" for="r-json">가져올 글자를 붙여 넣으세요</label><textarea id="r-json" rows="4" placeholder='{"품목": {"facility": "...", "minutes": 20, "inputs": {"재료": 1}}}'></textarea>
      <button class="btn" id="r-import" type="button">가져오기</button></section>${srcLine("recipes")}`
    + resetBtn("레시피 책 초기화");
  const save = () => store.patch("recipes", { favs: [...favs], q, onlyFav });
  const draw = () => {
    const b = book();
    const names = Object.keys(b).filter((n) => n.includes(q) && (!onlyFav || favs.has(n))).sort((x, y) => favs.has(y) - favs.has(x) || x.localeCompare(y, "ko"));
    $("#r-list").innerHTML = names.map((n) => {
      const r = b[n];
      return `<section class="card recipe"><h3><button class="fav" type="button" data-fav="${esc(n)}" aria-pressed="${favs.has(n)}" aria-label="${esc(n)} 즐겨찾기">★</button> ${esc(n)} ${badge(r.mine ? "mine" : r.verified ?? "mine")}</h3>
        <p>${esc(r.facility || "시설 비어 있음")} · ${r.minutes ? dur(r.minutes) : "<b class=\"short\">시간 비어 있음</b>"}${r.price != null ? ` · 개당 ${fmt(r.price)} G` : ""}</p>
        <p class="muted">재료(1개당): ${Object.entries(r.inputs ?? {}).map(([m, k]) => `${esc(m)} ${fmt(k)}`).join(", ") || "없음"}</p>
        ${r.note ? `<p class="muted notice">${esc(r.note)}</p>` : ""}${r.source ? `<p class="muted">출처 ${r.source.split("·").map((k) => G.sources[k] ? `<a href="${G.sources[k].url}" target="_blank" rel="noopener">${k}</a>` : k).join("·")}</p>` : ""}
        <div class="row"><button class="btn ghost" data-edit="${esc(n)}" type="button">고치기</button><button class="btn ghost del" data-del="${esc(n)}" type="button">지우기</button></div></section>`;
    }).join("") || `<section class="card"><p class="muted">${onlyFav ? "즐겨찾기한 레시피가 없습니다." : "맞는 레시피가 없습니다. '+ 레시피 추가'로 넣어 보세요."}</p></section>`;
  };
  const form = (name) => {
    editing = name;
    const r = name ? book()[name] : { facility: "", minutes: null, inputs: { "": 1 }, price: null };
    const rows = Object.entries(r.inputs ?? {});
    $("#r-form").innerHTML = `<section class="card"><h3>${name ? "레시피 고치기" : "새 레시피"}</h3>
      <label class="f" for="f-name">완성품 이름</label><input id="f-name" value="${esc(name ?? "")}" required>
      <div class="row"><div><label class="f" for="f-fac">제조 시설</label><input id="f-fac" value="${esc(r.facility)}" placeholder="예: 입자가속기"></div>
      <div><label class="f" for="f-min">한 번 제조 시간(분)</label><input id="f-min" type="number" min="0" inputmode="numeric" value="${r.minutes ?? ""}"></div></div>
      <label class="f" for="f-price">완성품 개당 값(공장 1회 손익의 기본값, 모르면 비움)</label><input id="f-price" type="number" min="0" inputmode="numeric" value="${r.price ?? ""}">
      <span class="f">재료(완성품 1개당)</span><div id="f-inputs">${(rows.length ? rows : [["", 1]]).map(([m, k]) => inputRow(m, k)).join("")}</div>
      <button class="btn ghost" id="f-add" type="button">+ 재료 줄</button>
      <div class="row"><button class="btn ghost" id="f-cancel" type="button">취소</button><button class="btn accent" id="f-save" type="button">저장</button></div></section>`;
    $("#f-add").onclick = () => $("#f-inputs").insertAdjacentHTML("beforeend", inputRow("", 1));
    $("#f-inputs").onclick = (e) => { if (e.target.dataset.rm != null) e.target.closest(".row").remove(); };
    $("#f-cancel").onclick = () => { $("#r-form").innerHTML = ""; editing = null; };
    $("#f-save").onclick = () => {
      const n = $("#f-name").value.trim();
      if (!n || n === "__proto__") return toast("완성품 이름을 넣어 주세요");
      const inputs = {};
      $("#f-inputs").querySelectorAll(".row").forEach((row) => { const m = $("input", row).value.trim().slice(0, 40), k = num($("input[type=number]", row).value); if (m && m !== "__proto__" && k > 0 && (m === "골드" || Number.isInteger(k))) inputs[m] = k; });
      const b = book();
      if (editing && editing !== n) delete b[editing];
      b[n] = { facility: $("#f-fac").value.trim(), minutes: num($("#f-min").value), price: num($("#f-price").value), inputs, mine: true };
      saveBook(b); $("#r-form").innerHTML = ""; editing = null; toast("저장했습니다"); draw();
    };
    $("#f-name").focus();
  };
  const inputRow = (m, k) => `<div class="row"><input aria-label="재료 이름" placeholder="재료 이름" value="${esc(m)}"><input type="number" min="0" inputmode="numeric" aria-label="개수" value="${k ?? ""}"><button class="btn ghost" type="button" data-rm aria-label="이 재료 줄 지우기">×</button></div>`;
  $("#r-q").oninput = (e) => { q = e.target.value.trim(); save(); draw(); };
  $("#r-fav").onclick = (e) => { onlyFav = !onlyFav; e.target.setAttribute("aria-pressed", onlyFav); save(); draw(); };
  $("#r-new").onclick = () => form(null);
  $("#r-list").onclick = async (e) => {
    const { fav, edit, del } = e.target.dataset;
    if (fav) { favs.has(fav) ? favs.delete(fav) : favs.add(fav); save(); draw(); }
    if (edit) form(edit);
    if (del && (await confirmBox("레시피 지우기", `'${del}' 레시피를 지울까요?`))) { const b = book(); delete b[del]; saveBook(b); draw(); }
  };
  $("#r-export").onclick = async () => {
    const text = JSON.stringify(book(), null, 1);
    $("#r-json").value = text;
    try { await navigator.clipboard.writeText(text); toast("복사했습니다. 메신저에 붙여 넣어 나누세요"); } catch { toast("아래 칸의 글자를 길게 눌러 복사하세요"); }
  };
  $("#r-import").onclick = async () => {
    let got;
    try { got = parseBook($("#r-json").value); } catch (err) { return toast(`가져오지 못했습니다: ${err.message}`); }
    const n = Object.keys(got).length;
    if (!(await confirmBox("레시피 가져오기", `${n}개를 가져옵니다. 같은 이름은 덮어씁니다.`))) return;
    saveBook({ ...book(), ...got }); $("#r-json").value = ""; toast(`${n}개를 가져왔습니다`); draw();
  };
  onReset("recipes", () => renderRecipes(view), "레시피 책");
  draw();
}

// 가져오기는 남이 준 글자라 모양을 확인하고 필요한 칸만 남긴다
function parseBook(text) {
  const raw = JSON.parse(text);
  const plain = (o) => o && typeof o === "object" && !Array.isArray(o);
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
      if (!name(m) || name(m) === "__proto__" || !(Number.isFinite(Number(k)) && Number(k) > 0 && (name(m) === "골드" || Number.isInteger(Number(k))))) { ok = false; break; }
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

// ---------- 제작(공장 제조 계산기) ----------
function renderCraft(view) {
  const b = book();
  const names = Object.keys(b).sort((x, y) => x.localeCompare(y, "ko"));
  if (!names.length) {
    view.innerHTML = `<section class="card"><h3>제작 계획</h3><p>먼저 <a href="#recipes">레시피 책</a>에 만들 것을 넣어 주세요.</p></section>` + resetBtn("제작 화면 초기화");
    onReset("craft", () => renderCraft(view), "제작 화면");
    return;
  }
  const st = store.get("craft");
  let targets = (st.targets ?? [[names[0], 10]]).filter(([n]) => b[n]);
  if (!targets.length) targets = [[names[0], 10]];
  const facilities = st.facilities ?? {}, stock = st.stock ?? {};
  let buy = new Set(st.buy ?? []);
  const save = () => store.patch("craft", { targets, facilities, stock, buy: [...buy] });
  view.innerHTML = `<section class="card"><h3>제작 계획</h3><p class="muted pane-desc">여러 단계 재료를 모으려면 무엇을 얼마나 구해야 하는지, 공장 시간표와 끝나는 시각을 봅니다. 손익은 계산하지 않습니다.</p></section>
    <section class="card"><h3>만들 것</h3><div id="c-targets"></div><button class="btn ghost" id="c-add" type="button">+ 만들 것 추가</button></section>
    <section class="card"><h3>공장 설정</h3><p class="muted notice">건물당 칸(기본 5, 레알 업그레이드 최대 10)은 재료를 쓰고, 품앗이·고양이로 늘어난 개수는 재료 없이 더 나옵니다(위키 규칙, 미확인). 계획은 확실한 개수로 세우고 고양이는 범위로만 보여 줍니다. 그래서 공장 1회 손익의 예상 개수(내 기술·확률 반영)와 다를 수 있습니다.</p><div id="c-fac"></div></section>
    <section class="card"><h3>창고 보유량</h3><p class="muted notice">가진 만큼 빼고 계산합니다. 중간 재료를 사서 쓸 거면 '사서 씀'을 켜세요.</p><div id="c-stock"></div></section>
    <section class="card" aria-live="polite"><h3>결과</h3><div id="c-out"></div></section>` + resetBtn("제작 화면 초기화");
  const drawTargets = () => {
    $("#c-targets").innerHTML = targets.map(([n, k], i) => `<div class="row target"><select data-ti="${i}" aria-label="만들 것">${names.map((x) => `<option ${x === n ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>
      <input type="number" min="1" inputmode="numeric" data-tq="${i}" value="${k}" aria-label="개수"><button class="btn ghost" type="button" data-trm="${i}" aria-label="이 줄 지우기">×</button></div>`).join("");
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
    const keys = [...used].join("|") + "#" + [...items].join("|");
    if (keys !== lastKeys) {
      lastKeys = keys;
      const f = document.activeElement, attr = f && ["data-stock", "data-buy", "data-fk"].find((a) => f.hasAttribute?.(a));
      const sel = attr && `[${attr}="${CSS.escape(f.getAttribute(attr))}"]` + (attr === "data-fk" ? "" : "");
      const fac = attr === "data-fk" ? f.closest("[data-fac]")?.dataset.fac : null;
      drawFac(used); drawStock([...items]);
      (fac ? $(`[data-fac="${CSS.escape(fac)}"] ${sel}`) : sel && $(sel))?.focus();
    }
    drawOut(plan, eff, facOpt, goal, seen);
    save();
  };
  const drawFac = (used) => {
    $("#c-fac").innerHTML = [...used].map((f) => { const v = facilities[f]; return `<fieldset class="card" data-fac="${esc(f)}"><legend>${esc(f)}</legend>
      <div class="row"><div><label class="f">건물 수<input type="number" min="1" inputmode="numeric" data-fk="buildings" value="${v.buildings}"></label></div>
      <div><label class="f">건물당 칸(5~10)<input type="number" min="1" max="10" inputmode="numeric" data-fk="slots" value="${v.slots}"></label></div></div>
      <label class="f">품앗이 받은 이웃 기술(쉼표로, 예: 450, 320)<input inputmode="numeric" data-fk="helpers" value="${esc(v.helpers)}" placeholder="비우면 품앗이 없음"></label>
      <div class="row"><div><label class="f">고양이<select data-fk="cat">${[["none","없음"],["siamese","샴(1~7)"],["russian","러시안 블루(1~7)"],["persian","페르시안(3~10)"]].map(([k, t]) => `<option value="${k}" ${v.cat === k ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>
      <div><label class="f">캣타워<select data-fk="tower">${[["none","없음"],["tower","캣타워(+1~2)"],["luxury","럭셔리(+1~3)"]].map(([k, t]) => `<option value="${k}" ${v.tower === k ? "selected" : ""}>${t}</option>`).join("")}</select></label></div></div>
      <label class="f">직접 더할 개수(의상 옵션 등)<input type="number" min="0" inputmode="numeric" data-fk="extra" value="${v.extra ?? 0}"></label>
      <p class="muted" data-runinfo></p></fieldset>`; }).join("") || `<p class="muted">필요한 시설이 없습니다(모두 사서 씀).</p>`;
  };
  const drawStock = (list) => {
    $("#c-stock").innerHTML = list.sort((x, y) => x.localeCompare(y, "ko")).map((n) => `<div class="row stock"><label class="f">${esc(n)}<input type="number" min="0" inputmode="numeric" data-stock="${esc(n)}" value="${stock[n] ?? ""}" placeholder="0"></label>
      ${b[n] ? `<label class="check"><input type="checkbox" data-buy="${esc(n)}" ${buy.has(n) ? "checked" : ""}> 사서 씀</label>` : ""}</div>`).join("");
  };
  const drawOut = (plan, eff, facOpt, goal, crafted) => {
    $("#c-fac").querySelectorAll("fieldset[data-fac]").forEach((fs) => {
      const r = perRun(facOpt[fs.dataset.fac]);
      $("[data-runinfo]", fs).textContent = `건물 1채가 한 번에 확실히 ${r.sure}개(재료 ${r.paid}칸분${r.pumasi ? `, 품앗이 +${r.pumasi}` : ""})${r.max > r.sure ? `, 고양이 운에 따라 ${r.min}~${r.max}개(평균 ${r.avg}개)` : ""}.`;
    });
    if (plan.cycle) { $("#c-out").innerHTML = `<p class="short">레시피가 돌고 돕니다: ${plan.cycle.map(esc).join(" → ")}. 한 품목을 '사서 씀'으로 바꾸거나 레시피를 고치세요.</p>`; return; }
    const noTime = Object.keys(plan.runs).filter((n) => !(eff[n]?.minutes > 0));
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
        <div class="stat"><span>모두 끝나는 시각</span><b>${noTime.length ? "시간 비어 있음" : hm(sch.end)}</b></div>
        <div class="stat"><span>걸리는 시간</span><b>${noTime.length ? "—" : dur(sch.minutes)}</b></div>
        <div class="stat"><span>공장 가동</span><b>${fmt(Object.values(plan.runs).reduce((a, k) => a + k, 0))}번</b></div>
        <div class="stat"><span>구해야 할 재료</span><b>${toGet.length}종</b></div></div>
      ${noTime.length ? `<p class="short">제조 시간이 비어 있는 레시피: ${noTime.map(esc).join(", ")}. <a href="#recipes">레시피 책</a>에서 넣으세요.</p>` : ""}
      <h3>구해야 할 재료</h3>${toGet.length ? `<ul class="shortage">${toGet.map(([m, k]) => `<li><span class="short">${m === "골드" ? `골드(제조비 합계) ${fmt(k)} G` : `${esc(m)} ${fmt(k)}`}</span></li>`).join("")}</ul>` : `<p class="ok">창고에 다 있습니다.</p>`}
      <h3>재료 트리</h3><ul class="tree">${Object.keys(goal).map((n) => tree(n)).join("")}</ul>
      <h3>공장 시간표</h3><ul class="plan">${Object.entries(sch.items).map(([n, t]) => `<li><b>${esc(n)}</b> ${esc(eff[n].facility)} · ${fmt(plan.runs[n])}번 · ${t.minutes ? `${hm(t.start)} → ${hm(t.end)}` : "시간 비어 있음"}</li>`).join("")}</ul>
      ${Object.keys(plan.leftover).length ? `<p class="muted">남는 것: ${Object.entries(plan.leftover).map(([n, k]) => `${esc(n)} ${fmt(k)}`).join(", ")}</p>` : ""}
      <button class="btn accent" id="c-alarm" type="button" ${noTime.length || !sch.minutes ? "disabled" : ""}>끝나면 알림</button>
      <p class="muted notice">같은 시설에서 다른 품목을 기다리는 시간은 계산하지 않았습니다. 시설마다 한 품목씩 돌릴 때 맞습니다.</p>
      <a class="pane-link" id="c-tomake" href="#calc?make">${esc(Object.keys(goal)[0] ?? "")} 1회 손익·원가 → 공장 1회 손익</a>${srcLine("craft")}`;
    $("#c-tomake").onclick = () => store.patch("calc", { mItem: Object.keys(goal)[0] });
    $("#c-alarm").onclick = () => { addAlarm({ label: `${Object.keys(goal).join("·")} 제작 끝`, repeat: "once", at: sch.end.toISOString() }); toast("알림에 등록했습니다"); };
  };
  drawTargets();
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
  onReset("craft", () => renderCraft(view), "제작 화면");
  compute();
}

// ---------- 알림 ----------
let alarmTick;
function addAlarm(a) {
  const list = rem.load();
  list.push({ id: crypto.randomUUID(), on: true, game: G.meta.id, ...a });
  rem.save(list);
  rem.schedule(list, fire);
}

function fire(r) { toast(rem.notify(r)); }

function renderAlarms(view) {
  const perm = "Notification" in window ? Notification.permission : "unsupported";
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ready = !("serviceWorker" in navigator) || !!navigator.serviceWorker.controller;
  const permText = { granted: ready ? "브라우저 알림이 켜져 있습니다." : "알림은 허용됐지만 앱 준비가 덜 됐습니다. 앱을 한 번 닫았다 다시 열면 휴대폰 알림이 뜹니다.", denied: "브라우저 알림이 막혀 있습니다. 브라우저 설정에서 이 사이트의 알림을 허용하세요. 그동안은 화면 안 알림만 뜹니다.", default: "", unsupported: "이 브라우저는 알림을 지원하지 않아 화면 안 알림만 뜹니다." }[perm];
  view.innerHTML = `<section class="card"><h3>알림은 설화S2가 열려 있을 때만 울립니다</h3>
    <p class="muted">앱을 닫거나 휴대폰 화면이 꺼지면 울리지 않고, 다른 앱을 쓰는 동안에는 늦거나 멈출 수 있으니 중요한 일정은 휴대폰 시계 알람도 함께 맞춰 두세요.</p>
    ${ios && !installed ? `<p class="notice">아이폰·아이패드: Safari 공유 버튼 → '홈 화면에 추가' 뒤, 홈 화면의 설화S2에서 알림을 켤 수 있습니다(iOS 16.4 이상).</p>`
      : perm === "default" ? `<button class="btn" id="perm" type="button">브라우저 알림 켜기</button>` : `<p>${permText}</p>`}
    ${installed || ios ? "" : `<p class="muted notice">안드로이드: 크롬 메뉴(⋮) → '홈 화면에 추가' 또는 '앱 설치'.</p>`}</section>
  <section class="card"><h3>새 알림</h3>
    <label class="f" for="a-label">이름</label><input id="a-label" placeholder="예: 품앗이 다시 채워짐">
    <div class="row"><div><label class="f" for="a-time">시각</label><input id="a-time" type="time" value="00:00"></div>
    <div><label class="f" for="a-rep">반복</label><select id="a-rep"><option value="once">한 번</option><option value="daily">매일</option><option value="every6h">6시간마다</option></select></div></div>
    <button class="btn" id="a-add" type="button">추가</button>
    <div class="chips" id="presets">${G.reminderPresets.map((p, i) => `<button data-i="${i}" type="button">+ ${p.label}</button>`).join("")}</div></section>
  <section class="card"><h3>알림 · 타이머 목록</h3><div id="a-list"></div></section>` + resetBtn("알림 모두 지우기");
  const left = (t) => { const m = Math.max(0, Math.round((t - Date.now()) / 60000)); return `${dur(m)} 남음`; };
  const draw = () => {
    if (!$("#a-list")) return clearInterval(alarmTick);
    const list = rem.load();
    $("#a-list").innerHTML = list.length ? list.map((r) => {
      const n = rem.nextFire(r);
      const rep = { once: "한 번", daily: "매일", every6h: "6시간마다" }[r.repeat];
      return `<div class="alarm row-box"><div><b>${esc(r.label)}</b><br><span class="muted">${rep} · 다음 ${n ? hm(n) : "끝남"} · ${r.on ? "켜짐" : "꺼짐"}</span>${n && r.on ? `<br><span class="timer" data-at="${n.toISOString()}">${left(n)}</span>` : ""}</div>
        <button class="btn ghost" type="button" data-toggle="${esc(r.id)}" aria-label="${esc(r.label)} ${r.on ? "끄기" : "켜기"}">${r.on ? "끄기" : "켜기"}</button><button class="btn ghost del" type="button" data-del="${esc(r.id)}" aria-label="${esc(r.label)} 삭제">삭제</button></div>`;
    }).join("") : `<p class="muted">등록한 알림이 없습니다. 계산·제작 화면에서 '알림 등록'을 누르면 여기에 타이머가 생깁니다.</p>`;
  };
  clearInterval(alarmTick);
  alarmTick = setInterval(() => document.querySelectorAll("#a-list .timer[data-at]").forEach((t) => (t.textContent = left(new Date(t.dataset.at)))), 30000); // 남은 시간만 갱신(버튼은 그대로)
  $("#perm") && ($("#perm").onclick = async () => { try { await Notification.requestPermission(); } catch { toast("알림 권한을 요청하지 못했습니다"); } renderAlarms(view); });
  $("#a-add").onclick = () => {
    const label = $("#a-label").value.trim(), time = $("#a-time").value, repeat = $("#a-rep").value;
    if (!label || !time) return toast("이름과 시각을 넣어 주세요");
    const a = { label, repeat, time };
    if (repeat === "once") a.at = rem.nextFire({ repeat: "daily", time }).toISOString(); // 가장 가까운 그 시각
    addAlarm(a); draw();
    $("#a-label").value = "";
    toast("알림을 추가했습니다");
  };
  $("#presets").onclick = (e) => { const p = G.reminderPresets[e.target.dataset.i]; if (!p) return; addAlarm({ ...p }); draw(); toast(`'${p.label}' 알림을 추가했습니다`); };
  $("#a-list").onclick = (e) => {
    const list = rem.load();
    const tid = e.target.dataset.toggle, did = e.target.dataset.del;
    const i = list.findIndex((x) => x.id === (tid || did));
    if (i < 0) return draw(); // 다른 창에서 이미 지운 알림
    if (tid) list[i].on = !list[i].on; else list.splice(i, 1);
    rem.save(list); rem.schedule(list, fire); draw();
    (tid ? $(`[data-toggle="${CSS.escape(tid)}"]`) : $("#a-add"))?.focus(); // 삭제 뒤에도 키보드 위치를 잃지 않게
  };
  onReset("alarms", () => renderAlarms(view), "알림");
  draw();
}

// ---------- 정보·출처 ----------
const CALC_NAMES = { crop: "작물 재배", tamjak: "탐작(타임 수확)", timeleafMake: "공장 1회 손익", enhance: "강화", bodda: "보따 증식", goot: "고옷 도박", costume: "의상 시뮬레이션", craft: "제작 계획", recipes: "레시피 책 기본값" };
function sourceItem(k) {
  const s = G.sources[k];
  const link = s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name);
  return `<li class="src-calc" id="src-all-${k}" tabindex="-1"><b>${k}</b> ${link}<br><span class="muted">작성자 ${esc(s.author)} · 글 날짜 ${esc(s.date ?? "모름")} · 확인한 날 ${esc(s.checked ?? "직접 열지 않음")} · 라이선스 ${esc(s.license)} · 바꾼 것: ${esc(s.changed)}</span></li>`;
}
function renderInfo(view) {
  view.innerHTML = `<section class="card"><h3>설화S2</h3><p>레알팜 이용자를 위한 <b>비공식 팬 도구</b>입니다. 개발사 네오게임즈와 관계가 없고, 게임 그림·로고는 쓰지 않습니다. 광고와 유료 기능은 없습니다.</p>
      <p class="muted notice">입력한 값·레시피·알림은 이 기기의 브라우저에만 저장되고 밖으로 나가지 않습니다. 게임 수치는 모두 남이 정리한 자료에서 왔고 '미확인'은 우리가 게임에서 확인하지 못한 값, '사용자 입력'은 직접 넣은 값입니다.</p></section>
    <section class="card"><h3>라이선스</h3><ul class="plain">
      <li><b>앱 코드</b>: MIT 라이선스, © 2026 MinProSky</li>
      <li><b>데이터</b>: 커뮤니티 위키에서 가져온 수치와 그것을 바꾼 부분은 <a href="${G.dataLicense.url}" target="_blank" rel="noopener">${G.dataLicense.name}</a>로 공개합니다(원 저작자: 각 위키 기여자). ${esc(G.dataLicense.note)}</li>
      <li><b>설화 그림</b>(배경·머리말의 사용자 그림): 모든 권리 보유, 이 앱 안에서만 사용합니다.</li>
      <li><b>참고한 계산기</b>: 공식과 게임 수치(사실)만 참고해 우리 코드로 새로 만들었습니다. 남의 코드·화면·글은 가져오지 않았습니다. 엑셀 원본 파일은 공개하지 않습니다.</li></ul></section>
    <section class="card"><h3>계산기별 참고한 자료</h3>${Object.entries(CALC_NAMES).map(([k, n]) => `<div class="src-calc" id="src-${k}" tabindex="-1"><h4>${n}</h4>
      ${keysOf(G.calcSources[k]).some((x) => ["S8", "S9", "S10"].includes(x)) ? `<p class="notice">[${EXCEL}]</p>` : ""}<ul class="plain">${keysOf(G.calcSources[k]).map((x) => `<li><a href="#info?all-${x}">${x}</a> ${esc(G.sources[x].name)} · ${esc(G.sources[x].author)}</li>`).join("")}</ul></div>`).join("")}
      <div class="src-calc" id="src-sale" tabindex="-1"><h4>판매 비교</h4><p class="muted">모든 값을 직접 넣는 계산이라 참고 자료가 없습니다.</p></div></section>
    <section class="card"><h3>모든 출처</h3><ul class="plain">${Object.keys(G.sources).map(sourceItem).join("")}</ul>
      <p class="muted notice">아이디어만 본 공개 계산기(코드는 가져오지 않음): Stardew Profits, MineCalc, MatCraft, FactorioLab, Craft Calc(MIT), Factorio Calculator(Apache-2.0), ResourceCalculator(GPL-3.0), Hay Day 계산기 2종(라이선스 없음).</p></section>
    <section class="card"><h3>모든 저장값 지우기</h3><p class="muted notice">공략 즐겨찾기, 계산·제작 입력값, 레시피 책, 알림을 모두 지우고 처음 상태로 돌립니다.</p>
      <button class="btn danger" id="reset-all" type="button">전체 초기화</button></section>`;
  $("#reset-all").onclick = async () => {
    if (!(await confirmBox("전체 초기화", "모든 화면의 입력값, 레시피 책, 알림을 지울까요? 되돌릴 수 없습니다."))) return;
    store.resetAll([rem.KEY]); rem.schedule([], fire);
    toast("모두 초기화했습니다");
    location.hash = "#guide";
  };
}

function route() {
  const [hash, focus] = location.hash.slice(1).split("?");
  const id = Object.hasOwn(screens, hash) ? hash : "guide";
  document.querySelectorAll(".tabs a").forEach((a) => (a.dataset.tab === id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  $("#screen-name").textContent = screens[id].name;
  id === "info" ? $("#info").setAttribute("aria-current", "page") : $("#info").removeAttribute("aria-current");
  treeObserver?.disconnect();
  clearInterval(alarmTick);
  if (id === "calc" && CALCS.some(([k]) => k === focus)) store.patch("calc", { tab: focus }); // #calc?make 같은 링크로 계산기를 고른다
  const old = $("#view"), view = old.cloneNode(false); // 이전 화면의 이벤트를 남기지 않게 새 칸으로 바꾼다
  old.replaceWith(view);
  $(".hero").hidden = id !== "guide";
  screens[id].render(view);
  const target = focus && document.getElementById(`src-${focus}`);
  if (target) { target.scrollIntoView({ block: "start" }); target.focus(); } else scrollTo(0, 0);
}

async function start() {
  G = await games[0].load();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {}); // 오프라인용, 실패해도 앱은 동작
  $("#info").onclick = () => (location.hash = "#info");
  window.addEventListener("hashchange", route);
  rem.schedule(rem.load(), fire);
  route();
  const snow = $("#snow");
  if (snow) requestAnimationFrame(() => requestAnimationFrame(() => {
    import("./core/snow.js").then((m) => m.startSnow(snow)).catch(() => {});
  })); // 눈 효과는 꾸밈이라 없어도 동작
}
start();
