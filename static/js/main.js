/* DexTrust project page: charts, rollout player and clips. No dependencies. */
(function () {
  "use strict";

  var BLUE = "#2e78a8", GRAY = "#b8b2aa", REGRIND = "#a39c93", ROSE = "#c98a80", ROSE_TEXT = "#a8645b";
  var INK = "#1d2830", INK2 = "#4f5d68", RULE = "#e1e6ea";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  }
  var SVGNS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs, text) {
    var n = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function onResize(host, fn) {
    var w = host.clientWidth, tm = null;
    window.addEventListener("resize", function () {
      clearTimeout(tm); tm = setTimeout(function () { if (Math.abs(host.clientWidth - w) > 4) { w = host.clientWidth; fn(); } }, 120);
    });
  }
  function pct(n, d) { return Math.round((n / d) * 1000) / 10; }
  function fmt(v) { return (v === 100 || v === 0) ? String(v) : v.toFixed(1); }

  /* ------------------------------------------------------------------ links */
  (function links() {
    var L = window.DEXTRUST_LINKS || {};
    var a = $("link-arxiv"), c = $("link-code");
    if (L.arxiv) { a.href = L.arxiv; }
    else { a.setAttribute("aria-disabled", "true"); a.removeAttribute("href"); a.querySelector("span").textContent = "Paper (arXiv soon)"; }
    if (L.code) c.href = L.code; else { c.setAttribute("aria-disabled", "true"); c.removeAttribute("href"); }
  })();

  /* ------------------------------------------------------------- tooltip */
  function makeTip(host) {
    var t = el("div", { "class": "tip", role: "status" });
    host.appendChild(t);
    return {
      show: function (x, y, html) { t.innerHTML = html; t.style.left = x + "px"; t.style.top = y + "px"; t.classList.add("show"); },
      hide: function () { t.classList.remove("show"); }
    };
  }
  function svgPoint(svgEl, host, x, y) {
    var r = svgEl.getBoundingClientRect(), hr = host.getBoundingClientRect();
    var vb = svgEl.viewBox.baseVal, s = r.width / vb.width;
    return { x: r.left - hr.left + x * s, y: r.top - hr.top + y * s };
  }

  /* ============================================================ CHARTS */
  var MAIN = [
    { group: "RGB video input", rows: [["DexImit", "Inspire", 5, 0], ["Do As I Do", "Inspire", 8, 3], ["C2Dex", "Inspire", 26, 8]] },
    { group: "Ground-truth hand–object trajectories", rows: [["REGRIND", "XHand", 23, 9], ["DexMachina", "XHand", 27, 12], ["ViViDex", "Adroit", 15, 7], ["CHORD", "Sharpa", 36, 13], ["ConTrack", "XHand", 31, 14], ["SPIDER", "XHand", 22, 9]] },
    { group: "Estimated hand–object trajectories", rows: [["REGRIND", "Wuji", 2, 1], ["DexMachina", "XHand", 10, 3], ["ViViDex", "Adroit", 0, 1], ["CHORD", "Sharpa", 20, 7], ["ConTrack", "XHand", 12, 7], ["SPIDER", "XHand", 10, 4],
      ["DexTrust (ours)", "Inspire", 37, 15, true], ["DexTrust (ours)", "Wuji", 37, 14, true], ["DexTrust (ours)", "XHand", 36, 13, true]] }
  ];

  function hBars(host, rows, opts) {
    // rows: [{label, sub, value, ours, tip, header}]
    host.innerHTML = "";
    var avail = Math.max(300, host.clientWidth || 600), small = avail < 560;
    var FS = small ? 13 : 15;
    var LW = Math.min(opts.labelW || 300, Math.round(avail * (opts.labelFrac || (small ? 0.5 : 0.42))));
    var Wd = avail, BW = Wd - LW - (small ? 44 : 60);
    var RH = small ? 25 : 28, HH = small ? 34 : 40, TH = small ? 13 : 16, top = 26;
    var h = top; rows.forEach(function (r) { h += r.header ? HH : RH; }); h += 8;
    var s = svg("svg", { viewBox: "0 0 " + Wd + " " + h, role: "img", "aria-label": opts.aria });
    var MAX = opts.max || 100;
    var x = function (v) { return LW + (v / MAX) * BW; };
    var ticks = opts.ticks ? (small ? opts.ticks.small : opts.ticks.large) : (small ? [0, 50, 100] : [0, 20, 40, 60, 80, 100]);
    var tickFmt = opts.tickFmt || function (g) { return g + (g === 100 ? "%" : ""); };
    ticks.forEach(function (g) {
      s.appendChild(svg("line", { x1: x(g), x2: x(g), y1: top - 6, y2: h - 6, stroke: RULE, "stroke-width": 1 }));
      s.appendChild(svg("text", { x: x(g), y: 14, "text-anchor": "middle", "font-size": 12.5 }, tickFmt(g)));
    });
    var tip = makeTip(host), y = top;
    rows.forEach(function (r) {
      if (r.header) {
        s.appendChild(svg("text", { x: 0, y: y + HH - 13, "font-size": FS, "font-weight": 600, fill: INK }, r.header));
        y += HH; return;
      }
      var cy = y + RH / 2;
      var lab = svg("text", { x: 0, y: cy + 5, "font-size": FS, fill: r.ours ? INK : INK2, "font-weight": r.ours ? 600 : 400 }, small ? r.label.replace(" (ours)", "") : r.label);
      if (r.sub) lab.appendChild(svg("tspan", { fill: "#75828c", "font-weight": 400, dx: 6 }, r.sub));
      s.appendChild(lab);
      var w = Math.max(0, x(r.value) - LW);
      if (w > 0) {
        var rr = Math.min(4, w);
        var d = "M" + LW + "," + (cy - TH / 2) + "h" + (w - rr) + "a" + rr + "," + rr + " 0 0 1 " + rr + "," + rr +
          "v" + (TH - 2 * rr) + "a" + rr + "," + rr + " 0 0 1 " + (-rr) + "," + rr + "h" + (-(w - rr)) + "z";
        s.appendChild(svg("path", { d: d, fill: r.ours ? BLUE : GRAY }));
      } else {
        s.appendChild(svg("line", { x1: LW, x2: LW, y1: cy - TH / 2, y2: cy + TH / 2, stroke: GRAY, "stroke-width": 2 }));
      }
      s.appendChild(svg("text", { x: x(r.value) + 6, y: cy + 5, "font-size": FS - 0.5, fill: INK, "font-weight": r.ours ? 600 : 400 }, r.text || r.value.toFixed(1)));
      var hit = svg("rect", { x: 0, y: y, width: Wd, height: RH, fill: "transparent", tabindex: 0 });
      var show = function () { var p = svgPoint(s, host, x(r.value), cy - TH / 2); tip.show(p.x, p.y, r.tip); };
      hit.addEventListener("mouseenter", show); hit.addEventListener("focus", show);
      hit.addEventListener("mouseleave", tip.hide); hit.addEventListener("blur", tip.hide);
      s.appendChild(hit);
      y += RH;
    });
    host.insertBefore(s, host.firstChild);
  }

  (function mainChart() {
    var host = $("chart-main"); if (!host) return;
    function render(ds) {
      var den = ds === "dexycb" ? 45 : 30, idx = ds === "dexycb" ? 2 : 3, rows = [];
      MAIN.forEach(function (g) {
        rows.push({ header: g.group });
        g.rows.forEach(function (r) {
          var v = pct(r[idx], den);
          rows.push({ label: r[0], sub: r[1], value: v, ours: !!r[4],
            tip: "<b>" + r[0].replace(" (ours)", "") + "</b>, " + r[1] + " hand<br>" + v.toFixed(1) + "% (" + r[idx] + " of " + den + " sequences)" });
        });
      });
      hBars(host, rows, { aria: "Success rates on " + (ds === "dexycb" ? "DexYCB" : "TACO") + " by method and input type", labelW: 300 });
    }
    document.querySelectorAll("[data-ds]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-ds]").forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        render(b.getAttribute("data-ds"));
      });
    });
    render("dexycb");
    onResize(host, function () { var b = document.querySelector('[data-ds][aria-pressed="true"]'); render(b ? b.getAttribute("data-ds") : "dexycb"); });
    var t = "<table><thead><tr><th>Input</th><th>Method</th><th>Hand</th><th>DexYCB (%)</th><th>TACO (%)</th></tr></thead><tbody>";
    MAIN.forEach(function (g) { g.rows.forEach(function (r) {
      t += "<tr><td>" + g.group + "</td><td>" + r[0] + "</td><td>" + r[1] + "</td><td>" + pct(r[2], 45).toFixed(1) + " (" + r[2] + "/45)</td><td>" + pct(r[3], 30).toFixed(1) + " (" + r[3] + "/30)</td></tr>";
    }); });
    $("table-main").innerHTML = t + "</tbody></table>";
  })();

  (function ablation() {
    var host = $("chart-abl"); if (!host) return;
    onResize(host, function () { draw(); });
    function draw() {
    var rows = [["DexTrust (full)", 37, true], ["w/o contact-gated reward trust", 28], ["w/o viewing-ray expansion", 29], ["w/o estimated bias", 29], ["w/o pre-contact state replay", 35]];
    hBars(host, rows.map(function (r) {
      var v = pct(r[1], 45);
      return { label: r[0], value: v, ours: !!r[2], tip: "<b>" + r[0] + "</b><br>" + v.toFixed(1) + "% (" + r[1] + " of 45)" };
    }), { aria: "Ablation success rates on DexYCB with the Wuji hand", labelW: 230, labelFrac: 0.58 });
    }
    draw();
  })();

  (function trainTime() {
    var host = $("chart-time"); if (!host) return;
    // Hours per task on one RTX 4090 (paper, Fig. "Training time per task")
    var rows = [["DexTrust (ours)", 31.5 / 60, "31.5 min", 1], ["CHORD", 1.44, "1.44 h"], ["ViViDex", 2.97, "2.97 h"],
      ["ConTrack", 5.1, "5.1 h"], ["REGRIND", 6.3, "6.3 h"], ["DexMachina", 8.9, "8.9 h"]];
    function draw() {
      hBars(host, rows.map(function (r) {
        return { label: r[0], value: r[1], text: r[2], ours: !!r[3], tip: "<b>" + r[0] + "</b><br>" + r[2] + " per task" };
      }), { aria: "Training time per task on one RTX 4090", labelW: 230, labelFrac: 0.58, max: 10,
        ticks: { large: [0, 2, 4, 6, 8, 10], small: [0, 5, 10] }, tickFmt: function (g) { return g + (g === 10 ? " h" : ""); } });
    }
    draw(); onResize(host, draw);
  })();

  var ACE = {
    "Knife": [[94.5, 97.7, 98.4, 99.2, 93.8, 95.3, 100], [0, 0, 0, 14.1, 56.3, 100, 99.2]],
    "White bottle": [[57.0, 76.6, 100, 100, 100, 100, 100], [0, 0, 0, 0, 23.4, 96.1, 98.4]],
    "Kettle": [[89.8, 80.5, 80.5, 81.3, 74.2, 82.0, 99.2], [0, 0, 12.5, 34.4, 75.0, 75.0, 99.2]],
    "Teacup": [[75.0, 100, 71.9, 28.9, 43.8, 99.2, 99.2], [0, 4.7, 14.8, 0, 57.8, 78.1, 84.4]],
    "Plant pot": [[59.4, 75.8, 58.6, 96.1, 100, 100, 100], [0, 0, 0, 7.8, 44.5, 84.4, 100]],
    "Green basin": [[68.0, 52.3, 79.7, 88.3, 96.1, 100, 100], [0, 0, 0, 0, 59.4, 100, 100]],
    "Orange can": [[100, 100, 100, 100, 100, 100, 100], [0, 0, 0, 3.1, 33.6, 100, 100]]
  };
  var KS = [1, 2, 3, 4, 5, 6, 8];

  (function aceChart() {
    var host = $("chart-ace"), seg = $("ace-tasks"); if (!host) return;
    var Wd = 560, Hd = 300, L = 44, R = 18, T = 34, B = 44, cur = "Knife";
    function x(k) { return L + 10 + KS.indexOf(k) / (KS.length - 1) * (Wd - L - R - 20); }
    function y(v) { return T + (1 - v / 100) * (Hd - T - B); }
    function render(task) {
      cur = task;
      Wd = Math.max(300, host.clientWidth || 560); Hd = Math.round(Math.min(300, 150 + Wd * 0.28));
      host.innerHTML = "";
      var d = ACE[task], s = svg("svg", { viewBox: "0 0 " + Wd + " " + Hd, role: "img", "aria-label": "Success versus number of camera views for the " + task + " task" });
      [0, 25, 50, 75, 100].forEach(function (g) {
        s.appendChild(svg("line", { x1: L, x2: Wd - R, y1: y(g), y2: y(g), stroke: RULE }));
        s.appendChild(svg("text", { x: L - 8, y: y(g) + 4, "text-anchor": "end", "font-size": 12.5 }, g));
      });
      KS.forEach(function (k) { s.appendChild(svg("text", { x: x(k), y: Hd - B + 20, "text-anchor": "middle", "font-size": 13 }, "K" + k)); });
      s.appendChild(svg("text", { x: (L + Wd - R) / 2, y: Hd - 6, "text-anchor": "middle", "font-size": 13 }, "Camera views used for the hand reference"));
      // legend
      [["DexTrust", BLUE], ["REGRIND", REGRIND]].forEach(function (l, i) {
        var lx = L + i * 120;
        s.appendChild(svg("line", { x1: lx, x2: lx + 18, y1: 12, y2: 12, stroke: l[1], "stroke-width": 3, "stroke-linecap": "round" }));
        s.appendChild(svg("text", { x: lx + 26, y: 16, "font-size": 13.5, fill: INK }, l[0]));
      });
      var series = [[d[1], REGRIND, "REGRIND"], [d[0], BLUE, "DexTrust"]];
      series.forEach(function (se) {
        var pts = se[0].map(function (v, i) { return x(KS[i]) + "," + y(v); }).join(" ");
        s.appendChild(svg("polyline", { points: pts, fill: "none", stroke: se[1], "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
        se[0].forEach(function (v, i) { s.appendChild(svg("circle", { cx: x(KS[i]), cy: y(v), r: 4.5, fill: se[1], stroke: "#fff", "stroke-width": 2 })); });
      });
      // direct labels at K1, where the two series are always far apart
      s.appendChild(svg("text", { x: x(1) + 10, y: y(d[0][0]) + (d[0][0] > 80 ? 22 : -10), "font-size": 13.5, fill: INK, "font-weight": 600 }, "DexTrust " + fmt(d[0][0])));
      s.appendChild(svg("text", { x: x(1) + 10, y: y(d[1][0]) - 10, "font-size": 13.5, fill: INK2 }, "REGRIND " + fmt(d[1][0])));
      // hover crosshair
      var cross = svg("line", { y1: T - 4, y2: Hd - B, stroke: "#9aa5ad", "stroke-width": 1, opacity: 0 });
      s.appendChild(cross);
      var tip = makeTip(host);
      KS.forEach(function (k, i) {
        var hw = (Wd - L - R - 20) / (KS.length - 1);
        var hit = svg("rect", { x: x(k) - hw / 2, y: T - 10, width: hw, height: Hd - T - B + 10, fill: "transparent", tabindex: 0 });
        var show = function () {
          cross.setAttribute("x1", x(k)); cross.setAttribute("x2", x(k)); cross.setAttribute("opacity", 1);
          var p = svgPoint(s, host, x(k), y(Math.max(d[0][i], d[1][i])));
          tip.show(p.x, p.y, "<b>K" + k + "</b>, " + task + "<br>DexTrust " + d[0][i].toFixed(1) + "%<br>REGRIND " + d[1][i].toFixed(1) + "%");
        };
        var hide = function () { cross.setAttribute("opacity", 0); tip.hide(); };
        hit.addEventListener("mouseenter", show); hit.addEventListener("focus", show);
        hit.addEventListener("mouseleave", hide); hit.addEventListener("blur", hide);
        s.appendChild(hit);
      });
      host.insertBefore(s, host.firstChild);
    }
    Object.keys(ACE).forEach(function (task, i) {
      var b = el("button", { type: "button", "aria-pressed": i === 0 ? "true" : "false" }, task);
      b.addEventListener("click", function () {
        seg.querySelectorAll("button").forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        render(task);
      });
      seg.appendChild(b);
    });
    render("Knife");
    onResize(host, function () { render(cur); });
    var t = "<table><thead><tr><th>Task</th><th>Method</th>" + KS.map(function (k) { return "<th>K" + k + "</th>"; }).join("") + "</tr></thead><tbody>";
    Object.keys(ACE).forEach(function (task) {
      ["DexTrust", "REGRIND"].forEach(function (m, j) {
        t += "<tr><td>" + (j ? "" : task) + "</td><td>" + m + "</td>" + ACE[task][j].map(function (v) { return "<td>" + v.toFixed(1) + "</td>"; }).join("") + "</tr>";
      });
    });
    $("table-ace").innerHTML = t + "</tbody></table>";
  })();

  /* ================================================ ROLLOUT PLAYER */
  (function rollout() {
    var v = $("rollout-video"), seg = $("seq-buttons"); if (!v) return;
    var SEQ = ["Mustard bottle", "Bleach bottle", "Wood block", "Power drill", "Mug", "Coffee can"];
    var cur = 0, auto = true, started = false;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function play() { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    var mq = window.matchMedia ? window.matchMedia("(max-width: 640px)") : null;
    function set(i, go) {
      cur = i;
      var m = mq && mq.matches ? "_m" : "";
      seg.querySelectorAll("button").forEach(function (b, j) { b.setAttribute("aria-pressed", j === i ? "true" : "false"); });
      v.poster = "static/videos/seq_" + i + m + ".jpg";
      v.src = "static/videos/seq_" + i + m + ".mp4";
      v.setAttribute("aria-label", SEQ[i] + ": input video, noisy reference, and the Wuji, XHand and Inspire hands");
      if (go) play();
    }
    SEQ.forEach(function (name, i) {
      var b = el("button", { type: "button", "aria-pressed": i ? "false" : "true" }, name);
      b.addEventListener("click", function () { auto = false; started = true; set(i, true); });
      seg.appendChild(b);
    });
    v.addEventListener("ended", function () {
      if (auto && !reduce) set((cur + 1) % SEQ.length, true);
      else if (!reduce) { v.currentTime = 0; play(); }
    });
    if (mq) {
      if (mq.matches) v.poster = "static/videos/seq_0_m.jpg";
      var onMq = function () { if (started || reduce) set(cur, !v.paused); else v.poster = "static/videos/seq_" + cur + (mq.matches ? "_m" : "") + ".jpg"; };
      if (mq.addEventListener) mq.addEventListener("change", onMq); else if (mq.addListener) mq.addListener(onMq);
    }
    if (reduce) { v.controls = true; v.preload = "metadata"; set(0, false); return; }
    if (!("IntersectionObserver" in window)) { started = true; set(0, true); return; }
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { if (!started) { started = true; set(cur, true); } else play(); }
        else v.pause();
      });
    }, { rootMargin: "120px 0px" }).observe(v);
  })();

  /* ====================================================== REAL WORLD */
  (function dots() {
    var host = $("dots"); if (!host) return;
    var T = [["Clean shoes", 9], ["Put fruit in bag", 9], ["Place ball in basket", 9], ["Place bowl on plate", 9], ["Iron clothes", 8], ["Water plants", 8],
      ["Pour water", 7], ["Fill cup from dispenser", 7], ["Stack blocks", 5], ["Cut tofu", 5]];
    T.forEach(function (r) {
      host.appendChild(el("span", { "class": "task" }, r[0]));
      var row = el("span", { "class": "row", role: "img", "aria-label": r[1] + " of 10 trials succeeded", title: r[1] + " of 10 trials succeeded" });
      for (var i = 0; i < 10; i++) row.appendChild(el("i", i < r[1] ? null : { "class": "miss" }));
      host.appendChild(row);
      host.appendChild(el("span", { "class": "n" }, r[1] + "/10"));
    });
  })();

  /* ==================================================== LOOPING CLIPS */
  (function clips() {
    var vids = document.querySelectorAll("video[data-src]");
    if (!vids.length) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      vids.forEach(function (v) { v.src = v.getAttribute("data-src"); v.controls = true; v.preload = "metadata"; });
      return;
    }
    function start(v) { if (!v.src) v.src = v.getAttribute("data-src"); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    if (!("IntersectionObserver" in window)) { vids.forEach(start); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) start(e.target); else e.target.pause(); });
    }, { rootMargin: "200px 0px" });
    vids.forEach(function (v) { io.observe(v); });
  })();

  /* ========================================================== BIBTEX */
  (function bib() {
    var b = $("copy-bib"); if (!b) return;
    b.addEventListener("click", function () {
      var txt = $("bibtex").textContent;
      var done = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1600); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done);
      else { var ta = el("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) {} ta.remove(); }
    });
  })();
})();
