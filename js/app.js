/* Workout app: UI, timer, logging, local storage and Google Sheet sync. */
(function () {
  const WK = window.WK;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const EX = WK.EX;

  // ---------- storage ----------
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('wk.' + k)); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('wk.' + k, JSON.stringify(v)); } catch (e) { toast('Could not save on this phone: storage is full'); } }
  };
  const DEFAULTS = { where: 'gym', minutes: 30, cardio: 'rower', sound: true, vibrate: true, wake: true, syncUrl: '', syncKey: '' };
  const settings = Object.assign({}, DEFAULTS, store.get('settings', {}));
  const saveSettings = () => store.set('settings', settings);
  let sessions = store.get('sessions', []);
  const saveSessions = () => store.set('sessions', sessions);

  // ---------- state ----------
  const st = { view: 'home', tab: 'home', tpl: null, swaps: {}, exId: null, sessionId: null, libFilter: 'all', from: null };
  let run = null; // live workout
  let stopAnim = null;
  let installEvt = null;

  // ---------- helpers ----------
  const thumbCache = {};
  function thumb(id, frame) {
    const k = id + ':' + (frame || 0);
    if (!thumbCache[k]) { const e = EX[id]; thumbCache[k] = WK.fig.wrap(WK.fig.frameSvg(e.frames[frame || 0] || e.frames[0], e), 'fig thumb'); }
    return thumbCache[k];
  }
  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms || 2600);
  }
  const tplById = (id) => WK.TEMPLATES.find((t) => t.id === id);
  const dateStr = (iso) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const timeStr = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  // History lookups for an exercise
  function lastSets(exId, excludeId) {
    for (let i = sessions.length - 1; i >= 0; i--) {
      const s = sessions[i];
      if (s.id === excludeId) continue;
      const sets = s.sets.filter((x) => x.exId === exId && (x.reps || x.weight));
      if (sets.length) return { session: s, sets };
    }
    return null;
  }
  const one = (x) => (x.weight ? x.weight + ' kg × ' : '') + (x.reps === '' || x.reps == null ? '–' : x.reps);
  // "R1: 14 kg × 12, 16 kg × 8 · R2: …"; sets from one round sit together
  function fmtSets(list, sep) {
    const rounds = []; const by = {};
    list.forEach((x) => { const r = x.round == null ? '' : x.round; if (!by[r]) { by[r] = []; rounds.push(r); } by[r].push(x); });
    // identical sets in a row read as "3 sets of 10"
    const join = (xs) => {
      const out = [];
      xs.forEach((x) => { const t = one(x); const l = out[out.length - 1]; if (l && l.t === t) l.n++; else out.push({ t, n: 1 }); });
      return out.map((o) => (o.n > 1 ? o.n + ' sets of ' + o.t : o.t)).join(', ');
    };
    if (rounds.length === 1 && rounds[0] === '') return join(by['']);
    return rounds.map((r) => (r === '' ? '' : 'R' + r + ': ') + join(by[r])).join(sep || ' · ');
  }
  function lastSummary(exId) {
    const l = lastSets(exId);
    if (!l) return '';
    return 'Last time: ' + fmtSets(l.sets);
  }
  function hint(exId) {
    const e = EX[exId]; const l = lastSets(exId);
    if (!e || !l || !e.weight) return '';
    const w = l.sets.map((x) => +x.weight || 0), r = l.sets.map((x) => +x.reps || 0).filter(Boolean);
    if (!r.length) return '';
    const maxW = Math.max.apply(null, w), avgR = r.reduce((a, b) => a + b, 0) / r.length;
    if (maxW && avgR >= 14) return 'You averaged ' + Math.round(avgR) + ' reps last time. Try ' + (maxW + 2) + ' kg.';
    if (maxW && avgR <= 7) return 'Reps were low last time. ' + Math.max(1, maxW - 2) + ' kg may suit 45 seconds better.';
    return '';
  }

  // ---------- sound, vibration, wake lock ----------
  let actx = null;
  function initAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) {} }
  function beep(freq, dur, vol) {
    if (!settings.sound || !actx) return;
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = freq || 880; o.type = 'sine';
    g.gain.setValueAtTime(vol || 0.25, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + (dur || 0.15));
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + (dur || 0.15) + 0.02);
  }
  const buzz = (p) => { if (settings.vibrate && navigator.vibrate) navigator.vibrate(p); };
  let wakeLock = null;
  async function keepAwake(on) {
    try {
      if (on && settings.wake && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => (wakeLock = null)); }
      if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && run && run.running) keepAwake(true); });

  // ---------- rendering ----------
  function render() {
    if (stopAnim) { stopAnim(); stopAnim = null; }
    const v = st.view;
    document.body.dataset.view = v;
    const main = $('#view');
    main.innerHTML = VIEWS[v]();
    main.scrollTop = 0; window.scrollTo(0, 0);
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === st.tab));
    if (AFTER[v]) AFTER[v]();
  }
  function go(view, extra) { Object.assign(st, extra || {}); st.view = view; render(); }

  const VIEWS = {};
  const AFTER = {};

  VIEWS.home = function () {
    const where = settings.where, m = settings.minutes;
    const list = WK.TEMPLATES.filter((t) => where === 'all' || t.equip === where);
    const resume = store.get('inprogress', null);
    let h = '<header class="hero"><h1>Workouts</h1><p class="sub">Pick where you are and how long you have.</p></header>';
    if (resume && !run) h += `<button class="banner" data-act="resume">Resume ${esc(resume.name)} <span>${fmt(WK.totalSecs(resume.steps.slice(resume.idx)))} left</span></button>`;
    if (installEvt) h += '<button class="banner install" data-act="install">Install the app on this phone</button>';
    h += '<div class="seg">' + [['gym', 'Gym'], ['none', 'No equipment'], ['all', 'All']].map(([k, l]) => `<button data-act="where" data-v="${k}" class="${where === k ? 'on' : ''}">${l}</button>`).join('') + '</div>';
    h += '<div class="chips">' + WK.DURATIONS.map((d) => `<button data-act="minutes" data-v="${d}" class="${m === d ? 'on' : ''}">${d} min</button>`).join('') + '</div>';
    h += '<div class="cards">' + list.map((t) => {
      const ids = t.main.slice(0, m <= 10 || m === 20 ? 4 : 5);
      return `<button class="card" data-act="open" data-id="${t.id}">
        <div class="card-top"><span class="tag ${t.equip}">${t.equip === 'gym' ? 'Gym' : 'No equipment'}</span><span class="tag">${t.focus}</span><span class="mins">${m} min</span></div>
        <h2>${esc(t.name)}</h2><p>${esc(t.desc)}</p>
        <div class="strip">${ids.map((id) => `<div class="mini">${thumb(id, EX[id].frames.length > 1 ? 1 : 0)}</div>`).join('')}</div>
      </button>`;
    }).join('') + '</div>';
    return h;
  };

  VIEWS.preview = function () {
    const t = st.tpl, m = settings.minutes;
    const steps = WK.build(t, m, { cardio: settings.cardio, swaps: st.swaps });
    const phases = [];
    steps.forEach((s, i) => {
      if (s.kind === 'rest' && s.phase !== 'Finisher') return;
      let p = phases[phases.length - 1];
      if (!p || p.name !== s.phase) { p = { name: s.phase, items: [], secs: 0 }; phases.push(p); }
      p.secs += s.secs;
      if (s.phase === 'Circuit' && s.round > 1) return;
      if (s.phase === 'Finisher' && (s.round > 1 || s.kind === 'rest')) { if (s.round === 1 && s.kind !== 'rest') p.items.push(s); return; }
      p.items.push(s);
    });
    const circ = steps.find((s) => s.phase === 'Circuit');
    let h = `<div class="bar"><button class="icon" data-act="back" aria-label="Back">‹</button><span>${t.equip === 'gym' ? 'Gym' : 'No equipment'} · ${t.focus}</span></div>`;
    h += `<h1 class="ptitle">${esc(t.name)}</h1><p class="sub">${esc(t.desc)}</p>`;
    h += '<div class="chips">' + WK.DURATIONS.map((d) => `<button data-act="minutes" data-v="${d}" class="${m === d ? 'on' : ''}">${d} min</button>`).join('') + '</div>';
    if (t.equip === 'gym') {
      h += '<div class="field"><label>Cardio machine</label><div class="seg small">' + [['rower', 'Rower'], ['bike', 'Bike'], ['treadmill', 'Treadmill']].map(([k, l]) => `<button data-act="cardio" data-v="${k}" class="${settings.cardio === k ? 'on' : ''}">${l}</button>`).join('') + '</div></div>';
    }
    phases.forEach((p) => {
      let sub = fmt(p.secs).replace(/:00$/, ' min');
      if (p.name === 'Circuit') sub = `${circ.rounds} rounds · ${WK.WORK} s on, ${WK.REST} s rest`;
      if (p.name === 'Finisher') sub = `${p.secs / 60} × 30 s hard, 30 s easy`;
      h += `<section class="phase"><h3>${p.name}<span>${sub}</span></h3>`;
      p.items.forEach((s) => {
        const e = EX[s.exId];
        const orig = Object.keys(st.swaps).find((k) => st.swaps[k] === s.exId) || s.exId;
        const canSwap = p.name === 'Circuit' && WK.ALTS[orig];
        const last = p.name === 'Circuit' ? lastSummary(s.exId) : '';
        h += `<div class="row"><button class="row-main" data-act="ex" data-id="${s.exId}">${thumb(s.exId, e.frames.length > 1 ? 1 : 0)}
          <div><b>${esc(e.name)}</b><small>${p.name === 'Circuit' ? esc(e.muscles) : (p.name === 'Finisher' ? 'Intervals' : fmt(s.secs))}${e.perSide ? ' · each side' : ''}</small>${last ? `<small class="last">${esc(last)}</small>` : ''}</div></button>
          ${canSwap ? `<button class="ghost" data-act="swap" data-id="${orig}">Swap</button>` : ''}</div>`;
      });
      h += '</section>';
    });
    h += `<div class="sticky"><button class="primary big" data-act="start">Start · ${fmt(WK.totalSecs(steps))}</button></div>`;
    return h;
  };

  VIEWS.swap = function () {
    const orig = st.swapFor;
    const opts = [orig].concat(WK.ALTS[orig] || []).filter((id) => {
      const e = EX[id]; return st.tpl.equip === 'gym' || e.equip === 'none';
    });
    const cur = st.swaps[orig] || orig;
    let h = `<div class="bar"><button class="icon" data-act="back-preview" aria-label="Back">‹</button><span>Swap exercise</span></div><div class="list">`;
    opts.forEach((id) => {
      const e = EX[id];
      h += `<button class="row-main pick ${id === cur ? 'on' : ''}" data-act="pick-swap" data-id="${id}">${thumb(id, e.frames.length > 1 ? 1 : 0)}<div><b>${esc(e.name)}</b><small>${esc(e.muscles)}${e.equip === 'bench' ? ' · needs a bench' : ''}</small></div></button>`;
    });
    return h + '</div>';
  };

  // Exercise detail
  VIEWS.exercise = function () {
    const e = EX[st.exId];
    const labels = e.frames.length === 1 ? ['Hold this position'] : e.frames.length === 2 ? ['Start', 'Finish'] : e.frames.map((_, i) => 'Step ' + (i + 1));
    let h = `<div class="bar"><button class="icon" data-act="back" aria-label="Back">‹</button><span>${esc(e.muscles)}</span></div>`;
    h += `<h1 class="ptitle">${esc(e.name)}</h1>`;
    h += `<div class="stage">${WK.fig.wrap('', 'fig anim')}</div>`;
    if (e.frames.length > 1) h += '<div class="frames">' + e.frames.map((f, i) => `<figure><div class="fbox">${thumb(e.id, i)}</div><figcaption><b>${i + 1}</b> ${labels[i]}</figcaption></figure>`).join('') + '</div>';
    h += '<ol class="cues">' + e.cues.map((c) => `<li>${esc(c)}</li>`).join('') + '</ol>';
    if (e.perSide) h += '<p class="note">Work both sides equally.</p>';
    const hist = [];
    for (let i = sessions.length - 1; i >= 0 && hist.length < 6; i--) {
      const sets = sessions[i].sets.filter((x) => x.exId === e.id && (x.reps || x.weight));
      const n = sessions[i].exNotes && sessions[i].exNotes[e.id];
      if (sets.length || n) hist.push({ s: sessions[i], sets, n });
    }
    if (hist.length) {
      h += '<h3 class="sect">Your history</h3><div class="hist">' + hist.map((x) => `<div><b>${dateStr(x.s.startedAt)}</b> ${esc(fmtSets(x.sets))}${x.n ? `<small>${esc(x.n)}</small>` : ''}</div>`).join('') + '</div>';
    }
    return h;
  };
  AFTER.exercise = function () { stopAnim = WK.fig.animate($('.stage svg'), EX[st.exId]); };

  // Library
  VIEWS.library = function () {
    const f = st.libFilter;
    const groups = [['all', 'All'], ['db', 'Dumbbell'], ['none', 'Bodyweight'], ['cardio', 'Cardio'], ['stretch', 'Stretches']];
    const match = (e) => f === 'all' || (f === 'db' && (e.equip === 'db' || e.equip === 'bench')) || (f === 'none' && e.equip === 'none' && e.kind !== 'stretch' && e.kind !== 'cardio') || (f === 'cardio' && e.kind === 'cardio') || (f === 'stretch' && e.kind === 'stretch');
    let h = '<header class="hero"><h1>Exercises</h1><p class="sub">Tap any exercise to see it move.</p></header>';
    h += '<div class="chips scroll">' + groups.map(([k, l]) => `<button data-act="lib" data-v="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('') + '</div>';
    h += '<div class="grid">' + WK.EX_LIST.filter(match).map((e) => `<button class="tile" data-act="ex" data-id="${e.id}">${thumb(e.id, e.frames.length > 1 ? 1 : 0)}<span>${esc(e.name)}</span></button>`).join('') + '</div>';
    return h;
  };

  // History
  VIEWS.history = function () {
    const pend = sessions.filter((s) => !s.synced).length;
    let h = '<header class="hero"><h1>History</h1></header>';
    if (sessions.length) {
      if (settings.syncUrl) {
        const syncLine = pend ? pend + ' workout' + (pend > 1 ? 's' : '') + ' waiting to sync.' : 'Everything is synced to your Google Sheet.';
        h += `<div class="syncbox"><span>${syncLine}</span>${pend ? '<button class="ghost" data-act="sync">Sync now</button>' : ''}</div>`;
      } else {
        const uns = sessions.filter((s) => !s.shared && !s.synced).length;
        h += `<div class="syncbox"><span>${uns ? uns + ' workout' + (uns > 1 ? 's' : '') + ' not sent to Claude yet.' : 'All workouts sent to Claude.'}</span>${uns ? '<button class="ghost" data-act="share-all">Share</button>' : ''}</div>`;
      }
    }
    if (!sessions.length) return h + '<p class="empty">No workouts yet. Your finished sessions appear here.</p>';
    h += '<div class="list">' + sessions.slice().reverse().map((s) => `<button class="hrow" data-act="session" data-id="${s.id}">
      <div><b>${esc(s.name)}</b><small>${dateStr(s.startedAt)} · ${timeStr(s.startedAt)} · ${s.minutes} min${s.rpe ? ' · effort ' + s.rpe + '/10' : ''}</small></div>
      <span class="badge ${s.synced || s.shared ? 'ok' : ''}">${s.synced ? 'Synced' : s.shared ? 'Shared' : 'Not sent'}</span></button>`).join('') + '</div>';
    return h;
  };

  VIEWS.session = function () {
    const s = sessions.find((x) => x.id === st.sessionId);
    if (!s) return '<p class="empty">Not found</p>';
    let h = `<div class="bar"><button class="icon" data-act="tab" data-tab="history" aria-label="Back">‹</button><span>${dateStr(s.startedAt)}</span></div>`;
    h += `<h1 class="ptitle">${esc(s.name)}</h1><p class="sub">${s.minutes} min plan · ${Math.round((s.activeSecs || 0) / 60)} min done${s.rpe ? ' · effort ' + s.rpe + '/10' : ''}</p>`;
    if (s.note) h += `<p class="note">${esc(s.note)}</p>`;
    const by = {};
    s.sets.forEach((x) => { (by[x.exId] = by[x.exId] || []).push(x); });
    Object.keys(s.exNotes || {}).forEach((k) => { by[k] = by[k] || []; });
    h += '<div class="list">' + Object.keys(by).map((id) => `<div class="hrow static">${thumb(id, EX[id].frames.length > 1 ? 1 : 0)}<div><b>${esc(EX[id].name)}</b><small>${esc(fmtSets(by[id])) || 'No sets logged'}</small>${s.exNotes && s.exNotes[id] ? `<small class="last">${esc(s.exNotes[id])}</small>` : ''}</div></div>`).join('') + '</div>';
    h += `<button class="primary big share" data-act="share" data-id="${s.id}">${s.shared ? 'Share again with Claude' : 'Share with Claude'}</button><p class="sub center">Send it to your chat with Claude, and Claude adds it to your Workout log sheet.</p>`;
    h += `<div class="actions"><span class="badge ${s.synced || s.shared ? 'ok' : ''}">${s.synced ? 'Synced ' + dateStr(s.synced) : s.shared ? 'Shared ' + dateStr(s.shared) : 'Not sent yet'}</span><button class="ghost danger" data-act="del-session" data-id="${s.id}">Delete from phone</button></div>`;
    return h;
  };

  // Settings
  VIEWS.settings = function () {
    const sw = 'serviceWorker' in navigator && navigator.serviceWorker.controller;
    let h = '<header class="hero"><h1>Settings</h1></header>';
    h += `<section class="panel"><h3>Automatic Google Sheet sync (optional)</h3>
      <p class="sub">Without this, use Share after a workout and Claude adds it to your sheet. To sync by itself, paste the web app address and key from your sheet's Apps Script.</p>
      <div class="field"><label for="s-url">Web app address</label><input id="s-url" data-in="syncUrl" type="url" inputmode="url" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(settings.syncUrl)}"></div>
      <div class="field"><label for="s-key">Sync key</label><input id="s-key" data-in="syncKey" type="text" autocomplete="off" placeholder="The key shown in your sheet" value="${esc(settings.syncKey)}"></div>
      <div class="row2"><button class="ghost" data-act="test-sync">Test connection</button><button class="ghost" data-act="sync">Sync now</button></div>
      <p class="sub" id="sync-status">${esc(st.syncMsg || '')}</p></section>`;
    h += '<section class="panel"><h3>During workouts</h3>' +
      [['sound', 'Beeps'], ['vibrate', 'Vibration'], ['wake', 'Keep screen on']].map(([k, l]) => `<label class="toggle"><span>${l}</span><input type="checkbox" data-in="${k}" ${settings[k] ? 'checked' : ''}></label>`).join('') + '</section>';
    h += `<section class="panel"><h3>Data</h3><p class="sub">${sessions.length} workouts saved on this phone. ${sw ? 'The app is ready to work offline.' : 'Offline mode starts after the first full load.'}</p>
      <div class="row2"><button class="ghost" data-act="export">Download a backup</button></div></section>`;
    h += '<p class="tiny">Workout illustrations and plans are built into the app. Version ' + WK.VERSION + '</p>';
    return h;
  };

  // ---------- player ----------
  function startWorkout() {
    initAudio();
    const t = st.tpl, m = settings.minutes;
    const steps = WK.build(t, m, { cardio: settings.cardio, swaps: st.swaps });
    run = { id: uid(), tplId: t.id, name: t.name, minutes: m, equip: t.equip, cardio: t.equip === 'gym' ? settings.cardio : null, steps, idx: 0, remaining: steps[0].secs, running: true, startedAt: new Date().toISOString(), sets: {}, exNotes: {}, activeSecs: 0 };
    run.endAt = Date.now() + run.remaining * 1000;
    persistRun();
    keepAwake(true);
    beep(660, 0.25);
    go('player');
  }
  function persistRun() { if (run) store.set('inprogress', Object.assign({}, run, { running: false, endAt: null })); }
  function resumeWorkout() {
    run = store.get('inprogress', null);
    if (!run) return;
    initAudio();
    run.running = false;
    go('player');
  }

  let ticker = null;
  function tick() {
    if (!run || !run.running) return;
    const now = Date.now();
    const rem = (run.endAt - now) / 1000;
    const prevWhole = Math.ceil(run.remaining);
    run.activeSecs += Math.max(0, run.remaining - Math.max(rem, 0));
    run.remaining = rem;
    const whole = Math.ceil(rem);
    const step = run.steps[run.idx];
    if (whole !== prevWhole && whole <= 3 && whole >= 1) beep(whole === 1 ? 990 : 880, 0.12, 0.2);
    if (WK.SWITCH_HALF[step.exId] && step.kind === 'work' && prevWhole > step.secs / 2 && whole <= step.secs / 2) { beep(520, 0.3); buzz(200); toast('Switch sides', 2000); }
    if (rem <= 0) { nextStep(true); return; }
    updateTimer();
  }
  function updateTimer() {
    const step = run.steps[run.idx];
    const el = $('#t-time'); if (!el) return;
    el.textContent = fmt(run.remaining);
    $('#t-ring').style.setProperty('--p', Math.max(0, Math.min(1, 1 - run.remaining / step.secs)));
    const total = WK.totalSecs(run.steps), done = WK.totalSecs(run.steps.slice(0, run.idx)) + (step.secs - run.remaining);
    $('#t-all').style.width = (100 * done) / total + '%';
    $('#t-left').textContent = fmt(total - done) + ' left';
  }
  function nextStep(auto) {
    if (!run) return;
    saveLogInputs();
    if (run.idx >= run.steps.length - 1) { finishRun(); return; }
    // pressing Next on an exercise skips its short rest and goes straight to the next exercise
    const cur = run.steps[run.idx], nx = run.steps[run.idx + 1];
    if (!auto && cur.kind === 'work' && nx.kind === 'rest' && nx.phase === 'Circuit' && run.idx + 2 < run.steps.length) run.idx++;
    run.idx++;
    const s = run.steps[run.idx];
    run.remaining = s.secs;
    run.endAt = Date.now() + s.secs * 1000;
    if (auto) { if (s.kind === 'work') { beep(660, 0.3); buzz([120, 60, 120]); } else { beep(440, 0.25); buzz(150); } }
    persistRun();
    renderPlayer();
  }
  function prevStep() {
    if (!run) return;
    saveLogInputs();
    const s = run.steps[run.idx];
    if (s.secs - run.remaining > 3 || run.idx === 0) { run.remaining = s.secs; }
    else {
      run.idx--;
      const back = run.steps[run.idx];
      if (back.kind === 'rest' && back.phase === 'Circuit' && run.idx > 0) run.idx--; // back to the exercise, not its rest
      run.remaining = run.steps[run.idx].secs;
    }
    run.endAt = Date.now() + run.remaining * 1000;
    persistRun();
    renderPlayer();
  }
  function togglePause() {
    if (!run) return;
    initAudio();
    run.running = !run.running;
    if (run.running) { run.endAt = Date.now() + run.remaining * 1000; keepAwake(true); }
    persistRun();
    const b = $('#t-play'); if (b) { b.textContent = run.running ? 'Pause' : 'Go'; b.classList.toggle('paused', !run.running); }
    $('#view').classList.toggle('is-paused', !run.running);
  }
  function workIdxFor(idx) {
    const s = run.steps[idx];
    if (s.log) return idx;
    if (s.kind === 'rest' && idx > 0 && run.steps[idx - 1].log) return idx - 1;
    return null;
  }
  // run.sets[stepIdx] = { exId, round, entries: [{ reps, weight }] }
  const entriesOf = (x) => (!x ? [] : x.entries ? x.entries : [{ reps: x.reps, weight: x.weight }]);
  function prefill(exId, round) {
    // this session's latest earlier round first, then the same round last time
    const mine = Object.values(run.sets).filter((x) => x.exId === exId && x.round < round).sort((a, b) => b.round - a.round)[0];
    let prev = entriesOf(mine).map((e) => ({ reps: e.reps, weight: e.weight }));
    if (!prev.length) {
      const hist = lastSets(exId, run.id);
      if (hist) {
        const same = hist.sets.filter((x) => x.round === round);
        const lastRound = hist.sets.filter((x) => x.round === hist.sets[hist.sets.length - 1].round);
        prev = (same.length ? same : lastRound).map((x) => ({ reps: x.reps, weight: x.weight }));
      }
    }
    return { prev, weight: prev.length ? prev[0].weight : '' };
  }
  function sessionSummary(exId, round) {
    const mine = [];
    Object.values(run.sets).filter((x) => x.exId === exId && x.round < round).sort((a, b) => a.round - b.round)
      .forEach((x) => entriesOf(x).forEach((e) => mine.push({ round: x.round, reps: e.reps, weight: e.weight })));
    return mine.length ? 'Today: ' + fmtSets(mine) : '';
  }
  function readRows() {
    return Array.from(document.querySelectorAll('#logbox .setrow')).map((row) => {
      const r = row.querySelector('.in-reps'), w = row.querySelector('.in-weight');
      const rv = r ? r.value.trim() : '', wv = w ? w.value.trim() : '';
      return { reps: rv === '' ? '' : +rv, weight: wv === '' ? '' : +wv };
    });
  }
  function saveLogInputs() {
    const box = $('#logbox'); if (!box || !run) return;
    const wi = +box.dataset.idx;
    const s = run.steps[wi];
    // a set counts as logged once reps are entered, or the weight was changed by hand
    const entries = readRows().filter((e) => e.reps !== '' || (e.weight !== '' && box.dataset.touched));
    if (entries.length) run.sets[wi] = { exId: s.exId, round: s.round, entries };
    else delete run.sets[wi];
    const n = $('#in-note'); if (n) { const v = n.value.trim(); if (v) run.exNotes[s.exId] = v; else delete run.exNotes[s.exId]; }
    persistRun();
  }
  function setRowsHtml(we, rows, pf) {
    const unitTime = we.unit === 'time';
    return rows.map((e, k) => `<div class="setrow${we.weight ? '' : ' noweight'}" data-k="${k}">
        <span class="setno">${k + 1}</span>
        ${unitTime ? '' : `<div class="stp"><div><button data-act="adj" data-k="${k}" data-f="in-reps" data-d="-1" aria-label="Fewer reps">−</button><input class="in-reps" type="number" inputmode="numeric" min="0" max="500" aria-label="Reps, set ${k + 1}" placeholder="${esc((pf.prev[k] && pf.prev[k].reps) || (k && rows[k - 1].reps) || '0')}" value="${esc(e.reps == null ? '' : e.reps)}"><button data-act="adj" data-k="${k}" data-f="in-reps" data-d="1" aria-label="More reps">+</button></div></div>`}
        ${we.weight ? `<div class="stp"><div><button data-act="adj" data-k="${k}" data-f="in-weight" data-d="-1" aria-label="Less weight">−</button><input class="in-weight" type="number" inputmode="decimal" step="0.5" min="0" max="300" aria-label="Weight in kg, set ${k + 1}" placeholder="0" value="${esc(e.weight == null ? '' : e.weight)}"><button data-act="adj" data-k="${k}" data-f="in-weight" data-d="1" aria-label="More weight">+</button></div></div>` : ''}
        ${k ? `<button class="setdel" data-act="del-set" data-k="${k}" aria-label="Remove set ${k + 1}">✕</button>` : '<span class="setdel"></span>'}
      </div>`).join('');
  }
  function logboxHtml(wi, isRest) {
    const ws = run.steps[wi], we = EX[ws.exId];
    const cur = entriesOf(run.sets[wi]);
    const pf = prefill(ws.exId, ws.round);
    const rows = cur.length ? cur.map((e) => Object.assign({}, e)) : [{ reps: '', weight: pf.weight }];
    const unitTime = we.unit === 'time';
    const sameTxt = pf.prev.length ? fmtSets(pf.prev) : '';
    const repsLabel = 'Reps' + (we.perSide ? (WK.SWITCH_HALF[ws.exId] ? ' per side' : ' total') : '');
    return `<div id="logbox" class="logbox" data-idx="${wi}"${run.sets[wi] ? ' data-touched="1"' : ''}>
        <div class="loghead"><b>${isRest ? 'Just done: log ' + esc(we.name) : 'Log this round'}</b><small>${esc(sessionSummary(ws.exId, ws.round) || lastSummary(ws.exId) || 'First time: log what you did')}</small></div>
        ${unitTime ? '' : `<div class="sethead${we.weight ? '' : ' noweight'}"><span class="setno">Set</span><span>${repsLabel}</span>${we.weight ? '<span>Weight (kg)</span>' : ''}<span class="setdel"></span></div>
        <div class="setlist">${setRowsHtml(we, rows, pf)}</div>
        <div class="setacts"><button class="link" data-act="add-set">+ Add a set</button>${sameTxt ? `<button class="link" data-act="same">Same as before (${esc(sameTxt)})</button>` : ''}</div>`}
        ${hint(ws.exId) && ws.round === 1 ? `<p class="hint">${esc(hint(ws.exId))}</p>` : ''}
        <label class="notelab" for="in-note">Note for ${esc(we.name)}</label>
        <textarea id="in-note" rows="2" placeholder="How it felt, form, machine settings…">${esc(run.exNotes[ws.exId] || '')}</textarea>
      </div>`;
  }
  function redrawLog(rows) {
    const box = $('#logbox'); if (!box) return;
    const wi = +box.dataset.idx;
    const we = EX[run.steps[wi].exId];
    const list = box.querySelector('.setlist'); if (!list) return;
    list.innerHTML = setRowsHtml(we, rows, prefill(run.steps[wi].exId, run.steps[wi].round));
  }

  VIEWS.player = function () {
    const s = run.steps[run.idx];
    const showId = s.kind === 'rest' && s.nextIdx != null && s.phase === 'Circuit' ? run.steps[s.nextIdx].exId : s.exId;
    const e = EX[showId];
    const isRest = s.kind === 'rest';
    let title = e.name, label = s.phase;
    if (s.round) label += ` · round ${s.round} of ${s.rounds}`;
    let msg = '';
    if (isRest && s.phase === 'Circuit') msg = s.nextIdx != null && run.steps[s.nextIdx].phase === 'Circuit' ? 'Rest · next up' : 'Rest · well done';
    else if (isRest && s.phase === 'Finisher') msg = s.easy ? 'Easy' : 'Rest';
    else if (s.phase === 'Finisher') msg = 'Hard';
    if (isRest && s.phase === 'Circuit') title = s.nextIdx == null || run.steps[s.nextIdx].phase !== 'Circuit' ? 'Circuit done' : 'Next: ' + e.name;
    const wi = workIdxFor(run.idx);
    let log = '';
    if (wi != null) {
      log = logboxHtml(wi, isRest);
    } else if (s.kind === 'work') {
      log = `<div id="notebox" class="logbox"><label class="notelab" for="in-note2">Note for ${esc(e.name)}</label><textarea id="in-note2" data-ex="${s.exId}" rows="2" placeholder="Machine level, speed, how it felt…">${esc(run.exNotes[s.exId] || '')}</textarea></div>`;
    }
    const nxt = run.steps.slice(run.idx + 1).find((x) => x.kind === 'work');
    return `<div class="pbar"><button class="icon" data-act="quit" aria-label="End workout">✕</button><span>${esc(label)}</span><span id="t-left"></span></div>
      <div class="allbar"><i id="t-all"></i></div>
      <div class="pstage ${isRest ? 'rest' : ''}">${WK.fig.wrap('', 'fig anim')}${msg ? `<span class="pill">${msg}</span>` : ''}</div>
      <div class="pmain">
        <h1 class="pname">${esc(title)}</h1>
        ${s.note ? `<p class="pcue">${esc(s.note)}</p>` : ''}
        <details class="cuebox"><summary>${esc(e.cues[0])}</summary><ol>${e.cues.slice(1).map((c) => `<li>${esc(c)}</li>`).join('')}</ol></details>
        <div class="timer"><div id="t-ring" class="ring ${isRest ? 'rest' : ''}"><span id="t-time">${fmt(run.remaining)}</span></div>
          <div class="ctrl"><button data-act="prev" aria-label="Previous">⏮</button><button id="t-play" class="primary ${run.running ? '' : 'paused'}" data-act="pause">${run.running ? 'Pause' : 'Go'}</button><button data-act="next" aria-label="Next">⏭</button></div>
        </div>
        ${log}
        ${nxt && !isRest ? `<p class="nextup">Next: ${esc(EX[nxt.exId].name)}${nxt.phase !== s.phase ? ' (' + nxt.phase.toLowerCase() + ')' : ''}</p>` : ''}
      </div>`;
  };
  function renderPlayer() {
    if (stopAnim) { stopAnim(); stopAnim = null; }
    $('#view').innerHTML = VIEWS.player();
    $('#view').classList.toggle('is-paused', !run.running);
    AFTER.player();
  }
  AFTER.player = function () {
    const s = run.steps[run.idx];
    const showId = s.kind === 'rest' && s.nextIdx != null && s.phase === 'Circuit' ? run.steps[s.nextIdx].exId : s.exId;
    stopAnim = WK.fig.animate($('.pstage svg'), EX[showId]);
    updateTimer();
    clearInterval(ticker); ticker = setInterval(tick, 200);
  };

  function finishRun() {
    saveLogInputs();
    clearInterval(ticker);
    run.running = false;
    keepAwake(false);
    beep(990, 0.4);
    buzz([200, 100, 200]);
    go('finish');
  }
  VIEWS.finish = function () {
    const sets = []; Object.values(run.sets).forEach((x) => entriesOf(x).forEach((e) => sets.push(e)));
    const vol = sets.reduce((a, x) => a + (+x.reps || 0) * (+x.weight || 0), 0);
    return `<header class="hero center"><div class="done">✓</div><h1>Nice work</h1><p class="sub">${esc(run.name)} · ${Math.round(run.activeSecs / 60)} min</p></header>
      <div class="stats"><div><b>${sets.length}</b><small>sets logged</small></div><div><b>${vol ? Math.round(vol) + ' kg' : '–'}</b><small>total lifted</small></div><div><b>${Object.keys(run.exNotes).length}</b><small>notes</small></div></div>
      <section class="panel"><h3>How hard was it?</h3><div class="rpe">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button data-act="rpe" data-v="${n}" class="${run.rpe === n ? 'on' : ''}">${n}</button>`).join('')}</div><p class="sub">1 is very easy, 10 is all-out.</p>
      <div class="field"><label for="in-snote">Workout note</label><textarea id="in-snote" rows="3" placeholder="Energy, sleep, the gym, anything worth remembering…">${esc(run.note || '')}</textarea></div></section>
      <div class="sticky"><button class="primary big" data-act="save">Save workout</button><button class="link danger" data-act="discard">Discard</button></div>`;
  };

  function saveRun() {
    const n = $('#in-snote'); run.note = n ? n.value.trim() : run.note;
    const sets = [];
    Object.keys(run.sets).map(Number).sort((a, b) => a - b).forEach((k) => {
      const x = run.sets[k];
      entriesOf(x).filter((e) => e.reps !== '' || e.weight !== '').forEach((e, i) => sets.push({ step: k, set: i + 1, exId: x.exId, round: x.round, reps: e.reps, weight: e.weight }));
    });
    const rec = { id: run.id, tplId: run.tplId, name: run.name, minutes: run.minutes, equip: run.equip, cardio: run.cardio, startedAt: run.startedAt, finishedAt: new Date().toISOString(), activeSecs: Math.round(run.activeSecs), rpe: run.rpe || null, note: run.note || '', sets, exNotes: run.exNotes, synced: null };
    sessions.push(rec);
    saveSessions();
    store.set('inprogress', null);
    run = null;
    st.tab = 'history';
    go('session', { sessionId: rec.id });
    toast('Saved on this phone');
    syncAll(true);
  }

  // ---------- sync ----------
  function payload(s) {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const rows = s.sets.map((x) => ({
      setId: s.id + '-' + x.step + (x.set > 1 ? '-' + x.set : ''), set: x.set || 1, exerciseId: x.exId, exercise: EX[x.exId] ? EX[x.exId].name : x.exId, round: x.round,
      reps: x.reps === '' ? null : x.reps, weightKg: x.weight === '' ? null : x.weight, exerciseNote: (s.exNotes || {})[x.exId] || ''
    }));
    Object.keys(s.exNotes || {}).forEach((id) => {
      if (!s.sets.some((x) => x.exId === id)) rows.push({ setId: s.id + '-note-' + id, exerciseId: id, exercise: EX[id] ? EX[id].name : id, round: null, reps: null, weightKg: null, exerciseNote: s.exNotes[id] });
    });
    return { id: s.id, startedAt: s.startedAt, finishedAt: s.finishedAt, timeZone: tz, workout: s.name, workoutId: s.tplId, plannedMin: s.minutes, activeMin: Math.round((s.activeSecs || 0) / 6) / 10, location: s.equip === 'gym' ? 'Gym' : 'No equipment', cardio: s.cardio || '', rpe: s.rpe, note: s.note, rows };
  }
  function shareText(list) {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return list.map((s) => {
      const d = new Date(s.startedAt);
      const when = d.toLocaleString('sv-SE', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      const lines = ['WORKOUT LOG', s.name + ' · ' + (s.equip === 'gym' ? 'Gym' + (s.cardio ? ' (' + s.cardio + ')' : '') : 'No equipment') + ' · ' + s.minutes + ' min plan, ' + Math.round((s.activeSecs || 0) / 60) + ' min done' + (s.rpe ? ' · effort ' + s.rpe + '/10' : ''),
        'When: ' + when + ' (' + tz + ')'];
      if (s.note) lines.push('Note: ' + s.note);
      const by = {}; const order = [];
      s.sets.forEach((x) => { if (!by[x.exId]) { by[x.exId] = []; order.push(x.exId); } by[x.exId].push(x); });
      Object.keys(s.exNotes || {}).forEach((k) => { if (!by[k]) { by[k] = []; order.push(k); } });
      order.forEach((id) => {
        const sets = fmtSets(by[id], '; ');
        const n = s.exNotes && s.exNotes[id];
        lines.push('- ' + (EX[id] ? EX[id].name : id) + ': ' + (sets || 'no sets logged') + (n ? ' · note: ' + n : ''));
      });
      lines.push('ID: ' + s.id);
      return lines.join('\n');
    }).join('\n\n');
  }
  async function shareSessions(list) {
    if (!list.length) return toast('Nothing to share');
    const text = shareText(list);
    const mark = () => { const t = new Date().toISOString(); list.forEach((s) => (s.shared = t)); saveSessions(); render(); };
    if (navigator.share) {
      try { await navigator.share({ title: 'Workout log', text }); mark(); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); mark(); toast('Copied. Paste it into your chat with Claude.', 3500); }
    catch (e) { prompt('Copy this and send it to Claude:', text); mark(); }
  }
  let syncing = false;
  async function syncAll(quiet) {
    if (syncing) return;
    const setMsg = (m) => { st.syncMsg = m; const el = $('#sync-status'); if (el) el.textContent = m; if (!quiet) toast(m); };
    if (!settings.syncUrl) { if (!quiet) setMsg('Add your sheet address in Settings first.'); return; }
    const pend = sessions.filter((s) => !s.synced);
    if (!pend.length) { if (!quiet) setMsg('Nothing waiting to sync.'); return; }
    if (!navigator.onLine) { setMsg('Offline. ' + pend.length + ' workout(s) will sync when you are back online.'); return; }
    syncing = true;
    let ok = 0;
    try {
      for (const s of pend) {
        const res = await fetch(settings.syncUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: settings.syncKey, action: 'session', session: payload(s) }) });
        const j = await res.json();
        if (!j.ok) throw new Error(j.error || 'The sheet refused the data');
        s.synced = new Date().toISOString(); ok++; saveSessions();
      }
      setMsg('Synced ' + ok + ' workout' + (ok > 1 ? 's' : '') + ' to your sheet.');
    } catch (e) {
      setMsg((ok ? 'Synced ' + ok + ', then stopped: ' : 'Sync failed: ') + (e.message || 'no connection') + '. It will try again later.');
    } finally {
      syncing = false;
      if (st.view === 'history') render();
    }
  }
  async function testSync() {
    const el = $('#sync-status');
    const say = (m) => { st.syncMsg = m; if (el) el.textContent = m; };
    if (!settings.syncUrl) return say('Add the web app address first.');
    say('Checking…');
    try {
      const u = settings.syncUrl + (settings.syncUrl.indexOf('?') >= 0 ? '&' : '?') + 'action=ping&key=' + encodeURIComponent(settings.syncKey);
      const j = await (await fetch(u)).json();
      say(j.ok ? 'Connected to "' + (j.sheet || 'your sheet') + '".' : 'Reached the sheet, but ' + (j.error || 'the key does not match') + '.');
    } catch (e) { say('Could not reach the sheet. Check the address and that you are online.'); }
  }
  window.addEventListener('online', () => syncAll(true));

  // ---------- actions ----------
  const ACT = {
    tab: (d) => { st.tab = d.tab; go(d.tab); },
    where: (d) => { settings.where = d.v; saveSettings(); render(); },
    minutes: (d) => { settings.minutes = +d.v; saveSettings(); render(); },
    cardio: (d) => { settings.cardio = d.v; saveSettings(); render(); },
    open: (d) => { st.tpl = tplById(d.id); st.swaps = store.get('swaps.' + d.id, {}); go('preview'); },
    back: () => { if (st.view === 'exercise' && st.from) { const f = st.from; st.from = null; go(f); } else go(st.tab === 'home' ? 'home' : st.tab); },
    'back-preview': () => go('preview'),
    ex: (d) => { st.from = st.view; go('exercise', { exId: d.id }); },
    swap: (d) => go('swap', { swapFor: d.id }),
    'pick-swap': (d) => { if (d.id === st.swapFor) delete st.swaps[st.swapFor]; else st.swaps[st.swapFor] = d.id; store.set('swaps.' + st.tpl.id, st.swaps); go('preview'); },
    start: () => startWorkout(),
    resume: () => resumeWorkout(),
    install: async () => { if (installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; render(); } },
    pause: () => togglePause(),
    next: () => nextStep(false),
    prev: () => prevStep(),
    adj: (d) => {
      const row = document.querySelector('#logbox .setrow[data-k="' + d.k + '"]'); if (!row) return;
      const i = row.querySelector('.' + d.f); if (!i) return;
      const step = d.f === 'in-weight' ? (+i.value >= 10 ? 2 : 1) : 1;
      const base = i.value !== '' ? parseFloat(i.value) || 0 : +i.placeholder || 0;
      i.value = Math.max(0, Math.round((base + +d.d * step) * 2) / 2);
      $('#logbox').dataset.touched = '1';
      saveLogInputs();
    },
    'add-set': () => {
      const rows = readRows();
      const last = rows[rows.length - 1] || { reps: '', weight: '' };
      rows.push({ reps: last.reps, weight: last.weight });
      $('#logbox').dataset.touched = '1';
      redrawLog(rows); saveLogInputs();
    },
    'del-set': (d) => { const rows = readRows(); rows.splice(+d.k, 1); redrawLog(rows); saveLogInputs(); },
    same: () => {
      const box = $('#logbox'); if (!box) return;
      const ws = run.steps[+box.dataset.idx];
      const pf = prefill(ws.exId, ws.round);
      box.dataset.touched = '1';
      redrawLog(pf.prev.map((e) => ({ reps: e.reps, weight: e.weight }))); saveLogInputs();
    },
    quit: () => {
      if (!confirm('End this workout now? You can save what you have done so far.')) return;
      finishRun();
    },
    rpe: (d) => { run.rpe = +d.v; document.querySelectorAll('.rpe button').forEach((b) => b.classList.toggle('on', +b.dataset.v === run.rpe)); },
    save: () => saveRun(),
    discard: () => { if (!confirm('Discard this workout? It will not be saved.')) return; run = null; store.set('inprogress', null); st.tab = 'home'; go('home'); },
    session: (d) => go('session', { sessionId: d.id }),
    'del-session': (d) => { if (!confirm('Delete this workout from the phone? Rows already in your Google Sheet stay there.')) return; sessions = sessions.filter((s) => s.id !== d.id); saveSessions(); go('history'); },
    lib: (d) => { st.libFilter = d.v; render(); },
    sync: () => syncAll(false),
    'test-sync': () => testSync(),
    share: (d) => shareSessions(sessions.filter((s) => s.id === d.id)),
    'share-all': () => shareSessions(sessions.filter((s) => !s.shared && !s.synced)),
    export: () => {
      const blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), sessions }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'workouts-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const f = ACT[el.dataset.act];
    if (f) { e.preventDefault(); f(el.dataset, el, e); }
  });
  document.addEventListener('input', (e) => {
    const k = e.target.dataset.in;
    if (k) { settings[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value.trim(); saveSettings(); return; }
    if (e.target.id === 'in-note2' && run) { const v = e.target.value.trim(); if (v) run.exNotes[e.target.dataset.ex] = v; else delete run.exNotes[e.target.dataset.ex]; persistRun(); }
    else if (run && (e.target.classList.contains('in-reps') || e.target.classList.contains('in-weight') || e.target.id === 'in-note')) { if (e.target.id !== 'in-note') { const box = $('#logbox'); if (box) box.dataset.touched = '1'; } saveLogInputs(); }
    if (e.target.id === 'in-snote' && run) run.note = e.target.value;
  });
  document.addEventListener('change', (e) => { const k = e.target.dataset.in; if (k && e.target.type === 'checkbox') { settings[k] = e.target.checked; saveSettings(); } });

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (st.view === 'home') render(); });

  // Android back button: go back inside the app
  window.addEventListener('popstate', () => {
    history.pushState(null, '');
    if (st.view === 'player') return;
    if (['preview', 'exercise', 'session', 'swap'].indexOf(st.view) >= 0) ACT.back();
  });
  history.pushState(null, '');

  // ---------- start ----------
  WK.app = { render, go, st, settings, shareText, get sessions() { return sessions; }, get run() { return run; }, syncAll, payload, nextStep };
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  syncAll(true);
})();
