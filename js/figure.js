/* Figure renderer: draws a clean flat-style person from a pose, plus simple gym props.
   Side view faces right. Angles are screen degrees: 0 = right, 90 = down, -90 = up. */
(function () {
  const WK = (window.WK = window.WK || {});
  const L = { torso: 50, neck: 7, head: 10.5, ua: 28, fa: 26, th: 41, sh: 40, foot: 14, heel: 4 };
  const FLOOR = 186;
  const C = {
    skin: '#f0bf98', skinF: '#d49f78',
    shirt: '#4f7cff', shirtF: '#3559c9',
    shorts: '#2a3350', shortsF: '#1b2238',
    shoe: '#1f2430', shoeF: '#3b4150',
    hair: '#3a2a20', eye: '#2b1d16',
    db: '#6a7280', plate: '#2f3540',
    prop: '#c8cdd7', propD: '#8f97a5', propL: '#e3e6ec',
    floor: '#d5d9e2', accent: '#ff7a45'
  };
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;
  const P = (p, a, l) => [p[0] + l * Math.cos(rad(a)), p[1] + l * Math.sin(rad(a))];
  const ang = (a, b) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
  const f1 = (n) => Math.round(n * 10) / 10;

  // two-bone IK: returns [a1, a2] absolute angles
  function ik(root, target, l1, l2, bend) {
    let dx = target[0] - root[0], dy = target[1] - root[1];
    let d = Math.hypot(dx, dy);
    const base = deg(Math.atan2(dy, dx));
    const maxD = l1 + l2 - 0.01, minD = Math.abs(l1 - l2) + 0.01;
    if (d >= maxD) return [base, base];
    d = Math.max(d, minD);
    const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
    const a1 = base - (bend || 1) * deg(Math.acos(Math.max(-1, Math.min(1, c))));
    const j = P(root, a1, l1);
    return [a1, ang(j, target)];
  }

  // Resolve a side-view pose spec into angles
  function resolve(p) {
    if (p.view === 'front') return Object.assign({}, p);
    const r = { x: p.hip[0], y: p.hip[1], t: p.t == null ? -90 : p.t, h: p.h || 0 };
    const hip = [r.x, r.y];
    const sh = P(hip, r.t, L.torso);
    const lim = { aN: [L.ua, L.fa, sh, [90, 90]], aF: [L.ua, L.fa, sh, [90, 90]], lN: [L.th, L.sh, hip, [90, 90]], lF: [L.th, L.sh, hip, [90, 90]] };
    for (const k in lim) {
      const [l1, l2, root, def] = lim[k];
      let s = p[k] || (k === 'aF' && p.aN) || (k === 'lF' && p.lN) || def;
      if (Array.isArray(s)) { r[k] = s.slice(); continue; }
      let to = s.to;
      if (s.rel === 'sh') to = [sh[0] + to[0], sh[1] + to[1]];
      else if (s.rel === 'hip') to = [hip[0] + to[0], hip[1] + to[1]];
      r[k] = ik(root, to, l1, l2, s.bend);
    }
    r.fN = p.fN == null ? 0 : p.fN;
    r.fF = p.fF == null ? r.fN : p.fF;
    return r;
  }

  function joints(r) {
    const hip = [r.x, r.y];
    const sh = P(hip, r.t, L.torso);
    const neck = P(sh, r.t + r.h, L.neck);
    const head = P(sh, r.t + r.h, L.neck + L.head);
    const j = { hip, sh, neck, head };
    for (const s of ['N', 'F']) {
      const a = r['a' + s], l = r['l' + s];
      j['elbow' + s] = P(sh, a[0], L.ua);
      j['hand' + s] = P(j['elbow' + s], a[1], L.fa);
      j['knee' + s] = P(hip, l[0], L.th);
      j['ankle' + s] = P(j['knee' + s], l[1], L.sh);
      const fa = r['f' + s];
      j['toe' + s] = P(j['ankle' + s], fa, L.foot);
      j['heel' + s] = P(j['ankle' + s], fa + 180, L.heel);
    }
    return j;
  }

  const line = (a, b, w, c, cap) =>
    `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="${cap || 'round'}"/>`;
  const circ = (p, r, c) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" fill="${c}"/>`;
  const lerpP = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  function dumbbell(center, dir) {
    // dir: angle of the handle
    const a = P(center, dir, -7), b = P(center, dir, 7);
    const p1a = P(center, dir, -10.5), p1b = P(center, dir, -5.5);
    const p2a = P(center, dir, 5.5), p2b = P(center, dir, 10.5);
    return line(a, b, 3.2, C.db) + line(p1a, p1b, 11, C.plate, 'butt') + line(p2a, p2b, 11, C.plate, 'butt');
  }

  function drawArm(j, r, s, holds) {
    const far = s === 'F';
    const skin = far ? C.skinF : C.skin, shirt = far ? C.shirtF : C.shirt;
    const sh = j.sh, el = j['elbow' + s], hd = j['hand' + s];
    let out = line(sh, el, 10.5, skin) + line(sh, lerpP(sh, el, 0.5), 12, shirt) + line(el, hd, 9, skin);
    if (holds && holds.indexOf('db' + s) >= 0) out += dumbbell(P(hd, r['a' + s][1], 2), r['a' + s][1] + 90);
    out += circ(P(hd, r['a' + s][1], 1.5), 5, skin);
    return out;
  }
  function drawLeg(j, r, s) {
    const far = s === 'F';
    const skin = far ? C.skinF : C.skin, shorts = far ? C.shortsF : C.shorts, shoe = far ? C.shoeF : C.shoe;
    const hip = j.hip, kn = j['knee' + s], an = j['ankle' + s];
    return line(hip, kn, 15, skin) + line(hip, lerpP(hip, kn, 0.55), 16.5, shorts) + line(kn, an, 12, skin) +
      line(j['heel' + s], j['toe' + s], 8, shoe) + circ(an, 5.5, shoe);
  }
  // Head drawn facing right in its own coordinates, then rotated with the body
  const HEAD_SIDE = (() => {
    const R = L.head, O = R + 1;
    const F = P([0, 0], -62, O), N = P([0, 0], 146, O);
    return `<circle cx="${f1(R - 0.4)}" cy="1.9" r="1.55" fill="${C.skin}"/>` +
      `<circle r="${R}" fill="${C.skin}"/>` +
      `<path d="M${f1(F[0])} ${f1(F[1])} A${O} ${O} 0 0 0 ${f1(N[0])} ${f1(N[1])} Q-5.2 4.6 -3.6 1.4 Q-1.6 -2.6 1.4 -4.2 Q4.2 -5.6 ${f1(F[0])} ${f1(F[1])} Z" fill="${C.hair}"/>` +
      `<ellipse cx="-1.4" cy="1.3" rx="2.1" ry="2.6" fill="${C.skinF}"/>` +
      `<line x1="4.4" y1="-3.4" x2="7.6" y2="-3.1" stroke="${C.hair}" stroke-width="1.1" stroke-linecap="round"/>` +
      `<circle cx="6.1" cy="-0.9" r="1.15" fill="${C.eye}"/>`;
  })();
  const HEAD_FRONT = (() => {
    const R = L.head, O = R + 0.9;
    return `<circle cx="${-R}" cy="1.6" r="2.3" fill="${C.skinF}"/><circle cx="${R}" cy="1.6" r="2.3" fill="${C.skinF}"/>` +
      `<circle r="${R}" fill="${C.skin}"/>` +
      `<path d="M${-O} 0.5 A${O} ${O} 0 0 1 ${O} 0.5 Q${R - 0.6} -4.8 5.2 -6 Q1.5 -4.2 -1.5 -5.6 Q-5.2 -6.4 ${-R + 0.6} -4.4 Q${-O + 0.2} -2.5 ${-O} 0.5 Z" fill="${C.hair}"/>` +
      `<line x1="-5.6" y1="-2.6" x2="-2.2" y2="-2.9" stroke="${C.hair}" stroke-width="1.1" stroke-linecap="round"/><line x1="2.2" y1="-2.9" x2="5.6" y2="-2.6" stroke="${C.hair}" stroke-width="1.1" stroke-linecap="round"/>` +
      `<circle cx="-3.7" cy="0.4" r="1.15" fill="${C.eye}"/><circle cx="3.7" cy="0.4" r="1.15" fill="${C.eye}"/>` +
      `<path d="M-2.2 4.6 Q0 5.9 2.2 4.6" fill="none" stroke="#b5735a" stroke-width="0.9" stroke-linecap="round"/>`;
  })();
  function drawHead(j, r) {
    const td = r.t + r.h; // direction neck->head
    const c = j.head;
    return line(j.sh, j.neck, 9, C.skin) + `<g transform="translate(${f1(c[0])} ${f1(c[1])}) rotate(${f1(td + 90)})">${HEAD_SIDE}</g>`;
  }
  function quad(a, b, wa, wb, c) {
    const d = ang(a, b), n = d + 90;
    const p1 = P(a, n, wa), p2 = P(b, n, wb), p3 = P(b, n, -wb), p4 = P(a, n, -wa);
    return `<path d="M${f1(p1[0])} ${f1(p1[1])} L${f1(p2[0])} ${f1(p2[1])} L${f1(p3[0])} ${f1(p3[1])} L${f1(p4[0])} ${f1(p4[1])} Z" fill="${c}" stroke="${c}" stroke-width="7" stroke-linejoin="round"/>`;
  }
  function drawTorso(j) {
    const top = lerpP(j.hip, j.sh, 1.02), waist = lerpP(j.hip, j.sh, 0.26);
    return quad(lerpP(j.hip, j.sh, 0.1), top, 8.5, 9.5, C.shirt) + circ(j.hip, 11.5, C.shorts) + quad(lerpP(j.hip, j.sh, -0.02), waist, 9, 9, C.shorts);
  }

  function drawSide(r, ex) {
    const j = joints(r);
    const holds = ex.hold || [];
    let s = drawArm(j, r, 'F', holds) + drawLeg(j, r, 'F') + drawTorso(j) + drawLeg(j, r, 'N') + drawHead(j, r);
    if (holds.indexOf('goblet') >= 0) {
      const m = lerpP(j.handN, j.handF, 0.5);
      s += dumbbell(P(m, r.t + 90, 3), r.t);
    }
    if (holds.indexOf('dbBoth') >= 0) {
      const m = lerpP(j.handN, j.handF, 0.5);
      s += dumbbell(P(m, r.aN[1], 4), r.aN[1] + 90);
    }
    s += drawArm(j, r, 'N', holds);
    return s;
  }

  // Front view: spec {view:'front', hip:[x,y], a:[ua,fa], l:[th,sh]} for viewer-left limbs; mirrored on the right
  function drawFront(p, ex) {
    const hip = p.hip, cx = hip[0];
    const shY = hip[1] - L.torso;
    const holds = ex.hold || [];
    const mir = (a) => 180 - a;
    let s = '';
    const leg = (side) => {
      const sign = side === 'L' ? -1 : 1;
      const root = [cx + sign * 8, hip[1]];
      const a0 = side === 'L' ? p.l[0] : mir(p.l[0]), a1 = side === 'L' ? p.l[1] : mir(p.l[1]);
      const kn = P(root, a0, L.th), an = P(kn, a1, L.sh);
      const toe = [an[0] + sign * 4, an[1] + 4];
      return line(root, kn, 15, C.skin) + line(root, lerpP(root, kn, 0.55), 16.5, C.shorts) + line(kn, an, 12, C.skin) +
        line([an[0] - sign * 2, an[1] + 3], toe, 9, C.shoe);
    };
    const arm = (side) => {
      const sign = side === 'L' ? -1 : 1;
      const root = [cx + sign * 15, shY + 5];
      const a0 = side === 'L' ? p.a[0] : mir(p.a[0]), a1 = side === 'L' ? p.a[1] : mir(p.a[1]);
      const el = P(root, a0, L.ua), hd = P(el, a1, L.fa);
      let o = line(root, el, 10.5, C.skin) + line(root, lerpP(root, el, 0.5), 12, C.shirt) + line(el, hd, 9, C.skin);
      if (holds.indexOf('dbN') >= 0) o += dumbbell(P(hd, a1, 2), a1 + 90);
      return o + circ(P(hd, a1, 1.5), 5, C.skin);
    };
    s += leg('L') + leg('R');
    // torso
    s += `<path d="M${cx - 17} ${shY + 2} Q${cx} ${shY - 3} ${cx + 17} ${shY + 2} L${cx + 13} ${hip[1] - 8} L${cx - 13} ${hip[1] - 8} Z" fill="${C.shirt}" stroke="${C.shirt}" stroke-width="5" stroke-linejoin="round"/>`;
    s += `<path d="M${cx - 14} ${hip[1] - 11} L${cx + 14} ${hip[1] - 11} L${cx + 16} ${hip[1] + 4} L${cx - 16} ${hip[1] + 4} Z" fill="${C.shorts}" stroke="${C.shorts}" stroke-width="4" stroke-linejoin="round"/>`;
    // head
    const hc = [cx, shY - L.neck - L.head + 1];
    s += line([cx, shY], [cx, hc[1]], 9, C.skin) + `<g transform="translate(${f1(hc[0])} ${f1(hc[1])})">${HEAD_FRONT}</g>`;
    s += arm('L') + arm('R');
    return s;
  }

  // ---------- props ----------
  const rect = (x, y, w, h, c, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx == null ? 2 : rx}" fill="${c}"/>`;
  const PROPS = {
    bench: (o) => { // o: {x1,x2,y}
      const y = o.y || 146, x1 = o.x1, x2 = o.x2;
      return rect(x1, y, x2 - x1, 8, C.propD, 3) + rect(x1 + 6, y + 8, 6, FLOOR - y - 8, C.prop, 1) + rect(x2 - 12, y + 8, 6, FLOOR - y - 8, C.prop, 1);
    },
    chair: (o) => {
      const x = o.x, y = o.y || 140;
      return rect(x, y, 40, 7, C.propD, 2) + rect(x + 34, y - 52, 6, 52, C.propD, 2) + rect(x + 2, y + 7, 5, FLOOR - y - 7, C.prop, 1) + rect(x + 33, y + 7, 5, FLOOR - y - 7, C.prop, 1);
    },
    wall: (o) => rect(o.x - 10, 20, 10, FLOOR - 20, C.propL, 0) + line([o.x, 20], [o.x, FLOOR], 2, C.prop),
    mat: (o) => rect(o.x1, FLOOR - 3, o.x2 - o.x1, 4, '#9fd8c9', 2),
    rower: () => rect(20, 170, 175, 6, C.propD, 3) + `<circle cx="195" cy="155" r="17" fill="${C.prop}" stroke="${C.propD}" stroke-width="4"/>` +
      rect(150, 150, 14, 22, C.propD, 3) + rect(25, 176, 6, 10, C.prop, 1) + rect(185, 172, 8, 14, C.prop, 1),
    rowSeat: (o) => rect(o.x - 13, 158, 26, 7, C.plate, 3),
    bike: () => line([100, 128], [100, 150], 6, C.propD) + rect(84, 122, 32, 7, C.plate, 3) + line([100, 150], [160, 112], 7, C.propD) +
      line([160, 112], [160, 92], 5, C.propD) + line([150, 92], [172, 92], 6, C.plate) + `<circle cx="128" cy="156" r="15" fill="none" stroke="${C.propD}" stroke-width="5"/>` +
      line([100, 150], [128, 156], 6, C.propD) + rect(70, 178, 110, 8, C.prop, 3) + line([160, 112], [168, 178], 7, C.propD) + line([96, 150], [86, 178], 7, C.propD),
    treadmill: () => `<path d="M20 172 L190 172 L196 184 L16 184 Z" fill="${C.propD}"/>` + rect(22, 168, 168, 5, C.plate, 2) +
      line([180, 170], [196, 80], 6, C.prop) + rect(186, 72, 26, 10, C.propD, 3),
    pedal: () => ''
  };

  function propsSvg(ex, which) {
    let s = '';
    (ex.props || []).forEach((p) => { if ((p.layer || 'back') === which && PROPS[p.type]) s += PROPS[p.type](p); });
    return s;
  }

  function frameSvg(spec, ex) {
    const r = spec.view === 'front' ? spec : resolve(spec);
    return drawPose(r, ex);
  }
  function drawPose(r, ex) {
    let s = `<line x1="4" y1="${FLOOR + 1.5}" x2="216" y2="${FLOOR + 1.5}" stroke="${C.floor}" stroke-width="3" stroke-linecap="round"/>`;
    s += propsSvg(ex, 'back');
    if (ex.seat && r.view !== 'front') s += rect(f1(r.x - 15), f1(r.y + 9), 30, 7, C.plate, 3) + rect(f1(r.x - 6), f1(r.y + 16), 12, 6, C.propD, 1);
    s += r.view === 'front' ? drawFront(r, ex) : drawSide(r, ex);
    s += propsSvg(ex, 'front');
    return s;
  }
  const wrap = (inner, cls) => `<svg class="${cls || 'fig'}" viewBox="0 -16 220 212" xmlns="http://www.w3.org/2000/svg" role="img">${inner}</svg>`;

  // ---------- tweening ----------
  function angLerp(a, b, t) {
    let d = ((b - a + 540) % 360) - 180;
    return a + d * t;
  }
  function tween(ra, rb, t, anchor) {
    if (ra.view === 'front') {
      return { view: 'front', hip: lerpP(ra.hip, rb.hip, t), a: [angLerp(ra.a[0], rb.a[0], t), angLerp(ra.a[1], rb.a[1], t)], l: [angLerp(ra.l[0], rb.l[0], t), angLerp(ra.l[1], rb.l[1], t)] };
    }
    const o = { x: 0, y: 0, t: angLerp(ra.t, rb.t, t), h: angLerp(ra.h, rb.h, t), fN: angLerp(ra.fN, rb.fN, t), fF: angLerp(ra.fF, rb.fF, t) };
    for (const k of ['aN', 'aF', 'lN', 'lF']) o[k] = [angLerp(ra[k][0], rb[k][0], t), angLerp(ra[k][1], rb[k][1], t)];
    const key = anchor || 'hip';
    const pa = joints(ra)[key], pb = joints(rb)[key];
    const want = lerpP(pa, pb, t);
    const have = joints(o)[key];
    o.x = want[0] - have[0];
    o.y = want[1] - have[1];
    return o;
  }
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // Animate an exercise in an <svg> element; returns stop function
  function animate(svgEl, ex) {
    const frames = ex.frames.map((f) => (f.view === 'front' ? f : resolve(f)));
    if (frames.length < 2) { svgEl.innerHTML = drawPose(frames[0], ex); return () => {}; }
    const seq = frames.map((_, i) => i);
    for (let i = frames.length - 2; i > 0; i--) seq.push(i); // ping-pong
    const hold = 450, move = ex.tempo || 900;
    const seg = hold + move;
    const total = seq.length * seg;
    let raf, start = null, stopped = false;
    const step = (ts) => {
      if (stopped) return;
      if (start == null) start = ts;
      const e = (ts - start) % total;
      const i = Math.floor(e / seg), within = e - i * seg;
      const a = frames[seq[i]], b = frames[seq[(i + 1) % seq.length]];
      const t = within < hold ? 0 : ease((within - hold) / move);
      svgEl.innerHTML = drawPose(t === 0 ? a : tween(a, b, t, ex.anchor), ex);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }

  WK.fig = { resolve, joints, frameSvg, wrap, animate, tween, drawPose, FLOOR, L, C };
})();
