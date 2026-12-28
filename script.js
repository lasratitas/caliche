// Caliche, Nitrato: the page's motion. The page reads whole without it: as it's scrolled, the sun
// rides down the orange line, the title goes up into the top bar, the marks and items come in, the prints move at their own speeds, the sea sways, and the north's dust drifts over.

(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = matchMedia("(min-width: 75em)");
  const lines = document.querySelector(".lines");
  const rider = document.querySelector(".rider");
  const stage = document.querySelector(".stage");
  const items = [...document.querySelectorAll(".mark, .node")];
  const layers = [...document.querySelectorAll("[data-speed]")].map((el) => ({ el, speed: Number(el.dataset.speed) }));
  let places = [];   // the items', then the prints' below: where each is, how far it may go
  let ticking = false;

  // Where things are on the page, as laid out (their transforms aside).
  const pageTop = (el) => {
    let t = 0;
    for (let n = el; n; n = n.offsetParent) t += n.offsetTop;
    return t;
  };

  const pageLeft = (el) => {
    let l = 0;
    for (let n = el; n; n = n.offsetParent) l += n.offsetLeft;
    return l;
  };

  // -- the sun, down the orange line ---------------------------------------------------------------------------
  // way: the line in steps of about 3 px, from where the design has the dot to its end: x, y in the stage, and d, how
  // far along. The sun keeps to the middle of the screen (AT); before 1874, where the line runs level, it goes by the
  // scroll alone.
  const AT = 0.55;
  const SVG = "http://www.w3.org/2000/svg";
  let way = [];
  let turn = 0;            // the step of way at 1874, where the line turns down
  let scrolls = [0, 1, 2]; // the scroll at its start, at the turn, at its end
  let years = [];          // the line's dates: the steps of way behind each box, from, to
  let coast = [];          // the coast's orange dates, and how far down the stage each is
  let gone = -1;           // how far along the sun is, in steps
  let riding = false;

  function route() {
    const pts = [];
    if (wide.matches) {
      const path = lines.querySelector(".ln--linea");
      const kx = stage.offsetWidth / 3265;
      const box = lines.viewBox.baseVal;
      const ky = stage.offsetHeight / box.height;
      const start = lines.querySelector(".dot--start").getPointAtLength(0);
      const length = path.getTotalLength();
      let from = 0;
      let near = Infinity;
      for (let d = length; d >= 0; d -= 4) {  // drawn from its foot up: walked back
        const p = path.getPointAtLength(d);
        const far = Math.hypot(p.x - start.x, p.y - start.y);
        if (far < near) {
          near = far;
          from = d;
        }
      }
      for (let d = from; d > 0; d -= 4) {
        const p = path.getPointAtLength(d);
        pts.push([p.x * kx, (p.y - box.y) * ky]);
      }
      const first = document.querySelector(".line--linea .mark");
      turn = pts.findIndex((p) => p[0] >= first.offsetLeft);
    } else {                   // a phone's line: img/linea.svg's one wave, over and over
      const years = document.querySelector(".line--linea .years");
      const wave = document.createElementNS(SVG, "path");
      wave.setAttribute("d", "M14 0C14 40 20 50 20 90S8 140 8 180 18 220 18 250 14 290 14 320");
      const k = parseFloat(getComputedStyle(years, "::before").width) / 28;
      const left = pageLeft(years) - pageLeft(stage) + parseFloat(getComputedStyle(years, "::before").left);
      const top = pageTop(years) - pageTop(stage);
      const length = wave.getTotalLength();
      for (let tile = 0; tile * 320 * k < years.offsetHeight; tile++) {
        for (let d = 0; d < length; d += 4) {
          const p = wave.getPointAtLength(d);
          const y = (p.y + tile * 320) * k;
          if (y <= years.offsetHeight) pts.push([left + p.x * k, top + y]);
        }
      }
      turn = 0;
    }
    way = pts;
    const top = pageTop(stage);
    const last = document.documentElement.scrollHeight - innerHeight;
    const at = (i) => top + way[i][1] - innerHeight * AT;
    const s0 = Math.max(0, top + way[0][1] - innerHeight * 0.85);  // it's come on screen: it sets off
    const s1 = turn ? Math.max(at(turn), s0 + 220) : Math.max(at(0), 0);
    scrolls = [s0, s1, Math.max(s1 + 1, Math.min(at(way.length - 1), last))];
    gone = Math.min(gone, way.length - 1);
    years = [...document.querySelectorAll(".line--linea .mark")].map((el) => {
      const mid = wide.matches ? 0 : 0.5;  // the map's are placed by their middles
      const x = pageLeft(el) - pageLeft(stage) + el.offsetWidth * mid;
      const y = pageTop(el) - top + el.offsetHeight * mid;
      const behind = (p) => Math.abs(p[0] - x) < el.offsetWidth / 2 + 6 && Math.abs(p[1] - y) < el.offsetHeight / 2 + 6;
      return { el, from: way.findIndex(behind), to: way.findLastIndex(behind) };
    }).filter((m) => m.from >= 0);
    coast = [...document.querySelectorAll(".line--costa .mark--hot")].map((el) => ({ el, y: pageTop(el) - top }));
  }

  // The sun, gone from step a to b, has come to a date: its box gives under it, and springs back.
  function press(a, b) {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    for (const m of years) {
      if (hi < m.from || lo > m.to || (a >= m.from && a <= m.to)) continue;
      give(m.el);
    }
  }

  const give = (el) => el.animate({ scale: [1, 0.8, 1.06, 1], offset: [0, 0.35, 0.75, 1] }, { duration: 600, easing: "ease-in-out" });

  // The step the scroll asks for.
  function wanted() {
    const [s0, s1, s2] = scrolls;
    if (scrollY < s1) return turn * Math.max(0, (scrollY - s0) / (s1 - s0));
    const y0 = way[turn][1];
    const y = y0 + (way[way.length - 1][1] - y0) * Math.min(1, (scrollY - s1) / (s2 - s1));
    let a = turn;
    let b = way.length - 1;
    while (a < b) {
      const m = (a + b) >> 1;
      if (way[m][1] < y) a = m + 1;
      else b = m;
    }
    return a;
  }

  // The design's orange dates are so once it has come to them. The coast's, which it doesn't ride: once it's as far down
  // the page; on a phone, where the coast comes after its line, once they're where it keeps to on the screen.
  function light() {
    const at = reduce.matches ? wanted() : gone;
    for (const m of years) m.el.classList.toggle("is-lit", at >= m.from);
    const down = wide.matches ? way[Math.floor(at)][1] : scrollY + innerHeight * AT - pageTop(stage);
    for (const m of coast) {
      const lit = down >= m.y;
      if (m.lit !== undefined && m.lit !== lit && !reduce.matches) give(m.el);
      m.lit = lit;
      m.el.classList.toggle("is-lit", lit);
    }
  }

  function place() {
    light();
    const i = Math.floor(gone);
    const p = way[i];
    const q = way[Math.min(i + 1, way.length - 1)];
    const f = gone - i;
    rider.style.transform = `translate(${(p[0] + (q[0] - p[0]) * f).toFixed(1)}px, ${(p[1] + (q[1] - p[1]) * f).toFixed(1)}px)`;
  }

  // Toward where the scroll asks, along the line, a part of the way each frame: it follows, it doesn't jump.
  function ride() {
    if (reduce.matches || gone < 0) {
      gone = reduce.matches ? 0 : wanted();
      place();
    } else if (!riding) {
      riding = true;
      requestAnimationFrame(step);
    }
  }

  function step() {
    const to = reduce.matches ? 0 : wanted();
    const was = gone;
    gone += (to - gone) * 0.16;
    if (Math.abs(to - gone) < 0.2) gone = to;
    if (!reduce.matches) press(was, gone);
    place();
    riding = gone !== to;
    if (riding) requestAnimationFrame(step);
  }

  // -- the title, up into the top bar --------------------------------------------------------------------------
  // It rises slower than the page (RISE), growing small, until it's in the bar with the nav, and stays there. The
  // subtitle goes with it, fading, and the cue under it. With reduced motion it scrolls off with the cover, and is then in the bar.
  const RISE = 0.6;
  const root = document.documentElement;
  const hero = document.querySelector(".hero");
  const title = document.querySelector(".title");
  const legend = document.querySelector(".legend");
  const cue = document.querySelector(".cue");
  const project = document.querySelector(".hero__nav button");
  const between = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const smooth = (t) => t * t * (3 - 2 * t);
  let dock = null;  // where the title goes: how far left and up, how small, over how much scroll

  function measureDock() {
    root.style.setProperty("--legend", `${legend.offsetHeight}px`);  // the cover's height hangs on it: first
    const rem = parseFloat(getComputedStyle(root).fontSize);
    const u = innerWidth / 3265;
    const bar = Math.min(5.5 * rem, Math.max(3.5 * rem, 149 * u));
    const size = Math.min(2.6 * rem, Math.max(1.2 * rem, innerWidth * 0.022));
    const up = title.offsetTop - bar / 2;  // its top: its middle, moved up by half (translate)
    dock = {
      left: (wide.matches ? 918 * u : 1.2 * rem) - title.offsetLeft,
      up,
      k: size / parseFloat(getComputedStyle(title).fontSize),
      over: Math.min(hero.offsetHeight - bar, up / RISE),
      nav: bar / 2 - (project.offsetTop + project.offsetHeight / 2 + 0.85 * rem),  // its word, not its box, in the middle
      off: hero.offsetHeight - bar,  // the cover gone, the legend under the bar
    };
    root.style.setProperty("--bar", `${bar}px`);
  }

  function rise(y, still) {
    const gone = Math.max(0, y);
    const p = still ? Number(gone >= dock.off) : Math.min(1, gone / dock.over);
    const s = smooth(p);
    const ty = still && !p ? -gone : -dock.up * p;
    title.style.transform = `translate(${(dock.left * s).toFixed(1)}px, ${ty.toFixed(1)}px) scale(${(1 + (dock.k - 1) * s).toFixed(4)})`;
    const set = (name, v) => hero.style.setProperty(name, v);
    set("--dock", s.toFixed(4));
    set("--veil", smooth(between(0.55, 1, p)).toFixed(3));
    set("--nav-y", `${(dock.nav * s).toFixed(1)}px`);
    set("--sub-y", `${still ? 0 : (gone - dock.up * p).toFixed(1)}px`);
    const seen = still ? 1 : 1 - between(0.1, 0.5, p);
    set("--sub-o", seen.toFixed(3));
    cue.style.visibility = seen ? "" : "hidden";  // faded out, not a stop for the keyboard either
  }

  function layout() {
    measureDock();
    route();
    places = items.map((el) => ({ el, top: pageTop(el) }));
    for (const l of layers) {
      l.max = 0;
      if (!l.el.offsetParent) continue;  // not shown at this width
      l.from = Math.max(0, pageTop(l.el) - innerHeight);  // the scroll at which it comes on screen
      l.max = Math.max(0, l.el.offsetParent.offsetHeight - l.el.offsetTop - l.el.offsetHeight);  // never out of its section
    }
    measureSea();
    frame();
  }

  function frame() {
    ticking = false;
    const y = scrollY;
    const still = reduce.matches;
    const end = y + innerHeight >= document.documentElement.scrollHeight - 4;
    const reading = y + innerHeight * 0.92;  // what's above this has come in
    for (const p of places) if (still || end || p.top < reading) p.el.classList.add("is-on");
    ride();
    rise(y, still);
    for (const l of layers) {
      const py = still || !l.max ? 0 : Math.min(l.max, Math.max(0, y - l.from) * l.speed);
      l.el.style.setProperty("--py", `${py.toFixed(1)}px`);
    }
  }

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(frame);
    }
  };

  // -- the sea ----------------------------------------------------------------------------------------------------
  // Its three lines sway, the coast doesn't: two slow waves along each, larger away from the shore, each line a
  // little after the one outside it. SWAY, px, from the outermost in. Only what's near the screen is moved. They fade
  // too, in stretches that travel along them. FADE, a line each: how faint, how strong, px from one crest to the next.
  const SWAY = [6.5, 5, 3.6];
  const FADE = [[0.3, 1, 330], [0.12, 0.85, 410], [0.08, 0.75, 370]];
  const seaLines = [...document.querySelectorAll(".sea path")].reverse().map((el) => ({ el }));  // outermost first
  let sea = [];            // the lines at this width: el, pts (x, y), segs (as drawn), sway; kx, ky: px a unit
  let seaTop = 0;
  let seaOn = false;
  let seaAt = 0;

  function phoneSea() {    // img/costa.svg's tile, down the whole list
    const years = document.querySelector(".line--costa .years");
    let svg = document.querySelector(".sea--phone");
    if (!svg) {
      svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("class", "sea--phone");
      svg.setAttribute("aria-hidden", "true");
      for (const n of ["costa", "costa ln--tope", "mar-3", "mar-2", "mar-1"]) {
        const p = document.createElementNS(SVG, "path");
        p.setAttribute("class", `ln ln--${n}`);
        svg.append(p);
      }
      stage.prepend(svg);
      stage.classList.add("has-sea");
    }
    const box = getComputedStyle(years, "::before");
    const k = parseFloat(box.width) / 28;
    const height = years.offsetHeight;
    svg.style.left = `${pageLeft(years) - pageLeft(stage) + parseFloat(box.left)}px`;
    svg.style.top = `${pageTop(years) - pageTop(stage)}px`;
    svg.style.height = `${height}px`;
    seaTop = pageTop(years);
    const tile = document.createElementNS(SVG, "path");
    tile.setAttribute("d", "M4 0C4 20 8 26 7 44S1 70 3 90 9 118 8 140 2 160 2 184 8 212 8 236 3 262 4 282 4 306 4 320");
    const one = [];
    const length = tile.getTotalLength();
    for (let d = 0; d < length; d += 5) one.push(tile.getPointAtLength(d));
    const base = [];
    for (let y0 = 0; y0 * k < height; y0 += 320) {
      for (const p of one) if ((p.y + y0) * k <= height) base.push([p.x * k, (p.y + y0) * k]);
    }
    const [coast, bars, third, second, first] = svg.querySelectorAll("path");
    const line = (el, dx, sway) => ({ el, sway, kx: 1, ky: 1, y0: 0, pts: base.map(([x, y]) => [x + dx * k, y]) });
    // the coast, open at each year--tope (1902, 1903 and 1907), a bar over the date and one under it
    const track = line(coast, 17).pts;
    const gaps = [...years.querySelectorAll(".year--tope > .mark")].map((el) => {
      const y = pageTop(el) - seaTop;
      return [y - 9, y + el.offsetHeight + 9];
    });
    const ends = [];
    let from = 0;
    coast.setAttribute("d", [...gaps, [height, height]].map(([shut, open], i) => {
      const pts = track.filter((p) => p[1] >= from && p[1] <= shut);
      from = open;
      if (!pts.length) return "";
      if (i) ends.push(pts[0]);
      if (i < gaps.length) ends.push(pts[pts.length - 1]);
      return `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}`;
    }).join(""));
    bars.setAttribute("d", ends.map(([x, y]) => `M${(x - 7).toFixed(1)} ${y.toFixed(1)}h14`).join(""));
    return [line(first, 0, SWAY[0] * 0.6), line(second, 5, SWAY[1] * 0.6), line(third, 9, SWAY[2] * 0.6)];
  }

  // Its stroke, a gradient down the line, strong at its crests and faint between, that drawSea slides.
  function fadeLine(l, i) {
    const svg = l.el.ownerSVGElement;
    const id = `${wide.matches ? "sea" : "sea-phone"}-${i}`;
    const [faint, strong, every] = FADE[i];
    l.fade = svg.querySelector(`#${id}`);
    if (!l.fade) {
      l.fade = document.createElementNS(SVG, "linearGradient");
      l.fade.id = id;
      for (const [k, v] of Object.entries({ gradientUnits: "userSpaceOnUse", spreadMethod: "repeat", x1: 0, x2: 0, y1: 0 })) l.fade.setAttribute(k, v);
      for (const [at, o] of [[0, faint], [0.25, (faint + strong) / 2], [0.5, strong], [0.75, (faint + strong) / 2], [1, faint]]) {
        const stop = document.createElementNS(SVG, "stop");
        stop.setAttribute("offset", at);
        stop.setAttribute("stop-color", getComputedStyle(root).getPropertyValue("--sea").trim());
        stop.setAttribute("stop-opacity", o);
        l.fade.append(stop);
      }
      svg.append(l.fade);
      l.el.style.stroke = `url(#${id})`;
      l.el.style.opacity = 1;
    }
    l.fade.setAttribute("y2", every / l.ky);
  }

  function measureSea() {
    if (reduce.matches) return;
    if (wide.matches) {
      const box = lines.viewBox.baseVal;
      seaTop = pageTop(stage);
      sea = seaLines.map((l, i) => {
        if (!l.pts) {      // once: the design's own line, in steps
          l.pts = [];
          const length = l.el.getTotalLength();
          for (let d = 0; d < length + 10; d += 10) {  // its very end too
            const p = l.el.getPointAtLength(Math.min(d, length));
            l.pts.push([p.x, p.y]);
          }
        }
        return { ...l, sway: SWAY[i], y0: box.y, kx: stage.offsetWidth / box.width, ky: stage.offsetHeight / box.height };
      });
    } else {
      sea = phoneSea();
    }
    sea.forEach(fadeLine);
    for (const l of sea) l.segs = l.pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`);
    drawSea(seaAt, true);
  }

  function drawSea(t, whole) {
    const from = scrollY - seaTop - 300;
    const to = from + innerHeight + 600;
    const s = t / 1000;
    sea.forEach((l, i) => {
      l.fade.setAttribute("gradientTransform", `translate(0 ${(((s * 34 - i * 70) % FADE[i][2]) / l.ky).toFixed(1)})`);
      let moved = false;
      l.pts.forEach(([x, y], n) => {
        const py = (y - l.y0) * l.ky;
        if (!whole && (py < from || py > to)) return;
        const w = 0.62 * Math.sin(py / 21 - s * 1.15 + i * 0.7) + 0.38 * Math.sin(py / 53 + s * 0.8 + i * 0.5);
        l.segs[n] = `${(x + (w * l.sway) / l.kx).toFixed(1)} ${y.toFixed(1)}`;
        moved = true;
      });
      if (moved) l.el.setAttribute("d", `M${l.segs.join("L")}`);
    });
  }

  function sway(t) {
    if (!seaOn) return;
    if (t - seaAt > 30) {  // slow: 30 a second is plenty
      seaAt = t;
      drawSea(t);
    }
    requestAnimationFrame(sway);
  }

  function startSea() {
    const was = seaOn;
    seaOn = !reduce.matches;
    if (seaOn && !was) {
      measureSea();
      requestAnimationFrame(sway);
    }
  }

  // -- the dust ---------------------------------------------------------------------------------------------------
  const canvas = document.querySelector(".dust");
  const ctx = canvas.getContext("2d");
  let motes = [];
  let dustOn = false;
  let lastScroll = scrollY;

  function sizeDust() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    motes = Array.from({ length: Math.round((innerWidth * innerHeight) / 5500) }, () => ({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      d: 0.25 + Math.random() * 0.75,                       // its depth: near ones larger, faster
      r: 0.5 + Math.pow(Math.random(), 3) * 1.8,
      a: 0.2 + Math.random() * 0.45,
      ph: Math.random() * Math.PI * 2,
    }));
  }

  function dust(t) {
    if (!dustOn) return;
    const w = innerWidth;
    const h = innerHeight;
    const dy = scrollY - lastScroll;
    lastScroll = scrollY;
    const gust = 0.55 + 0.45 * Math.sin(t / 4200) + 0.25 * Math.sin(t / 1300);
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      m.x += (0.12 + 0.55 * m.d) * gust;
      m.y += 0.16 * Math.sin(t / 1800 + m.ph) * m.d - dy * 0.18 * m.d;
      if (m.x > w + 4) m.x -= w + 8;
      if (m.y > h + 4) m.y -= h + 8;
      if (m.y < -4) m.y += h + 8;
      ctx.fillStyle = `rgba(150,112,84,${m.a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * (0.7 + m.d * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(dust);
  }

  function startDust() {
    const was = dustOn;
    dustOn = !reduce.matches;
    if (dustOn && !was) {
      sizeDust();
      requestAnimationFrame(dust);
    } else if (!dustOn) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  // -- the films ----------------------------------------------------------------------------------------------------
  // On the map, each plays small and silent in its still's place while it's on screen, fetched only then; opened, whole,
  // with its controls, the map's stopped meanwhile. With less motion asked, the stills stay, and a film waits for its
  // play button.
  const small = [...document.querySelectorAll(".scan video")];
  const seen = new Set();
  let opened = null;       // the ficha open, if it has a film

  function films() {
    for (const v of small) {
      if (seen.has(v) && !opened && !reduce.matches && !document.hidden) v.play().catch(() => {});  // refused: the still stays
      else v.pause();
      if (reduce.matches) v.classList.remove("is-playing");
    }
  }

  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) seen[isIntersecting ? "add" : "delete"](target);
    films();
  });
  for (const v of small) {
    v.addEventListener("playing", () => v.classList.toggle("is-playing", !reduce.matches));
    watch.observe(v);
  }
  document.addEventListener("visibilitychange", films);
  for (const v of document.querySelectorAll(".ficha video")) {
    const ficha = v.closest(".ficha");
    ficha.addEventListener("toggle", (ev) => {
      if (ev.newState === "open") {
        opened = ficha;
        if (!reduce.matches) v.play().catch(() => {});
      } else {
        if (opened === ficha) opened = null;
        v.pause();
      }
      films();
    });
  }

  // -- the loading screen -----------------------------------------------------------------------------------------
  // What it waits for: the first screen's pictures and the map's, the fonts, its own rocks; the clippings come as
  // they're scrolled to. Its count follows them, but takes at least LOADING ms, for its rocks to be seen, and no
  // more than PATIENCE.
  const LOADING = 2600;
  const PATIENCE = 12000;

  function load() {
    const screen = document.querySelector(".carga");
    const count = screen.querySelector(".carga__n");
    const rocks = [...screen.querySelectorAll("img")];
    const others = [...document.body.children].filter((el) => el !== screen);
    const wait = [document.fonts.ready];
    let come = 0;
    let shown = 0;
    let last;
    for (const img of [...rocks, ...document.querySelectorAll(".hero__art img, .map__art img")]) {
      img.loading = "eager";
      wait.push(img.complete ? null : new Promise((ok) => {
        img.addEventListener("load", ok, { once: true });
        img.addEventListener("error", ok, { once: true });
      }));
    }
    for (const w of wait) Promise.resolve(w).then(() => { come += 1; });
    const start = performance.now();
    const ground = new Image();
    ground.src = "img/carga-fondo.webp";
    const late = new Promise((ok) => { setTimeout(ok, 3000); });
    Promise.race([Promise.allSettled([ground.decode(), rocks[0].decode()]), late]).then(() => {
      screen.classList.add("is-ready");
      requestAnimationFrame(tick);
    });
    // No scrolling under it: the wheel, a finger, the keys. Not overflow: hidden: the page would change its width with
    // its scrollbar, and everything in it move when it's back.
    const hold = (ev) => {
      if (ev.type !== "keydown" || [" ", "PageDown", "PageUp", "End", "Home", "ArrowDown", "ArrowUp"].includes(ev.key)) ev.preventDefault();
    };
    const held = ["wheel", "touchmove", "keydown"];
    held.forEach((type) => addEventListener(type, hold, { passive: false }));
    others.forEach((el) => { el.inert = true; });

    function tick(now) {
      const real = now - start > PATIENCE ? 1 : come / wait.length;
      shown = Math.max(shown, Math.min(real, shown + Math.min(100, now - (last ?? now)) / LOADING));
      last = now;
      const n = Math.floor(shown * 100 + 1e-6);
      screen.style.setProperty("--p", shown.toFixed(4));
      screen.setAttribute("aria-valuenow", n);
      count.textContent = `${n}%`;
      const at = Math.min(rocks.length - 1, Math.floor(shown * rocks.length));
      if (rocks[at].naturalWidth && !rocks[at].classList.contains("is-on")) {
        rocks.forEach((r, i) => r.classList.toggle("is-on", i === at));
        if (!reduce.matches) rocks[at].animate({ scale: [0.9, 1.03, 1] }, { duration: 260, easing: "ease-out" });
      }
      if (shown < 1) {
        requestAnimationFrame(tick);
        return;
      }
      setTimeout(() => {   // 100%, a moment
        others.forEach((el) => { el.inert = false; });
        held.forEach((type) => removeEventListener(type, hold));
        screen.classList.add("is-done");
        setTimeout(() => screen.remove(), 1050);
      }, 260);
    }
  }

  let resizeTimer;
  addEventListener("scroll", onScroll, { passive: true });
  const resized = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      layout();
      if (dustOn) sizeDust();
    }, 120);
  };
  addEventListener("resize", resized);
  new ResizeObserver(resized).observe(stage);  // and when the map alone changes its size: a scrollbar, a late picture
  reduce.addEventListener("change", () => {
    startDust();
    startSea();
    films();
    frame();
  });
  stage.classList.add("is-ridden");
  root.classList.add("is-docking");
  load();
  layout();
  startDust();
  startSea();
  document.fonts.ready.then(layout);
  addEventListener("load", layout);
})();
