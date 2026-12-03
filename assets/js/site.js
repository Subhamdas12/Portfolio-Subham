(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* Theme */
  var themeBtn = $("[data-theme-toggle]");
  var themeMeta = $('meta[name="theme-color"]');

  function syncThemeUi() {
    var dark = root.getAttribute("data-theme") === "dark";
    themeBtn.setAttribute("aria-pressed", dark ? "true" : "false");
    if (themeMeta) themeMeta.setAttribute("content", dark ? "#0F1310" : "#F2EDE3");
  }

  function setTheme(next) {
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("sd-theme", next); } catch (e) {}
    syncThemeUi();
  }

  if (themeBtn) {
    syncThemeUi();
    themeBtn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      if (!document.startViewTransition || reduceMotion) { setTheme(next); return; }

      var r = themeBtn.getBoundingClientRect();
      var x = r.left + r.width / 2;
      var y = r.top + r.height / 2;
      var radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      var t = document.startViewTransition(function () { setTheme(next); });
      t.ready.then(function () {
        root.animate(
          { clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + radius + "px at " + x + "px " + y + "px)"] },
          { duration: 700, easing: "cubic-bezier(.7,0,.2,1)", pseudoElement: "::view-transition-new(root)" }
        );
      });
    });
  }

  /* Kolkata clock */
  var clocks = $$("[data-clock]");
  if (clocks.length) {
    var fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
    var tick = function () {
      var now = fmt.format(new Date());
      clocks.forEach(function (el) { el.textContent = now; });
    };
    tick();
    setInterval(tick, 10000);
  }

  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* Start the intro once the web fonts are in, so nothing jumps */
  var fontsReady = function () { root.classList.add("fonts-ready"); };
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 1200); })]).then(fontsReady, fontsReady);
  } else {
    fontsReady();
  }

  /* Header: solid background once the page is scrolled */
  var header = $("[data-header]");
  var menu = $("#mobile-menu");
  var ticking = false;

  function onScroll() {
    header.classList.toggle("is-scrolled", window.scrollY > 8);
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();

  /* Mobile menu */
  var menuBtn = $("[data-menu-toggle]");
  function setMenu(open) {
    menu.hidden = !open;
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    menuBtn.textContent = open ? "Close" : "Menu";
    document.body.style.overflow = open ? "hidden" : "";
  }
  if (menuBtn && menu) {
    menuBtn.addEventListener("click", function () { setMenu(menu.hidden); });
    $$("a", menu).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu.hidden) { setMenu(false); menuBtn.focus(); }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 960 && !menu.hidden) setMenu(false);
    });
  }

  /* Active nav link */
  var navLinks = $$(".nav a");
  if ("IntersectionObserver" in window && navLinks.length) {
    var byId = {};
    navLinks.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.remove("is-active"); });
        var link = byId[entry.target.id];
        if (link) link.classList.add("is-active");
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("main > section[id]").forEach(function (s) { spy.observe(s); });
  }

  /* Reveal on scroll */
  var revealEls = $$("[data-reveal]");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var revealer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          revealer.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    revealEls.forEach(function (el) { revealer.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  }

  /* Count-up numbers */
  function countUp(el) {
    var end = parseInt(el.getAttribute("data-count"), 10);
    var comma = el.getAttribute("data-format") === "comma";
    var show = function (n) { el.textContent = comma ? n.toLocaleString("en-US") : String(n); };
    if (reduceMotion) { show(end); return; }
    var start = performance.now();
    var dur = 1600;
    (function frame(now) {
      var p = Math.min(1, (now - start) / dur);
      show(Math.round(end * (1 - Math.pow(1 - p, 4))));
      if (p < 1) requestAnimationFrame(frame);
    })(start);
  }
  var counters = $$("[data-count]");
  if ("IntersectionObserver" in window) {
    var counterIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { counterIo.unobserve(entry.target); countUp(entry.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { counterIo.observe(el); });
  }

  /* Architecture diagram notes */
  $$("[data-diagram]").forEach(function (fig) {
    var out = $("[data-note-out]", fig);
    var title = $("b", out);
    var body = $("span", out);
    var defTitle = title.textContent;
    var defBody = body.textContent;
    var nodes = $$("[data-note]", fig);

    function show(node) {
      nodes.forEach(function (n) { n.classList.toggle("is-on", n === node); });
      title.textContent = node.getAttribute("data-name");
      body.textContent = node.getAttribute("data-note");
    }
    function reset() {
      nodes.forEach(function (n) { n.classList.remove("is-on"); });
      title.textContent = defTitle;
      body.textContent = defBody;
    }
    nodes.forEach(function (node) {
      node.addEventListener("mouseenter", function () { show(node); });
      node.addEventListener("focus", function () { show(node); });
      node.addEventListener("click", function () { show(node); });
    });
    fig.addEventListener("mouseleave", reset);
  });

  /* Ride lifecycle ticker */
  var flow = $("[data-ride-flow]");
  if (flow) {
    var steps = $$("li", flow);
    var topic = $("[data-ride-topic]", flow);
    var i = 0;
    var timer = null;
    var advance = function () {
      steps[i].classList.remove("is-on");
      i = (i + 1) % steps.length;
      steps[i].classList.add("is-on");
      topic.textContent = steps[i].getAttribute("data-topic");
    };
    var run = function (on) {
      if (on && !timer && !reduceMotion) timer = setInterval(advance, 1900);
      if (!on && timer) { clearInterval(timer); timer = null; }
    };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) { run(entries[0].isIntersecting); }).observe(flow);
    } else {
      run(true);
    }
  }

  /* Pause SVG animations when off screen or when motion is reduced */
  $$("svg.arch, svg.radar").forEach(function (svg) {
    if (typeof svg.pauseAnimations !== "function") return;
    if (reduceMotion) { svg.pauseAnimations(); return; }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) svg.unpauseAnimations(); else svg.pauseAnimations();
      }).observe(svg);
    }
  });

  /* Copy email */
  $$("[data-copy]").forEach(function (btn) {
    var label = $("span", btn);
    btn.addEventListener("click", function () {
      var value = btn.getAttribute("data-copy");
      var done = function () {
        btn.classList.add("is-done");
        label.textContent = "Copied";
        setTimeout(function () { btn.classList.remove("is-done"); label.textContent = "Copy"; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done, function () { window.location.href = "mailto:" + value; });
      } else {
        window.location.href = "mailto:" + value;
      }
    });
  });
})();
