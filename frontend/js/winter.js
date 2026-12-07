/* Seasonal decoration stays outside the controls and stops in background tabs. */
(function () {
  "use strict";
  const page = document.body.dataset.winter;
  if (!page) return;
  const ns = "http://www.w3.org/2000/svg";
  function svgNode(tag, attributes) {
    const node = document.createElementNS(ns, tag);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }
  {
    const frame = document.createElement("div");
    frame.className = "winter-garland";
    frame.setAttribute("aria-hidden", "true");
    const wire = svgNode("svg", { viewBox: "0 0 1240 48" });
    wire.appendChild(svgNode("path", { d: "M0 5Q310 20 620 5T1240 5", fill: "none", stroke: "#56776b", "stroke-width": 2 }));
    for (let i = 0; i < 31; i += 1) {
      const x = 14 + i * 40, y = 15 + (i % 2) * 7;
      const bulb = svgNode("g", { class: "winter-bulb", style: `--delay:-${i % 6}s` });
      bulb.appendChild(svgNode("path", { d: `M${x} 9V${y + 3}`, stroke: "#56776b", "stroke-width": 2 }));
      bulb.appendChild(svgNode("rect", { x: x - 3, y: y + 2, width: 6, height: 5, rx: 1, fill: "#638273" }));
      bulb.appendChild(svgNode("ellipse", { cx: x, cy: y + 13, rx: 5, ry: 8, fill: ["#ffd88f", "#f17d98", "#a8e6db", "#c8afff"][i % 4] }));
      bulb.appendChild(svgNode("ellipse", { cx: x - 1, cy: y + 11, rx: 1.3, ry: 3, fill: "#fff", opacity: .7 }));
      wire.appendChild(bulb);
    }
    frame.appendChild(wire);
    document.querySelector("main").prepend(frame);
  }

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let enabled = true;
  try { enabled = localStorage.getItem("mosphysics-snow") !== "off"; } catch (_) { /* Storage is optional. */ }
  const button = document.createElement("button");
  button.type = "button";
  button.className = "winter-snow-toggle";
  button.setAttribute("aria-label", "Снег и сугробы");
  const toggleHost = document.querySelector(".hero__graphic") || document.querySelector(".footer__bottom");
  toggleHost.appendChild(button);
  const canvas = document.createElement("canvas");
  canvas.className = "winter-snowfall";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ground = document.createElement("div");
  ground.className = "winter-ground";
  ground.setAttribute("aria-hidden", "true");
  const hare = document.createElement("img");
  hare.src = "/assets/seasonal/hare.svg"; hare.alt = "";
  hare.className = "winter-hare"; hare.width = 140; hare.height = 100;
  ground.appendChild(hare);
  document.querySelector(".footer").prepend(ground);
  const ctx = canvas.getContext("2d");
  if (!ctx) { button.remove(); canvas.remove(); return; }
  const banks = [...document.querySelectorAll(".logo > span, .footer")].map((surface, i) => {
    surface.classList.add("winter-snow-surface");
    const bank = svgNode("svg", { viewBox: "0 0 100 20", preserveAspectRatio: "none", class: "winter-snowbank", "aria-hidden": "true" });
    const path = svgNode("path", { fill: "#f3fbff", stroke: "#b7d6e4", "stroke-width": .5 });
    bank.appendChild(path);
    surface.appendChild(bank);
    return { bank, path, seed: i, logo: surface.matches(".logo > span") };
  });
  let width = 0, height = 0, flakes = [], elapsed = 0, frame = 0, previous = 0, bankTime = -5;
  function resize() {
    width = innerWidth; height = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.ceil(width * ratio); canvas.height = Math.ceil(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    flakes = Array.from({ length: width < 700 ? 16 : 34 }, () => ({ x: Math.random() * width, y: Math.random() * height, r: .8 + Math.random() * 1.5, speed: 12 + Math.random() * 19, drift: Math.random() * 5 - 2.5 }));
  }
  function paintBanks() {
    const amount = motion.matches ? .28 : Math.min(elapsed / 90, 1);
    banks.forEach(({ bank, path, seed, logo }) => {
      const depth = logo ? 6 + amount * 10 : 30 + amount * 18;
      bank.style.height = `${depth}px`;
      if (logo) {
        path.setAttribute("d", "M0 20C4 19 6 13 12 14C18 4 28 4 34 11C40 6 48 8 52 12C62 2 72 3 78 11C86 7 94 12 100 20Z");
        return;
      }
      const points = [0, 10, 21, 34, 48, 61, 75, 88, 100];
      let d = "M0 20L0 17";
      for (let i = 1; i < points.length; i += 1) {
        const peak = 3 + ((seed * 7 + i * 11) % 10);
        d += `Q${(points[i - 1] + points[i]) / 2} ${peak} ${points[i]} 17`;
      }
      path.setAttribute("d", d + "L100 20Z");
    });
  }
  function tick(now) {
    frame = 0;
    const dt = previous ? Math.min((now - previous) / 1000, .08) : 0;
    previous = now; elapsed += dt;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = document.documentElement.dataset.theme === "light" ? "#749cb080" : "#e9f7ff90";
    flakes.forEach(f => {
      f.y += f.speed * dt; f.x += f.drift * dt;
      if (f.y > height + 3) { f.y = -3; f.x = Math.random() * width; }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    });
    if (elapsed - bankTime >= 3) { paintBanks(); bankTime = elapsed; }
    frame = requestAnimationFrame(tick);
  }
  function refresh() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0; previous = 0;
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? "Снег: включён" : "Снег: выключен";
    canvas.hidden = !enabled || motion.matches;
    ground.hidden = !enabled;
    ground.classList.toggle("is-paused", document.hidden);
    banks.forEach(({ bank }) => { bank.hidden = !enabled; bank.style.display = enabled ? "" : "none"; });
    paintBanks();
    if (enabled && !motion.matches && !document.hidden) frame = requestAnimationFrame(tick);
  }
  button.addEventListener("click", () => {
    enabled = !enabled;
    try { localStorage.setItem("mosphysics-snow", enabled ? "on" : "off"); } catch (_) { /* Storage is optional. */ }
    refresh();
  });
  motion.addEventListener("change", refresh);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("resize", resize);
  resize(); refresh();
})();
