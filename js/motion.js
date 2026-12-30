/* Lorven motion: scroll-driven set pieces. No dependencies, native scrolling only.
   Runs only when <html> has the class "mo" (set inline in the page head, never for
   people who prefer reduced motion). If anything here fails, the class is removed
   and js/main.js falls back to the plain page. */
(function () {
  "use strict";
  var root = document.documentElement;
  if (!root.classList.contains("mo")) return;

  var W = 0, H = 0, Y = 0, maxY = 0, lastY = 0, dir = 1;
  var scenes = [], cues = [];
  var running = false, lastT = 0, lastScroll = 0, idleTimer = 0, touching = false;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function norm(v, a, b) { return clamp((v - a) / (b - a), 0, 1); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function outCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function outBack(t) { var c = 1.25, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; }
  function make(cls, html, tag) {
    var el = document.createElement(tag || "div");
    el.className = cls + " fx";
    el.setAttribute("aria-hidden", "true");
    if (html) el.innerHTML = html;
    return el;
  }

  /* ---------- Engine ---------- */

  function idle(now) { return !touching && now - lastScroll > 150; }

  function scene(el, update) {
    var s = { el: el, update: update, top: 0, h: 0, v: null, latch: 0 };
    scenes.push(s);
    return s;
  }

  // An entrance that follows the scroll, and finishes by itself if scrolling stops,
  // so nothing is ever left half assembled.
  function entrance(el, from, to, draw) {
    return scene(el, function (s, now, dt) {
      var end = Math.max(to, (s.top - maxY) / H + 0.02);
      var start = Math.max(from, end + 0.2);
      var t = (s.top - Y) / H;
      var target = norm(start - t, 0, start - end);
      if (t > 1.05) s.latch = 0;
      if ((idle(now) && t < 1) || s.top < H * 0.9) s.latch = 1;
      target = Math.max(target, s.latch);
      if (s.v === null) s.v = s.top < H * 0.9 ? 0 : target;
      s.v += (target - s.v) * (1 - Math.exp(-dt * (s.latch && target === 1 ? 3.6 : 11)));
      if (Math.abs(target - s.v) < 0.0008) s.v = target;
      draw(s.v, t, s);
      return s.v !== target;
    });
  }

  // A timed moment that starts once the element is well inside the screen.
  function cue(el, at) { cues.push({ el: el, at: at || 0.84, top: 0, on: false }); }

  function measure() {
    W = root.clientWidth;
    H = window.innerHeight;
    Y = window.pageYOffset;
    maxY = Math.max(0, root.scrollHeight - H);
    scenes.concat(cues).forEach(function (s) {
      var top = 0, n = s.el;
      // offsetTop ignores transforms, so moving parts cannot disturb the measurement
      while (n) { top += n.offsetTop; n = n.offsetParent; }
      s.top = top;
      s.h = s.el.offsetHeight;
      if (s.measure) s.measure(s);
    });
  }

  // If a frame ever throws, drop to the plain page rather than leave anything hidden.
  function tick(t) {
    try { frame(t); } catch (err) {
      root.classList.remove("mo", "mo-on", "ignite");
      $$(".reveal").forEach(function (el) { el.classList.add("is-in"); });
      $$("main [style], .footer-display [style]").forEach(function (el) {
        el.style.transform = el.style.opacity = el.style.visibility = "";
      });
      running = true;
      if (window.console) console.error(err);
    }
  }

  function frame(t) {
    var dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    var more = false;
    lastT = t;
    Y = window.pageYOffset;
    if (Y !== lastY) dir = Y > lastY ? 1 : -1;
    lastY = Y;
    var now = performance.now();
    scenes.forEach(function (s) {
      if (s.top - Y > H * 1.35 || s.top + s.h - Y < -H * 0.35) {
        if (s.far) return;
        s.far = true;
      } else { s.fresh = s.far !== false; s.far = false; }
      if (s.update(s, now, dt)) more = true;
    });
    cues.forEach(function (c) {
      var t = (c.top - Y) / H;
      var at = Math.max(c.at, (c.top - maxY) / H + 0.02);
      if (!c.on && t < at) { c.on = true; c.el.classList.add("cue-in"); }
      else if (c.on && t > 1.04) { c.on = false; c.el.classList.remove("cue-in"); }
    });
    if (more || !idle(now)) requestAnimationFrame(tick);
    else running = false;
  }

  function wake() {
    if (running) return;
    running = true;
    lastT = performance.now();
    requestAnimationFrame(tick);
  }

  /* ---------- Small parts ---------- */

  function streaks(n, cls) {
    var html = "";
    for (var i = 0; i < n; i++) {
      var r = (i * 0.618034) % 1, q = (i * 0.754877 + 0.2) % 1;
      html += '<i style="top:' + (4 + r * 92).toFixed(1) + "%;width:" + (28 + q * 50).toFixed(0) + "vw;height:" + (1 + Math.round(q * 2)) +
        "px;animation-duration:" + (0.9 + r * 1.5).toFixed(2) + "s;animation-delay:-" + (q * 2.4).toFixed(2) + 's"></i>';
    }
    return make("streaks " + (cls || ""), html);
  }

  function splitWords(el) {
    if (!el || el.children.length) return [];
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    return words.map(function (word, i) {
      var outer = document.createElement("span"), inner = document.createElement("span");
      outer.className = "mw";
      inner.style.setProperty("--w", i);
      inner.textContent = word;
      outer.appendChild(inner);
      if (i) el.appendChild(document.createTextNode(" "));
      el.appendChild(outer);
      return outer;
    });
  }

  function letters(word) {
    return word.split("").map(function (ch) { return "<span>" + (ch === " " ? "&nbsp;" : ch) + "</span>"; }).join("");
  }

  // Looping light only runs while its section is on screen.
  var watcher = "IntersectionObserver" in window ? new IntersectionObserver(function (list) {
    list.forEach(function (e) { e.target.classList.toggle("is-live", e.isIntersecting); });
  }, { rootMargin: "10% 0px" }) : null;
  function live(el) { if (watcher) watcher.observe(el); else el.classList.add("is-live"); }

  /* ---------- Home: ignition ---------- */

  function hero() {
    var sec = $(".hero"), stage = $(".hero-stage");
    if (!sec || !stage) return;
    var rig = $(".hero-product"), img = $("img", rig), title = $("h1", sec);
    var words = splitWords(title);
    // Two lines that can part company: "The future" / "of EVs."
    var half = Math.ceil(words.length / 2);
    var lines = [document.createElement("span"), document.createElement("span")];
    words.forEach(function (w, i) {
      var line = lines[i < half ? 0 : 1];
      // The first line enters from the left, so its last word leads and none cross
      if (i < half) w.firstChild.style.setProperty("--w", half - 1 - i);
      if (line.childNodes.length) line.appendChild(document.createTextNode(" "));
      line.appendChild(w);
    });
    title.textContent = "";
    lines.forEach(function (l, i) { l.className = "hero-line"; if (i) title.appendChild(document.createTextNode(" ")); title.appendChild(l); });

    var row = "<b>LORVEN LORVEN LORVEN</b>";
    var wall = make("wall", row + row + row + row + row);
    var rows = $$("b", wall);
    stage.insertBefore(streaks(14, "streaks-hero"), stage.firstChild);
    stage.insertBefore(wall, stage.firstChild);
    stage.insertBefore(make("hero-glow"), stage.firstChild);
    stage.appendChild(make("road"));
    var road = stage.lastChild;
    var rider = document.createElement("div");
    rider.className = "hero-ride";
    rig.appendChild(rider);
    rider.appendChild(img);
    rider.appendChild(make("beam"));
    rider.appendChild(make("lamp"));
    var bits = $$(".kicker, .lede, .cta-row", sec);
    live(stage);

    var fit = { x: 0, y: 0, s: 1 };
    var s = scene(sec, function (s, now, dt) {
      var pin = Math.max(1, s.h - stage.offsetHeight);
      var target = clamp((Y - s.top) / pin, 0, 1);
      if (s.v === null) s.v = target;
      s.v += (target - s.v) * (1 - Math.exp(-dt * 12));
      if (Math.abs(target - s.v) < 0.0006) s.v = target;
      var p = s.v, e = smooth(p), out = smooth(norm(p, 0.02, 0.62));
      rig.style.transform = "translate3d(" + (fit.x * e).toFixed(1) + "px," + (fit.y * e).toFixed(1) + "px,0) scale(" + (1 + (fit.s - 1) * e).toFixed(4) + ") rotate(" + (-3.5 * Math.sin(Math.PI * p)).toFixed(2) + "deg)";
      lines[0].style.transform = "translate3d(" + (-out * W * 1.05).toFixed(1) + "px,0,0)";
      lines[1].style.transform = "translate3d(" + (out * W * 1.05).toFixed(1) + "px,0,0)";
      bits.forEach(function (b, i) {
        // Untouched at the top, so the opening animation owns these until the first scroll
        if (p === 0) { b.style.transform = b.style.opacity = b.style.visibility = ""; return; }
        b.style.transform = "translate3d(0," + ((i ? 1 : -1) * out * 90).toFixed(1) + "px,0)";
        b.style.opacity = (1 - norm(p, 0.05, 0.42)).toFixed(3);
        b.style.visibility = p > 0.5 ? "hidden" : "";
      });
      wall.style.opacity = norm(p, 0.08, 0.5).toFixed(3);
      rows.forEach(function (r, i) {
        var way = i % 2 ? 1 : -1;
        r.style.transform = "translate3d(" + (way * (0.5 - p) * W * 0.95 - W * 0.4).toFixed(1) + "px,0,0)";
      });
      road.style.transform = "translate3d(" + ((Y * 1.4) % 240).toFixed(1) + "px,0,0)";
      return s.v !== target;
    });
    s.measure = function () {
      var x = 0, y = 0, n = rig;
      while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      var w = rig.offsetWidth, h = rig.offsetHeight, sh = Math.min(stage.offsetHeight, H);
      fit.s = Math.max(1, Math.min((W * 0.98) / w, (sh * 0.74) / h));
      fit.x = W / 2 - (x + w / 2);
      fit.y = sh * 0.54 - (y + h / 2);
    };

    // Start once the picture is ready and the tab is actually being looked at.
    var started = false;
    function ignite() {
      if (started || document.hidden) return;
      started = true;
      root.classList.add("ignite");
    }
    document.addEventListener("visibilitychange", ignite);
    var ready = img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    window.setTimeout(function () { ready.then(ignite); }, hold);
    window.setTimeout(ignite, 700 + hold);

    if (fine) {
      stage.addEventListener("pointermove", function (e) {
        stage.style.setProperty("--px", (e.clientX / W - 0.5).toFixed(3));
        stage.style.setProperty("--py", (e.clientY / H - 0.5).toFixed(3));
      }, { passive: true });
    }
  }

  /* ---------- Home: Service / Quality / Price ---------- */

  function promise() {
    var list = $(".beats");
    if (!list) return;
    list.insertBefore(streaks(6), list.firstChild);
    live(list);
    $$("li", list).forEach(function (li, i) {
      var num = $("span", li), word = li.textContent.replace(num.textContent, "").trim();
      li.textContent = "";
      li.appendChild(num);
      var big = document.createElement("strong");
      big.className = "big";
      big.innerHTML = "<span></span>";
      big.firstChild.textContent = word;
      var fill = make("big-fill", "<span></span>", "span");
      fill.firstChild.textContent = word;
      big.appendChild(fill);
      li.appendChild(big);
      var inner = fill.firstChild, side = i % 2 ? 1 : -1;
      entrance(li, 0.98, 0.4, function (p, t) {
        var slide = outCubic(norm(p, 0, 0.6)), gold = norm(p, 0.25, 1) * 104;
        // keeps drifting with the scroll after it has filled
        var drift = clamp(0.4 - t, 0, 1.2) * side * -W * 0.06;
        big.style.transform = "translate3d(" + ((1 - slide) * side * W * 0.75 + drift).toFixed(1) + "px,0,0)";
        fill.style.transform = "translate3d(" + (gold - 104).toFixed(2) + "%,0,0)";
        fill.classList.toggle("is-full", p > 0.97);
        inner.style.transform = "translate3d(" + (104 - gold).toFixed(2) + "%,0,0)";
      });
    });
  }

  /* ---------- Home: Four ways to move ---------- */

  // Where each headlight sits inside the shared artwork frame, and the light behind it
  var LAMPS = { familia: [28.3, 13], elara: [35.7, 8.5], velox: [25.5, 33], cargo: [21, 38.5] };

  // The four drawings share one frame but not one size
  var FIT = [1.03, 1.12, 1.05, 1];

  function ride() {
    var sec = $("#range"), track = $("#range .stage-track");
    if (!sec || !track) return;
    var pin = $(".wrap", sec), slides = $$(".slide", track), tabs = $$(".stage-tabs [role='tab']", sec);
    var N = slides.length, head = $(".sec-head", pin);
    sec.classList.add("ride");
    var back = make("ride-back");
    var lights = [], names = [], rigs = [], copies = [], bars = [];
    slides.forEach(function (slide, i) {
      var id = slide.id.replace("panel-", ""), name = $("h3", slide).textContent;
      var light = make("ride-light light-" + id);
      back.appendChild(light);
      lights.push(light);
      var label = make("ride-name", letters(name));
      label.style.setProperty("--n", name.length);
      back.appendChild(label);
      names.push({ el: label, ls: $$("span", label) });
      var rig = document.createElement("div");
      rig.className = "rig";
      rig.appendChild(make("rig-shadow"));
      rig.appendChild($("img", slide));
      var lamp = LAMPS[id] || [28, 14], beam = make("beam");
      beam.style.right = 100 - lamp[0] + "%";
      beam.style.top = lamp[1] + "%";
      rig.appendChild(beam);
      slide.insertBefore(rig, slide.firstChild);
      rigs.push(rig);
      copies.push($(".stage-copy", slide));
      slide.hidden = false;
    });
    var speed = streaks(12, "streaks-speed"), road = make("road");
    back.appendChild(speed);
    pin.insertBefore(back, pin.firstChild);
    track.insertBefore(road, track.firstChild);
    tabs.forEach(function (tab) {
      var bar = make("tab-bar", "", "i");
      tab.appendChild(bar);
      bars.push(bar);
    });
    live(pin);

    var inside = false, pos = null, vel = 0, force = null, latch = null, drag = 0, active = -1;

    function setActive(i) {
      if (i === active) return;
      active = i;
      tabs.forEach(function (tab, k) {
        tab.setAttribute("aria-selected", k === i ? "true" : "false");
        tab.tabIndex = k === i ? 0 : -1;
      });
    }

    var s = scene(sec, function (s, now, dt) {
      var dist = Math.max(1, s.h - pin.offsetHeight);
      var raw = (Y - s.top) / dist * (N - 1);
      if (W === wide) inside = raw > -0.1 && raw < N - 0.9;
      if (raw < 0) raw = -norm((s.top - Y) / H, 0.24, 0.86);
      raw = clamp(raw, -1, N - 1);
      var base = Math.floor(raw), target = base + smooth(norm(raw - base, 0.27, 0.73));
      if (idle(now)) {
        // At rest a whole scooter is always parked in view.
        latch = raw < -0.85 ? -1 : Math.max(0, Math.round(raw));
        target = latch;
      } else if (latch !== null) {
        if ((dir > 0 && target < latch) || (dir < 0 && target > latch)) target = latch;
        else latch = null;
      }
      if (force !== null) {
        if (Math.abs(raw - force) < 0.27 || now - lastScroll > 900) force = null;
        else target = force;
      }
      if (drag) target = clamp(Math.round(pos) - drag, -0.35, N - 0.65);
      if (pos === null || s.fresh) { pos = target; vel = 0; }
      // A slightly loose spring: the scooter brakes and settles.
      for (var k = 0; k < 2; k++) {
        vel += ((target - pos) * 95 - vel * 15.5) * (dt / 2);
        vel = clamp(vel, -5, 5);
        pos += vel * (dt / 2);
      }
      var still = Math.abs(target - pos) < 0.0006 && Math.abs(vel) < 0.004;
      if (still) { pos = target; vel = 0; }

      for (var i = 0; i < N; i++) {
        var d = pos - i, a = Math.abs(d), on = a < 0.999 || (i === 0 && d < 0);
        if (on !== slides[i].on) {
          slides[i].on = on;
          slides[i].style.visibility = names[i].el.style.visibility = lights[i].style.visibility = on ? "visible" : "hidden";
        }
        if (!on) continue;
        var push = d * (1 + 0.25 * a);
        rigs[i].style.transform = "translate3d(" + (-push * W * 1.08).toFixed(1) + "px,0,0) rotate(" + clamp(vel * -1.6, -6, 6).toFixed(2) + "deg) scale(" + (1 - 0.12 * a).toFixed(3) + ")";
        copies[i].style.transform = "translate3d(" + (-d * W * 0.7).toFixed(1) + "px,0,0)";
        copies[i].style.opacity = clamp(1 - a * 2.1, 0, 1).toFixed(3);
        lights[i].style.opacity = i === 0 && d < 0 ? 1 : clamp(1 - a * 1.05, 0, 1).toFixed(3);
        // The name blows past the other way, letter by letter.
        var ls = names[i].ls, creep = clamp(raw - i, -0.5, 0.5) * W * 0.05;
        for (var j = 0; j < ls.length; j++) {
          var lead = d < 0 ? ls.length - 1 - j : j;
          ls[j].style.transform = "translate3d(" + (d * W * (1.0 + 0.16 * (ls.length - 1 - lead)) + creep).toFixed(1) + "px,0,0)";
        }
      }
      speed.style.opacity = clamp(0.16 + Math.abs(vel) * 0.55, 0, 1).toFixed(2);
      road.style.transform = "translate3d(" + ((((Y * 1.3 + pos * W * 1.2) % 240) + 240) % 240).toFixed(1) + "px,0,0)";
      bars.forEach(function (bar, i) {
        var f = clamp(raw - i + 0.5, 0, 1);
        bar.style.transform = "scaleX(" + (i === 0 ? norm(raw, -0.2, 0.5) : i === N - 1 ? norm(raw, i - 0.5, i) : f).toFixed(3) + ")";
      });
      setActive(clamp(Math.round(pos), 0, N - 1));
      return !still;
    });
    var wide = W;
    s.measure = function () {
      // Turning the phone changes every height: stay on the same scooter.
      if (W !== wide) {
        wide = W;
        if (inside) window.scrollTo({ top: Math.round(s.top + (s.h - pin.offsetHeight) * clamp(Math.round(pos), 0, N - 1) / (N - 1)), behavior: "instant" });
      }
      // Biggest scooter that fits whole, in both directions
      var phone = W < 900 && H > 520;
      var copy = Math.max.apply(null, copies.map(function (c) { return c.offsetHeight; }));
      var room = track.clientHeight - (phone ? copy + 14 : 34), base = Math.min(W * (phone ? 0.97 : 0.6), room * (phone ? 0.84 : 0.97) * 1.34);
      var nameH = names[0].el.offsetHeight;
      // Share out the spare height on tall phones, and tuck the name behind the handlebar
      var lift = phone ? Math.max(0, (room - base / 1.34 - nameH * 0.62) * 0.42) : 0;
      sec.style.setProperty("--copy", copy + "px");
      sec.style.setProperty("--lift", lift.toFixed(0) + "px");
      rigs.forEach(function (rig, i) {
        var w = Math.floor(Math.min(base * (FIT[i] || 1), room * 1.34));
        rig.style.setProperty("--rig", w + "px");
        var tuck = track.offsetTop + track.clientHeight - copy - 14 - lift - w / 1.34 - names[i].el.offsetHeight * 0.66;
        if (phone) names[i].el.style.setProperty("--name-top", Math.max(head.offsetTop + head.offsetHeight + 2, tuck).toFixed(0) + "px");
        else names[i].el.style.removeProperty("--name-top");
      });
    };

    function go(i) {
      i = clamp(i, 0, N - 1);
      force = i;
      lastScroll = performance.now();
      window.scrollTo({ top: Math.round(s.top + (s.h - pin.offsetHeight) * i / (N - 1)), behavior: "smooth" });
      wake();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { go(i); });
      tab.addEventListener("keydown", function (e) {
        var step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        var next = (i + step + N) % N;
        tabs[next].focus({ preventScroll: true });
        go(next);
      });
    });
    // Sideways swipe. touch-action: pan-y leaves vertical scrolling to the browser.
    var x0 = null;
    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      x0 = e.clientX;
    });
    window.addEventListener("pointermove", function (e) {
      if (x0 === null) return;
      drag = (e.clientX - x0) / W;
      if (Math.abs(drag) < 0.02) drag = 0;
      lastScroll = performance.now();
      wake();
    }, { passive: true });
    function drop(e) {
      if (x0 === null) return;
      var moved = drag;
      x0 = null;
      drag = 0;
      if (e.type === "pointerup" && Math.abs(moved) > 0.1) go(active + (moved < 0 ? 1 : -1));
      wake();
    }
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
    $$("img", track).forEach(function (im) { im.draggable = false; });
  }

  /* ---------- Shared sections ---------- */

  function kit() {
    var list = $(".kit");
    if (!list) return;
    var items = $$("li", list);
    $$("svg *", list).forEach(function (n) { n.setAttribute("pathLength", "1"); });
    cue(list, 0.7);
    entrance(list, 1, 0.5, function (p) {
      items.forEach(function (li, i) {
        var q = outBack(norm(p, i * 0.13, 0.6 + i * 0.13));
        var wide = W > 720, side = wide ? (i - 1.5) / 1.5 : i % 2 ? 1 : -1;
        var x = side * W * (wide ? 0.6 : 0.95), y = (wide ? 0.42 : 0.2) * H * (i % 3 ? 1 : -0.4), r = (i % 2 ? 1 : -1) * 38;
        li.style.transform = "translate3d(" + (x * (1 - q)).toFixed(1) + "px," + (y * (1 - q)).toFixed(1) + "px,0) rotate(" + (r * (1 - q)).toFixed(2) + "deg)";
      });
    });
  }

  var SKYLINE = '<svg viewBox="0 0 600 230" preserveAspectRatio="xMidYMax meet" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    '<g class="far"><path d="M0 220V150h26v-28h34v98M60 140h30V84h32v136M122 118l22-14v116M144 128h34v92M420 220v-70h26v70"/><path d="M98 96h16M98 110h16M98 124h16M98 138h16M34 136h18M34 150h18M152 142h18M152 156h18"/></g>' +
    '<g class="near"><path d="M236 220V86M250 220V86M232 86h22M233 116h20M233 150h20M236 86v-9c0-9 14-9 14 0v9M243 70V54"/>' +
    '<path d="M350 220V86M364 220V86M346 86h22M347 116h20M347 150h20M350 86v-9c0-9 14-9 14 0v9M357 70V54"/>' +
    '<path d="M250 126h100M250 146h100M258 146v-12c0-7 12-7 12 0v12M274 146v-12c0-7 12-7 12 0v12M290 146v-12c0-7 12-7 12 0v12M306 146v-12c0-7 12-7 12 0v12M322 146v-12c0-7 12-7 12 0v12"/>' +
    '<path d="M268 220v-32c0-20 20-28 32-36 12 8 32 16 32 36v32M278 126v-8h44v8M290 118c0-12 20-12 20 0"/></g>' +
    '<g class="far"><path d="M452 192h148M478 220V96M484 220V96M556 220V108M562 220V108"/><path d="M481 100l-28 92M481 112l-18 80M481 100l30 92M481 112l20 80M559 112l-34 80M559 124l-22 68M559 112l38 80M559 124l24 68"/></g>' +
    '<path class="near" d="M0 220h600"/></svg>';

  function city() {
    $$(".split .panel-card").forEach(function (card) {
      var sky = make("skyline", SKYLINE), html = "";
      for (var i = 0; i < 9; i++) {
        html += '<i class="' + (i % 2 ? "tail" : "head") + '" style="top:' + (8 + i * 10.5) + "%;width:" + (24 + (i * 17) % 34) + "%;animation-duration:" + (1.5 + (i * 0.37) % 1.4).toFixed(2) + "s;animation-delay:-" + (i * 0.71).toFixed(2) + 's"></i>';
      }
      card.classList.add("city");
      card.appendChild(sky);
      card.appendChild(make("trails", html));
      $$("path", sky).forEach(function (p) { p.setAttribute("pathLength", "1"); });
      live(card);
      cue(card, 0.72);
    });
    $$(".intent").forEach(function (card) {
      $$("li", card).forEach(function (li, i) { li.style.setProperty("--i", i); });
      cue(card, 0.78);
    });
  }

  function team() {
    $$(".leader").forEach(function (card, i) {
      card.style.setProperty("--i", W >= 900 || $(".page-hero") ? i : 0);
      cue(card, 0.82);
    });
  }

  function doors() {
    $$(".net-card").forEach(function (card, i) {
      var side = i % 2 ? 1 : -1;
      if (card.closest) card.closest(".section").classList.add("has-doors");
      card.style.transformOrigin = side < 0 ? "0% 50%" : "100% 50%";
      entrance(card, 1, 0.5, function (p) {
        var q = outCubic(p);
        card.style.transform = q === 1 ? "none" : "perspective(1100px) translate3d(" + ((1 - q) * side * W * 0.12).toFixed(1) + "px,0,0) rotateY(" + ((1 - q) * side * 82).toFixed(2) + "deg)";
      });
    });
    $$(".support article").forEach(function (a, i) {
      a.style.setProperty("--i", i);
      a.style.setProperty("--side", i % 2 ? 1 : -1);
      cue(a, 0.9);
    });
  }

  function models() {
    $$(".model").forEach(function (model) {
      var visual = $(".model-visual", model), img = $("img", visual), name = $("h2", model).textContent;
      visual.classList.add("light-" + model.id);
      var label = make("model-name", letters(name));
      label.style.setProperty("--n", name.length);
      visual.insertBefore(label, visual.firstChild);
      var fx = streaks(6, "streaks-speed");
      visual.insertBefore(fx, img);
      var beam = make("beam"), lamp = LAMPS[model.id] || [28, 14];
      var rig = document.createElement("div");
      rig.className = "rig";
      visual.appendChild(rig);
      rig.appendChild(make("rig-shadow"));
      rig.appendChild(img);
      beam.style.right = 100 - lamp[0] + "%";
      beam.style.top = lamp[1] + "%";
      rig.appendChild(beam);
      live(visual);
      var ls = $$("span", label), last = 0;
      entrance(visual, 0.98, 0.42, function (p, t) {
        var q = outBack(p), v = Math.abs(p - last);
        last = p;
        rig.style.transform = "translate3d(" + ((1 - q) * W * 0.95).toFixed(1) + "px,0,0) rotate(" + ((1 - q) * -7).toFixed(2) + "deg)";
        fx.style.opacity = clamp(0.25 + v * 26, 0, 1).toFixed(2);
        ls.forEach(function (l, j) {
          l.style.transform = "translate3d(" + (-(1 - outCubic(p)) * W * (0.5 + 0.12 * (ls.length - j)) + clamp(0.42 - t, -0.4, 0.8) * visual.offsetWidth * 0.07).toFixed(1) + "px,0,0)";
        });
      });
    });
  }

  function headings() {
    $$(".sec-head h2, .kit-head h2, .panel-card h2, .intent h2, .model h2").forEach(function (h) {
      splitWords(h);
      cue(h, 0.88);
    });
    var page = $(".page-hero");
    if (page) {
      page.insertBefore(streaks(9), page.firstChild);
      page.appendChild(make("page-beam"));
      splitWords($("h1", page));
      live(page);
      // Hold the first beat until the tab is visible.
      var start = function () { if (!document.hidden) page.classList.add("page-in"); };
      document.addEventListener("visibilitychange", start);
      window.setTimeout(start, hold);
    }
  }

  function footer() {
    var word = $(".footer-display");
    if (!word) return;
    word.innerHTML = letters(word.textContent);
    var ls = $$("span", word);
    entrance(word, 1, 0.8, function (p) {
      ls.forEach(function (l, i) {
        l.style.transform = "translate3d(0," + ((1 - outCubic(norm(p, i * 0.1, 0.5 + i * 0.1))) * 105).toFixed(1) + "%,0)";
      });
    });
  }

  function tilt() {
    if (!fine) return;
    $$(".kit li, .net-card, .leader, .panel-card, .intent, .support article").forEach(function (el) {
      el.classList.add("tilt");
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
        var power = Math.sqrt(nx * nx + ny * ny);
        el.style.setProperty("--gx", ((nx + 0.5) * 100).toFixed(1) + "%");
        el.style.setProperty("--gy", ((ny + 0.5) * 100).toFixed(1) + "%");
        if (power > 0.02) el.style.rotate = (-ny).toFixed(3) + " " + nx.toFixed(3) + " 0 " + (power * 15).toFixed(2) + "deg";
      }, { passive: true });
      el.addEventListener("pointerleave", function () { el.style.rotate = ""; });
    });
  }

  /* ---------- Between pages ---------- */

  function transitions() {
    var wipe = make("wipe", "<i></i><i></i><i></i>");
    document.body.appendChild(wipe);
    if (hold) wipe.classList.add("wipe-in");
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest("a[href]") : null;
      if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin) return;
      if (a.pathname === location.pathname && (a.hash || a.search === location.search)) return;
      if (!/(\.html|\/|\/(concepts|company|partners|enquire))$/.test(a.pathname)) return;
      e.preventDefault();
      wipe.className = "wipe wipe-out";
      try { sessionStorage.setItem("lorven-wipe", "1"); } catch (err) {}
      window.setTimeout(function () { location.href = a.href; }, 430);
      window.setTimeout(function () { wipe.className = "wipe"; }, 4000);
    });
    window.addEventListener("pageshow", function (e) { if (e.persisted) wipe.className = "wipe"; });
  }

  /* ---------- Start ---------- */

  // Coming from another page of the site, wait for the gold wipe to clear first.
  var hold = 0;
  try {
    if (sessionStorage.getItem("lorven-wipe") === "1") hold = 320;
    sessionStorage.removeItem("lorven-wipe");
  } catch (err) {}

  try {
    W = root.clientWidth;
    H = window.innerHeight;
    hero();
    promise();
    ride();
    kit();
    city();
    team();
    models();
    doors();
    headings();
    footer();
    tilt();
    transitions();
    root.classList.add("mo-on");
    measure();
    measure(); // second pass: the first one sizes the scooters
    window.LorvenMotion = true;
  } catch (err) {
    root.classList.remove("mo", "mo-on");
    if (window.console) console.error(err);
    return;
  }

  function onScroll() {
    lastScroll = performance.now();
    wake();
    clearTimeout(idleTimer);
    idleTimer = setTimeout(wake, 170);
  }
  document.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("touchstart", function () { touching = true; }, { passive: true });
  function release(e) { touching = !!(e.touches && e.touches.length); clearTimeout(idleTimer); idleTimer = setTimeout(wake, 170); }
  document.addEventListener("touchend", release, { passive: true });
  document.addEventListener("touchcancel", release, { passive: true });
  function remeasure() { measure(); wake(); }
  window.addEventListener("resize", remeasure);
  window.addEventListener("load", remeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  if ("ResizeObserver" in window) new ResizeObserver(remeasure).observe(document.body);
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (calm.addEventListener) calm.addEventListener("change", function () { if (calm.matches) location.reload(); });
  running = true; // held until the wipe clears
  window.setTimeout(function () { running = false; wake(); }, hold);
})();
