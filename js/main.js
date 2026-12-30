(function () {
  var reduce = false;
  try {
    reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (err) {}

  function mountScooters() {
    if (!window.LorvenScooters) return;
    document.querySelectorAll("[data-scooter]").forEach(function (el) {
      el.innerHTML = window.LorvenScooters.markup(el.getAttribute("data-scooter"));
    });
  }

  function setupLoader() {
    var loader = document.getElementById("loader");
    if (!loader) return;
    if (document.documentElement.classList.contains("skip-loader")) {
      loader.remove();
      return;
    }
    function finish() {
      window.setTimeout(function () {
        loader.classList.add("is-done");
        try {
          sessionStorage.setItem("lorven-seen", "1");
        } catch (err) {}
        window.setTimeout(function () {
          loader.remove();
        }, 650);
      }, 680);
    }
    if (document.readyState === "complete") finish();
    else window.addEventListener("load", finish);
  }

  function setupNav() {
    var toggle = document.querySelector(".nav-toggle");
    var nav = document.getElementById("site-nav");
    if (!toggle || !nav) return;
    function close() {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      document.body.classList.remove("nav-open");
    }
    toggle.addEventListener("click", function () {
      var open = !nav.classList.contains("is-open");
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      document.body.classList.toggle("nav-open", open);
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", close);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 900) close();
    });
  }

  function setupScroll() {
    var header = document.querySelector(".site-header");
    var bar = document.getElementById("scroll-bar");
    function onScroll() {
      if (header) header.classList.toggle("is-stuck", window.scrollY > 8);
      if (!bar) return;
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      bar.style.transform = "scaleX(" + (max > 0 ? doc.scrollTop / max : 0) + ")";
    }
    onScroll();
    document.addEventListener("scroll", onScroll, { passive: true });
  }

  function setupGlow() {
    var hero = document.querySelector(".hero");
    if (!hero || reduce || !window.matchMedia("(pointer: fine)").matches) return;
    hero.addEventListener("pointermove", function (e) {
      var rect = hero.getBoundingClientRect();
      hero.style.setProperty("--mx", e.clientX - rect.left + "px");
      hero.style.setProperty("--my", e.clientY - rect.top + "px");
    });
  }

  function sweep(el) {
    if (!el || reduce) return;
    el.classList.remove("is-sweep");
    void el.offsetWidth;
    el.classList.add("is-sweep");
  }

  function activateTab(root, id, sync) {
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(root.querySelectorAll('[role="tabpanel"]'));
    tabs.forEach(function (tab) {
      var on = tab.getAttribute("aria-controls") === id;
      tab.setAttribute("aria-selected", on ? "true" : "false");
      tab.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (panel) {
      var on = panel.id === id;
      panel.hidden = !on;
      if (on && !reduce) {
        panel.classList.remove("panel-in");
        void panel.offsetWidth;
        panel.classList.add("panel-in");
        sweep(panel);
      }
    });
    if (sync && root.hasAttribute("data-sync")) {
      var url = new URL(window.location.href);
      url.hash = id;
      history.replaceState(null, "", url);
    }
  }

  function setupSwitchers() {
    document.querySelectorAll("[data-switcher]").forEach(function (root) {
      var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
      tabs.forEach(function (tab, index) {
        tab.addEventListener("click", function () {
          activateTab(root, tab.getAttribute("aria-controls"), true);
        });
        tab.addEventListener("keydown", function (e) {
          var dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
          if (!dir) return;
          e.preventDefault();
          var next = (index + dir + tabs.length) % tabs.length;
          tabs[next].focus();
          activateTab(root, tabs[next].getAttribute("aria-controls"), true);
        });
      });
      var hash = window.location.hash.slice(1);
      var query = "";
      if (root.hasAttribute("data-sync")) {
        query = new URLSearchParams(window.location.search).get("track") || "";
      }
      var requested = hash || query;
      var match = tabs.some(function (tab) {
        return tab.getAttribute("aria-controls") === requested;
      });
      if (match) activateTab(root, requested, false);
      if (reduce || !window.matchMedia("(pointer: fine)").matches) return;
      var paused = false;
      var timer = window.setInterval(function () {
        if (paused || document.hidden) return;
        var current = 0;
        tabs.forEach(function (tab, index) {
          if (tab.getAttribute("aria-selected") === "true") current = index;
        });
        var next = tabs[(current + 1) % tabs.length];
        activateTab(root, next.getAttribute("aria-controls"), false);
      }, 5600);
      root.addEventListener("pointerenter", function () { paused = true; });
      root.addEventListener("pointerleave", function () { paused = false; });
      root.addEventListener("focusin", function () { paused = true; });
      root.addEventListener("focusout", function (e) {
        if (!root.contains(e.relatedTarget)) paused = false;
      });
      tabs.forEach(function (tab) {
        tab.addEventListener("click", function () { paused = true; });
      });
    });
  }

  function setupSheen() {
    var art = document.querySelector(".hero-art");
    if (!art || reduce) return;
    window.setTimeout(function () {
      art.classList.add("is-sweep");
    }, 900);
  }

  function setupSpy() {
    var spy = document.querySelector(".spy");
    if (!spy) return;
    var links = Array.prototype.slice.call(spy.querySelectorAll("a"));
    if (!links.length) return;
    links[0].classList.add("is-active");
    if (!("IntersectionObserver" in window)) return;
    var map = new Map();
    links.forEach(function (link) {
      var id = link.getAttribute("href").slice(1);
      var section = document.getElementById(id);
      if (section) map.set(section, link);
    });
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          links.forEach(function (link) {
            link.classList.remove("is-active");
          });
          var link = map.get(entry.target);
          if (link) link.classList.add("is-active");
        });
      },
      { rootMargin: "-35% 0px -50% 0px", threshold: 0.01 }
    );
    map.forEach(function (_, section) {
      observer.observe(section);
    });
  }

  function setupReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
    if (!items.length) return;
    function show(el) {
      if (el.classList.contains("is-in")) return;
      el.classList.add("is-in");
      var shot = el.querySelector(".shot");
      if (shot) sweep(shot);
    }
    if (reduce) {
      items.forEach(show);
      return;
    }
    function mark() {
      var view = window.innerHeight || document.documentElement.clientHeight;
      items.forEach(function (el) {
        var rect = el.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < view * 0.96) show(el);
      });
    }
    mark();
    document.addEventListener("scroll", mark, { passive: true });
    window.addEventListener("resize", mark);
    window.setTimeout(mark, 400);
  }

  function setupForm() {
    var form = document.getElementById("enquire-form");
    if (!form) return;
    var interest = new URLSearchParams(window.location.search).get("interest");
    if (interest && form.elements.interest) {
      Array.prototype.forEach.call(form.elements.interest.options, function (option) {
        if (option.value === interest) form.elements.interest.value = interest;
      });
    }
    var pages = /(^|\.)github\.io$/i.test(location.hostname) || location.protocol === "file:";
    var lede = document.getElementById("enquire-lede");
    if (!pages && lede) {
      lede.textContent = "A rider, a showroom, or a district. This form does not take a payment.";
    }
    var success = document.getElementById("form-success");
    var error = document.getElementById("form-error");
    var button = form.querySelector("[type='submit']");
    var buttonLabel = button ? button.textContent : "Submit enquiry";
    var sending = false;

    function setSuccess(kicker, title, body) {
      var kickerEl = document.getElementById("success-kicker");
      var titleEl = document.getElementById("success-title");
      var bodyEl = document.getElementById("success-body");
      if (kickerEl) kickerEl.textContent = kicker;
      if (titleEl) titleEl.textContent = title;
      if (bodyEl) bodyEl.textContent = body;
      if (success) {
        success.hidden = false;
        success.focus();
      }
    }
    function showPreview() {
      form.hidden = true;
      if (error) error.hidden = true;
      setSuccess("Preview only", "This stayed in the browser.", "Nothing was sent. The page is front-end only.");
    }
    function showError(message) {
      if (!error) return;
      error.hidden = false;
      error.textContent = message;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (sending) return;
      if (form.elements.hp_field && form.elements.hp_field.value) {
        showPreview();
        return;
      }
      if (!form.reportValidity()) return;
      if (pages) {
        showPreview();
        return;
      }
      sending = true;
      if (button) {
        button.disabled = true;
        button.textContent = "Sending…";
      }
      if (error) error.hidden = true;
      var payload = {
        name: form.elements.name.value,
        phone: form.elements.phone.value,
        email: form.elements.email.value,
        city: form.elements.city.value,
        interest: form.elements.interest.value,
        message: form.elements.message.value,
        ack: form.elements.ack.checked,
        hp_field: form.elements.hp_field ? form.elements.hp_field.value : ""
      };
      fetch("api/enquiry.php", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload),
        credentials: "same-origin"
      }).then(function (res) {
        return res.text().then(function (text) {
          var data = null;
          try { data = JSON.parse(text); } catch (err) { data = null; }
          return { status: res.status, data: data };
        });
      }).then(function (result) {
        if (result.data && result.data.accepted === true) {
          form.hidden = true;
          setSuccess("Received", "We have your enquiry.", "It was sent. We will reply to the email you gave.");
          return;
        }
        showError((result.data && result.data.error) || "Nothing was sent. This page cannot deliver mail from here.");
      }).catch(function () {
        showError("Nothing was sent. Please try again in a moment.");
      }).then(function () {
        sending = false;
        if (button && !form.hidden) {
          button.disabled = false;
          button.textContent = buttonLabel;
        }
      });
    });
    var reset = document.getElementById("form-reset");
    if (reset) {
      reset.addEventListener("click", function () {
        form.reset();
        form.hidden = false;
        if (success) success.hidden = true;
        if (error) error.hidden = true;
        if (button) {
          button.disabled = false;
          button.textContent = buttonLabel;
        }
        if (form.elements.name) form.elements.name.focus();
      });
    }
  }

  function setupReel() {
    var track = document.querySelector(".stage-track");
    if (!track) return;
    var slides = Array.prototype.slice.call(track.querySelectorAll(".slide"));
    var tabs = Array.prototype.slice.call(document.querySelectorAll(".stage-tabs [role='tab']"));
    var index = 0;
    function show(next) {
      index = (next + slides.length) % slides.length;
      slides.forEach(function (slide, i) {
        var on = i === index;
        slide.hidden = !on;
        if (on && !reduce) sweep(slide);
      });
      tabs.forEach(function (tab, i) {
        var on = i === index;
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.tabIndex = on ? 0 : -1;
      });
    }
    show(0);
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { show(i); });
      tab.addEventListener("keydown", function (e) {
        var dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!dir) return;
        e.preventDefault();
        var next = (i + dir + tabs.length) % tabs.length;
        tabs[next].focus();
        show(next);
      });
    });
    var startX = 0;
    var startY = 0;
    var tracking = false;
    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      tracking = true;
      startX = e.clientX;
      startY = e.clientY;
    });
    track.addEventListener("pointerup", function (e) {
      if (!tracking) return;
      tracking = false;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy)) return;
      show(index + (dx < 0 ? 1 : -1));
    });
    track.addEventListener("pointercancel", function () { tracking = false; });
  }

  function setupMotion() {
    if (reduce) return;
    var hero = document.querySelector(".hero-product img");
    var beats = document.querySelector(".beats");
    var portraits = document.querySelectorAll(".leader img");
    var queued = false;
    function frame() {
      queued = false;
      var vh = window.innerHeight || 1;
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      if (hero) {
        var p = Math.min(1, Math.max(0, y / (vh * 0.9)));
        hero.style.transform = "translate3d(0," + (-14 * p).toFixed(2) + "px,0) scale(" + (1 - 0.045 * p).toFixed(3) + ")";
      }
      if (beats) {
        var rect = beats.getBoundingClientRect();
        var center = (rect.top + rect.height / 2) / vh;
        var shift = Math.max(-18, Math.min(18, (0.5 - center) * 32));
        beats.style.transform = "translate3d(" + shift.toFixed(2) + "px,0,0)";
      }
      portraits.forEach(function (img) {
        var rect = img.getBoundingClientRect();
        var t = (rect.top - vh * 0.55) / vh;
        img.style.transform = "translate3d(0," + (t * -14).toFixed(2) + "px,0)";
      });
    }
    function onScroll() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(frame);
    }
    document.addEventListener("scroll", onScroll, { passive: true });
    frame();
  }

  function setupWhatsApp() {
    var wa = document.querySelector("[data-wa-scroll]");
    if (!wa) return;
    function sync() {
      var threshold = Math.min(window.innerHeight * 0.65, 480);
      wa.classList.toggle("is-visible", window.scrollY > threshold);
    }
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync, { passive: true });
    sync();
  }

  // js/motion.js runs first and takes over the reel, reveals and scroll effects.
  var bold = !!window.LorvenMotion;
  if (!bold) document.documentElement.classList.remove("mo");

  mountScooters();
  setupLoader();
  setupNav();
  setupScroll();
  setupGlow();
  setupSheen();
  setupSwitchers();
  if (!bold) setupReel();
  setupSpy();
  if (!bold) setupReveal();
  setupForm();
  if (!bold) setupMotion();
  setupWhatsApp();
})();
