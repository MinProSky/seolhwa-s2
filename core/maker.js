// 사용자 사진 + 글자 + 우리가 만든 도형으로만 그리는 템플릿. 게임 그림은 쓰지 않는다.
const C = { bg: "#F7F5EE", text: "#1F241D", muted: "#5C6358", primary: "#2F6F4E", accent: "#C97A2B", border: "#DDD6C7" };
const FONT = '"Malgun Gothic", sans-serif';

export const posterTemplates = [
  { id: "harvest", name: "수확 안내형" }, { id: "recruit", name: "모집 강조형" }, { id: "card", name: "카드 프레임형" },
];
export const profileTemplates = [
  { id: "ring", name: "이중 원형" }, { id: "ribbon", name: "모서리 리본형" }, { id: "nametag", name: "하단 명찰형" },
];

// 사진을 영역에 꽉 차게(잘라서) 그림. 사진이 없으면 빈 칸 무늬.
function cover(ctx, img, x, y, w, h) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (img) {
    const s = Math.max(w / img.width, h / img.height);
    ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
  } else {
    ctx.fillStyle = "#E3DDCF"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = C.muted; ctx.font = `${Math.round(h / 12)}px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText("사진을 올려 주세요", x + w / 2, y + h / 2);
  }
  ctx.restore();
}

export function wrap(ctx, text, maxW) {
  const lines = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const ch of para) {
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
    }
    lines.push(line);
  }
  return lines;
}

function words(ctx, text, x, y, maxW, size, color, weight = 400, align = "left", lh = 1.35) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "top";
  const lines = wrap(ctx, text, maxW);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * size * lh));
  return y + lines.length * size * lh;
}

function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

export function drawPoster(ctx, { template, img, title, body }) {
  const W = 1080, H = 1350;
  ctx.clearRect(0, 0, W, H);
  if (template === "recruit") {
    cover(ctx, img, 0, 0, W, H);
    ctx.fillStyle = "rgba(31,36,29,0.55)"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = C.accent; ctx.lineWidth = 8; ctx.strokeRect(60, 60, W - 120, H - 120);
    words(ctx, title, W / 2, 200, W - 240, 92, "#fff", 900, "center");
    words(ctx, body, W / 2, H - 420, W - 240, 46, "#fff", 400, "center");
  } else if (template === "card") {
    ctx.fillStyle = C.primary; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff"; roundRect(ctx, 48, 48, W - 96, H - 96, 40); ctx.fill();
    ctx.save(); roundRect(ctx, 48, 48, W - 96, (H - 96) * 0.55, [40, 40, 0, 0]); ctx.clip();
    cover(ctx, img, 48, 48, W - 96, (H - 96) * 0.55); ctx.restore();
    const y = words(ctx, title, W / 2, 48 + (H - 96) * 0.55 + 60, W - 200, 76, C.text, 900, "center");
    words(ctx, body, W / 2, y + 24, W - 200, 42, C.muted, 400, "center");
  } else {
    cover(ctx, img, 0, 0, W, H * 0.72);
    ctx.fillStyle = C.bg; ctx.fillRect(0, H * 0.72, W, H * 0.28);
    ctx.fillStyle = C.primary; ctx.fillRect(0, H * 0.72, W, 12);
    const y = words(ctx, title, 72, H * 0.72 + 48, W - 144, 72, C.text, 900);
    words(ctx, body, 72, y + 16, W - 144, 40, C.muted);
  }
}

export function drawProfile(ctx, { template, img, label }) {
  const S = 1024;
  ctx.clearRect(0, 0, S, S);
  if (template === "ribbon") {
    cover(ctx, img, 0, 0, S, S);
    ctx.strokeStyle = C.accent; ctx.lineWidth = 36; ctx.strokeRect(18, 18, S - 36, S - 36);
    if (label) {
      ctx.save(); ctx.translate(S - 290, S - 290); ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = C.primary; ctx.fillRect(-420, -55, 840, 110);
      words(ctx, label, 0, -32, 360, 52, "#fff", 900, "center"); ctx.restore();
    }
  } else if (template === "nametag") {
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, S, S);
    ctx.save(); roundRect(ctx, 12, 12, S - 24, S - 24, 128); ctx.clip();
    cover(ctx, img, 0, 0, S, S);
    if (label) { ctx.fillStyle = C.text; ctx.fillRect(0, S * 0.82, S, S * 0.18); words(ctx, label, S / 2, S * 0.82 + 44, S - 120, 84, "#fff", 900, "center"); }
    ctx.restore();
    ctx.strokeStyle = C.border; ctx.lineWidth = 24; roundRect(ctx, 12, 12, S - 24, S - 24, 128); ctx.stroke();
  } else {
    ctx.fillStyle = C.primary; ctx.fillRect(0, 0, S, S);
    ctx.save(); ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 48, 0, Math.PI * 2); ctx.clip();
    cover(ctx, img, 48, 48, S - 96, S - 96); ctx.restore();
    ctx.strokeStyle = C.bg; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 54, 0, Math.PI * 2); ctx.stroke();
    if (label) {
      ctx.font = `900 72px ${FONT}`;
      const w = Math.min(ctx.measureText(label).width + 100, S - 160);
      ctx.fillStyle = C.text; roundRect(ctx, (S - w) / 2, S - 210, w, 120, 60); ctx.fill();
      words(ctx, label, S / 2, S - 188, w - 60, 72, "#fff", 900, "center");
    }
  }
}
