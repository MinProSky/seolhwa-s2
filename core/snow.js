// 저해상도 한 겹, 초당 약 16회. 화면이 숨겨지거나 동작 줄이기가 켜지면 예약도 해제한다.
export function startSnow(canvas) {
  const ctx = canvas?.getContext("2d");
  if (!ctx) return () => {};
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let timer, frame, previous, time = 0;
  let flakes = [];

  function draw(now) {
    const dt = Math.min((now - previous) / 1000, .15);
    previous = now;
    time += dt;
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#ecfbff";
    for (const f of flakes) {
      f.y = (f.y + dt * (7 + f.r * 6)) % height;
      const x = f.x + 12 * Math.sin(time * .55 + f.phase);
      ctx.globalAlpha = .54 + .28 * Math.sin(time * 1.4 + f.phase);
      ctx.beginPath();
      ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    timer = setTimeout(() => { frame = requestAnimationFrame(draw); }, 55);
  }

  function pause() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function refresh() {
    pause();
    if (document.hidden || motion.matches) return;
    const scale = Math.min(1, 1440 / innerWidth, 1080 / innerHeight);
    const w = canvas.width = Math.max(1, Math.round(innerWidth * scale));
    const h = canvas.height = Math.max(1, Math.round(innerHeight * scale));
    let seed = 20261223;
    const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
    flakes = Array.from({length: Math.min(68, Math.ceil(w * h / 10500))}, () => ({
      x: random() * w, y: random() * h, phase: random() * 6.28, r: .55 + random() * 1.45
    }));
    previous = performance.now();
    frame = requestAnimationFrame(draw);
  }

  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("resize", refresh);
  motion.addEventListener("change", refresh);
  refresh();
  return () => {
    pause();
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("resize", refresh);
    motion.removeEventListener("change", refresh);
  };
}
