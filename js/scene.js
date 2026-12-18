// The 3D layer: the iPhone model with the live screen projected onto its glass, and the circuit board that builds on scroll.
(() => {
  const S = window.SITE,
    G = window.gsap;
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
    lerp = (a, b, t) => a + (b - a) * t;
  const seg = (v, a, b) => clamp((v - a) / (b - a)),
    smooth = (t) => t * t * (3 - 2 * t);
  const back = (t) => {
    const c = 1.9;
    return t <= 0
      ? 0
      : t >= 1
        ? 1
        : 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  };
  const bounce = (t) => {
    const n = 7.5625,
      d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  };

  async function main() {
    if (!S || S.reduce || !G || S.isFlat) return;
    const THREE = await import("three");
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const { RoomEnvironment } =
      await import("three/addons/environments/RoomEnvironment.js");
    const { MeshoptDecoder } =
      await import("three/addons/libs/meshopt_decoder.module.js");
    const canvas = $("#gl"),
      scr = $("#scr"),
      phit = $("#phit"),
      shadowEl = $("#pshadow"),
      glare = $(".glare");
    const slot1 = $("#slot1"),
      slot2 = $("#slot2"),
      slot3 = $("#slot3"),
      slotR = $("#slot4"),
      slotL = $("#slot5"),
      stateSec = $("#state"),
      tourSec = $("#tour"),
      benchSec = $("#bench");
    const fls = [...document.querySelectorAll(".fl")];

    const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    R.setPixelRatio(Math.min(devicePixelRatio, 2));
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 1.12;
    const scene = new THREE.Scene();
    scene.environment = new THREE.PMREMGenerator(R).fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    scene.environmentIntensity = 0.9;
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(-0.6, 0.9, 1);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffd2c2, 1.6);
    rim.position.set(1, 0.2, -0.7);
    scene.add(rim);
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    // one world unit is one CSS pixel at z = 0, origin at the centre of the viewport
    const FOV = 20,
      cam = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);
    let W = 0,
      H = 0;
    const fit = () => {
      W = innerWidth;
      H = innerHeight;
      R.setSize(W, H, false);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      const D = H / 2 / Math.tan((FOV * Math.PI) / 360);
      cam.aspect = W / H;
      cam.position.set(0, 0, D);
      cam.near = D / 30;
      cam.far = D * 4;
      cam.updateProjectionMatrix();
    };
    fit();
    addEventListener("resize", fit);
    const v3 = new THREE.Vector3();
    const toPx = (obj, x, y, z) => {
      v3.set(x, y, z);
      obj.localToWorld(v3);
      v3.project(cam);
      return { x: (v3.x * 0.5 + 0.5) * W, y: (-v3.y * 0.5 + 0.5) * H };
    };

    // ---------- the phone ----------
    const gltf = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync("assets/models/iphone17pro.glb");
    // the model ships in orange; refinish it in silver
    const silver = {
      "Anodized aluminum": [0xdfe1e4, 0.82, 0.34],
      "Plastic antena": [0xc6c8cc, 0, 0.5],
      "Metal tint": [0xe8e9ec, 0.9, 0.18],
      "Metal Screw": [0xb9bbc0, 1, 0.2],
      "Frosted glass": [0xeef0f2, 0, 0.6],
      "Tinted glass": [0xd0d2d6, 0.7, 0.1],
    };
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material,
        t = silver[m.name];
      if (t) {
        m.color.setHex(t[0]);
        m.metalness = t[1];
        m.roughness = t[2];
      }
      if (m.name === "OLED") {
        m.map = null;
        m.emissiveMap = null;
        m.emissive.setHex(0);
        m.color.setHex(0);
        m.needsUpdate = true;
      }
    });
    const phone = new THREE.Group(),
      inner = new THREE.Group();
    phone.rotation.order = "YXZ";
    inner.rotation.y = Math.PI;
    inner.add(gltf.scene);
    phone.add(inner);
    scene.add(phone);
    const BODY_H = 0.1634,
      SX = 0.0365,
      SY = 0.0792,
      SZ = -0.0034,
      BX = 0.0396,
      BY = 0.0817;
    const SW = 360,
      SH = (360 * 1584) / 730;
    const anchors = [
      [0.071, 0.034, -0.024],
      [-0.068, 0.004, -0.034],
      [0.062, -0.046, -0.018],
    ];
    const flS = fls.map(() => ({ v: 0 }));

    const intro = { y: innerHeight * 0.95, ry: -210, rx: 14 };
    let hx = 0,
      hy = 0,
      hxS = 0,
      hyS = 0,
      dragX = 0,
      down = null,
      baseRy = -18,
      baseRx = -6,
      flOp = 0,
      spunOpen = false,
      lastJoints = 0,
      rendered = false;
    const setDrag = (v) => {
      S.dragged = v;
      phit.classList.toggle("grab", v);
    };
    const onDown = (e) => {
      down = { x: e.clientX, y: e.clientY, onScr: scr.contains(e.target) };
      setDrag(false);
    };
    phit.addEventListener("pointerdown", onDown);
    scr.addEventListener("pointerdown", onDown);
    addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType !== "touch" || down) {
          hx = clamp((e.clientX / W - 0.5) * 2, -1, 1);
          hy = clamp((e.clientY / H - 0.5) * 2, -1, 1);
        }
        if (!down) return;
        const dx = e.clientX - down.x,
          dy = e.clientY - down.y;
        if (!S.dragged && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          setDrag(true);
          S.stop();
        }
        if (S.dragged) dragX = dx * 0.5;
      },
      { passive: true },
    );
    addEventListener("pointerup", (e) => {
      if (!down) return;
      if (!S.dragged && down.onScr && down.y - e.clientY > 40) {
        S.stop();
        S.locked ? S.unlock() : S.close();
      }
      down = null;
      phit.classList.remove("grab");
      if (S.dragged) {
        const o = { v: dragX };
        G.to(o, {
          v: 0,
          duration: 1.5,
          ease: "elastic.out(1,.5)",
          onUpdate: () => (dragX = o.v),
        });
        setTimeout(() => (S.dragged = false), 60);
      }
    });

    const hide = (el) => {
      if (el.style.visibility !== "hidden") el.style.visibility = "hidden";
    };
    const showEl = (el) => {
      if (el.style.visibility !== "visible") el.style.visibility = "visible";
    };

    function updatePhone(tm) {
      const st = stateSec.getBoundingClientRect(),
        tr0 = tourSec.getBoundingClientRect(),
        inTour = st.bottom < H * 0.2 && tr0.top < H && tr0.bottom > 0;
      S.mode = inTour ? "tour" : "hero";
      let cx, cy, hgt, t = 0;
      const q = inTour ? 0 : S.q,
        sp = smooth(q),
        T = S.tour;
      if (inTour) {
        // the tour: right, left, right, with a full turn at every change of app
        const k = smooth(clamp((1 - T.side) / 2)),
          a = slotR.getBoundingClientRect(),
          b = slotL.getBoundingClientRect();
        cx = lerp(a.left + a.width / 2, b.left + b.width / 2, k);
        cy = lerp(a.top + a.height / 2, b.top + b.height / 2, k) +
          Math.sin(tm * 0.9) * 6;
        hgt = lerp(a.height, b.height, k) * (1 - 0.1 * Math.sin(T.turn * Math.PI));
      } else {
        const r1 = slot1.getBoundingClientRect(),
          r2 = slot2.getBoundingClientRect();
        t = smooth(clamp((H * 0.95 - st.top) / (H * 0.95)));
        cx = lerp(r1.left + r1.width / 2, r2.left + r2.width / 2, t);
        cy = lerp(r1.top + r1.height / 2, r2.top + r2.height / 2, t) + intro.y;
        hgt = lerp(r1.height, r2.height, t) * (1 + 0.12 * Math.sin(sp * Math.PI));
      }
      const vis = cy + hgt * 0.6 > 0 && cy - hgt * 0.6 < H;
      phone.visible = vis;
      if (!vis) {
        hide(scr);
        hide(phit);
        hide(shadowEl);
        fls.forEach(hide);
        return false;
      }

      const front = !!S.cur && q < 0.02 && !inTour;
      baseRy +=
        ((inTour ? -15 * T.side : front ? 0 : -18) - baseRy) *
        (inTour ? 0.2 : 0.08);
      baseRx += ((inTour ? -3 : front ? 0 : -6) - baseRx) * 0.08;
      hxS += (hx - hxS) * 0.07;
      hyS += (hy - hyS) * 0.07;
      const ry =
          baseRy +
          hxS * (front ? 5 : inTour ? 6 : 11) +
          dragX +
          sp * 360 +
          (inTour ? T.turn * 360 : 0) +
          intro.ry,
        rx =
          baseRx +
          hyS * 7 +
          Math.sin(sp * Math.PI) * 9 +
          (inTour ? Math.sin((T.turn % 1) * Math.PI) * 8 : 0) +
          intro.rx;
      phone.position.set(cx - W / 2, H / 2 - cy, 0);
      phone.scale.setScalar(hgt / BODY_H);
      phone.rotation.set((rx * Math.PI) / 180, (ry * Math.PI) / 180, 0);
      phone.updateMatrixWorld(true);

      // halfway round, the next app takes over the screen (in the tour, the tour picks the screen)
      if (!inTour && q > 0.5 && !spunOpen) {
        if (S.cur) S.close(true);
        S.openNext();
        spunOpen = true;
      } else if (!inTour && q < 0.4 && spunOpen) {
        S.close(true);
        spunOpen = false;
      }

      // project the OLED's four corners and warp the live screen onto them
      const tl = toPx(gltf.scene, SX, SY, SZ),
        tr = toPx(gltf.scene, -SX, SY, SZ),
        br = toPx(gltf.scene, -SX, -SY, SZ),
        bl = toPx(gltf.scene, SX, -SY, SZ);
      const n = v3.set(0, 0, -1).transformDirection(gltf.scene.matrixWorld),
        facing = n.z,
        op = clamp((facing - 0.12) / 0.2);
      if (op <= 0 || tr.x - tl.x < 12) hide(scr);
      else {
        const dx1 = tr.x - br.x,
          dy1 = tr.y - br.y,
          dx2 = bl.x - br.x,
          dy2 = bl.y - br.y,
          dx3 = tl.x - tr.x + br.x - bl.x,
          dy3 = tl.y - tr.y + br.y - bl.y;
        const det = dx1 * dy2 - dx2 * dy1,
          g = (dx3 * dy2 - dx2 * dy3) / det,
          k = (dx1 * dy3 - dx3 * dy1) / det;
        const a = tr.x - tl.x + g * tr.x,
          b = bl.x - tl.x + k * bl.x,
          d = tr.y - tl.y + g * tr.y,
          e = bl.y - tl.y + k * bl.y;
        scr.style.transform = `matrix3d(${a / SW},${d / SW},0,${g / SW},${b / SH},${e / SH},0,${k / SH},0,0,1,0,${tl.x},${tl.y},0,1)`;
        scr.style.opacity = op;
        scr.style.pointerEvents = op > 0.8 ? "auto" : "none";
        showEl(scr);
        glare.style.setProperty(
          "--gx",
          -14 + ((((ry % 360) + 540) % 360) - 180) * 1.4 + "%",
        );
      }
      // drag handle and soft shadow follow the body
      const c = [
        toPx(gltf.scene, BX, BY, 0),
        toPx(gltf.scene, -BX, BY, 0),
        toPx(gltf.scene, -BX, -BY, 0),
        toPx(gltf.scene, BX, -BY, 0),
      ];
      const x0 = Math.min(...c.map((p) => p.x)) - 14,
        x1 = Math.max(...c.map((p) => p.x)) + 14,
        y0 = Math.min(...c.map((p) => p.y)),
        y1 = Math.max(...c.map((p) => p.y));
      phit.style.transform = `translate(${x0}px,${y0}px)`;
      phit.style.width = x1 - x0 + "px";
      phit.style.height = y1 - y0 + "px";
      showEl(phit);
      shadowEl.style.transform = `translate(${x0 + 10}px,${y1 + hgt * 0.02}px) scale(${(x1 - x0 - 20) / 200},${hgt / 620})`;
      shadowEl.style.opacity = clamp(1 - intro.y / 300);
      showEl(shadowEl);
      // the cards hover in front of the glass
      flOp +=
        ((!inTour && !S.cur && q < 0.03 && t < 0.5 && op > 0.8 ? 1 : 0) -
          flOp) *
        0.12;
      fls.forEach((el, i) => {
        const s = flS[i].v * flOp;
        if (s < 0.01) return hide(el);
        const p = toPx(gltf.scene, ...anchors[i]);
        el.style.fontSize = Math.max(9.5, hgt * 0.0172) + "px";
        // keep every card inside the window on narrow screens
        const hw = el.offsetWidth / 2,
          px = Math.min(Math.max(p.x, hw + 8), W - hw - 8);
        el.style.transform = `translate(${px}px,${p.y}px) translate(-50%,-50%) scale(${0.6 + 0.4 * s})`;
        el.style.opacity = s;
        el.style.pointerEvents = s > 0.6 ? "auto" : "none";
        showEl(el);
      });
      return true;
    }

    // ---------- the bench: a board of mine, built from its KiCad geometry ----------
    const B = window.BOARD,
      board = new THREE.Group(),
      tilt = new THREE.Group(),
      spin = new THREE.Group();
    board.add(tilt);
    tilt.add(spin);
    scene.add(board);
    board.visible = false;
    const X = Math.PI / 2;
    const mask = new THREE.MeshStandardMaterial({
      color: 0x06331a,
      roughness: 0.78,
      metalness: 0,
      envMapIntensity: 0.1,
    });
    spin.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(B.r, B.r, 1.6, 128).rotateX(X),
        mask,
      ),
    );
    const cuT = new THREE.MeshStandardMaterial({
      color: 0x2fae6c,
      roughness: 0.4,
      metalness: 0.2,
      emissive: 0x18a35c,
      emissiveIntensity: 0.55,
      envMapIntensity: 0.4,
    });
    const cuB = new THREE.MeshStandardMaterial({
      color: 0x238a55,
      roughness: 0.4,
      metalness: 0.2,
      emissive: 0x127a45,
      emissiveIntensity: 0.5,
      envMapIntensity: 0.4,
    });
    const tracks = B.segs.map(([x1, y1, x2, y2, l]) => {
      const len = Math.hypot(x2 - x1, y2 - y1),
        g = new THREE.BoxGeometry(len, 0.5, 0.1);
      g.translate(len / 2, 0, 0);
      const m = new THREE.Mesh(g, l ? cuB : cuT);
      m.position.set(x1, -y1, l ? -0.84 : 0.84);
      m.rotation.z = Math.atan2(-(y2 - y1), x2 - x1);
      spin.add(m);
      return m;
    });
    const gold = new THREE.MeshStandardMaterial({
      color: 0xe9bd55,
      metalness: 1,
      roughness: 0.28,
    });
    const steel = new THREE.MeshStandardMaterial({
      color: 0xd9dde2,
      metalness: 1,
      roughness: 0.22,
    });
    const dark = new THREE.MeshBasicMaterial({ color: 0x040705 });
    const plastic = new THREE.MeshStandardMaterial({
      color: 0x121416,
      roughness: 0.5,
    });
    const pads = [],
      joints = [];
    B.pads.forEach(([x, y, w, h, d, ref, sq]) => {
      const g = new THREE.Group();
      g.position.set(x, -y, 0);
      g.add(
        sq
          ? new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.74), gold)
          : new THREE.Mesh(
              new THREE.CylinderGeometry(w / 2, w / 2, 1.74, 28).rotateX(X),
              gold,
            ),
      );
      g.add(
        new THREE.Mesh(
          new THREE.CylinderGeometry(d / 2, d / 2, 1.78, 18).rotateX(X),
          dark,
        ),
      );
      spin.add(g);
      pads.push(g);
      const j = new THREE.Mesh(
        new THREE.ConeGeometry(w * 0.5, 1.5, 18).rotateX(-X),
        steel,
      );
      j.position.set(x, -y, -1.62);
      spin.add(j);
      joints.push(j);
    });
    const glowTex = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const x = c.getContext("2d"),
        g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.25, "rgba(255,255,255,.5)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    const byRef = {};
    B.pads.forEach((p) => (byRef[p[5]] ??= []).push(p));
    const comps = [],
      leds = [],
      ledCol = { D1: 0x12b85c, D2: 0xe8b40c, D3: 0x1f6fff };
    ["J1", "J2", "J3", "J4", "D1", "D2", "D3"].forEach((ref) => {
      const ps = byRef[ref];
      if (!ps) return;
      const a = ps[0],
        z = ps[ps.length - 1],
        cx = (a[0] + z[0]) / 2,
        cy = -(a[1] + z[1]) / 2,
        ang = Math.atan2(-(z[1] - a[1]), z[0] - a[0]),
        dist = Math.hypot(z[0] - a[0], z[1] - a[1]);
      const g = new THREE.Group();
      g.position.set(cx, cy, 0);
      const at = (m, p, zz) => {
        m.position.set(p[0] - cx, -p[1] - cy, zz);
        g.add(m);
        return m;
      };
      if (ref[0] === "D") {
        const col = ledCol[ref],
          mat = new THREE.MeshPhysicalMaterial({
            color: col,
            roughness: 0.18,
            emissive: col,
            emissiveIntensity: 0,
            clearcoat: 1,
            envMapIntensity: 0.45,
          });
        const rimM = new THREE.Mesh(
          new THREE.CylinderGeometry(2.9, 2.9, 1, 36).rotateX(X),
          mat,
        );
        rimM.position.z = 1.37;
        g.add(rimM);
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(2.5, 2.5, 4.6, 36).rotateX(X),
          mat,
        );
        body.position.z = 4.17;
        g.add(body);
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(2.5, 36, 18, 0, Math.PI * 2, 0, X).rotateX(
            X,
          ),
          mat,
        );
        dome.position.z = 6.47;
        g.add(dome);
        ps.forEach((p) =>
          at(
            new THREE.Mesh(
              new THREE.CylinderGeometry(0.26, 0.26, 4.4, 8).rotateX(X),
              steel,
            ),
            p,
            -1,
          ),
        );
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTex,
            color: col,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        glow.scale.setScalar(30);
        glow.position.z = 6;
        g.add(glow);
        leds.push({ mat, glow, v: 0 });
      } else if (ref === "J4") {
        const blk = new THREE.Mesh(
          new THREE.BoxGeometry(dist + 5, 7.4, 8),
          new THREE.MeshStandardMaterial({
            color: 0x1f7a45,
            roughness: 0.5,
            envMapIntensity: 0.4,
          }),
        );
        blk.rotation.z = ang;
        blk.position.z = 4.87;
        g.add(blk);
        ps.forEach((p) => {
          at(
            new THREE.Mesh(
              new THREE.CylinderGeometry(1.35, 1.35, 0.5, 20).rotateX(X),
              steel,
            ),
            p,
            9,
          );
          at(
            new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 4), steel),
            p,
            -1.2,
          );
        });
      } else {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(dist + 2.54, 2.5, 2.5),
          plastic,
        );
        bar.rotation.z = ang;
        bar.position.z = 2.12;
        g.add(bar);
        ps.forEach((p) =>
          at(
            new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, 11.6), gold),
            p,
            2.9,
          ),
        );
      }
      spin.add(g);
      comps.push(g);
    });
    const nT = tracks.length,
      nP = pads.length,
      nC = comps.length;
    let step = -1,
      flipU = 0,
      spinU = 0;

    function updateBoard(tm) {
      const br = benchSec.getBoundingClientRect(),
        vis = br.top < H && br.bottom > 0;
      board.visible = vis;
      if (!vis) return false;
      const r = slot3.getBoundingClientRect(),
        b = S.b,
        appear = smooth(seg(b, 0, 0.07));
      board.position.set(
        r.left + r.width / 2 - W / 2,
        H / 2 - (r.top + r.height / 2) + Math.sin(tm * 0.8) * 5,
        0,
      );
      board.scale.setScalar(((r.width * 0.5) / B.r) * (0.7 + 0.3 * appear));
      const dT = seg(b, 0.1, 0.38),
        pT = seg(b, 0.3, 0.44),
        cT = seg(b, 0.44, 0.62),
        sT = seg(b, 0.69, 0.82);
      tracks.forEach((m, i) => {
        const t = clamp((dT * 1.3 - i / nT) / 0.3);
        m.visible = t > 0;
        m.scale.x = Math.max(t, 0.001);
      });
      pads.forEach((g, k) => {
        const t = clamp((pT * 1.35 - k / nP) / 0.35);
        g.visible = t > 0;
        g.scale.setScalar(Math.max(back(t), 0.001));
      });
      comps.forEach((g, j) => {
        const t = clamp((cT * 1.4 - j / nC) / 0.4);
        g.visible = t > 0;
        g.position.z = (1 - bounce(t)) * 48;
      });
      let popped = 0;
      joints.forEach((j, k) => {
        const t = clamp((sT * 1.25 - k / nP) / 0.25);
        j.visible = t > 0;
        j.scale.setScalar(Math.max(back(t), 0.001));
        if (t > 0) popped++;
      });
      if (popped > lastJoints && popped <= nP) {
        const j = joints[popped - 1],
          p = toPx(j, 0, 0, 0);
        S.spark(p.x, p.y, "#FFE2A0", 7, 20);
      }
      lastJoints = popped;
      // once it's built, the visitor can flip it, spin it and switch the LEDs
      const done = b > 0.88;
      flipU += ((S.flipB && done ? 1 : 0) - flipU) * 0.07;
      spinU += (S.benchSpin - spinU) * 0.12;
      const flip = smooth(seg(b, 0.62, 0.69)) - smooth(seg(b, 0.82, 0.88));
      tilt.rotation.x = -0.92 + (flip + smooth(flipU)) * Math.PI;
      spin.rotation.z = -0.7 + b * 2.4 + Math.sin(tm * 0.4) * 0.04 + spinU;
      leds.forEach((L, i) => {
        const on =
          done && S.ledsTouched
            ? S.leds[i]
              ? 1
              : 0
            : b >= 0.95
              ? 1
              : done
                ? Math.floor(tm * 4) % 3 === i
                  ? 1
                  : 0.06
                : 0;
        L.v += (on - L.v) * 0.2;
        L.mat.emissiveIntensity = 0.08 + L.v * 3;
        L.glow.material.opacity = L.v * 0.85;
      });
      const s =
        b < 0.08
          ? 0
          : b < 0.2
            ? 1
            : b < 0.44
              ? 2
              : b < 0.88
                ? 3
                : b < 0.95
                  ? 4
                  : 5;
      if (s !== step) {
        step = s;
        S.setStep(s);
      }
      return true;
    }

    // ---------- go ----------
    const wait = Math.max(0, 1250 - performance.now());
    setTimeout(() => {
      S.ready = true;
      G.to(intro, { y: 0, ry: 0, rx: 0, duration: 2.2, ease: "expo.out" });
      flS.forEach((o, i) =>
        G.to(o, {
          v: 1,
          duration: 1,
          ease: "back.out(1.8)",
          delay: 1.5 + i * 0.16,
        }),
      );
      S.startDemo(3600);
      G.ticker.add((time) => {
        const a = updatePhone(time),
          b = updateBoard(time);
        if (a || b) {
          R.render(scene, cam);
          rendered = true;
        } else if (rendered) {
          R.clear();
          rendered = false;
        }
      });
    }, wait);
  }
  main().catch((e) => {
    console.warn("3D unavailable, using the flat phone", e);
    window.SITE && window.SITE.flat();
  });
})();
