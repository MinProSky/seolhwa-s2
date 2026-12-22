import { games } from "./games/index.js";
import { growMinutes, harvestAt, unitPrice, goldPerHour } from "./core/calc.js";
import * as rem from "./core/reminders.js";
import { posterTemplates, profileTemplates, drawPoster, drawProfile } from "./core/maker.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => (n == null ? "—" : n.toLocaleString("ko-KR"));
const hm = (d) => d.toLocaleString("ko-KR", { month: "numeric", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });
const BADGE = { official: "공식 확인", wiki: "위키(미확인)", unverified: "미확인" };
const badge = (v) => `<span class="badge ${v}">${BADGE[v]}</span>`;
const toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2500); };

let G; // 지금 게임 자료
const photos = { poster: null, profile: null }; // 화면을 바꿔도 올린 사진 유지

const screens = {
  guide: { name: "공략", render: renderGuide },
  calc: { name: "계산기", render: renderCalc },
  alarms: { name: "알림", render: renderAlarms },
  poster: { name: `포스터`, render: () => renderMaker("poster") },
  profile: { name: "프로필 사진", render: () => renderMaker("profile") },
};

function renderGuide(view) {
  const cats = ["전체", ...new Set(G.crops.map((c) => c.category))];
  let cat = "전체", q = "", sortKey = null;
  const src = (s) => s.split("·").map((k) => `<a href="${G.sources[k].url}" target="_blank" rel="noopener">${k}</a>`).join("·");
  view.innerHTML = `<section class="hero"><img src="images/seolhwa-banner.jpg" alt="설화S2 겨울 밤하늘과 백랑 일러스트"><div class="hero-cap"><strong>설화S2</strong><span>레알팜 공략 · 계산기 · 알림 · 두레 꾸미기</span></div></section>`
    + G.guide.map((g) => `<section class="card"><h3>${g.title}${badge(g.verified)}</h3><p>${g.body}</p><p class="muted">출처 ${src(g.source)}</p></section>`).join("")
    + `<section class="card"><h3>작물표${badge("wiki")}</h3><p class="muted">${G.meta.note} 2020년 무렵 위키 값입니다.</p>
      <div class="chips" id="cats">${cats.map((c) => `<button aria-pressed="${c === cat}">${c}</button>`).join("")}</div>
      <input id="q" type="search" placeholder="작물 이름 검색" aria-label="작물 이름 검색">
      <div class="table-wrap"><table><thead><tr>
      ${[["name","작물"],["seedMin","씨앗"],["seedlingMin","모종"],["priceHigh","상급가"],["priceTop","특급가"]].map(([k, t]) => `<th data-k="${k}"><button type="button" class="sort">${t}</button></th>`).join("")}<th>노지 시기</th><th>적정 온도</th>
      </tr></thead><tbody id="rows"></tbody></table></div></section>
      <section class="card muted notice">설화S2는 레알팜 이용자가 만든 <b>비공식 팬 도구</b>입니다. 개발사 네오게임즈와 관계가 없고, 게임 그림·로고는 쓰지 않습니다. 공략은 아래 공개 자료의 사실을 우리 말로 요약했습니다.</section>
      <section class="card muted">출처: ${Object.entries(G.sources).map(([k, s]) => `${k} <a href="${s.url}" target="_blank" rel="noopener">${s.name}</a>`).join(" · ")}</section>`;
  const mins = (m) => (m == null ? "—" : m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`);
  const draw = () => {
    let list = G.crops.filter((c) => (cat === "전체" || c.category === cat) && c.name.includes(q));
    if (sortKey) list = [...list].sort((a, b) => (a[sortKey] ?? Infinity) > (b[sortKey] ?? Infinity) ? 1 : -1);
    $("#rows").innerHTML = list.map((c) => `<tr><td>${c.name}</td><td>${mins(c.seedMin)}</td><td>${mins(c.seedlingMin)}</td><td>${fmt(c.priceHigh)}</td><td>${fmt(c.priceTop)}</td><td>${c.season}</td><td>${c.temp}</td></tr>`).join("");
  };
  $("#cats").onclick = (e) => { if (e.target.tagName !== "BUTTON") return; cat = e.target.textContent; $("#cats").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === e.target)); draw(); };
  $("#q").oninput = (e) => { q = e.target.value.trim(); draw(); };
  const heads = view.querySelectorAll("th[data-k]");
  heads.forEach((th) => (th.querySelector("button").onclick = () => { sortKey = th.dataset.k; heads.forEach((h) => h.toggleAttribute("aria-sort", false)); th.setAttribute("aria-sort", "ascending"); draw(); }));
  draw();
}

function renderCalc(view) {
  const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  view.innerHTML = `<div class="split"><section class="card">
    <label class="f" for="crop">작물</label><select id="crop">${G.crops.map((c, i) => `<option value="${i}">${c.name} (${c.category})</option>`).join("")}</select>
    <span class="f">등급</span><div class="chips" id="grades">${G.grades.map((g, i) => `<button data-i="${i}" aria-pressed="${g.id === "top"}">${g.name}</button>`).join("")}</div>
    <div id="custom-wrap" hidden><label class="f" for="custom">이 등급의 개당 가격(직접 입력, 배율 미확인)</label><input id="custom" type="number" min="0" inputmode="numeric"></div>
    <div class="row"><div><label class="f" for="mode">심는 것</label><select id="mode"><option value="seed">씨앗</option><option value="seedling">모종</option></select></div>
    <div><label class="f" for="fields">밭 수</label><input id="fields" type="number" min="1" value="10" inputmode="numeric"></div></div>
    <label class="f" for="yield">밭당 수확량(미확인)</label><input id="yield" type="number" min="0" step="0.1" value="1">
    <label class="f" for="planted">심은 시각</label><input id="planted" type="datetime-local" value="${now}">
  </section>
  <section class="card" aria-live="polite"><div class="muted">수확 시각</div><div class="big" id="r-time">—</div>
    <div class="muted">개당 판매 기준가</div><div class="big" id="r-price">—</div>
    <div class="muted">한 번 수확 총액 · 시간당 골드</div><div class="big" id="r-gph">—</div>
    <p class="muted" id="r-note"></p>
    <button class="btn accent" id="add-alarm">수확 알림 등록</button>
    <p class="muted">${G.meta.note} 시세는 기준가의 1/4~4배로 움직인다는 위키 설명이 있습니다(미확인).</p></section></div>`;
  let gi = G.grades.findIndex((g) => g.id === "top");
  let harvest = null;
  const calc = () => {
    const crop = G.crops[$("#crop").value], grade = G.grades[gi];
    $("#custom-wrap").hidden = !(grade.mult == null && !grade.usePrice);
    let minutes;
    try { minutes = growMinutes(crop, $("#mode").value); $("#r-note").textContent = ""; }
    catch (e) { $("#r-note").textContent = e.message + " 씨앗으로 계산합니다."; minutes = crop.seedMin; }
    const price = unitPrice(crop, grade, $("#custom").value === "" ? null : Number($("#custom").value));
    const fields = Number($("#fields").value) || 0, y = Number($("#yield").value) || 0;
    const planted = new Date($("#planted").value);
    harvest = isNaN(planted) ? null : harvestAt(planted, minutes);
    $("#r-time").textContent = harvest ? hm(harvest) : "—";
    $("#r-price").textContent = price == null ? "가격을 입력하세요" : `${fmt(price)} G`;
    const total = price == null ? null : price * fields * y;
    $("#r-gph").textContent = `${fmt(total)} G · ${fmt(goldPerHour({ price, fields, yieldPerField: y, minutes }))} G/시간`;
  };
  view.oninput = calc;
  $("#grades").onclick = (e) => { if (!e.target.dataset.i) return; gi = Number(e.target.dataset.i); $("#grades").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === e.target)); calc(); };
  $("#add-alarm").onclick = () => {
    if (!harvest || harvest <= new Date()) return toast("수확 시각이 이미 지났습니다");
    addAlarm({ label: `${G.crops[$("#crop").value].name} 수확`, repeat: "once", at: harvest.toISOString() });
    toast("알림에 등록했습니다");
  };
  calc();
}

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
  view.innerHTML = `<section class="card"><p class="muted notice">알림은 설화S2가 열려 있을 때만 울립니다. 앱을 닫거나 휴대폰 화면이 꺼지면 울리지 않고, 다른 앱을 쓰는 동안에는 늦거나 멈출 수 있으니, 중요한 일정은 휴대폰 시계 알람도 함께 맞춰 두세요.</p>
    ${ios && !installed ? `<p class="notice">아이폰·아이패드는 Safari에서 공유 버튼 → '홈 화면에 추가'로 설치한 뒤, 홈 화면의 설화S2에서 알림을 켤 수 있습니다(iOS 16.4 이상). 그전에는 화면 안 알림만 뜹니다.</p>`
      : perm === "default" ? `<button class="btn" id="perm">브라우저 알림 켜기</button>` : `<p>${permText}</p>`}
    ${installed || ios ? "" : `<p class="muted notice">안드로이드는 크롬 메뉴(⋮) → '홈 화면에 추가' 또는 '앱 설치'로 설치할 수 있습니다.</p>`}</section>
  <section class="card"><h3>새 알림</h3>
    <label class="f" for="a-label">이름</label><input id="a-label" placeholder="예: 품앗이 다시 채워짐">
    <div class="row"><div><label class="f" for="a-time">시각</label><input id="a-time" type="time" value="00:00"></div>
    <div><label class="f" for="a-rep">반복</label><select id="a-rep"><option value="once">한 번</option><option value="daily">매일</option><option value="every6h">6시간마다</option></select></div></div>
    <button class="btn" id="a-add">추가</button>
    <div class="chips" id="presets">${G.reminderPresets.map((p, i) => `<button data-i="${i}">+ ${p.label}</button>`).join("")}</div></section>
  <section class="card"><h3>알림 목록</h3><div id="a-list"></div></section>`;
  const draw = () => {
    const list = rem.load();
    $("#a-list").innerHTML = list.length ? list.map((r) => {
      const n = rem.nextFire(r);
      const rep = { once: "한 번", daily: "매일", every6h: "6시간마다" }[r.repeat];
      return `<div class="alarm card"><div><b>${esc(r.label)}</b><br><span class="muted">${rep} · 다음 ${n ? hm(n) : "끝남"} · ${r.on ? "켜짐" : "꺼짐"}</span></div>
        <button class="btn ghost" data-toggle="${esc(r.id)}">${r.on ? "끄기" : "켜기"}</button><button class="btn ghost" data-del="${esc(r.id)}" aria-label="${esc(r.label)} 삭제">삭제</button></div>`;
    }).join("") : `<p class="muted">등록한 알림이 없습니다.</p>`;
  };
  $("#perm") && ($("#perm").onclick = async () => { try { await Notification.requestPermission(); } catch { toast("알림 권한을 요청하지 못했습니다"); } renderAlarms(view); });
  $("#a-add").onclick = () => {
    const label = $("#a-label").value.trim(), time = $("#a-time").value, repeat = $("#a-rep").value;
    if (!label || !time) return toast("이름과 시각을 넣어 주세요");
    const a = { label, repeat, time };
    if (repeat === "once") a.at = rem.nextFire({ repeat: "daily", time }).toISOString(); // 가장 가까운 그 시각
    addAlarm(a); draw();
  };
  $("#presets").onclick = (e) => { const p = G.reminderPresets[e.target.dataset.i]; if (!p) return; addAlarm({ label: p.label, repeat: p.repeat, time: p.time }); draw(); };
  $("#a-list").onclick = (e) => {
    const { toggle, del } = e.target.dataset;
    if (!toggle && !del) return;
    let list = rem.load();
    if (del) list = list.filter((r) => r.id !== del);
    else list = list.map((r) => (r.id === toggle ? { ...r, on: !r.on } : r));
    const btns = () => [...$("#a-list").querySelectorAll("button")];
    const at = btns().indexOf(e.target);
    rem.save(list); rem.schedule(list, fire); draw();
    (btns()[Math.min(at, btns().length - 1)] ?? $("#a-add")).focus(); // 다시 그려도 키보드 위치 유지
  };
  draw();
}

function renderMaker(kind) {
  const view = $("#view");
  const poster = kind === "poster";
  const tpls = poster ? posterTemplates : profileTemplates;
  const [W, H] = poster ? [1080, 1350] : [1024, 1024];
  view.innerHTML = `<div class="split"><section class="card">
    <span class="f">템플릿</span><div class="chips" id="tpl">${tpls.map((t, i) => `<button data-id="${t.id}" aria-pressed="${i === 0}">${t.name}</button>`).join("")}</div>
    <label class="f" for="photo">사진 올리기</label><input id="photo" type="file" accept="image/*">
    <div class="chips" id="sample-art"><button type="button" data-src="images/seolhwa-square.jpg">설화 정사각 쓰기</button><button type="button" data-src="images/seolhwa-banner.jpg">설화 배너 쓰기</button></div>
    ${poster ? `<label class="f" for="title">제목</label><input id="title" value="${G.meta.guildWord}원 모집">
      <label class="f" for="body">본문</label><textarea id="body">매일 품앗이 함께해요\n채종포 같이 키워요</textarea>`
      : `<label class="f" for="label">짧은 글자(비우면 글자 없음)</label><input id="label" maxlength="16" value="">`}
    <button class="btn" id="save">PNG로 저장</button>
    <p class="muted">게임 그림·로고는 넣지 않습니다. 올린 사진은 이 기기 밖으로 나가지 않습니다.</p></section>
  <section class="card"><div class="muted">미리보기 ${W}×${H}</div><canvas class="preview" id="cv" width="${W}" height="${H}" role="img" aria-label="${poster ? "포스터" : "프로필 사진"} 미리보기"></canvas></section></div>`;
  let tpl = tpls[0].id;
  const ctx = $("#cv").getContext("2d");
  const draw = () => poster
    ? drawPoster(ctx, { template: tpl, img: photos[kind], title: $("#title").value, body: $("#body").value })
    : drawProfile(ctx, { template: tpl, img: photos[kind], label: $("#label").value.trim() });
  $("#tpl").onclick = (e) => { if (!e.target.dataset.id) return; tpl = e.target.dataset.id; $("#tpl").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === e.target)); draw(); };
  view.oninput = draw;
  const loadUrl = (url) => {
    const img = new Image();
    img.onload = () => { if ($("#cv")) { photos[kind] = img; draw(); } };
    img.src = url;
  };
  $("#sample-art").onclick = (e) => { if (!e.target.dataset.src) return; loadUrl(e.target.dataset.src); };
  $("#photo").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { photos[kind] = await createImageBitmap(f); draw(); } catch { toast("사진을 읽지 못했습니다"); }
  };
  $("#save").onclick = () => $("#cv").toBlob((b) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = `${G.meta.id}-${kind}-${tpl}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  draw();
  if (!photos[kind]) loadUrl(poster ? "images/seolhwa-banner.jpg" : "images/seolhwa-square.jpg");
}

function route() {
  const hash = location.hash.slice(1);
  const id = Object.hasOwn(screens, hash) ? hash : "guide";
  document.querySelectorAll(".tabs a").forEach((a) => (a.dataset.tab === id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  $("#screen-name").textContent = screens[id].name;
  const view = $("#view");
  view.oninput = null;
  screens[id].render(view);
}

async function start() {
  $("#game").innerHTML = games.map((g) => `<option value="${g.id}">${g.name}</option>`).join("");
  G = await games[0].load();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {}); // 오프라인용, 실패해도 앱은 동작
  window.addEventListener("hashchange", route);
  rem.schedule(rem.load(), fire);
  route();
}
start();
