/* DexTrust method walkthrough: steps through the pipeline figure on one timeline (t in seconds).
   window.__dextrustMethod.setT(t) renders any moment, so frames can also be captured for video. */
(function () {
  "use strict";
  var svg = document.getElementById("method-svg");
  if (!svg) return;
  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var STAGES = [
    { key: "ref", name: "Reference", dur: 3.6, groups: ["m-ref", "m-ref-out"], cx: 112,
      cap: "HaMeR and MegaPose turn one video into a noisy hand–object reference, retargeted to the robot hand." },
    { key: "trust", name: "Reward trust", dur: 5.0, groups: ["m-trust", "m-gate"], cx: 540,
      cap: "Before contact, follow the wrist. Once fingertip forces close the gate, follow the object’s smoothed motion." },
    { key: "bias", name: "Bias correction", dur: 4.0, groups: ["m-bias", "m-qb"], cx: 500,
      cap: "The hand’s error lies mostly along the camera ray, so the action base carries an online offset estimate." },
    { key: "replay", name: "State replay", dur: 3.8, groups: ["m-replay", "m-rs"], cx: 580,
      cap: "Training episodes restart from states the policy reached just before contact." },
    { key: "roll", name: "Rollout", dur: 5.0, groups: ["m-roll", "m-qb", "m-rs", "m-gate"], cx: 1100,
      cap: "A residual policy acts on top of the reference in simulation; its fingertip forces drive the gate every step." },
    { key: "all", name: null, dur: 2.6, groups: null, cx: 640,
      cap: "One noisy video in; a policy for the robot hand out." }
  ];
  var ALL = ["m-ref", "m-ref-out", "m-trust", "m-bias", "m-replay", "m-gate", "m-qb", "m-rs", "m-roll"];
  var starts = [], TOTAL = 0;
  STAGES.forEach(function (s) { starts.push(TOTAL); TOTAL += s.dur; });
  var DIM = 0.2;

  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var ramp = function (u, a, b) { return clamp((u - a) / (b - a), 0, 1); };
  var ease = function (x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
  function op(id, v) { var n = $(id); if (n) n.setAttribute("opacity", v.toFixed(3)); }
  function tr(id, s) { var n = $(id); if (n) n.setAttribute("transform", s); }

  // flowing dashes and moving dots along paths
  var lens = {};
  function len(id) { if (!(id in lens)) { var p = $(id); lens[id] = p ? p.getTotalLength() : 0; } return lens[id]; }
  var dotLayer = $("m-dots"), dots = [];
  function dot(i, id, f, color) {
    var c = dots[i];
    if (!c) { c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.setAttribute("r", 5.5); c.setAttribute("stroke", "#fff"); c.setAttribute("stroke-width", 1.8); dotLayer.appendChild(c); dots[i] = c; }
    if (f <= 0 || f >= 1) { c.setAttribute("opacity", 0); return; }
    var p = $(id).getPointAtLength(f * len(id));
    c.setAttribute("cx", p.x); c.setAttribute("cy", p.y); c.setAttribute("fill", color || "#2e78a8");
    c.setAttribute("opacity", Math.min(1, Math.min(f, 1 - f) * 10).toFixed(3));
  }
  var nDots = 0;
  function draw(id, f) { // reveal a path from its start
    var p = $(id); if (!p) return; var L = len(id);
    if (f >= 1) { p.style.strokeDasharray = ""; p.style.strokeDashoffset = ""; return; }
    p.style.strokeDasharray = L + " " + L; p.style.strokeDashoffset = (L * (1 - f)).toFixed(2);
  }

  var stageBtns = [], capEl = $("method-cap"), scroller = document.querySelector(".method-scroll");
  var lastStage = -1;

  function setT(t) {
    t = ((t % TOTAL) + TOTAL) % TOTAL;
    var k = 0; while (k < STAGES.length - 1 && t >= starts[k + 1]) k++;
    var S = STAGES[k], u = (t - starts[k]) / S.dur;
    nDots = 0;
    // stage visibility, with a short cross-fade at the stage start
    var fadeIn = ease(ramp(u, 0, 0.12));
    ALL.forEach(function (g) {
      var on = !S.groups || S.groups.indexOf(g) >= 0;
      var prev = STAGES[(k + STAGES.length - 1) % STAGES.length];
      var wasOn = !prev.groups || prev.groups.indexOf(g) >= 0;
      var a = on ? 1 : DIM, b = wasOn ? 1 : DIM;
      op(g, b + (a - b) * fadeIn);
    });

    // ---- defaults (fully built state)
    ["m-f0", "m-f1", "m-f2", "m-f3", "m-pill", "m-noisy", "m-retarget", "m-robot", "m-i7", "m-contact-key", "m-trend", "m-i9g", "m-cam", "m-ray", "m-dbl", "m-replay-a"].forEach(function (id) { op(id, 1); });
    ["m-f0", "m-f1", "m-f2", "m-f3", "m-noisy", "m-robot", "m-trend-p", "m-c0", "m-c1", "m-dbl"].forEach(function (id) { tr(id, ""); });
    ["m-p-force", "m-p-gate", "m-ray", "m-replay-a", "m-p-r", "m-p-a", "m-p-qb", "m-p-sim", "m-p-obs", "m-p-reset", "m-p-states"].forEach(function (id) { draw(id, 1); });
    op("m-gate-glow", 0); $("m-gate-pill").setAttribute("stroke", "#4a5560");
    $("m-ct-v").textContent = "1"; $("m-ct-bg").setAttribute("fill", "#eef1f3");
    setFill(["fpre1", "fpre2", "fpre3", "fpre4", "fpre5", "fpre6"], null, false);
    setFill(["fpost1", "fpost2", "fpost3", "fpost4", "fpost5"], null, false);
    $("m-policy").setAttribute("stroke-width", 1.6); $("m-sim").setAttribute("stroke", "#cfd6db");
    $("m-replayed").setAttribute("opacity", 1);

    if (S.key === "ref") {
      for (var i = 0; i < 4; i++) {
        var a = ease(ramp(u, 0.04 + i * 0.07, 0.16 + i * 0.07));
        op("m-f" + i, a); tr("m-f" + i, "translate(" + (-14 * (1 - a)).toFixed(2) + ",0)");
      }
      op("m-pill", ease(ramp(u, 0.36, 0.46)));
      var n = ease(ramp(u, 0.46, 0.58)); op("m-noisy", n); scaleAbout("m-noisy", 112, 287, 0.9 + 0.1 * n);
      op("m-retarget", ease(ramp(u, 0.62, 0.7)));
      var r = ease(ramp(u, 0.7, 0.82)); op("m-robot", r); scaleAbout("m-robot", 112, 470, 0.9 + 0.1 * r);
      var o2 = ramp(u, 0.84, 0.98);
      op("m-ref-out", u < 0.84 ? 0 : 1);
      flowBracket(o2);
    }

    if (S.key === "trust") {
      var gate = u >= 0.5;
      setFill(["fpre1", "fpre2", "fpre3", "fpre4", "fpre5", "fpre6"], "#a8645b", !gate);
      setFill(["fpost1", "fpost2", "fpost3", "fpost4", "fpost5"], "#2e78a8", gate);
      $("m-ct-v").textContent = gate ? "1" : "0";
      $("m-ct-bg").setAttribute("fill", gate ? "#e8f0f6" : "#f7ecea");
      // fingertip forces travel to the gate, then the gate lights up
      dot(nDots++, "m-p-force", (u - 0.22) / 0.26, "#e09a2a");
      var g = ramp(u, 0.48, 0.56) * (1 - 0.6 * ramp(u, 0.75, 1));
      op("m-gate-glow", 0.55 * g); if (g > 0.1) $("m-gate-pill").setAttribute("stroke", "#c9861c");
      dot(nDots++, "m-p-gate", (u - 0.5) / 0.08, "#e09a2a");
      var after = ease(ramp(u, 0.56, 0.66));
      op("m-i7", 0.25 + 0.75 * after); op("m-contact-key", after);
      var tr2 = ease(ramp(u, 0.66, 0.82)); op("m-trend", tr2 > 0 ? 1 : 0);
      scaleAbout("m-trend-p", 830, 174, Math.max(0.001, tr2));
    }
    if (S.key === "bias") {
      draw("m-ray", ease(ramp(u, 0.06, 0.3)));
      var pulse = ramp(u, 0.3, 0.62); var sc = 1 + 0.25 * Math.sin(pulse * Math.PI * 2) * (1 - pulse);
      scaleAbout("m-dbl", 555, 312, sc); op("m-dbl", ramp(u, 0.26, 0.34));
      var i9 = ease(ramp(u, 0.55, 0.68)); op("m-i9g", 0.25 + 0.75 * i9);
      dot(nDots++, "m-p-qb", (u - 0.68) / 0.28, "#2e78a8");
    }
    if (S.key === "replay") {
      draw("m-replay-a", ease(ramp(u, 0.12, 0.36)));
      op("m-replayed", 0.35 + 0.65 * ease(ramp(u, 0.32, 0.42)));
      dot(nDots++, "m-p-states", (u - 0.42) / 0.26, "#a8645b");
      var fan = ease(ramp(u, 0.6, 0.74));
      tr("m-c0", "translate(" + (4 * fan) + "," + (-4 * fan) + ")"); tr("m-c1", "translate(" + (2 * fan) + "," + (-2 * fan) + ")");
      dot(nDots++, "m-p-reset", (u - 0.72) / 0.24, "#a8645b");
    }
    if (S.key === "roll") {
      dot(nDots++, "m-p-r", (u - 0.02) / 0.18, "#a8645b");
      var pol = ramp(u, 0.18, 0.24) * (1 - ramp(u, 0.32, 0.4));
      $("m-policy").setAttribute("stroke-width", (1.6 + 1.6 * pol).toFixed(2));
      dot(nDots++, "m-p-a", (u - 0.24) / 0.18, "#2e78a8");
      dot(nDots++, "m-p-qb", (u - 0.22) / 0.2, "#2e78a8");
      dot(nDots++, "m-p-sim", (u - 0.43) / 0.12, "#2e78a8");
      if (u > 0.54 && u < 0.66) $("m-sim").setAttribute("stroke", "#2e78a8");
      dot(nDots++, "m-p-obs", (u - 0.58) / 0.16, "#4f5d68");
      dot(nDots++, "m-p-force", (u - 0.62) / 0.22, "#e09a2a");
      var g2 = ramp(u, 0.83, 0.88) * (1 - ramp(u, 0.92, 1));
      op("m-gate-glow", 0.55 * g2); if (g2 > 0.1) $("m-gate-pill").setAttribute("stroke", "#c9861c");
      dot(nDots++, "m-p-gate", (u - 0.86) / 0.08, "#e09a2a");
    }
    for (var d = nDots; d < dots.length; d++) dots[d].setAttribute("opacity", 0);

    if (k !== lastStage) {
      lastStage = k;
      stageBtns.forEach(function (b, j) { b.setAttribute("aria-pressed", j === k ? "true" : "false"); });
      if (capEl) capEl.textContent = S.cap;
      if (scroller && scroller.scrollWidth > scroller.clientWidth + 4 && !state.userScrolled) {
        var x = S.cx / 1375 * scroller.scrollWidth - scroller.clientWidth / 2;
        try { scroller.scrollTo({ left: x, behavior: reduce ? "auto" : "smooth" }); } catch (e) { scroller.scrollLeft = x; }
      }
    }
  }
  function scaleAbout(id, cx, cy, s) { tr(id, "translate(" + cx + "," + cy + ") scale(" + s.toFixed(4) + ") translate(" + (-cx) + "," + (-cy) + ")"); }
  function setFill(ids, color, on) {
    ids.forEach(function (id) { var n = $(id); if (!n) return; n.setAttribute("fill", on ? color : "#1d2830"); n.setAttribute("font-weight", on ? "700" : (n.hasAttribute("data-b") ? "700" : "400")); });
  }
  // dots along the three bracket arrows while the reference flows into training
  var brk = null;
  function flowBracket(f) {
    if (!brk) {
      brk = ["M210,299 H228 V149 H243", "M210,299 H243", "M210,299 H228 V449 H243"].map(function (d, i) {
        var p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("id", "m-brk" + i);
        svg.querySelector("defs").appendChild(p); return p;
      });
    }
    brk.forEach(function (p, i) { dot(nDots++, "m-brk" + i, f, "#5f8458"); });
  }

  /* ---------------- controls and playback ---------------- */
  var state = { t: 0, playing: !reduce, visible: false, userScrolled: false };
  var bar = $("method-steps");
  STAGES.forEach(function (s, i) {
    if (!s.name) return;
    var b = document.createElement("button"); b.type = "button"; b.textContent = s.name; b.setAttribute("aria-pressed", i ? "false" : "true");
    b.addEventListener("click", function () {
      state.userScrolled = false;
      state.t = starts[i] + (reduce ? s.dur * 0.999 : 0); lastStage = -1; setT(state.t);
    });
    bar.appendChild(b); stageBtns.push(b);
  });
  if (scroller) {
    var userScroll = function () { state.userScrolled = true; };
    scroller.addEventListener("touchstart", userScroll, { passive: true });
    scroller.addEventListener("wheel", userScroll, { passive: true });
  }
  var last = null;
  function frame(now) {
    if (last != null && state.playing && state.visible) state.t += Math.min(0.1, (now - last) / 1000);
    last = now;
    setT(state.t);
    requestAnimationFrame(frame);
  }
  if (reduce) { state.t = TOTAL - 0.5; setT(state.t); }
  else {
    setT(0);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { state.visible = es[0].isIntersecting; }, { threshold: 0.25 }).observe(svg);
    else state.visible = true;
    requestAnimationFrame(frame);
  }
  window.__dextrustMethod = { setT: function (t) { state.playing = false; state.t = t; lastStage = -1; setT(t); }, total: TOTAL, stages: STAGES, starts: starts };
})();
