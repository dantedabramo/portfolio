// The playground: a live gas price map for StationQC, Snoozly's Bedtime Lock, and Revisit's cards. No libraries, works with reduced motion.
(() => {
  const $ = (s, r = document) => r.querySelector(s),
    $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const spark = (el, c) => {
    if (!window.SITE || reduce) return;
    const r = el.getBoundingClientRect();
    SITE.spark(r.left + r.width / 2, r.top + r.height / 2, c, 10, 30);
  };
  // run something once, a little before it scrolls into view
  const soon = (el, fn, margin = "60% 0px") =>
    new IntersectionObserver(
      (es, o) => {
        if (!es[0].isIntersecting) return;
        o.disconnect();
        fn();
      },
      { rootMargin: margin },
    ).observe(el);
  const whileVisible = (el, fn, ms) => {
    let t = null;
    new IntersectionObserver((es) => {
      clearInterval(t);
      if (es[0].isIntersecting) {
        fn();
        t = setInterval(fn, ms);
      }
    }).observe(el);
  };

  // ======================= StationQC: Québec's gas prices =======================
  const QC = (window.QC = {});
  const SNAP = "assets/stationqc/prices.json",
    API = "https://www.gasquebec.ca/api/cities?include=prices";
  const COL = { lo: "#00a568", mid: "#1e6fd0", hi: "#e53935" };
  let snap = null;
  QC.snapshot = () =>
    (snap ||= fetch(SNAP)
      .then((r) => r.json())
      .then((d) => ({
        at: d.at,
        live: false,
        cities: d.cities.map(([name, slug, lat, lng, n, regular, premium, diesel]) => ({
          name,
          slug,
          lat,
          lng,
          n,
          regular,
          premium,
          diesel,
        })),
      })));
  QC.live = async () => {
    const r = await fetch(API, { headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error("prices " + r.status);
    const d = await r.json();
    let at = "";
    const cities = d.cities
      .filter((c) => !c.isBorough && c.lat != null)
      .map((c) => {
        const p = c.prices || {},
          g = (k) => (p[k] && p[k].average) || null;
        if (c.updatedAt > at) at = c.updatedAt;
        return {
          name: c.name,
          slug: c.slug,
          lat: c.lat,
          lng: c.lng,
          n: c.stationCount,
          regular: g("regular"),
          premium: g("premium"),
          diesel: g("diesel"),
        };
      });
    if (cities.length < 100) throw new Error("too few cities");
    return { at, live: true, cities };
  };

  // the St. Lawrence and a few rivers, as [lng, lat, width in km]
  const RIVERS = [
    [
      [-74.75, 45.03, 3], [-74.4, 45.15, 4], [-73.95, 45.3, 3], [-73.82, 45.4, 6],
      [-73.62, 45.42, 2.5], [-73.55, 45.5, 2], [-73.5, 45.57, 2], [-73.45, 45.66, 2.5],
      [-73.4, 45.75, 2], [-73.12, 46.04, 2.5], [-72.85, 46.2, 10], [-72.54, 46.34, 2],
      [-72.2, 46.45, 2], [-71.92, 46.65, 2], [-71.5, 46.72, 1.5], [-71.2, 46.81, 1.5],
      [-70.95, 46.92, 6], [-70.6, 47.1, 15], [-70.25, 47.4, 20], [-69.9, 47.75, 22],
      [-69.6, 48.0, 25], [-69.0, 48.35, 40], [-68.2, 48.85, 50], [-67.5, 49.1, 55],
      [-66.6, 49.3, 60], [-65.5, 49.5, 80], [-64.3, 49.7, 120], [-63.0, 49.9, 160],
      [-61.5, 50.0, 200],
    ],
    [[-77.4, 45.95, 1.5], [-76.6, 45.8, 2], [-75.9, 45.47, 1.5], [-75.4, 45.57, 1.5], [-74.7, 45.6, 1.5], [-74.3, 45.5, 2], [-74.0, 45.45, 6], [-73.85, 45.42, 3]],
    [[-73.95, 45.48, 0.6], [-73.8, 45.52, 0.6], [-73.68, 45.57, 0.6], [-73.55, 45.65, 0.6], [-73.48, 45.7, 0.6]],
    [[-73.92, 45.53, 0.5], [-73.8, 45.6, 0.5], [-73.65, 45.66, 0.5], [-73.5, 45.71, 0.5]],
    [[-69.72, 48.14, 2], [-70.2, 48.3, 2], [-70.9, 48.42, 1.5], [-71.07, 48.43, 1.2]],
    [[-72.25, 48.55, 14], [-71.95, 48.6, 18], [-71.75, 48.5, 10]],
  ];
  const VIEWS = {
    qc: { w: -79.6, e: -63.6, s: 44.95, n: 50.45 },
    mtl: { w: -74.12, e: -73.25, s: 45.33, n: 45.78 },
  };
  // fit a view into a box, keeping the map's proportions
  const project = (view, W, H, pad, cover) => {
    const v = VIEWS[view],
      k = Math.cos((((v.s + v.n) / 2) * Math.PI) / 180),
      mw = (v.e - v.w) * k,
      mh = v.n - v.s,
      s = (cover ? Math.max : Math.min)((W - pad * 2) / mw, (H - pad * 2) / mh),
      ox = (W - mw * s) / 2,
      oy = (H - mh * s) / 2;
    const f = (lng, lat) => [ox + (lng - v.w) * k * s, oy + (v.n - lat) * s];
    f.kmPx = s / 111;
    return f;
  };
  const tiers = (cities, fuel) => {
    const v = cities
      .map((c) => c[fuel])
      .filter(Boolean)
      .sort((a, b) => a - b);
    return { lo: v[Math.floor(v.length * 0.25)], hi: v[Math.floor(v.length * 0.75)] };
  };
  const colourOf = (p, t) => (p <= t.lo ? COL.lo : p >= t.hi ? COL.hi : COL.mid);
  // one path of overlapping discs, filled once, so the water stays one even tint
  const drawRivers = (x, f, alpha, maxKm = 999) => {
    x.fillStyle = `rgba(94,162,255,${alpha})`;
    x.beginPath();
    for (const r of RIVERS)
      for (let i = 0; i < r.length - 1; i++) {
        const [a, b] = [r[i], r[i + 1]],
          [x1, y1] = f(a[0], a[1]),
          [x2, y2] = f(b[0], b[1]),
          n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2));
        for (let j = 0; j <= n; j++) {
          const t = j / n,
            px = x1 + (x2 - x1) * t,
            py = y1 + (y2 - y1) * t,
            w = Math.max(0.8, (Math.min(maxKm, a[2] + (b[2] - a[2]) * t) * f.kmPx) / 2);
          x.moveTo(px + w, py);
          x.arc(px, py, w, 0, 6.283);
        }
      }
    x.fill("nonzero");
  };
  const radius = (n, z) => Math.min(9, 1.4 + Math.sqrt(n) * 0.62) * z;

  // the tour's StationQC world: the whole province glowing behind the phone
  QC.paintWorld = async (cv) => {
    if (!cv) return;
    const d = await QC.snapshot().catch(() => null);
    if (!d) return;
    const paint = () => {
      const W = cv.clientWidth,
        H = cv.clientHeight,
        dpr = Math.min(devicePixelRatio, 2);
      if (!W) return;
      cv.width = W * dpr;
      cv.height = H * dpr;
      const x = cv.getContext("2d");
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const f = project("qc", W * 1.25, H * 1.1, 0, true),
        g = (lng, lat) => {
          const [a, b] = f(lng, lat);
          return [a - W * 0.12, b - H * 0.02];
        };
      g.kmPx = f.kmPx;
      drawRivers(x, g, 0.07, 45);
      const t = tiers(d.cities, "regular");
      x.globalCompositeOperation = "lighter";
      for (const c of d.cities) {
        if (!c.regular) continue;
        const [px, py] = g(c.lng, c.lat),
          r = radius(c.n, 1.25),
          col = colourOf(c.regular, t);
        const gr = x.createRadialGradient(px, py, 0, px, py, r * 3.2);
        gr.addColorStop(0, col + "cc");
        gr.addColorStop(0.3, col + "55");
        gr.addColorStop(1, col + "00");
        x.fillStyle = gr;
        x.beginPath();
        x.arc(px, py, r * 3.2, 0, 6.283);
        x.fill();
      }
      x.globalCompositeOperation = "source-over";
    };
    paint();
    let t = 0;
    addEventListener("resize", () => {
      clearTimeout(t);
      t = setTimeout(paint, 200);
    });
  };

  // the playground map
  (() => {
    const tile = $(".pt-sqc");
    if (!tile) return;
    const cv = $("#qc-cv"),
      box = $(".qc-map"),
      tip = $("#qc-tip"),
      load = $("#qc-load"),
      when = $("#qc-when");
    let D = null,
      fuel = "regular",
      view = "qc",
      base = null,
      pts = [],
      W = 0,
      H = 0,
      hover = null,
      pinned = null,
      tierNow = null;
    const fmtP = (p) => (p ? p.toFixed(1) + "¢" : "–");
    const stamp = (iso, live) => {
      const d = new Date(iso),
        day = d.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/Toronto" }),
        time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });
      when.textContent = live
        ? `Live from Gas Québec, updated ${day} at ${time} ET. Recent prices, not real time.`
        : `Saved prices from ${day} at ${time} ET.`;
    };
    const render = () => {
      if (!D) return;
      W = box.clientWidth;
      H = box.clientHeight;
      const dpr = Math.min(devicePixelRatio, 2);
      cv.width = W * dpr;
      cv.height = H * dpr;
      base = document.createElement("canvas");
      base.width = W * dpr;
      base.height = H * dpr;
      const x = base.getContext("2d");
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const f = project(view, W, H, W < 500 ? 12 : 22, false),
        z = view === "mtl" ? 1.9 : W < 600 ? 0.85 : 1.2;
      drawRivers(x, f, 0.16, view === "mtl" ? 999 : 40);
      tierNow = tiers(D.cities, fuel);
      pts = [];
      const list = D.cities.filter((c) => c[fuel]).sort((a, b) => a.n - b.n);
      for (const c of list) {
        const [px, py] = f(c.lng, c.lat);
        if (px < -10 || py < -10 || px > W + 10 || py > H + 10) continue;
        const r = radius(c.n, z),
          col = colourOf(c[fuel], tierNow);
        x.fillStyle = col + "40";
        x.beginPath();
        x.arc(px, py, r * 2.3, 0, 6.283);
        x.fill();
        x.fillStyle = col;
        x.beginPath();
        x.arc(px, py, r, 0, 6.283);
        x.fill();
        pts.push({ c, x: px, y: py, r, col });
      }
      // a few names to find your way
      const names = view === "mtl"
        ? ["Montréal", "Laval", "Longueuil", "Brossard", "Terrebonne", "Repentigny", "Dorval"]
        : ["Montréal", "Québec", "Gatineau", "Sherbrooke", "Saguenay", "Trois-Rivières", "Rimouski", "Sept-Îles", "Rouyn-Noranda", "Gaspé"];
      x.font = `500 ${W < 500 ? 10 : 11.5}px "Geist Mono", monospace`;
      x.textAlign = "center";
      const used = [];
      for (const n of names) {
        const p = pts.find((q) => q.c.name === n);
        if (!p) continue;
        const t = n.toUpperCase(),
          w = x.measureText(t).width + 8,
          bx = clamp(p.x - w / 2, 2, W - w - 2),
          by = p.y - p.r - 21;
        if (used.some((u) => bx < u[0] + u[2] + 4 && u[0] < bx + w + 4 && Math.abs(u[1] - by) < 17)) continue;
        used.push([bx, by, w]);
        x.fillStyle = "rgba(11,13,20,.72)";
        x.fillRect(bx, by, w, 15);
        x.fillStyle = "rgba(238,240,245,.88)";
        x.fillText(t, bx + w / 2, by + 11);
      }
      draw();
      side();
    };
    const draw = () => {
      const x = cv.getContext("2d"),
        dpr = cv.width / W;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, cv.width, cv.height);
      x.drawImage(base, 0, 0);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const p = pinned || hover;
      if (p) {
        x.strokeStyle = "#fff";
        x.lineWidth = 2;
        x.beginPath();
        x.arc(p.x, p.y, p.r + 5, 0, 6.283);
        x.stroke();
      }
    };
    const showTip = (p, pin) => {
      if (!p) {
        tip.hidden = true;
        return;
      }
      const c = p.c;
      tip.innerHTML = `<b>${c.name}</b><span class="p"><i style="background:${p.col}"></i>${fmtP(c[fuel])}</span><small>${fuel[0].toUpperCase() + fuel.slice(1)} average · ${c.n} station${c.n === 1 ? "" : "s"}</small>${pin ? `<a href="https://www.gasquebec.ca/en/cities/${c.slug}" target="_blank" rel="noopener">See its stations ↗</a>` : ""}`;
      tip.hidden = false;
      tip.classList.toggle("pin", !!pin);
      tip.classList.toggle("below", p.y < 120);
      const hw = tip.offsetWidth / 2;
      tip.style.left = clamp(p.x, hw + 6, W - hw - 6) + "px";
      tip.style.top = p.y + "px";
    };
    const nearest = (mx, my) => {
      let best = null,
        bd = 22 * 22;
      for (const p of pts) {
        const d = (p.x - mx) ** 2 + (p.y - my) ** 2;
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      return best;
    };
    const at = (e) => {
      const r = cv.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    cv.addEventListener("pointermove", (e) => {
      if (pinned || e.pointerType === "touch") return;
      hover = nearest(...at(e));
      draw();
      showTip(hover, false);
    });
    cv.addEventListener("pointerleave", () => {
      if (pinned) return;
      hover = null;
      draw();
      showTip(null);
    });
    cv.addEventListener("click", (e) => {
      const p = nearest(...at(e));
      pinned = p && p !== pinned ? p : null;
      hover = null;
      draw();
      showTip(pinned, true);
      if (pinned) spark(cv, pinned.col);
    });
    // pick a city from the list or the search box
    const focusCity = (c) => {
      if (view === "mtl") {
        const v = VIEWS.mtl;
        if (c.lng < v.w || c.lng > v.e || c.lat < v.s || c.lat > v.n) setView("qc");
      }
      const p = pts.find((q) => q.c === c);
      if (!p) return;
      pinned = p;
      draw();
      showTip(p, true);
    };
    const side = () => {
      let sum = 0,
        n = 0;
      for (const c of D.cities)
        if (c[fuel]) {
          sum += c[fuel] * c.n;
          n += c.n;
        }
      $("#qc-avg").textContent = fmtP(sum / n);
      $("#qc-n").textContent = `${n.toLocaleString("en-US")} stations`;
      const k = $$("#qc-key em");
      k[0].textContent = `Under ${fmtP(tierNow.lo)}`;
      k[1].textContent = `${fmtP(tierNow.lo)} to ${fmtP(tierNow.hi)}`;
      k[2].textContent = `Over ${fmtP(tierNow.hi)}`;
      const top = D.cities
        .filter((c) => c[fuel] && c.n >= 3)
        .sort((a, b) => a[fuel] - b[fuel])
        .slice(0, 5);
      const ol = $("#qc-top");
      ol.innerHTML = "";
      top.forEach((c) => {
        const li = document.createElement("li"),
          b = document.createElement("button");
        b.innerHTML = `<span>${c.name}</span><b>${fmtP(c[fuel])}</b>`;
        b.setAttribute("aria-label", `${c.name}, ${fmtP(c[fuel])}. Show on the map`);
        b.addEventListener("click", () => focusCity(c));
        li.append(b);
        ol.append(li);
      });
    };
    const pick = (sel, fn) =>
      $$(sel + " button").forEach((b) =>
        b.addEventListener("click", () => {
          $$(sel + " button").forEach((o) => o.setAttribute("aria-pressed", o === b));
          fn(b);
        }),
      );
    const setView = (v) => {
      view = v;
      $$("[data-v]").forEach((o) => o.setAttribute("aria-pressed", o.dataset.v === v));
      pinned = hover = null;
      showTip(null);
      render();
    };
    pick(".qc-ctl .seg:first-child", (b) => {
      fuel = b.dataset.f;
      const keep = pinned && pinned.c;
      pinned = hover = null;
      showTip(null);
      render();
      if (keep) focusCity(keep);
    });
    $$("[data-v]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.v)));
    const find = $("#qc-find"),
      norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const lookup = () => {
      const q = norm(find.value);
      if (!q || !D) return;
      const c =
        D.cities.find((c) => norm(c.name) === q) ||
        D.cities.find((c) => norm(c.name).startsWith(q));
      if (c) focusCity(c);
    };
    find.addEventListener("change", lookup);
    find.addEventListener("keydown", (e) => e.key === "Enter" && lookup());
    document.addEventListener("click", (e) => {
      if (pinned && !box.contains(e.target) && !e.target.closest(".qc-side, .qc-ctl")) {
        pinned = null;
        draw();
        showTip(null);
      }
    });
    const use = (d) => {
      D = d;
      $("#qc-cities").innerHTML = d.cities
        .map((c) => `<option value="${c.name.replace(/"/g, "&quot;")}"></option>`)
        .join("");
      load.hidden = true;
      stamp(d.at, d.live);
      const keep = pinned && pinned.c;
      render();
      if (keep) focusCity(D.cities.find((c) => c.slug === keep.slug) || keep);
    };
    soon(tile, () => {
      QC.snapshot()
        .then(use)
        .catch(() => (load.textContent = "Prices are not available right now."));
      // then try for today's prices; outside Canada and the US the source may refuse
      QC.live()
        .then(use)
        .catch(() => {});
    });
    let rt = 0;
    new ResizeObserver(() => {
      clearTimeout(rt);
      rt = setTimeout(render, 120);
    }).observe(box);
  })();

  // ======================= Snoozly: Bedtime Lock =======================
  (() => {
    const bl = $("#bl");
    if (!bl) return;
    const INKS = [
      ["Pink", "#F28C9B"],
      ["Blue", "#8BD5F6"],
      ["Mint", "#7EE0B8"],
      ["Gold", "#F5D78E"],
    ];
    let bed = 22 * 60 + 30,
      solved = 0,
      round = null,
      openUntil = 0;
    const hm = (m) => {
      const h = Math.floor(m / 60) % 24,
        mm = m % 60;
      return `${h % 12 || 12}:${String(mm).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
    };
    const until = (mins) => {
      // milliseconds until the next time the clock reads `mins` past midnight
      const now = new Date(),
        t = new Date(now);
      t.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
      if (t <= now) t.setDate(t.getDate() + 1);
      return t - now;
    };
    const hms = (ms) => {
      const s = Math.max(0, Math.round(ms / 1000)),
        h = Math.floor(s / 3600),
        m = Math.floor((s % 3600) / 60);
      return h ? `${h}h ${String(m).padStart(2, "0")}m ${String(s % 60).padStart(2, "0")}s` : `${m}m ${String(s % 60).padStart(2, "0")}s`;
    };
    const tick = () => {
      $("#bl-bed").textContent = hm(bed);
      $("#bl-in").textContent = hms(until(bed));
      $("#bl-left").textContent = hms(until(7 * 60));
      const left = Math.max(0, openUntil - Date.now()),
        s = Math.round(left / 1000);
      $("#bl-15").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      if (bl.dataset.s === "open" && left <= 0) go("lock");
    };
    const newRound = () => {
      let w, k;
      do {
        w = Math.floor(Math.random() * 4);
        k = Math.floor(Math.random() * 4);
      } while (w === k || (round && round[0] === w && round[1] === k));
      round = [w, k];
      const el = $("#bl-word");
      el.textContent = INKS[w][0];
      el.style.color = INKS[k][1];
      el.setAttribute("aria-label", `The word ${INKS[w][0]}, shown in ${INKS[k][0]}`);
    };
    const detail = (t, bad) => {
      const d = $("#bl-d");
      d.textContent = t;
      d.classList.toggle("bad", !!bad);
    };
    const go = (s) => {
      const had = bl.contains(document.activeElement);
      bl.dataset.s = s;
      if (s === "game") {
        solved = 0;
        round = null;
        newRound();
        detail("1 of 3");
      }
      if (s === "open") openUntil = Date.now() + 15 * 60 * 1000;
      tick();
      if (had) {
        const v = $(".bl-" + s, bl),
          f = $("button", v);
        f && f.focus({ preventScroll: true });
      }
    };
    $("#bl-inks").innerHTML = INKS.map(
      ([n, c], i) => `<button data-i="${i}" style="--c: ${c}" aria-label="${n}"></button>`,
    ).join("");
    $$("#bl-inks button").forEach((b) =>
      b.addEventListener("click", () => {
        if (+b.dataset.i !== round[1]) {
          detail("Not quite. Look at the ink.", true);
          const w = $("#bl-word");
          w.classList.remove("shake");
          void w.offsetWidth;
          if (!reduce) w.classList.add("shake");
          return;
        }
        spark(b, INKS[round[1]][1]);
        solved++;
        if (solved >= 3) {
          go("open");
          return;
        }
        newRound();
        detail(`${solved + 1} of 3`);
      }),
    );
    $$("[data-m]", bl).forEach((b) =>
      b.addEventListener("click", () => {
        bed = (bed + +b.dataset.m + 1440) % 1440;
        tick();
      }),
    );
    $$("[data-to]", bl).forEach((b) =>
      b.addEventListener("click", () => {
        if (b.dataset.to === "lock" && bl.dataset.s === "set") spark(b, "#c4b5fd");
        go(b.dataset.to);
      }),
    );
    tick();
    whileVisible(bl, tick, 1000);
  })();

  // ======================= Revisit: today's cards =======================
  (() => {
    const stack = $("#rv-stack");
    if (!stack) return;
    const out = $("#rv-out"),
      acts = $$(".rv-acts button");
    const CARDS = [
      { i: "Read", c: "#d4ebff", t: "#164c7e", h: "Why we sleep worse in winter", p: "Less daylight shifts your body clock. A morning walk helps more than an earlier bedtime.", ago: "Saved 3 weeks ago", back: 7 },
      { i: "Try", c: "#d4f0dc", t: "#035a31", h: "Joe's Ramen", p: "Tiny counter spot known for spicy miso. Cash only, closed Mondays.", ago: "Saved 6 weeks ago", back: 14 },
      { i: "Idea", c: "#f6edb7", t: "#574a00", h: "A weekly newsletter about tiny, odd museums", p: "One per issue, with a photo and why it is worth the detour.", ago: "Saved 3 months ago", back: 30 },
      { i: "Buy", c: "#ffe0d2", t: "#753515", h: "Porcelain pour-over set", p: "On the list for the coffee corner.", ago: "Saved 3 months ago", back: 21 },
    ];
    let deck = [];
    const say = (t) => (out.textContent = t);
    const layout = () =>
      deck.forEach((el, k) => {
        el.style.setProperty("--k", Math.min(k, 3));
        el.style.zIndex = 10 - k;
        el.style.opacity = k > 2 ? 0 : 1;
        el.tabIndex = k === 0 ? 0 : -1;
        el.setAttribute("aria-hidden", k === 0 ? "false" : "true");
        $(".doit", el).tabIndex = k === 0 ? 0 : -1;
      });
    const deal = () => {
      stack.innerHTML = "";
      deck = CARDS.map((d) => {
        const el = document.createElement("div");
        el.className = "rc";
        el.setAttribute("role", "group");
        el.setAttribute("aria-roledescription", "card");
        el.setAttribute("aria-label", `${d.i}: ${d.h}. Right arrow keeps it, left arrow lets it go.`);
        el.innerHTML = `<span class="lab k" aria-hidden="true">Keep</span><span class="lab g" aria-hidden="true">Let go</span><div class="rc-top"><i style="--c:${d.c};--t:${d.t}">${d.i}</i>${d.ago}</div><h4>${d.h}</h4><p>${d.p}</p><button class="doit">Do it</button>`;
        el.d = d;
        stack.append(el);
        return el;
      });
      layout();
      acts.forEach((b) => (b.disabled = false));
      say("");
      deck.forEach(drag);
    };
    const finish = () => {
      acts.forEach((b) => (b.disabled = true));
      const end = document.createElement("div");
      end.className = "rv-done";
      end.innerHTML = `<b>That's today.</b><p>Revisit hands back a few saves each morning, and files the rest until their day comes.</p><button>Deal again</button><a href="https://dantedabramo.github.io/revisit-app/" target="_blank" rel="noopener">Follow Revisit ↗</a>`;
      stack.append(end);
      $("button", end).addEventListener("click", deal);
      return $("button", end);
    };
    const act = (kind) => {
      const el = deck[0];
      if (!el) return;
      const d = el.d,
        hadFocus = !!document.activeElement.closest(".rvd");
      deck.shift();
      const msg = {
        keep: `Kept. ${d.h.split(" ").slice(0, 4).join(" ")}${d.h.split(" ").length > 4 ? "…" : ""} comes back in ${d.back} days.`,
        snooze: "Snoozed until tomorrow.",
        letGo: "Let go. Bring it back anytime.",
        doIt: "Done. Nice.",
      }[kind];
      say(msg);
      const dir = kind === "keep" ? 1 : kind === "letGo" ? -1 : 0;
      el.classList.remove("drag");
      el.style.pointerEvents = "none";
      el.style.transition = reduce ? "none" : "transform .5s cubic-bezier(.5,0,.75,0), opacity .5s";
      el.style.transform = dir
        ? `translateX(${dir * 560}px) rotate(${dir * 8}deg)`
        : kind === "snooze"
          ? "translateY(60px) scale(.9)"
          : "scale(1.06)";
      el.style.opacity = 0;
      if (kind === "keep") spark(el, "#e2f24a");
      setTimeout(() => el.remove(), reduce ? 0 : 520);
      layout();
      if (!deck.length) {
        const again = finish();
        if (hadFocus) again.focus({ preventScroll: true });
      } else if (hadFocus && el.contains(document.activeElement))
        deck[0].focus({ preventScroll: true });
    };
    acts.forEach((b) => b.addEventListener("click", () => act(b.dataset.a)));
    stack.addEventListener("click", (e) => {
      if (e.target.closest(".doit")) act("doIt");
    });
    stack.addEventListener("keydown", (e) => {
      if (!e.target.classList.contains("rc")) return;
      if (e.key === "ArrowRight") act("keep");
      else if (e.key === "ArrowLeft") act("letGo");
      else return;
      e.preventDefault();
    });
    // swipe: right keeps, left lets go
    const drag = (el) => {
      let x0 = null,
        y0 = 0,
        dx = 0,
        horiz = null;
      const labK = $(".lab.k", el),
        labG = $(".lab.g", el);
      el.addEventListener("pointerdown", (e) => {
        if (deck[0] !== el || e.target.closest(".doit")) return;
        x0 = e.clientX;
        y0 = e.clientY;
        dx = 0;
        horiz = null;
      });
      el.addEventListener("pointermove", (e) => {
        if (x0 === null) return;
        const mx = e.clientX - x0,
          my = e.clientY - y0;
        if (horiz === null && Math.hypot(mx, my) > 8) {
          horiz = Math.abs(mx) > Math.abs(my) * 1.2;
          if (horiz) {
            el.setPointerCapture(e.pointerId);
            el.classList.add("drag");
          } else x0 = null;
        }
        if (!horiz) return;
        dx = mx;
        el.style.transform = `translateX(${dx}px) rotate(${clamp(dx / 30, -12, 12)}deg)`;
        const p = Math.min(Math.abs(dx) / 110, 1);
        labK.style.opacity = dx > 0 ? p : 0;
        labG.style.opacity = dx < 0 ? p : 0;
      });
      const up = () => {
        if (x0 === null) return;
        x0 = null;
        if (!horiz) return;
        el.classList.remove("drag");
        if (Math.abs(dx) > 110) act(dx > 0 ? "keep" : "letGo");
        else {
          el.style.transform = "";
          labK.style.opacity = labG.style.opacity = 0;
        }
      };
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    };
    deal();
  })();
})();
