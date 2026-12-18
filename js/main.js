// Page behaviour: smooth scroll, the phone's software, contact form, sparks, dot grid, marquee, scroll scenes.
(() => {
  const $ = (s, r = document) => r.querySelector(s),
    $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const G = window.gsap,
    hasG = !!G && !!window.ScrollTrigger;
  if (hasG)
    G.registerPlugin(ScrollTrigger, ...(window.SplitText ? [SplitText] : []));
  $("#yr").textContent = new Date().getFullYear();
  setTimeout(() => {
    const c = $(".curtain");
    if (c) c.remove();
  }, 2400);
  $("#mq").innerHTML += $("#mq").innerHTML;

  // ----- clock -----
  const tick = () => {
    const d = new Date();
    const t = d
      .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
      .replace(/\s?[AP]M/, "");
    $$(".clk").forEach((e) => (e.textContent = t));
    $("#ld").textContent = d.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  };
  tick();
  setInterval(tick, 15000);

  // ----- smooth scroll -----
  let lenis = null;
  if (!reduce && window.Lenis && hasG) {
    lenis = new Lenis({ lerp: 0.09 });
    lenis.on("scroll", ScrollTrigger.update);
    G.ticker.add((t) => lenis.raf(t * 1000));
    G.ticker.lagSmoothing(0);
  }
  const go = (sel) => {
    const el = sel === "#top" ? document.body : $(sel);
    if (!el) return;
    // the apps share one pinned stage, so each app is a point along the tour
    if (el.matches(".ch") && !SITE.isFlat && SITE.tour.at) {
      const y = SITE.tour.at($$(".ch").indexOf(el));
      if (lenis) lenis.scrollTo(y, { duration: 1.6 });
      else scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
      return;
    }
    if (lenis)
      lenis.scrollTo(sel === "#top" ? 0 : el, {
        offset: sel === "#bench" ? 0 : -84,
        duration: 1.6,
      });
    else el.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  };
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute("href") === "#") return;
    e.preventDefault();
    go(a.getAttribute("href"));
  });
  let lastY = 0;
  addEventListener(
    "scroll",
    () => {
      const y = scrollY;
      $("#nav").classList.toggle("away", y > 600 && y > lastY);
      lastY = y;
    },
    { passive: true },
  );

  // ----- the phone's software: lock screen, home screen, apps -----
  const scr = $("#scr"),
    home = $("#home"),
    lock = $("#lock");
  const hint = $(".hint"),
    hintText = hint.textContent;
  const apps = {};
  $$(".app").forEach((a) => {
    apps[a.dataset.screen] = { el: a, imgs: $$("img", a), i: 0 };
  });
  let cur = null,
    from = null,
    locked = true,
    touched = false,
    demoT = null,
    slideT = null;
  const show = (app, i) => {
    app.i = (i + app.imgs.length) % app.imgs.length;
    app.imgs.forEach((im, k) => im.classList.toggle("on", k === app.i));
  };
  // layout position inside the screen, unaffected by the 3D pose
  const rect = (el) => {
    let x = 0,
      y = 0,
      n = el;
    while (n && n !== scr) {
      x += n.offsetLeft;
      y += n.offsetTop;
      n = n.offsetParent;
    }
    const sx = el.offsetWidth / scr.clientWidth,
      sy = el.offsetHeight / scr.clientHeight;
    return { x, y, scaleX: sx, scaleY: sy, r: (scr.clientWidth * 0.07) / sx };
  };
  const iconOf = (name) => $(`.ai[data-app="${name}"] .ic`);
  // the glow behind the hero phone takes the colour of the app on screen
  const aura = (name) =>
    $$(".aura i").forEach((i) =>
      i.classList.toggle("on", (i.dataset.a || null) === (name || null)),
    );
  const autoSlide = () => {
    clearInterval(slideT);
    slideT = setInterval(() => cur && show(cur, cur.i + 1), 2300);
  };
  const open = (name, el, instant) => {
    if (cur || locked) return;
    el = el && scr.contains(el) ? $(".ic", el) || el : iconOf(name);
    cur = apps[name];
    from = el;
    show(cur, 0);
    cur.el.style.display = "block";
    if (G && !reduce) {
      const r = rect(el),
        d = instant ? 0 : 0.7;
      G.fromTo(
        cur.el,
        {
          x: r.x,
          y: r.y,
          scaleX: r.scaleX,
          scaleY: r.scaleY,
          opacity: 0,
          borderRadius: r.r,
        },
        {
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
          opacity: 1,
          borderRadius: 0,
          duration: d,
          ease: "expo.out",
          overwrite: true,
        },
      );
      G.to(home, {
        scale: 1.2,
        opacity: 0.3,
        duration: d,
        ease: "expo.out",
        overwrite: true,
      });
    }
    hint.innerHTML = `<a href="#${name}">About ${cur.el.querySelector(".more").textContent.replace(/About | ↓/g, "")} ↓</a>`;
    aura(name);
    autoSlide();
  };
  const close = (instant) => {
    if (!cur) return;
    const app = cur;
    cur = null;
    clearInterval(slideT);
    hint.textContent = hintText;
    aura(null);
    if (G && !reduce) {
      const r = rect(from),
        k = instant === true ? 0 : 1;
      G.to(app.el, {
        x: r.x,
        y: r.y,
        scaleX: r.scaleX,
        scaleY: r.scaleY,
        opacity: 0,
        borderRadius: r.r,
        duration: 0.5 * k,
        ease: "expo.inOut",
        overwrite: true,
        onComplete: () => (app.el.style.display = "none"),
      });
      G.to(home, {
        scale: 1,
        opacity: 1,
        duration: 0.6 * k,
        ease: "expo.out",
        overwrite: true,
      });
    } else app.el.style.display = "none";
  };
  const unlock = (instant) => {
    if (!locked) return;
    locked = false;
    home.style.visibility = "";
    if (G && !reduce && instant !== true) {
      G.to(lock, {
        yPercent: -100,
        duration: 0.8,
        ease: "expo.inOut",
        onComplete: () => (lock.style.display = "none"),
      });
      G.from(".w, .ai, .dock .ic", {
        scale: 0.5,
        opacity: 0,
        y: 40,
        duration: 0.9,
        ease: "back.out(1.5)",
        stagger: 0.045,
        delay: 0.25,
        clearProps: "transform,opacity",
      });
    } else lock.style.display = "none";
  };
  const stop = () => {
    touched = true;
    clearTimeout(demoT);
  };
  const order = ["snoozly", "stationqc", "revisit"];
  let di = 0;
  const demo = () => {
    if (touched) return;
    if (SITE.mode === "tour") {
      demoT = setTimeout(demo, 2000);
      return;
    }
    const b = scr.getBoundingClientRect(),
      vis =
        b.bottom > 240 &&
        b.top < innerHeight &&
        !document.hidden &&
        SITE.q < 0.02;
    if (locked) {
      unlock();
      demoT = setTimeout(demo, 3200);
    } else if (cur) {
      if (SITE.q < 0.02) close();
      demoT = setTimeout(demo, 2400);
    } else {
      if (vis) open(order[di++ % 3]);
      demoT = setTimeout(demo, 6400);
    }
  };
  const SITE = (window.SITE = {
    q: 0,
    b: 0,
    mode: "hero",
    tour: { side: 1, turn: 0 },
    leds: [true, true, true],
    ledsTouched: false,
    flipB: false,
    benchSpin: 0,
    dragged: false,
    reduce,
    get cur() {
      return cur;
    },
    get locked() {
      return locked;
    },
    open,
    close,
    unlock,
    stop,
    openNext() {
      if (locked) unlock(true);
      open(order[di++ % 3], null, true);
    },
    // jump straight to one screen of one app, with no animation (the tour hides the swap behind a turn)
    showScreen(name, i) {
      if (locked) unlock(true);
      if (cur !== apps[name]) {
        if (cur) close(true);
        open(name, null, true);
      }
      clearInterval(slideT);
      if (cur) show(cur, i);
    },
    startDemo(ms) {
      if (!touched) demoT = setTimeout(demo, ms);
    },
    setStep(i) {
      $$("#steps li").forEach((li, k) => {
        li.classList.toggle("on", k === i);
        li.classList.toggle("done", k < i);
      });
      $("#tools").classList.toggle("on", i >= 4);
    },
    spark() {},
    flat() {},
  });
  const tap = (fn) => (e) => {
    if (SITE.dragged) return;
    stop();
    fn(e);
  };
  lock.addEventListener(
    "click",
    tap(() => unlock()),
  );
  lock.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      stop();
      unlock();
    }
  });
  $$("button[data-app]").forEach((b) => {
    if (b.closest(".app")) return;
    b.addEventListener(
      "click",
      tap(() => {
        if (locked) {
          unlock();
          setTimeout(() => open(b.dataset.app, b), 950);
        } else open(b.dataset.app, b);
      }),
    );
  });
  $$("[data-go]", home).forEach((b) =>
    b.addEventListener(
      "click",
      tap(() => go(b.dataset.go)),
    ),
  );
  $$(".app").forEach((a) => {
    $(".hb", a).addEventListener(
      "click",
      tap(() => close()),
    );
    $$(".nav2 button", a).forEach((b) =>
      b.addEventListener(
        "click",
        tap(() => {
          if (cur) {
            show(cur, cur.i + +b.dataset.d);
            autoSlide();
          }
        }),
      ),
    );
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  home.style.visibility = "hidden";

  // without WebGL the screen sits flat in its slot, still fully usable
  SITE.flat = () => {
    if (SITE.isFlat) return;
    SITE.isFlat = true;
    document.documentElement.classList.add("flat", "no3d");
    const s1 = $("#slot1");
    const place = () => {
      const r = s1.getBoundingClientRect(),
        k = (r.width * 0.9) / 360,
        h = ((360 * 1584) / 730) * k;
      scr.style.visibility =
        r.bottom > 0 && r.top < innerHeight ? "visible" : "hidden";
      scr.style.transform = `translate(${r.left + r.width * 0.05}px,${r.top + (r.height - h) / 2}px) scale(${k})`;
      requestAnimationFrame(place);
    };
    place();
    if (reduce) unlock(true);
    else SITE.startDemo(1500);
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  };
  setTimeout(() => {
    if (!SITE.ready) SITE.flat();
  }, 9000);

  // ----- contact form (Formspree) -----
  const form = $("#cform"),
    out = $("#cout");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const say = (t, c = "") => {
      out.textContent = t;
      out.className = c;
    };
    if (!form.checkValidity()) {
      say("Please fill in your name, a valid email and a message.", "bad");
      form.reportValidity();
      return;
    }
    const btn = $("button", form);
    btn.disabled = true;
    say("Sending…");
    try {
      const r = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new FormData(form),
      });
      if (!r.ok) throw 0;
      form.reset();
      say("Thanks. Your message is on its way to me.", "ok");
    } catch {
      say("That did not send. Please try again in a moment.", "bad");
    }
    btn.disabled = false;
  });

  // ----- the counts: one chip per program, coloured by app -----
  $(".chips").innerHTML = [
    [8, "#8b7cf6"],
    [4, "#2a7ddf"],
    [5, "#c9d93a"],
  ]
    .map(([n, c]) => `<i style="--c: ${c}"></i>`.repeat(n))
    .join("");

  // ----- one square per Swift file, coloured by app; they light up when the tile arrives -----
  const wall = $(".files");
  wall.innerHTML = [
    [218, "s"],
    [90, "q"],
    [129, "r"],
  ]
    .map(([n, c]) => `<i class="${c}"></i>`.repeat(n))
    .join("");
  $$("i", wall).forEach((el, i) => el.style.setProperty("--i", i));
  new IntersectionObserver(
    (es, o) => {
      if (!es[0].isIntersecting) return;
      o.disconnect();
      wall.classList.add("on");
    },
    { threshold: 0.3 },
  ).observe(wall);

  // ----- the footer wordmark, one span per letter -----
  const mark = $(".mark");
  mark.innerHTML =
    [...mark.textContent]
      .map((ch) => (ch === " " ? " " : `<span>${ch}</span>`))
      .join("") + '<span class="dot">.</span>';
  const fitMark = () => {
    mark.style.fontSize = "100px";
    mark.style.fontSize =
      (100 * mark.parentElement.clientWidth) / mark.offsetWidth + "px";
  };
  fitMark();
  addEventListener("resize", fitMark);
  document.fonts && document.fonts.ready.then(fitMark);

  // ----- the bench: once the board is built, it's yours to play with -----
  $$("#tools .ledb").forEach((b) =>
    b.addEventListener("click", () => {
      const i = +b.dataset.led,
        on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", on);
      SITE.leds[i] = on;
      SITE.ledsTouched = true;
      const r = b.getBoundingClientRect();
      if (on) SITE.spark(r.left + 16, r.top + r.height / 2, getComputedStyle(b).getPropertyValue("--c"), 8, 18);
    }),
  );
  $("#tools .fb").addEventListener("click", (e) => {
    SITE.flipB = !SITE.flipB;
    e.currentTarget.setAttribute("aria-pressed", SITE.flipB);
  });
  (() => {
    const sl = $("#slot3");
    let x0 = null,
      s0 = 0;
    sl.classList.add("spin");
    sl.addEventListener("pointerdown", (e) => {
      x0 = e.clientX;
      s0 = SITE.benchSpin;
    });
    addEventListener("pointermove", (e) => {
      if (x0 !== null) SITE.benchSpin = s0 + (e.clientX - x0) * 0.012;
    });
    addEventListener("pointerup", () => (x0 = null));
  })();

  if (!hasG || reduce) {
    SITE.flat();
    return;
  }

  // ----- sparks: on every click, and whenever a joint gets soldered -----
  const fx = $("#fx"),
    fc = fx.getContext("2d");
  let sparks = [],
    fxOn = false;
  const fxSize = () => {
    const d = Math.min(devicePixelRatio, 2);
    fx.width = innerWidth * d;
    fx.height = innerHeight * d;
    fc.setTransform(d, 0, 0, d, 0, 0);
  };
  fxSize();
  addEventListener("resize", fxSize);
  const fxLoop = () => {
    const now = performance.now();
    fc.clearRect(0, 0, innerWidth, innerHeight);
    sparks = sparks.filter((s) => now - s.t < s.d);
    for (const s of sparks) {
      const p = (now - s.t) / s.d,
        e = 1 - Math.pow(1 - p, 3),
        r0 = s.r * e,
        r1 = r0 + s.len * (1 - e);
      fc.strokeStyle = s.c;
      fc.globalAlpha = 1 - p * p;
      fc.lineWidth = s.w;
      fc.lineCap = "round";
      fc.beginPath();
      fc.moveTo(s.x + Math.cos(s.a) * r0, s.y + Math.sin(s.a) * r0);
      fc.lineTo(s.x + Math.cos(s.a) * r1, s.y + Math.sin(s.a) * r1);
      fc.stroke();
    }
    fc.globalAlpha = 1;
    if (sparks.length) requestAnimationFrame(fxLoop);
    else fxOn = false;
  };
  SITE.spark = (x, y, c = "#FF4D1F", n = 8, r = 26) => {
    const t = performance.now(),
      o = Math.random() * 6.28;
    for (let i = 0; i < n; i++)
      sparks.push({
        x,
        y,
        a: o + (i / n) * 6.283 + (Math.random() - 0.5) * 0.3,
        r: r * (0.7 + Math.random() * 0.6),
        len: 9 + Math.random() * 6,
        w: 2,
        c,
        t,
        d: 420 + Math.random() * 160,
      });
    if (!fxOn) {
      fxOn = true;
      requestAnimationFrame(fxLoop);
    }
  };
  addEventListener(
    "pointerdown",
    (e) =>
      SITE.spark(
        e.clientX,
        e.clientY,
        e.target.closest && e.target.closest(".bench") ? "#E2B64A" : "#FF4D1F",
      ),
    { passive: true },
  );

  // ----- hero dot grid that the cursor pushes through -----
  (() => {
    const c = $("#dots"),
      x = c.getContext("2d"),
      hero = $(".hero");
    let pts = [],
      W = 0,
      H = 0,
      mx = -999,
      my = -999,
      live = false,
      idle = 0;
    const size = () => {
      const d = Math.min(devicePixelRatio, 2);
      W = hero.offsetWidth;
      H = hero.offsetHeight;
      c.width = W * d;
      c.height = H * d;
      c.style.width = W + "px";
      c.style.height = H + "px";
      x.setTransform(d, 0, 0, d, 0, 0);
      pts = [];
      const g = 30;
      for (let py = g / 2; py < H; py += g)
        for (let px = g / 2; px < W; px += g)
          pts.push({ ox: px, oy: py, x: px, y: py, vx: 0, vy: 0 });
      draw();
    };
    const draw = () => {
      x.clearRect(0, 0, W, H);
      let moving = false;
      for (const p of pts) {
        const dx = p.x - mx,
          dy = p.y - my,
          d2 = dx * dx + dy * dy,
          R = 150;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) || 1,
            f = (1 - d / R) * 1.6;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
        p.vx += (p.ox - p.x) * 0.06;
        p.vy += (p.oy - p.y) * 0.06;
        p.vx *= 0.84;
        p.vy *= 0.84;
        p.x += p.vx;
        p.y += p.vy;
        const off = Math.abs(p.x - p.ox) + Math.abs(p.y - p.oy);
        if (off > 0.05) moving = true;
        const k = Math.min(off / 14, 1);
        x.fillStyle =
          k > 0.02
            ? `rgba(255,77,31,${0.25 + k * 0.75})`
            : "rgba(14,16,20,.16)";
        x.beginPath();
        x.arc(p.x, p.y, 1.1 + k * 1.6, 0, 6.283);
        x.fill();
      }
      return moving;
    };
    const loop = () => {
      const m = draw();
      idle = m ? 0 : idle + 1;
      if (idle < 30) requestAnimationFrame(loop);
      else live = false;
    };
    hero.addEventListener(
      "pointermove",
      (e) => {
        const b = c.getBoundingClientRect();
        mx = e.clientX - b.left;
        my = e.clientY - b.top;
        if (!live) {
          live = true;
          idle = 0;
          requestAnimationFrame(loop);
        }
      },
      { passive: true },
    );
    hero.addEventListener("pointerleave", () => {
      mx = my = -999;
    });
    size();
    addEventListener("resize", size);
  })();

  // ----- marquee that speeds up and leans with the scroll -----
  (() => {
    const t = $("#mq");
    t.style.animation = "none";
    let x = 0,
      v = 0,
      dir = 1,
      half = 1,
      prev = scrollY,
      sk = 0;
    const measure = () => {
      const k = t.children;
      half = k[k.length / 2].offsetLeft - k[0].offsetLeft;
    };
    measure();
    addEventListener("resize", measure);
    document.fonts && document.fonts.ready.then(measure);
    new ResizeObserver(measure).observe(t);
    G.ticker.add((_, dt) => {
      const dy = scrollY - prev;
      prev = scrollY;
      if (dy) dir = dy > 0 ? 1 : -1;
      v += (Math.min(Math.abs(dy), 60) - v) * 0.1;
      x -= dir * (Math.min(dt, 50) / 1000) * (46 + v * 22);
      x = ((x % half) - half) % half;
      sk += (Math.max(-10, Math.min(10, dy * 0.35)) - sk) * 0.08;
      t.style.transform = `translate3d(${x.toFixed(2)}px,0,0) skewX(${(-sk).toFixed(2)}deg)`;
    });
  })();

  // ----- entrances and scroll scenes -----
  const D = 1.15; // after the curtain
  const lines = (el, vars) => {
    if (!window.SplitText)
      return G.from(el, {
        y: 40,
        opacity: 0,
        duration: 1,
        ease: "expo.out",
        ...vars,
      });
    SplitText.create(el, {
      type: "lines",
      mask: "lines",
      autoSplit: true,
      onSplit: (s) =>
        G.from(s.lines, {
          yPercent: 115,
          duration: 1.15,
          ease: "expo.out",
          stagger: 0.09,
          ...vars,
        }),
    });
  };
  const start = () => {
    lines(".hero h1", { delay: D });
    G.from(".eyebrow, .lede, .acts, .facts", {
      y: 24,
      opacity: 0,
      duration: 1,
      ease: "expo.out",
      stagger: 0.08,
      delay: D + 0.25,
    });
    G.from(".hint", { opacity: 0, duration: 1, delay: D + 3 });

    $$(".sec h2, .now h2, .led h2, .end h2, .bench h3").forEach((el) =>
      lines(el, {
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      }),
    );
    $$(
      ".sec p, .prin div, .arc details, .cgrid > *, .led-head p",
    ).forEach((el) => {
      G.from(el, {
        y: 34,
        opacity: 0,
        duration: 0.9,
        ease: "expo.out",
        scrollTrigger: { trigger: el, start: "top 92%", once: true },
      });
    });

    // the desk: cards deal in like a hand
    G.from(".stamp", {
      y: 20,
      opacity: 0,
      duration: 0.9,
      ease: "expo.out",
      scrollTrigger: { trigger: ".now", start: "top 80%", once: true },
    });
    G.from(".nc", {
      y: 80,
      rotate: (i) => [-4, -1.5, 1.5, 4][i % 4],
      opacity: 0,
      duration: 1.2,
      ease: "expo.out",
      stagger: 0.09,
      scrollTrigger: { trigger: ".now-grid", start: "top 88%", once: true },
    });

    // statement: pinned; the words come into focus while the phone turns all the way round
    const st = $("#stp");
    st.innerHTML = st.textContent
      .split(" ")
      .map((w) => `<span>${w}</span>`)
      .join(" ");
    G.fromTo(
      $$("span", st),
      { opacity: 0.1, filter: "blur(7px)", y: 8 },
      {
        opacity: 1,
        filter: "blur(0px)",
        y: 0,
        stagger: 0.1,
        ease: "none",
        scrollTrigger: {
          trigger: "#state",
          start: "top 55%",
          end: "bottom bottom",
          scrub: 0.4,
        },
      },
    );
    ScrollTrigger.create({
      trigger: "#state",
      start: "top top",
      end: "bottom bottom",
      onUpdate: (s) => (SITE.q = s.progress),
      onLeaveBack: () => (SITE.q = 0),
    });

    // the tour: one pinned stage; scroll walks the phone through three apps, four screens each
    const tourEl = $("#tour"),
      pin = $("#tourPin"),
      chs = $$(".ch", tourEl),
      wds = $$(".wd", tourEl),
      rail = $$(".rail a", tourEl),
      beats = chs.map((c) => $$(".beats li", c));
    const FL = 0.05, // half the width of each turn, in tour progress
      NB = 4;
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
      seg = (v, a, b) => clamp((v - a) / (b - a)),
      ease = (t) => t * t * (3 - 2 * t);
    // where each app's screens start and end, between the turns
    const span = (c) => [
      c / 3 + (c ? FL : 0),
      c < 2 ? (c + 1) / 3 - FL : 0.97,
    ];
    let shown = "";
    const tourAt = (p) => {
      if (SITE.isFlat) return;
      const f1 = ease(seg(p, 1 / 3 - FL, 1 / 3 + FL)),
        f2 = ease(seg(p, 2 / 3 - FL, 2 / 3 + FL)),
        c = f2 >= 0.5 ? 2 : f1 >= 0.5 ? 1 : 0;
      SITE.tour.turn = f1 + f2;
      SITE.tour.side = 1 - 2 * f1 + 2 * f2;
      [1, f1, f2].forEach((o, i) => {
        wds[i].style.setProperty("--o", o);
        wds[i].classList.toggle("vis", o > 0.001);
      });
      const vs = [
        1 - seg(f1, 0, 0.45),
        seg(f1, 0.55, 1) * (1 - seg(f2, 0, 0.45)),
        seg(f2, 0.55, 1),
      ];
      chs.forEach((ch, i) => {
        const v = vs[i];
        ch.style.setProperty("--v", v);
        const dir =
          i < c ? -1 : i > c ? 1 : p > (span(c)[0] + span(c)[1]) / 2 ? -1 : 1;
        ch.style.setProperty("--y", dir * (1 - v) * 40 + "px");
        ch.classList.toggle("vis", v > 0.01);
      });
      const [a, b] = span(c),
        u = seg(p, a, b),
        k = Math.min(NB - 1, Math.floor(u * NB));
      beats[c].forEach((li, j) => {
        li.classList.toggle("on", j === k);
        li.style.setProperty("--bp", j === k ? u * NB - k : j < k ? 1 : 0);
      });
      chs[2].style.setProperty("--hl", Math.round(seg(p, 2 / 3, 2 / 3 + 0.06) * 100) + "%");
      rail.forEach((r, i) => {
        r.classList.toggle("on", i === c);
        r.style.setProperty("--p", clamp(p * 3 - i));
      });
      pin.dataset.w = c;
      const want = chs[c].dataset.app + beats[c][k].dataset.shot;
      if (want !== shown && SITE.mode === "tour") {
        shown = want;
        SITE.showScreen(chs[c].dataset.app, +beats[c][k].dataset.shot);
      }
    };
    // the stage opens out from a card to the full window as it arrives
    G.fromTo(
      pin,
      { clipPath: "inset(0% 2.5% 0% 2.5% round 40px)" },
      {
        clipPath: "inset(0% 0% 0% 0% round 0px)",
        ease: "none",
        scrollTrigger: {
          trigger: tourEl,
          start: "top bottom",
          end: "top top",
          scrub: true,
        },
      },
    );
    const tst = ScrollTrigger.create({
      trigger: tourEl,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (s) => tourAt(s.progress),
    });
    G.ticker.add(() => {
      // keep the screen in step even when the tour is reached by a jump
      if (SITE.mode === "tour" && !shown) tourAt(tst.progress);
      if (SITE.mode !== "tour") shown = "";
    });
    tourAt(0);
    SITE.tour.at = (i) =>
      tst.start + (span(i)[0] + 0.012) * (tst.end - tst.start);
    // load the worlds and every screen a little before the tour arrives
    new IntersectionObserver(
      (es, o) => {
        if (!es[0].isIntersecting) return;
        o.disconnect();
        tourEl.classList.add("near");
        $$("#scr img").forEach((im) => (im.loading = "eager"));
        window.QC && QC.paintWorld($(".qc-bg"));
      },
      { rootMargin: "150% 0px" },
    ).observe(tourEl);
    // the playground tiles rise in
    G.from(".pt", {
      y: 70,
      opacity: 0,
      duration: 1.2,
      ease: "expo.out",
      stagger: 0.1,
      scrollTrigger: { trigger: ".pg", start: "top 85%", once: true },
    });

    // the counts: tiles deal in, bars grow, chips pop
    G.from(".bt", {
      y: 60,
      opacity: 0,
      duration: 1.1,
      ease: "expo.out",
      stagger: 0.07,
      scrollTrigger: { trigger: ".bento", start: "top 85%", once: true },
    });
    G.from(".split i", {
      scaleX: 0,
      duration: 1.4,
      ease: "expo.inOut",
      stagger: 0.15,
      scrollTrigger: { trigger: ".split", start: "top 92%", once: true },
    });
    G.from(".chips i", {
      scale: 0,
      duration: 0.6,
      ease: "back.out(2.4)",
      stagger: 0.035,
      scrollTrigger: { trigger: ".chips", start: "top 92%", once: true },
    });
    (() => {
      const el = $("#say-it"),
        words = [
          "Bedtime Lock",
          "Verrou du coucher",
          "Bloqueo nocturno",
          "Schlafenszeit-Sperre",
          "Blocco notturno",
          "おやすみロック",
          "睡前锁定",
        ];
      let i = 0,
        t = null;
      const next = () => {
        i = (i + 1) % words.length;
        G.to(el, {
          yPercent: -60,
          opacity: 0,
          duration: 0.35,
          ease: "power2.in",
          onComplete: () => {
            el.textContent = words[i];
            G.fromTo(el, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: "expo.out" });
          },
        });
      };
      new IntersectionObserver((es) => {
        clearInterval(t);
        if (es[0].isIntersecting) t = setInterval(next, 1900);
      }).observe(el);
    })();

    // the bench: scroll position drives the build
    const bbar = $("#bbar");
    ScrollTrigger.create({
      trigger: "#bench",
      start: "top top",
      end: "bottom bottom",
      onUpdate: (s) => {
        SITE.b = s.progress;
        bbar.style.transform = `scaleX(${s.progress})`;
      },
    });
    G.from(".bench-pin", {
      scale: 0.9,
      y: 90,
      ease: "none",
      scrollTrigger: {
        trigger: "#bench",
        start: "top bottom",
        end: "top top",
        scrub: true,
      },
    });

    // numbers count up once
    const fmt = new Intl.NumberFormat("en-US");
    $$("[data-count]").forEach((el) => {
      const end = +el.dataset.count,
        o = { v: 0 };
      G.to(o, {
        v: end,
        duration: 1.8,
        ease: "power3.out",
        onUpdate: () => (el.textContent = fmt.format(Math.round(o.v))),
        scrollTrigger: { trigger: el, start: "top 96%", once: true },
      });
    });
    // magnetic buttons
    $$(".btn, .send button, .go").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        G.to(b, {
          x: (e.clientX - r.left - r.width / 2) * 0.22,
          y: (e.clientY - r.top - r.height / 2) * 0.3,
          duration: 0.5,
          ease: "expo.out",
        });
      });
      b.addEventListener("pointerleave", () =>
        G.to(b, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1,.45)" }),
      );
    });
    // the wordmark rises letter by letter, then leans towards the cursor
    const ls = $$("span", mark);
    G.from(ls, {
      yPercent: 60,
      opacity: 0,
      duration: 1.1,
      ease: "expo.out",
      stagger: 0.035,
      scrollTrigger: { trigger: mark, start: "top 95%", once: true },
    });
    (() => {
      const end = $("#contact");
      let raf = 0,
        mx = -1e4;
      const paint = () => {
        raf = 0;
        ls.forEach((l) => {
          const r = l.getBoundingClientRect(),
            d = r.left + r.width / 2 - mx,
            k = Math.exp(-(d * d) / 30000);
          l.style.fontVariationSettings = `"wght" ${Math.round(700 + 100 * k)}, "wdth" ${Math.round(100 - 22 * k)}`;
          l.style.translate = `0 ${(-k * 7).toFixed(2)}%`;
        });
      };
      end.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        mx = e.clientX;
        raf ||= requestAnimationFrame(paint);
      });
      end.addEventListener("pointerleave", () => {
        mx = -1e4;
        raf ||= requestAnimationFrame(paint);
      });
    })();
    ScrollTrigger.refresh();
  };
  (document.fonts && document.fonts.ready
    ? document.fonts.ready
    : Promise.resolve()
  ).then(start);

  // archive drawer opens smoothly
  const det = $(".arc details"),
    list = $("ul", det);
  $("summary", det).addEventListener("click", (e) => {
    e.preventDefault();
    if (!det.open) {
      det.open = true;
      G.from(list, {
        height: 0,
        duration: 0.7,
        ease: "expo.out",
        onComplete: () => ScrollTrigger.refresh(),
      });
      G.from($$("li", list), {
        opacity: 0,
        x: -20,
        duration: 0.6,
        ease: "expo.out",
        stagger: 0.05,
        delay: 0.1,
      });
    } else
      G.to(list, {
        height: 0,
        duration: 0.5,
        ease: "expo.inOut",
        onComplete: () => {
          det.open = false;
          G.set(list, { clearProps: "height" });
          ScrollTrigger.refresh();
        },
      });
  });
})();
