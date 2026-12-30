// Game controller for Farwild. Works the game's own buttons, so it needs nothing but the page.
(() => {
  const $ = (s) => document.querySelector(s), all = (s, r) => [...(r || document).querySelectorAll(s)];
  const css = document.createElement("style");
  css.textContent = "[data-pad]{outline:3px solid #ffc82e!important;outline-offset:2px}body.pad .fw-pad,body.pad .fw-acts{visibility:hidden}.gui .hotbar .slot[data-pad]{outline-offset:3px}#pad-help{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 32px);padding:10px 16px;font:600 15px/1.5 Figtree,sans-serif;color:#fff;background:rgba(11,9,22,.85);border-radius:12px;text-align:center;pointer-events:none;z-index:40}#pad-help b{color:#ffc82e}";
  document.head.append(css);
  let was = [], dir = null, struck = 0, slot = 0, at = null, next = 0, health = null, helped = false;
  const mark = (el, group) => { all(group).forEach((e) => e !== el && e.removeAttribute("data-pad")); if (el) el.setAttribute("data-pad", ""); };
  const scene = () => (window.dungeonz && window.dungeonz.gameScene) || {};
  const me = () => { const s = scene(); return s.dynamics && Object.values(s.dynamics).find((d) => d.spriteContainer.clothes && s.cameras.main._follow === d.spriteContainer); };
  const open = (n) => { const b = all(".fw-buttons button")[n]; if (b) b.click(); };

  function attack() {
    const b = $(".fw-attack");
    if (b && window.TouchEvent) { ["touchstart", "touchend"].forEach((t) => b.dispatchEvent(new TouchEvent(t, { bubbles: true, cancelable: true }))); return; }
    const m = me(), canvas = $("#game-canvas canvas"); if (!m || !canvas) return;
    let v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[m.spriteContainer.direction] || [0, 1], best = 99;
    Object.values(scene().dynamics).forEach((d) => {
      if (!d.spriteContainer.foe) return;
      const x = d.col - m.col, y = d.row - m.row, far = Math.abs(x) + Math.abs(y), score = far + 4 * Math.min(Math.abs(x), Math.abs(y));
      if (far && far < 8 && score < best) { best = score; v = Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]; }
    });
    canvas.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0, clientX: innerWidth / 2 + v[0] * 90, clientY: innerHeight / 2 + v[1] * 90 }));
  }
  function help() {
    if (helped) return; helped = true;
    const d = document.createElement("div"); d.id = "pad-help";
    d.innerHTML = "<b>X</b> attack &nbsp; <b>A</b> use, talk, pick up<br><b>LB RB</b> choose item &nbsp; <b>B</b> use that item<br><b>Y</b> bag &nbsp; <b>LT</b> build &nbsp; <b>Back</b> map &nbsp; <b>Start</b> more";
    document.body.append(d); setTimeout(() => d.remove(), 12000);
  }
  const change = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };

  // Windows: move a highlight from button to button.
  function menu(box, go, hit, ry, rx) {
    const items = all("button:not(:disabled),input", box).filter((e) => e.offsetParent), body = $(".fw-map") || $(".fw-sheet-body");
    if (body) body.scrollBy(rx * 14, ry * 14);
    if (!items.includes(at)) { at = items.find((e) => !e.matches(".fw-close")) || items[0]; if (at) at.scrollIntoView({ block: "nearest" }); }
    if (go && at) {
      const [x, y] = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] }[go];
      if (x && at.type === "range") change(at, Number(at.value) + x * 5);
      else {
        const c = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, a = c(at);
        let to = null, best = 1e9;
        items.forEach((e) => { const b = c(e), f = (b[0] - a[0]) * x + (b[1] - a[1]) * y, s = Math.abs((b[0] - a[0]) * y) + Math.abs((b[1] - a[1]) * x); if (e !== at && f > 4 && f + s * 2 < best) { best = f + s * 2; to = e; } });
        if (to) { at = to; at.scrollIntoView({ block: "nearest" }); } else if (y && body) body.scrollBy(0, y * 90);
      }
    }
    mark(at, ".fw-sheet [data-pad],.fw-over [data-pad]");
    if (hit(0) && at) at.click();
    if (hit(1) || hit(9)) { const x = $(".fw-close"); if (x) x.click(); }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let g = null; try { g = [...navigator.getGamepads()].find((p) => p && p.connected && p.axes.length > 1); } catch (e) { return; }
    if (!g) return;
    const b = g.buttons.map((q) => q.pressed || q.value > 0.4), a = g.axes, hit = (i) => b[i] && !was[i];
    const odd = g.mapping !== "standard" && a.length > 7;
    const x = (b[15] ? 1 : 0) - (b[14] ? 1 : 0) || (odd && Math.round(a[6])) || a[0], y = (b[13] ? 1 : 0) - (b[12] ? 1 : 0) || (odd && Math.round(a[7])) || a[1];
    const rx = Math.abs(a[2]) > 0.25 && !odd ? a[2] : 0, ry = Math.abs(a[3]) > 0.25 && !odd ? a[3] : 0;
    if (b.some(Boolean) || Math.hypot(x, y) > 0.5) document.body.classList.add("pad");
    const lean = dir === "l" || dir === "r" ? 1.25 : dir ? 0.8 : 1;
    let to = null; if (Math.hypot(x, y) > 0.38) to = Math.abs(x) * lean > Math.abs(y) ? (x > 0 ? "r" : "l") : (y > 0 ? "d" : "u");
    const box = $(".fw-over") || $(".fw-sheet"), title = $(".fw-enter form");
    if (title || box) {
      if (dir && scene().steer) scene().steer(null);
      let go = null; if (!to) next = 0; else if (now > next) { go = to; next = now + (next ? 130 : 330); }
      dir = null;
      if (box) menu(box, go, hit, ry, rx);
      else if (hit(0) || hit(9)) {
        const n = $("#fw-name"); if (!n.value.trim()) change(n, ["Ash", "Wren", "Moss", "Hollis", "Rook", "Sable", "Fen", "Marrow"][Math.floor(Math.random() * 8)]);
        setTimeout(() => $(".fw-enter form button").click(), 60);
      }
    } else if ($(".fw-bars") && scene().steer && !$(".fw-loading")) {
      at = null; next = now + 330;
      if (document.body.classList.contains("pad")) help();
      if (to !== dir) { dir = to; scene().steer(to); }
      const slots = all(".hotbar .slot"), n = slots.length;
      if (n) { if (hit(5)) slot += 1; if (hit(4)) slot += n - 1; slot %= n; }
      mark(document.body.classList.contains("pad") ? slots[slot] : null, ".hotbar [data-pad]");
      if (b[2] || b[7]) { if (now - struck > 520) { struck = now; attack(); } } else if (now - struck > 200) struck = 0;
      if (hit(0)) document.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyF", key: "f", bubbles: true }));
      if (hit(1) && slots[slot]) slots[slot].click();
      if (hit(3)) open(0); if (hit(6)) open(1); if (hit(8)) open(2); if (hit(9)) open(4);
      const h = $(".fw-bar.health b"), v = h ? Number(h.textContent) : null;
      if (health !== null && v < health && g.vibrationActuator && g.vibrationActuator.playEffect) g.vibrationActuator.playEffect("dual-rumble", { duration: 160, strongMagnitude: 0.8, weakMagnitude: 0.5 }).catch(() => {});
      health = v;
    }
    was = b;
  }
  addEventListener("touchstart", (e) => { if (e.isTrusted) { document.body.classList.remove("pad"); mark(null, "[data-pad]"); } }, { passive: true });
  requestAnimationFrame(frame);
})();
