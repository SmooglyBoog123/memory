// Memory - web version (works offline once added to the iPhone home screen).
// Same four sides as the Windows app: PI, cards, numbers, geography.
'use strict';
(function () {

  // ================================================================ helpers
  const $ = s => document.querySelector(s);
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const SVGNS = 'http://www.w3.org/2000/svg';
  function sv(tag, attrs, parent) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const coarse = matchMedia('(pointer: coarse)').matches;
  const canHover = matchMedia('(hover: hover)').matches;
  const FONT = '"Segoe UI Variable Display", -apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, "Segoe UI", sans-serif';
  const clock = s => { s = Math.max(0, Math.floor(s + 1e-6)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const time = s => { const t = Math.floor(Math.max(0, s) * 10 + 1e-6); return Math.floor(t / 600) + ':' + String(Math.floor(t / 10) % 60).padStart(2, '0') + '.' + (t % 10); };
  const secsNow = () => performance.now() / 1000;
  const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ');
  const fmt = n => n.toLocaleString('en-US');
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  const measure = document.createElement('canvas').getContext('2d');
  // height of the iPhone's home-bar area (0 elsewhere)
  let safeProbe = null;
  function safeBottom() {
    if (!safeProbe) { safeProbe = el('div', null, document.body); safeProbe.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none'; }
    return safeProbe.offsetHeight || 0;
  }
  function textWidth(s, size) { measure.font = '600 ' + size + 'px ' + FONT; return measure.measureText(s).width; }
  const easeInOut = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  function tween(ms, fn, done) {
    const t0 = performance.now();
    const step = t => {
      const p = Math.min(1, (t - t0) / ms);
      fn(easeInOut(p));
      if (p < 1) requestAnimationFrame(step); else if (done) done();
    };
    requestAnimationFrame(step);
  }
  function mix(a, b, f) {
    const pa = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16));
    return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * f).toString(16).padStart(2, '0')).join('');
  }
  // tap left part / swipe right = back, tap right part / swipe left = next
  function swipeTap(target, next, prev) {
    let x0 = null, y0 = 0;
    target.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
    target.addEventListener('pointerup', e => {
      if (x0 == null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) next(); else prev(); }
      else if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
        const r = target.getBoundingClientRect();
        if (e.clientX - r.left > r.width / 3) next(); else prev();
      }
    });
  }

  // ================================================================ look
  // Four moods: PI cool paper with indigo, numbers mint with green, cards warm ivory with brown,
  // geography rose with crimson. Menus use bg; the home screen uses the deeper home color.
  const THEMES = {
    pi:    { bg: '#F2F4F8', ink: '#131A2B', para: '#474F66', mute: '#858EA3', faint: '#D2D8E3', glyph: '#C9D0EC', tile: '#E5E9F1', tilehot: '#DAE0EB', accent: '#3F51C7', accenthot: '#2F3FA6', home: '#E8EDF6' },
    cards: { bg: '#F6F3ED', ink: '#1D1A16', para: '#4F4A42', mute: '#938B7F', faint: '#DCD6CA', glyph: '#E3CDB0', tile: '#EBE7DE', tilehot: '#E1DCD0', accent: '#8A5A24', accenthot: '#6E4619', home: '#F4EBDD' },
    num:   { bg: '#F1F6F2', ink: '#13201A', para: '#45554B', mute: '#7D9085', faint: '#CDDAD1', glyph: '#BFDCC9', tile: '#E2ECE5', tilehot: '#D6E3DA', accent: '#2E7D52', accenthot: '#22603E', home: '#DDEDE2' },
    geo:   { bg: '#F8F1F0', ink: '#26171A', para: '#56464A', mute: '#9A8588', faint: '#E5D3D3', glyph: '#EBC3C9', tile: '#F0E3E2', tilehot: '#E8D6D5', accent: '#A8324A', accenthot: '#8A2539', home: '#F4DEDE' },
    elem:  { bg: '#F0F6F7', ink: '#122427', para: '#42585C', mute: '#7A9498', faint: '#CCDEE1', glyph: '#B5DCE2', tile: '#E0EDEF', tilehot: '#D3E5E8', accent: '#16808F', accenthot: '#106571', home: '#D6ECEF' },
    // the other games: dark; school: a chalkboard with chalk-white writing and yellow chalk for what's lit up
    maze:  { bg: '#161A20', ink: '#E7EAEE', para: '#B4BAC4', mute: '#7D8592', faint: '#363C46', glyph: '#3F4652', tile: '#232830', tilehot: '#2C323B', accent: '#5CCFA6', accenthot: '#7FE3BF', home: '#1D2530' },
    tiles: { bg: '#1A1820', ink: '#ECE8F0', para: '#BDB6C6', mute: '#857D90', faint: '#3A3542', glyph: '#463F50', tile: '#26232D', tilehot: '#302C38', accent: '#F2A65A', accenthot: '#F6BE80', home: '#272231' },
    school: { bg: '#1F2725', ink: '#ECE9E0', para: '#C9C6BC', mute: '#8F9690', faint: '#3E4744', glyph: '#5A635F', tile: '#2A3330', tilehot: '#33403C', accent: '#F1D27A', accenthot: '#F7E2A0', home: '#1F2725' },
    words: { bg: '#F5F2F9', ink: '#1E1828', para: '#4F475E', mute: '#8C849B', faint: '#DAD3E5', glyph: '#D3C6E8', tile: '#EAE5F2', tilehot: '#DFD8EB', accent: '#6A44B0', accenthot: '#55348F', home: '#E7DEF3' },
    plain: { bg: '#F4F4F3', ink: '#17181B', para: '#4A4B50', mute: '#8C8D92', faint: '#D7D8DA', glyph: '#D5D6DA', tile: '#E9EAEB', tilehot: '#DFE0E3', accent: '#5A5F6E', accenthot: '#3C404C', home: '#F4F4F3' }
  };
  const SIDES = ['pi', 'cards', 'num', 'geo', 'elem', 'words'];   // keys 1-6; the home wheel places them (SLOT_SIDE)
  const OK = '#2E8F59', ERR = '#D2452D';

  function themeVars(node, name) { const t = THEMES[name]; for (const k in t) node.style.setProperty('--' + k, t[k]); }
  function setPage(color, instant) {
    if (instant) document.body.classList.add('instant');
    document.body.style.setProperty('--page', color);
    if (instant) { void document.body.offsetWidth; document.body.classList.remove('instant'); }
    const m = $('meta[name=theme-color]');
    if (m) m.content = color;
  }

  // The sign of each side. The globe is drawn, so phones don't swap in a colour emoji.
  function globe(size) {
    const s = sv('svg', { viewBox: '0 0 100 100', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 8 });
    sv('circle', { cx: 50, cy: 50, r: 44 }, s);
    sv('ellipse', { cx: 50, cy: 50, rx: 19, ry: 44 }, s);
    sv('path', { d: 'M6 50h88M13 28h74M13 72h74' }, s);
    return s;
  }
  const SIGNS = ['π', '♠︎', '#', null, 'Fe', 'Aa'];
  function sign(i, size) {
    if (i === 3) { const w = el('span'); w.appendChild(globe(size * 0.72)); w.style.display = 'flex'; w.style.alignItems = 'center'; return w; }
    const s = el('span', null, null, SIGNS[i]);
    return s;
  }

  // ================================================================ saved data (this device only)
  // memory.profiles lists the people; memory.p.<name> holds each one's scores.
  const KEY = 'memory.scores', PKEY = 'memory.profiles';
  const Store = {
    data: null, current: '', list: { last: '', profiles: [] },
    load() {
      try { this.list = JSON.parse(localStorage.getItem(PKEY)) || null; } catch (e) { this.list = null; }
      if (!this.list || !Array.isArray(this.list.profiles)) this.list = { last: '', profiles: [] };
      if (!this.list.profiles.length) {
        // the first time with profiles: the scores so far are Kayden's
        try { const old = localStorage.getItem(KEY); if (old && !localStorage.getItem('memory.p.Kayden')) localStorage.setItem('memory.p.Kayden', old); } catch (e) { }
        this.list = { last: 'Kayden', profiles: [{ name: 'Kayden', pin: '' }] };
        this.saveList();
      }
      this.data = this.fix({});
    },
    saveList() { try { localStorage.setItem(PKEY, JSON.stringify(this.list)); } catch (e) { } },
    find(name) { return this.list.profiles.find(p => p.name.toLowerCase() === String(name || '').toLowerCase()) || null; },
    use(name) {
      this.current = name;
      let d = null;
      try { d = JSON.parse(localStorage.getItem('memory.p.' + name)); } catch (e) { d = null; }
      this.data = this.fix(d || {});
      this.list.last = name;
      this.saveList();
    },
    // not real security: just keeps family members out of each other's scores
    hash(name, pin) {
      let h = 2166136261;
      for (const c of 'memory|' + name.toLowerCase() + '|' + pin) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
      return h.toString(16);
    },
    hasPin(p) { return !!p.pin; },
    checkPin(p, pin) { return p.pin === this.hash(p.name, pin); },
    setPin(p, pin) { p.pin = this.hash(p.name, pin); this.saveList(); },
    addProfile(name) {
      name = String(name || '').trim();
      if (!name || name.length > 20 || this.find(name)) return null;
      const p = { name, pin: '' };
      this.list.profiles.push(p);
      this.saveList();
      return p;
    },
    removeProfile(p) {
      this.list.profiles = this.list.profiles.filter(q => q !== p);
      try {
        const d = localStorage.getItem('memory.p.' + p.name);
        if (d) localStorage.setItem('memory.removed.' + p.name, d);
        localStorage.removeItem('memory.p.' + p.name);
      } catch (e) { }
      this.saveList();
    },
    fix(d) {
      const def = { PiTest: [], PiUnlocked: 1, PiBest: {}, CardTest: {}, CardUnlocked: 1, CardBest: {}, PiPos: 0, PiStep: 1, CardSecs: 60,
        NumTest: {}, NumUnlocked: 1, NumBest: {}, NumSecs: 60, NumStep: 1, GeoBest: {}, Satellite: false,
        ElemTest: {}, ElemTimed: {}, ElemUnlocked: 1, ElemBest: {}, WordTest: {}, WordUnlocked: 1, WordBest: {}, WordSecs: 120, MajorBest: {},
        MazeBest: 0, TilesTime: {}, TilesMoves: {}, MathGrade: 0, MathProgress: 0, SchoolGrade: {}, SchoolProgress: {},
        CasinoBank: 0, CasinoWallet: 0, CasinoDay: '', CasinoTxns: [], Casino: casinoStats() };
      for (const k in def) if (d[k] == null) d[k] = def[k];
      const cs = casinoStats();
      for (const k in cs) if (d.Casino[k] == null) d.Casino[k] = cs[k];
      if ([1, 5, 10, 100].indexOf(d.PiStep) < 0) d.PiStep = 1;
      if ([1, 5, 10, 100].indexOf(d.NumStep) < 0) d.NumStep = 1;
      return d;
    },
    save() { if (!this.current) return; try { localStorage.setItem('memory.p.' + this.current, JSON.stringify(this.data)); } catch (e) { } },
    add(list, s) {
      list.push(s);
      list.sort((a, b) => a.N !== b.N ? b.N - a.N : a.Secs - b.Secs);
      if (list.length > 10) list.length = 10;
      return list.indexOf(s);
    },
    best(d, level, secs) { const k = String(level); if (d[k] == null || secs < d[k]) d[k] = secs; },
    getBest(d, level) { const v = d[String(level)]; return v == null ? null : v; },
    // the chosen memory sides, the other games' bests (maze, sliding tiles) and school grades
    reset(pi, cards, num, geo, elem, words, games, school) {
      try { localStorage.setItem('memory.p.' + this.current + '.bak', JSON.stringify(this.data)); } catch (e) { }
      const d = this.data;
      if (pi) { d.PiTest = []; d.PiUnlocked = 1; d.PiBest = {}; d.PiPos = 0; }
      if (cards) { d.CardTest = {}; d.CardUnlocked = 1; d.CardBest = {}; }
      if (num) { d.NumTest = {}; d.NumUnlocked = 1; d.NumBest = {}; }
      if (geo) d.GeoBest = {};
      if (elem) { d.ElemTest = {}; d.ElemTimed = {}; d.ElemUnlocked = 1; d.ElemBest = {}; }
      if (words) { d.WordTest = {}; d.WordUnlocked = 1; d.WordBest = {}; }
      if (games) { d.MazeBest = 0; d.TilesTime = {}; d.TilesMoves = {}; }
      if (school) { d.MathGrade = 0; d.MathProgress = 0; d.SchoolGrade = {}; d.SchoolProgress = {}; }
      this.save();
    }
  };
  // ================================================================ the shell: corners, timer, keypad, screen stack
  const Shell = {
    stack: [],
    host: $('#host'), timer: $('#timer'), back: $('#back'), cog: $('#cog'), help: $('#help'), keypad: $('#keypad'), who: $('#who'),
    get current() { return this.stack[this.stack.length - 1]; },
    go(s) { this.stack.push(s); this.show(s, true); },
    replace(s) { const o = this.stack.pop(); if (o) o.closed(); this.go(s); },
    backOne() {
      const c = this.current;
      if (c && c.onBack()) return;
      if (this.stack.length <= 1) return;
      this.stack.pop().closed();
      this.show(this.current, false);
    },
    show(s, first) {
      this.host.innerHTML = '';
      this.host.appendChild(s.root);
      themeVars(document.body, s.theme);
      if (!(s instanceof Home)) setPage(THEMES[s.theme].bg);
      this.back.classList.toggle('hidden', this.stack.length <= 1);
      if (!(s instanceof GeoScreen)) document.body.classList.remove('satmap');
      // the name, settings and help: only on the home screen, so they never crowd the other screens
      this.who.textContent = Store.current;
      for (const b of [this.who, this.cog, this.help]) b.style.display = s instanceof Home && s.world.name === 'memory' ? '' : 'none';
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      s.enter(first);
      this.applyTimer(s);
      this.refreshKeypad();
      if (first && s.slide) {
        const r = s.root;
        r.style.transition = 'none';
        r.style.transform = 'translate(' + s.slide[0] * 70 + 'px,' + s.slide[1] * 50 + 'px)';
        r.style.opacity = 0;
        void r.offsetWidth;
        r.style.transition = 'transform .36s cubic-bezier(.2,.7,.3,1), opacity .36s ease-out';
        r.style.transform = '';
        r.style.opacity = 1;
      }
    },
    applyTimer(s) {
      this.timer.textContent = s.timerText;
      this.timer.style.display = s.timerText ? '' : 'none';
      this.timer.style.color = s.timerColor || 'var(--mute)';
      this.timer.classList.toggle('click', !!s.timerClick);
    },
    refreshKeypad() {
      const s = this.current;
      const on = coarse && s && s.wantsKeypad();
      this.keypad.classList.toggle('on', on);
      document.documentElement.style.setProperty('--kb', on ? this.keypad.offsetHeight + 'px' : '0px');
    },
    // clears every open screen and starts again from s (after logging in or out)
    restart(s) { while (this.stack.length) this.stack.pop().closed(); this.go(s); },
    // to another world: the view pans in direction dir (as if walking that way) and fades to dark,
    // then the new screen arrives from the same direction out of the dark
    travel(to, dir) {
      const from = this.current;
      if (!from) { this.restart(to); return; }
      if (this.traveling) return;
      this.traveling = true;
      const DARK = '#0B0D10', fromColor = THEMES[from.theme].home, toColor = THEMES[to.theme].home;
      const dark = el('div', 'darkfade', $('#app'));
      const dx = innerWidth * 0.4, dy = innerHeight * 0.4;
      // the world carries on past the screen's edges while it moves, so no hard edge shows (like the computer)
      const open = r => { r.classList.add('roam'); };
      const shut = r => { r.classList.remove('roam'); r.style.transition = ''; r.style.transform = ''; };
      // the corner buttons fade away with the view, and the phone's status bar darkens and lightens with it
      document.body.classList.add('travel');
      const bar = (a, b, ms, ease) => {
        const t0 = performance.now();
        const step = t => {
          const p = Math.min(1, (t - t0) / ms);
          const m = $('meta[name=theme-color]');
          if (m) m.content = mix(a, b, ease(p));
          if (p < 1 && this.traveling) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
      open(from.root);
      from.root.style.transition = 'transform .52s ease-in';
      void dark.offsetWidth;
      from.root.style.transform = 'translate(' + (-dir[0] * dx) + 'px,' + (-dir[1] * dy) + 'px)';
      dark.style.opacity = 1;
      bar(fromColor, DARK, 520, p => p * p);
      setTimeout(() => {
        shut(from.root);
        this.restart(to);
        setPage(toColor, true);
        const m = $('meta[name=theme-color]');
        if (m) m.content = DARK;
        const r = to.root;
        open(r);
        r.style.transition = 'none';
        r.style.transform = 'translate(' + (dir[0] * dx) + 'px,' + (dir[1] * dy) + 'px)';
        void r.offsetWidth;
        r.style.transition = 'transform .6s ease-out';
        r.style.transform = '';
        dark.style.transition = 'opacity .6s ease-out';
        dark.style.opacity = 0;
        document.body.classList.remove('travel');
        bar(DARK, toColor, 600, p => 1 - (1 - p) * (1 - p));
        setTimeout(() => {
          dark.remove(); shut(r); this.traveling = false;
          if (m) m.content = toColor;
        }, 650);
      }, 530);
    },
    switchProfile() { Store.save(); this.restart(new Profiles()); },
    toggleHelp() {
      const c = this.current;
      if (c instanceof Help) this.backOne();
      else if (c instanceof Settings) this.replace(new Help(c.theme));
      else this.go(new Help(c ? c.theme : 'plain'));
    },
    toggleSettings() {
      const c = this.current;
      if (c instanceof Settings) this.backOne();
      else if (c instanceof Help) this.replace(new Settings(c.theme));
      else this.go(new Settings(c ? c.theme : 'plain'));
    }
  };

  class Screen {
    constructor(theme) {
      this.theme = theme;
      this.root = el('div', 'screen');
      this.timerText = ''; this.timerColor = null; this.timerClick = null; this.slide = null;
    }
    get t() { return THEMES[this.theme]; }
    enter(first) { }
    closed() { }
    key(k) { return false; }        // return true when handled
    onBack() { return false; }      // return true when the screen handled the back arrow itself
    wantsKeypad() { return false; }
    setTimer(text, color) {
      this.timerText = text; this.timerColor = color;
      if (Shell.current === this) Shell.applyTimer(this);
    }
  }

  // ================================================================ shared pieces
  function word(text, parent, act, own) {
    const w = el('div', 'word' + (act ? '' : ' off'), parent, text);
    if (own) themeVars(w, own);
    if (act) w.addEventListener('click', e => { e.stopPropagation(); act(); });
    return w;
  }

  // Current item big in the center; earlier items shrink and fade to the left.
  class Strip {
    constructor(parent) {
      this.el = el('div', 'strip', parent);
      this.sub = el('div', 'sub', this.el);
      this.blocks = new Map(); this.get = null; this.cur = 0; this.last = -1; this.max = 210; this.back = 16;
      new ResizeObserver(() => { if (this.get) this.layout(false); }).observe(this.el);
    }
    show(get, cur, anim) { this.get = get; this.cur = cur; this.layout(anim); this.last = cur; }
    clear() { for (const b of this.blocks.values()) b.remove(); this.blocks.clear(); this.get = null; this.last = -1; this.sub.textContent = ''; }
    layout(anim) {
      const w = this.el.clientWidth, h = this.el.clientHeight;
      if (!w || !h || !this.get) return;
      let S = Math.max(40, Math.min(this.max, h * 0.55));
      const cx = w / 2, cy = h / 2;
      const first = this.get(this.cur);
      if (first && first.card == null) { const fw = textWidth(first.text, S); if (fw > w * 0.8) S = Math.max(30, S * w * 0.8 / fw); }
      let left = 0;
      const keep = new Set();
      for (let d = 0; d <= this.back; d++) {
        const idx = this.cur - d;
        if (idx < 0) break;
        const it = this.get(idx);
        if (!it) break;
        const size = d === 0 ? S : S * 0.40 * Math.pow(0.88, d - 1);
        const op = d === 0 ? 1 : 0.45 * Math.pow(0.80, d - 1);
        const card = it.card != null;
        const tw = card ? cardW(size) : textWidth(it.text, size);
        const x = d === 0 ? cx - tw / 2 : left - (d === 1 ? S * 0.14 : size * 0.30) - tw;
        const y = card ? cy - cardH(size) / 2 : cy - size * 0.56;
        left = x;
        if (x + tw < -20) break;
        let b = this.blocks.get(idx);
        if (!b) {
          if (card) { b = el('img', 'card noanim', this.el); b.src = CardArt.get(it.card); b.alt = it.text; }
          else b = el('span', 'noanim', this.el);
          this.blocks.set(idx, b);
          if (anim) { place(b, idx > this.last ? x + S * 0.5 : x - size, y, size, 0); void b.offsetWidth; }
        }
        if (card) b.classList.toggle('cur', d === 0);
        else {
          b.textContent = it.text;
          b.style.color = it.color;
          b.style.textDecoration = it.bad ? 'line-through' : '';
        }
        b.classList.toggle('noanim', !anim);
        place(b, x, y, size, op);
        keep.add(idx);
        if (d === 0) {
          // the right answer under a wrong one shrinks to fit a narrow screen
          let ss = S * 0.3;
          const sw = textWidth(this.sub.textContent, ss);
          if (sw > w * 0.92) ss *= w * 0.92 / sw;
          this.sub.style.fontSize = ss + 'px';
          this.sub.style.left = (cx - textWidth(this.sub.textContent, ss) / 2) + 'px';
          this.sub.style.top = (cy + S * 0.42) + 'px';
        }
      }
      for (const [k, b] of this.blocks) {
        if (keep.has(k)) continue;
        this.blocks.delete(k);
        if (anim) {
          b.classList.remove('noanim');
          if (k > this.cur) b.style.left = (parseFloat(b.style.left) + S * 0.5) + 'px';
          b.style.opacity = 0;
          setTimeout(() => b.remove(), 200);
        } else b.remove();
      }
    }
  }
  function place(b, x, y, size, op) {
    b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.opacity = op;
    if (b.tagName === 'IMG') { b.style.width = cardW(size) + 'px'; b.style.height = cardH(size) + 'px'; b.style.opacity = op * (op < 1 ? 1.2 : 1); }
    else b.style.fontSize = size + 'px';
  }
  // a card picture is a bit taller than the digits would be
  const cardH = size => size * 1.15, cardW = size => cardH(size) * 500 / 750;

  // ================================================================ card pictures
  // The classic "English pattern" deck by Dmitry Fomin (Wikimedia Commons, CC0): cards/00.png - 51.png,
  // spades, hearts, diamonds, clubs; each ace, 2-10, jack, queen, king.
  const CardArt = { get(c) { return 'cards/' + String(c).padStart(2, '0') + '.png'; } };  class ScoreList {
    constructor(parent) { this.el = el('div', 'scores', parent); }
    show(list, hi, extra) {
      this.el.innerHTML = '';
      list.forEach((s, i) => this.row(i + 1, s, i === hi));
      if (extra) { el('div', 'sgap', this.el); this.row('', extra, true); }
    }
    row(rank, s, hi) {
      const r = el('div', 'srow' + (hi ? ' hi' : ''), this.el);
      el('span', 'rk', r, rank); el('span', 'n', r, s.N); el('span', 't', r, time(s.Secs));
    }
    set visible(v) { this.el.style.display = v ? '' : 'none'; }
  }

  // ================================================================ home: slices around a dial, in three worlds
  // Slot k runs from edge(k) to edge(k + 1), clockwise. Angles are measured in a square stretched over the screen,
  // so every slice gets a fair share of a wide (or tall) screen. With one slice it simply fills the screen.
  const TILT = -12 * Math.PI / 180;
  class Wheel {
    constructor(n) {
      this.n = Math.max(1, n); this.step = 2 * Math.PI / this.n;
      // six slices: the first sits at the top left; otherwise the first is centered at the top
      this.start = this.n === 6 ? TILT - 5 * Math.PI / 6 : TILT - Math.PI / 2 - this.step / 2;
    }
    edge(k) { return this.start + this.step * k; }
    mid(k) { return this.edge(k) + this.step / 2; }
    slotOf(a) {
      let t = (a - this.edge(0)) % (2 * Math.PI);
      if (t < 0) t += 2 * Math.PI;
      return Math.min(this.n - 1, Math.floor(t / this.step));
    }
    // where the middle must go for slot q to fill the screen, as [cx, cy]
    full(q) {
      if (this.n === 1) return [0.5, 0.5];
      const mx = Math.cos(this.mid(q)), my = Math.sin(this.mid(q));
      for (let m = 0; m < 60; m += 0.02) {
        const cx = 0.5 - mx * m, cy = 0.5 - my * m;
        let all = true;
        for (const [px, py] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const a = Math.atan2(py - cy, px - cx);
          let t = (a - this.edge(q)) % (2 * Math.PI);
          if (t < 0) t += 2 * Math.PI;
          if (this.slotOf(a) !== q || Math.min(t, this.step - t) < 0.03) { all = false; break; }
        }
        if (all) return [cx, cy];
      }
      return [0.5, 0.5];
    }
  }

  const SLOT_SIDE = [0, 1, 4, 3, 2, 5];   // the memory wheel: π, ♠, Fe, 🌐, #, Aa
  // each world: its slices, their signs, what each opens, and the ways to the other worlds
  const WORLDS = {
    memory: () => ({
      name: 'memory', theme: 'plain', slots: SLOT_SIDE.map(s => SIDES[s]),
      sign: (q, size) => sign(SLOT_SIDE[q], size), open: q => Menus.forSide(SLOT_SIDE[q]),
      keys: [0, 1, 2, 3, 4, 5].map(k => SLOT_SIDE.indexOf(k)),
      ways: [{ feet: true, corner: 'bl', to: 'games', dir: [-1, 1], key: 'g' }, { feet: false, corner: 'br', to: 'school', dir: [1, 1], key: 's' },
        { chip: true, corner: 'tl', to: 'casino', dir: [-1, -1], key: 'c' }]
    }),
    // the casino: blackjack (top) and roulette (bottom); holding the dial opens the ATM
    casino: () => ({
      name: 'casino', theme: 'casino', casino: true, slots: ['casino', 'casino'],
      sign: (q, size) => casinoSign(q, size), open: q => q === 0 ? new BlackjackScreen() : new RouletteScreen(),
      keys: [0, 1], ways: [{ chip: true, corner: 'br', to: 'memory', dir: [1, 1], key: 'c' }]
    }),
    games: () => ({
      name: 'games', theme: 'maze', slots: ['maze', 'tiles'],
      sign: (q, size) => q === 0 ? mazeIcon(size) : tilesIcon(size), open: q => q === 0 ? new MazeScreen() : new TilesScreen(),
      keys: [0, 1], ways: [{ feet: true, corner: 'tr', to: 'memory', dir: [1, -1], key: 'g' }]
    }),
    // school: subjects clockwise from the top: math, science, coding, then English and history (not built yet:
    // faint, they don't open, and the dial never lands on them)
    school: () => ({
      name: 'school', theme: 'school', chalk: true, slots: SUBJECTS.map(() => 'school'), active: SUBJECTS.map(ready),
      sign: (q, size) => schoolIcon(SUBJECTS[q], size * 0.92, true),
      open: q => new SubjectMenu(SUBJECTS[q]), keys: [0, 1, 2], ways: [{ feet: false, corner: 'tl', to: 'memory', dir: [-1, -1], key: 's' }]
    })
  };

  function mazeIcon(size) {
    const s = sv('svg', { viewBox: '0 0 100 100', width: size * 0.9, height: size * 0.9, fill: 'none', stroke: 'currentColor', 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    sv('path', { d: 'M8 8H92V92H24V24H76V76H40V40H58V58' }, s);
    return s;
  }
  function tilesIcon(size) {
    const s = sv('svg', { viewBox: '0 0 92 92', width: size * 0.86, height: size * 0.86, fill: 'currentColor' });
    for (let i = 0; i < 8; i++) sv('rect', { x: (i % 3) * 32, y: Math.floor(i / 3) * 32, width: 27, height: 27, rx: 5 }, s);
    return s;
  }
  // two small footprints, or a pencil: drawn pointing up, then turned toward their corner
  function wayIcon(feet, angle) {
    const s = sv('svg', { viewBox: '0 0 60 60', width: 54, height: 54, fill: 'currentColor' });
    // (the pencil is drawn lead-down, so it turns the other way round: the lead points where you go)
    const g = sv('g', { transform: 'rotate(' + (feet ? angle : angle + 180) + ' 30 ' + (feet ? 30 : 35) + ')' }, s);
    if (feet) {
      for (const [fx, fy] of [[22, 36], [38, 22]]) {
        const left = fx < 30;
        sv('ellipse', { cx: fx, cy: fy + 2, rx: 4.9, ry: 6.6 }, g);
        sv('ellipse', { cx: fx + (left ? 0.7 : -0.7), cy: fy + 10.5, rx: 3.7, ry: 4.6 }, g);
        const rad = [2.3, 1.7, 1.5, 1.35, 1.2];
        for (let k = 0; k < 5; k++) sv('ellipse', { cx: fx + (left ? 1 : -1) * (4.2 - k * 2.55), cy: fy - 6.7 + k * k * 0.32, rx: rad[k], ry: rad[k] * 1.12 }, g);
      }
    } else {
      sv('rect', { x: 25, y: 15, width: 10, height: 5, rx: 2 }, g);
      sv('rect', { x: 25, y: 21.5, width: 10, height: 2.2 }, g);
      sv('rect', { x: 25, y: 25.2, width: 10, height: 16 }, g);
      sv('path', { d: 'M25 42.6H35L31.6 50.5H28.4Z' }, g);
      sv('path', { d: 'M28.4 51.6H31.6L30 55Z' }, g);
    }
    return s;
  }

  class Home extends Screen {
    constructor(worldName) {
      const world = WORLDS[worldName || 'memory']();
      super(world.theme);
      this.world = world;
      this.n = world.slots.length;
      this.wheel = new Wheel(this.n);
      this.root.classList.add('home', 'w-' + world.name);
      if (world.chalk) { chalkBoard(this.root); this.spokes = sv('svg', { class: 'spokes chalkmask' }, this.root); }
      // the casino: a dark room with a faint gold lattice and gold lines between the games
      else if (world.casino) { el('div', 'casinofloor', this.root); this.spokes = sv('svg', { class: 'spokes gold' }, this.root); }
      else {
        this.svg = sv('svg', { class: 'quad' }, this.root);
        this.polys = world.slots.map(() => sv('polygon', {}, this.svg));
      }
      this.cx = 0.5; this.cy = 0.5; this.lit = -1; this.lift = 0; this.open = -1; this.busy = false; this.hot = -1;
      const big = innerWidth > 640 ? 100 : 62;
      this.glyphs = world.slots.map((th, q) => {
        const g = el('div', 'hglyph', this.root);
        themeVars(g, th);
        g.style.color = 'var(--ink)';
        g.style.fontSize = big + 'px';
        g.appendChild(world.sign(q, big));
        if (world.active && !world.active[q]) g.classList.add('off');   // not built yet: half rubbed out
        return g;
      });
      // the dial: a tap spins it; holding it down (or a right-click) opens the major system (memory world)
      this.dial = el('div', 'dial' + (world.name === 'memory' ? '' : world.casino ? ' gold' : ' dark'), this.root);
      if (world.casino) { Money.visit(); this.setTimer(Money.fmt(Money.wallet), GOLD); }   // today's $100, and the wallet up top
      this.needle = el('div', 'needle', this.dial);
      el('div', 'hub', this.dial);
      this.angle = -90; this.paintNeedle();
      let hold = 0;
      const cancel = () => { clearTimeout(hold); hold = 0; };
      this.dial.addEventListener('pointerdown', e => { e.stopPropagation(); cancel(); hold = setTimeout(() => { hold = 0; this.openMajor(); }, 550); });
      this.dial.addEventListener('pointerup', e => { e.stopPropagation(); if (hold) { cancel(); this.spin(); } });
      this.dial.addEventListener('pointerleave', cancel);
      this.dial.addEventListener('pointercancel', cancel);
      this.dial.addEventListener('click', e => e.stopPropagation());
      this.dial.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); cancel(); this.openMajor(); });
      // the ways to the other worlds, each in its corner, pointing that way
      this.ways = world.ways.map(w => {
        const b = el('div', 'way ' + w.corner, this.root);
        b.appendChild(w.chip ? chipWayIcon() : wayIcon(w.feet, Math.atan2(w.dir[1], w.dir[0]) * 180 / Math.PI + 90));
        b.addEventListener('click', e => { e.stopPropagation(); this.walk(w); });
        return b;
      });
      new ResizeObserver(() => { this.draw(); this.placeGlyphs(); }).observe(this.root);
      this.root.addEventListener('pointermove', e => {
        if (!canHover || this.busy) return;
        this.setHot(this.dial.contains(e.target) || this.ways.some(w => w.contains(e.target)) ? -1 : this.slotAt(e));
      });
      this.root.addEventListener('pointerleave', () => { if (!this.busy) this.setHot(-1); });
      this.root.addEventListener('click', e => this.openSlot(this.slotAt(e)));
    }
    size() { return [this.root.clientWidth || 1, this.root.clientHeight || 1]; }
    slotAt(e) {
      const r = this.root.getBoundingClientRect(), [w, h] = this.size();
      return this.wheel.slotOf(Math.atan2((e.clientY - r.top) / h - this.cy, (e.clientX - r.left) / w - this.cx));
    }
    isActive(q) { return !this.world.active || !!this.world.active[q]; }
    // chalk lines from the dial out to the frame, between the subjects
    drawSpokes() {
      const [w, h] = this.size(), s = this.spokes;
      s.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      s.innerHTML = '';
      if (this.n < 2) return;
      for (let k = 0; k < this.n; k++) {
        const a = this.wheel.edge(k); let dx = Math.cos(a) * w, dy = Math.sin(a) * h; const len = Math.hypot(dx, dy); dx /= len; dy /= len;
        sv('line', { x1: w / 2 + dx * 52, y1: h / 2 + dy * 52, x2: w / 2 + dx * (w + h), y2: h / 2 + dy * (w + h) }, s);
      }
    }
    draw() {
      if (this.spokes) this.drawSpokes();
      if (!this.svg) return;
      const [w, h] = this.size(), c = [this.cx * w, this.cy * h], L = 200;
      this.svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      for (let q = 0; q < this.n; q++) {
        const th = THEMES[this.world.slots[q]];
        const fill = q === this.lit && this.lift > 0 ? mix(th.home, th.bg, this.lift) : th.home;
        this.polys[q].setAttribute('fill', fill);
        // (one slice: drawn well past the edges, so it has no edge when the view moves between worlds)
        if (this.n === 1) { this.polys[q].setAttribute('points', -w + ',' + -h + ' ' + 2 * w + ',' + -h + ' ' + 2 * w + ',' + 2 * h + ' ' + -w + ',' + 2 * h); continue; }
        const pts = [c];
        for (let s = 0; s <= 2; s++) { const a = this.wheel.edge(q) + this.wheel.step * s / 2; pts.push([c[0] + Math.cos(a) * w * L, c[1] + Math.sin(a) * h * L]); }
        this.polys[q].setAttribute('points', pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
      }
    }
    signAt(q) {
      const [w, h] = this.size();
      if (this.n === 1) return [w / 2, h / 2 - Math.min(170, h * 0.22)];
      const a = this.wheel.mid(q);
      return [w / 2 + Math.cos(a) * w * 0.31, h / 2 + Math.sin(a) * h * 0.33];
    }
    placeGlyphs() {
      for (let q = 0; q < this.n; q++) {
        const g = this.glyphs[q], [x, y] = this.signAt(q);
        g.style.left = (x - g.offsetWidth / 2) + 'px';
        g.style.top = (y - g.offsetHeight / 2 - 8) + 'px';
      }
    }
    paintNeedle() { this.needle.style.transform = 'rotate(' + this.angle + 'deg)'; }
    setHot(q) {
      if (q >= 0 && !this.isActive(q)) q = -1;
      if (q === this.hot) return;
      if (this.hot >= 0) this.glyphs[this.hot].style.color = 'var(--ink)';
      this.hot = q;
      if (q >= 0) this.glyphs[q].style.color = 'var(--accent)';
    }
    // over to another world: the view walks off toward the corner, fades to dark, and the other home arrives
    walk(w) { if (!this.busy) Shell.travel(new Home(w.to), w.dir); }
    // the needle spins and slows down on a random side, which then opens
    spin() {
      if (this.busy) return;
      this.busy = true;
      const live = [...Array(this.n).keys()].filter(i => this.isActive(i)), q = live[Math.floor(Math.random() * live.length)], [w, h] = this.size(), [x, y] = this.signAt(q);
      const target = Math.atan2(y - h / 2, x - w / 2) * 180 / Math.PI;
      const from = this.angle % 360, to = from + 360 * 3 + (((target - from) % 360) + 360) % 360;
      const t0 = performance.now(), ms = 1700;
      const step = t => {
        const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 4);
        this.angle = from + (to - from) * e;
        this.paintNeedle();
        // light up each side as the needle passes it
        const r = this.angle * Math.PI / 180;
        this.setHot(this.wheel.slotOf(Math.atan2(Math.sin(r) * 200 / h, Math.cos(r) * 200 / w)));
        if (p < 1) { requestAnimationFrame(step); return; }
        this.angle = to % 360;
        this.setHot(q);
        setTimeout(() => { this.busy = false; if (Shell.current === this) this.openSlot(q); }, 300);
      };
      requestAnimationFrame(step);
    }
    // holding the dial: the major system (memory world) or the report card (school)
    openMajor() {
      if (this.busy) return;
      if (this.world.name === 'memory') Shell.go(new MajorScreen());
      else if (this.world.name === 'school') Shell.go(new ReportCard());
      else if (this.world.casino) Shell.go(new Atm());
    }
    // the chosen slice grows across the screen, then its menu drifts in from that side
    openSlot(q) {
      if (this.busy || q < 0 || !this.isActive(q)) return;
      this.open = q; this.busy = true;
      this.setHot(-1);
      const to = this.wheel.full(q), from = [this.cx, this.cy];
      this.glyphs.forEach((g, i) => { g.style.transition = 'color .15s, opacity ' + (i === q ? '.32s' : '.16s'); g.style.opacity = 0; });
      for (const x of [this.dial, ...this.ways]) x.style.opacity = 0;
      tween(420, p => { this.cx = from[0] + (to[0] - from[0]) * p; this.cy = from[1] + (to[1] - from[1]) * p; this.draw(); }, () => {
        this.busy = false;
        if (Shell.current !== this) return;
        setPage(THEMES[this.world.slots[q]].home, true);
        const m = this.world.open(q);
        if (this.n > 1) m.slide = [Math.cos(this.wheel.mid(q)), Math.sin(this.wheel.mid(q))];
        Shell.go(m);
      });
    }
    enter(first) {
      if (this.world.casino) this.setTimer(Money.fmt(Money.wallet), GOLD);   // the wallet, back from a table or the ATM
      if (first || this.open < 0) { this.draw(); return; }
      this.lit = this.open; this.open = -1;
      const from = [this.cx, this.cy];
      this.glyphs.forEach(g => { g.style.transition = 'color .15s, opacity .42s'; g.style.opacity = 1; });
      for (const x of [this.dial, ...this.ways]) x.style.opacity = 1;
      tween(420, p => { this.cx = from[0] + (0.5 - from[0]) * p; this.cy = from[1] + (0.5 - from[1]) * p; this.lift = 1 - p; this.draw(); });
    }
    // 1, 2, 3... open the sides; Space or Enter spins; M opens the major system; G / S walk to games / school
    key(k) {
      if (this.busy) return true;
      const i = +k - 1;
      if (k >= '1' && k <= '9' && i < this.world.keys.length) { this.openSlot(this.world.keys[i]); return true; }
      if (k === 'Enter' || k === ' ') { this.spin(); return true; }
      if ((k === 'm' || k === 'M') && this.world.name === 'memory') { this.openMajor(); return true; }
      const w = this.world.ways.find(x => x.key === k.toLowerCase());
      if (w) { this.walk(w); return true; }
      return false;
    }
  }

  // ================================================================ menus, help, settings
  class Menu extends Screen {
    constructor(theme, signIndex, labels, acts) {
      super(theme);
      this.acts = acts;
      const c = el('div', 'center', this.root);
      const g = el('div', 'mglyph', c);
      g.appendChild(sign(signIndex, 96));
      const row = el('div', 'row', c);
      labels.forEach((l, i) => word(l, row, () => acts[i]()));
    }
    key(k) {
      const i = +k - 1;
      if (k >= '1' && k <= '9' && i < this.acts.length) { this.acts[i](); return true; }
      return false;
    }
  }

  const Menus = {
    pi() { return new Menu('pi', 0, ['explore', 'test', 'levels'], [() => Shell.go(Menus.piExplore()), () => Shell.go(new PiTest()), () => Shell.go(Menus.piLevels())]); },
    cards() { return new Menu('cards', 1, ['test', 'levels'], [() => Shell.go(new CardRun(0)), () => Shell.go(Menus.cardLevels())]); },
    num() { return new Menu('num', 2, ['test', 'levels'], [() => Shell.go(new NumRun(0)), () => Shell.go(Menus.numLevels())]); },
    // the menu for a side (index in SIDES)
    forSide(i) { return [Menus.pi, Menus.cards, Menus.num, () => new GeoScreen(), Menus.elem, Menus.words][i](); },
    elem() { return new Menu('elem', 4, ['explore', 'test', 'levels'], [() => Shell.go(new ElemExplore()), () => Shell.go(Menus.elemTests()), () => Shell.go(Menus.elemLevels())]); },
    elemTests() {
      const modes = ['number', 'symbol', 'name', 'click'];
      return new Menu('elem', 4, modes, modes.map(m => () => Shell.go(new ElemQuiz(m, 0))));
    },
    elemLevels() {
      const d = Store.data;
      return new LevelGrid('elem', () => Atoms.levelCount, () => d.ElemUnlocked, n => Atoms.label(n), n => Store.getBest(d.ElemBest, n), n => Shell.go(new ElemQuiz(null, n)));
    },
    words() { return new Menu('words', 5, ['test', 'levels'], [() => Shell.go(new WordRun(0)), () => Shell.go(Menus.wordLevels())]); },
    wordLevels() {
      const d = Store.data;
      return new LevelGrid('words', () => Words.levels.length, () => d.WordUnlocked,
        n => Words.levels[n - 1][0] + '  ·  ' + clock(Words.levels[n - 1][1]), n => Store.getBest(d.WordBest, n), n => Shell.go(new WordRun(n)));
    },
    piExplore() {
      const d = Store.data;
      return new DigitExplore('pi', { text: '3', color: 'var(--ink)' }, Data.pi, () => d.PiPos, v => { d.PiPos = v; }, () => d.PiStep, v => { d.PiStep = v; });
    },
    piLevels() {
      const d = Store.data;
      return new LevelGrid('pi', () => Math.min(Math.floor(Data.pi.length / 10), Math.max(30, (Math.floor(d.PiUnlocked / 10) + 2) * 10)),
        () => d.PiUnlocked, null, n => Store.getBest(d.PiBest, n), n => Shell.go(new PiLevelRun(n)));
    },
    cardLevels() {
      const d = Store.data;
      return new LevelGrid('cards', () => Deck.levels.length, () => d.CardUnlocked,
        n => Deck.levels[n - 1][0] + '  ·  ' + clock(Deck.levels[n - 1][1]), n => Store.getBest(d.CardBest, n), n => Shell.go(new CardRun(n)));
    },
    numLevels() {
      const d = Store.data;
      return new LevelGrid('num', () => NumRun.levelCount, () => d.NumUnlocked, null, n => Store.getBest(d.NumBest, n), n => Shell.go(new NumRun(n)));
    }
  };

  class Help extends Screen {
    constructor(theme) {
      super(theme);
      const box = el('div', 'helptext', this.root);
      const inner = el('div', 'in', box);
      const signs = ['π', '♠', '#', '🌐', 'Fe', 'Aa'];
      for (const raw of (Data.help || '').split(/\r?\n/)) {
        const line = raw.trimEnd();
        if (!line) continue;
        if (line.startsWith('## ')) el('h2', null, inner, line.slice(3));
        else if (line.startsWith('# ')) {
          const h = line.slice(2), i = signs.indexOf(h);
          const e = el('h1', null, inner);
          if (i >= 0) { e.appendChild(sign(i, 40)); e.style.color = THEMES[SIDES[i]].accent; }
          else e.textContent = h;
        } else el('p', null, inner, line);
      }
    }
  }

  // Who is practicing: pick your name, type your 4-digit PIN. Each person has their own scores.
  // The first time someone logs in, the PIN they type becomes their PIN.
  class Profiles extends Screen {
    constructor() {
      super('plain');
      const c = el('div', 'center', this.root);
      this.glyph = el('div', 'mglyph', c);
      this.glyph.innerHTML = "<svg viewBox='0 0 24 24' width='84' height='84' fill='none' stroke='currentColor' stroke-width='1.3'><circle cx='12' cy='7.5' r='3.6'/><path d='M4.5 20.5c0-4 3.4-6.6 7.5-6.6s7.5 2.6 7.5 6.6z' stroke-linejoin='round'/></svg>";
      this.glyph.style.marginBottom = '36px';
      this.label = el('div', 'plabel', c);
      this.names = el('div', 'row pnames', c);
      this.dots = el('div', 'pdots', c);
      this.nameBox = el('div', 'pname', c);
      this.input = el('input', null, this.nameBox);
      for (const [k, v] of [['autocomplete', 'off'], ['autocorrect', 'off'], ['autocapitalize', 'words'], ['spellcheck', 'false'], ['enterkeyhint', 'go'], ['maxlength', '20']]) this.input.setAttribute(k, v);
      this.input.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        e.stopPropagation();   // the Enter belongs to this box only
        const prof = Store.addProfile(this.input.value);
        if (!prof) { this.shake(this.nameBox); return; }
        this.chosen = prof;
        this.input.blur();
        this.showPin();
      });
      this.bar = el('div', 'tabs bottom', this.root);
      this.st = 'pick'; this.removing = false; this.chosen = null; this.typed = ''; this.busy = false;
    }
    enter(first) { if (first) this.showPick(); }
    wantsKeypad() { return this.st === 'pin'; }
    show(part) {
      this.glyph.style.display = part === 'pick' || part === 'new' ? '' : 'none';
      this.names.style.display = part === 'pick' ? '' : 'none';
      this.dots.style.display = part === 'pin' ? '' : 'none';
      this.label.style.display = part === 'pin' && this.label.textContent ? '' : 'none';
      this.nameBox.style.display = part === 'new' ? '' : 'none';
      this.st = part;
      Shell.refreshKeypad();
    }
    showPick() {
      this.chosen = null; this.typed = '';
      this.setTimer('', null);
      this.names.innerHTML = '';
      for (const prof of Store.list.profiles) {
        const w = word(prof.name, this.names, () => { this.chosen = prof; this.showPin(); });
        if (this.removing) w.style.color = ERR;
      }
      if (!this.removing) { const add = word('+', this.names, () => this.showNew()); add.style.color = 'var(--mute)'; }
      this.bar.innerHTML = '';
      if (Store.list.profiles.length) {
        const t = el('div', 'tab' + (this.removing ? ' on' : ''), this.bar, 'remove');
        t.addEventListener('click', e => { e.stopPropagation(); this.removing = !this.removing; this.showPick(); });
      }
      this.show('pick');
    }
    showNew() {
      this.bar.innerHTML = '';
      this.input.value = '';
      this.show('new');
      this.input.focus();
    }
    showPin() {
      this.typed = '';
      this.bar.innerHTML = '';
      this.setTimer(this.chosen.name, 'var(--ink)');
      // one word over the dots: "new" when this PIN is being set, "remove" when removing
      this.label.textContent = this.removing ? 'remove' : Store.hasPin(this.chosen) ? '' : 'new';
      this.label.style.color = this.removing ? ERR : 'var(--mute)';
      this.paint(false);
      this.show('pin');
    }
    paint(bad) {
      this.dots.innerHTML = '';
      for (let i = 0; i < 4; i++) el('span', (i < this.typed.length ? 'on' : '') + (bad ? ' bad' : ''), this.dots);
    }
    shake(e) { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); }
    digit(d) {
      if (this.st !== 'pin' || this.busy || this.typed.length >= 4) return;
      this.typed += d;
      this.paint(false);
      if (this.typed.length < 4) return;
      const p = this.chosen;
      if (this.removing) {
        if (Store.hasPin(p) && !Store.checkPin(p, this.typed)) { this.wrong(); return; }
        Store.removeProfile(p);
        if (Store.current && Store.current.toLowerCase() === p.name.toLowerCase()) Store.current = '';
        this.removing = this.removing && Store.list.profiles.length > 0;
        this.showPick();
        return;
      }
      if (!Store.hasPin(p)) Store.setPin(p, this.typed);
      else if (!Store.checkPin(p, this.typed)) { this.wrong(); return; }
      Store.use(p.name);
      Shell.restart(new Home());
    }
    wrong() {
      this.busy = true;
      this.paint(true);
      this.shake(this.dots);
      setTimeout(() => { this.busy = false; this.typed = ''; this.paint(false); }, 450);
    }
    key(k) {
      if (this.st === 'pin') {
        if (k >= '0' && k <= '9') this.digit(k);
        else if (k === 'Backspace' && this.typed && !this.busy) { this.typed = this.typed.slice(0, -1); this.paint(false); }
        else if (k === 'Escape' || (k === 'Enter' && !this.typed)) this.showPick();
        else return k === 'Enter';
        return true;
      }
      if (this.st === 'new' && k === 'Escape') { this.showPick(); return true; }
      if (this.st === 'pick') {
        const i = +k - 1;
        if (k >= '1' && k <= '9' && i < Store.list.profiles.length) { this.chosen = Store.list.profiles[i]; this.showPin(); return true; }
        if ((k === 'Enter' || k === ' ') && !this.removing) {
          this.chosen = Store.find(Store.list.last) || Store.list.profiles[0];
          if (this.chosen) { this.showPin(); return true; }
        }
        if (k === 'Escape' && this.removing) { this.removing = false; this.showPick(); return true; }
      }
      return false;
    }
    onBack() { if (this.st !== 'pick' || this.removing) { this.removing = false; this.showPick(); return true; } return false; }
  }
  // Settings: reset progress for one side or all of it. Two taps so nothing is lost by accident.
  class Settings extends Screen {
    constructor(theme) {
      super(theme);
      const c = el('div', 'center', this.root);
      const g = el('div', 'mglyph', c);
      g.innerHTML = $('#cog').innerHTML;
      g.firstElementChild.setAttribute('width', 84); g.firstElementChild.setAttribute('height', 84);
      g.style.marginBottom = '40px';
      this.row = el('div', 'row', c);
      this.stage = 0; this.armed = -1; this.timerId = 0;
      this.to(0);
    }
    to(s) { this.stage = s; if (s < 2) this.armed = -1; this.build(); }
    arm(k) { this.armed = k; this.stage = 2; this.build(); }
    build() {
      const row = this.row;
      row.innerHTML = '';
      if (this.stage === 0) {
        word('reset', row, () => this.to(1));
        // satellite map on / off (lit in the accent color when on)
        const w = word('satellite', row, () => this.toggleSat());
        w.style.color = Store.data.Satellite ? THEMES.geo.accent : 'var(--mute)';
        return;
      }
      if (this.stage === 3) { const w = word('done', row, null); w.style.color = OK; return; }
      // the memory sides' signs, then the other games, school, and everything
      const n = SIDES.length, extra = ['games', 'school', 'all'];
      for (let i = 0; i < n + extra.length; i++) {
        if (this.stage === 2 && i === this.armed) {
          const w = word('sure?', row, () => this.confirm());
          w.style.color = ERR;
          continue;
        }
        // the other games and school show their pictures: the footprints and the pencil
        const pic = i === n || i === n + 1;
        const w = word(i < n || pic ? '' : extra[i - n], row, () => this.arm(i), i < n ? SIDES[i] : null);
        w.classList.add('rs');
        if (i < n) { w.appendChild(sign(i, 34)); w.style.fontWeight = 500; w.style.display = 'flex'; w.style.alignItems = 'center'; }
        if (pic) {
          const s = wayIcon(i === n, i === n ? 0 : -135);
          s.setAttribute('width', 42); s.setAttribute('height', 42);
          w.appendChild(s); w.style.display = 'flex'; w.style.alignItems = 'center';
        }
        if (this.stage === 2) w.style.color = 'var(--faint)';
      }
    }
    confirm() {
      if (this.stage !== 2) return;
      const n = SIDES.length, a = this.armed, all = a === n + 2;
      // all: every score there is, the major system drills' bests too (your 00-99 words stay)
      if (all) { Store.data.MajorBest = {}; Store.data.Casino = casinoStats(); }   // (casino money stays)
      Store.reset(all || a === 0, all || a === 1, all || a === 2, all || a === 3, all || a === 4, all || a === 5, all || a === n, all || a === n + 1);
      this.to(3);
      this.timerId = setTimeout(() => this.to(0), 1100);
    }
    toggleSat() { Store.data.Satellite = !Store.data.Satellite; Store.save(); this.build(); }
    closed() { clearTimeout(this.timerId); }
    key(k) {
      if (k === 'Escape' && (this.stage === 1 || this.stage === 2)) { this.to(this.stage - 1); return true; }
      if (this.stage === 0 && (k === '1' || k === 'Enter' || k === ' ')) { this.to(1); return true; }
      if (this.stage === 0 && k === '2') { this.toggleSat(); return true; }
      if ((this.stage === 1 || this.stage === 2) && k >= '1' && k <= '9') { this.arm(+k - 1); return true; }
      if (this.stage === 2 && k === 'Enter') { this.confirm(); return true; }
      return false;
    }
  }

  // ================================================================ digits
  function randomDigits(n) {
    const a = new Array(n);
    for (let i = 0; i < n; i++) a[i] = String.fromCharCode(48 + Math.floor(Math.random() * 10));
    return a.join('');
  }

  // Digits one at a time, in groups of 5 or 10, or a page of 100, with the 1 / 5 / 10 / page choice.
  // place = position of the first digit on screen, from 1 (0 = the lead item, PI's 3).
  class DigitBrowser {
    constructor(parent, lead, tabsWhere) {
      this.lead = lead; this.src = ''; this.len = 0; this.place = 0; this.step = 1;
      this.view = el('div', 'screen', parent);
      this.strip = new Strip(this.view);
      this.page = el('div', 'page', this.view);
      this.rows = el('div', 'rows', this.page);
      this.tabs = el('div', 'tabs ' + tabsWhere, parent);
      this.tabEls = [1, 5, 10, 100].map((s, i) => {
        const t = el('div', 'tab', this.tabs, ['1', '5', '10', 'page'][i]);
        t.addEventListener('click', e => { e.stopPropagation(); this.setStep(s); });
        return t;
      });
      this.moved = null; this.stepChanged = null;
      new ResizeObserver(() => { if (this.paged && this.len) this.buildPage(0); }).observe(this.page);
    }
    get paged() { return this.step === 100; }
    get minUnit() { return this.paged ? 0 : this.lead ? 0 : 1; }
    get maxUnit() { return this.paged ? Math.max(0, Math.floor((this.len - 1) / 100)) : Math.ceil(this.len / this.step); }
    unitOf(p) {
      if (this.paged) return Math.floor(Math.max(0, p - 1) / 100);
      if (p <= 0) return this.lead ? 0 : 1;
      return Math.floor((p - 1) / this.step) + 1;
    }
    placeOf(u) { return this.paged ? u * 100 + 1 : u <= 0 ? 0 : (u - 1) * this.step + 1; }
    get unit() { return this.unitOf(this.place); }
    get lastShown() {
      if (!this.len) return 0;
      if (this.paged) return Math.min(this.len, this.place + 99);
      return this.place <= 0 ? 0 : Math.min(this.len, this.place + this.step - 1);
    }
    item(u) {
      if (u === 0) return this.lead;
      const from = (u - 1) * this.step;
      if (u < 0 || from >= this.len) return null;
      return { text: this.src.substr(from, Math.min(this.step, this.len - from)), color: 'var(--ink)' };
    }
    load(digits, count, place, step) {
      this.src = digits || ''; this.len = Math.min(count, this.src.length);
      this.step = [1, 5, 10, 100].indexOf(step) >= 0 ? step : 1;
      this.place = this.placeOf(this.unitOf(Math.max(0, Math.min(this.len, place))));
      this.strip.clear();
      this.paintTabs();
      this.show(0, false);
    }
    clear() { this.strip.clear(); this.rows.innerHTML = ''; this.src = ''; this.len = 0; }
    show(dir, anim) {
      this.strip.el.style.visibility = this.paged ? 'hidden' : '';
      this.page.style.visibility = this.paged ? '' : 'hidden';
      if (!this.len) return;
      if (this.paged) this.buildPage(anim ? dir : 0);
      else this.strip.show(u => this.item(u), this.unitOf(this.place), anim);
      if (this.moved) this.moved();
    }
    buildPage(dir) {
      const from = this.unitOf(this.place) * 100, rows = this.rows;
      rows.innerHTML = '';
      const w = this.page.clientWidth || 300, h = this.page.clientHeight || 500;
      const size = Math.max(14, Math.min(42, w / 13.6, h / 14.5));
      rows.style.fontSize = size + 'px';
      for (let r = 0; r < 10 && from + r * 10 < this.len; r++) {
        const row = el('div', 'r' + (r === 5 ? ' gap' : ''), rows);
        for (let c = 0; c < 10; c++) {
          const i = from + r * 10 + c;
          el('div', 'd' + (c === 5 ? ' g' : ''), row, i < this.len ? this.src[i] : '');
        }
      }
      if (dir) {
        rows.style.transition = 'none';
        rows.style.transform = 'translateX(' + (dir > 0 ? 30 : -30) + 'px)';
        rows.style.opacity = 0.15;
        void rows.offsetWidth;
        rows.style.transition = '';
        rows.style.transform = ''; rows.style.opacity = 1;
      }
    }
    toUnit(u) {
      u = Math.max(this.minUnit, Math.min(this.maxUnit, u));
      const was = this.unitOf(this.place);
      if (u === was && this.placeOf(u) === this.place) return;
      this.place = this.placeOf(u);
      this.show(u - was, Math.abs(u - was) <= 3);
    }
    next() { this.toUnit(this.unit + 1); }
    prev() { this.toUnit(this.unit - 1); }
    jumpTo(p) { this.toUnit(this.unitOf(Math.max(0, Math.min(this.len, p)))); }
    setStep(s) {
      if (s === this.step) return;
      this.step = s;
      this.place = this.placeOf(this.unitOf(this.place));
      this.strip.clear();
      this.paintTabs();
      this.show(0, false);
      if (this.stepChanged) this.stepChanged();
    }
    cycleStep(dir) { const i = [1, 5, 10, 100].indexOf(this.step) + dir; if (i >= 0 && i < 4) this.setStep([1, 5, 10, 100][i]); }
    paintTabs() { [1, 5, 10, 100].forEach((s, i) => this.tabEls[i].classList.toggle('on', s === this.step)); }
    nav(k) {
      if (k === 'ArrowRight' || k === ' ') this.next();
      else if (k === 'ArrowLeft' || k === 'Backspace') this.prev();
      else if (k === 'ArrowUp') this.cycleStep(1);
      else if (k === 'ArrowDown') this.cycleStep(-1);
      else return false;
      return true;
    }
  }

  // Explore: PI's digits, or a fresh run of random ones.
  class DigitExplore extends Screen {
    constructor(theme, lead, digits, getPos, setPos, getStep, setStep) {
      super(theme);
      this.digits = digits; this.getPos = getPos; this.getStep = getStep;
      this.b = new DigitBrowser(this.root, lead, 'top');
      const box = el('div', 'posbox', this.root);
      this.pos = el('input', null, box);
      this.pos.setAttribute('inputmode', 'numeric');
      this.pos.setAttribute('enterkeyhint', 'go');
      this.pos.addEventListener('focus', () => setTimeout(() => this.pos.select(), 0));
      this.pos.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        const n = parseInt(this.pos.value.replace(/\D/g, ''), 10);
        if (!isNaN(n)) this.b.jumpTo(n);
        this.pos.blur();
        e.preventDefault();
        e.stopPropagation();
      });
      this.pos.addEventListener('blur', () => { this.pos.value = fmt(this.b.place); });
      this.b.moved = () => { this.pos.value = fmt(this.b.place); setPos(this.b.place); };
      this.b.stepChanged = () => setStep(this.b.step);
      swipeTap(this.b.view, () => this.b.next(), () => this.b.prev());
      this.root.addEventListener('wheel', e => { if (e.deltaY > 0) this.b.next(); else if (e.deltaY < 0) this.b.prev(); }, { passive: true });
    }
    enter(first) { if (first) requestAnimationFrame(() => this.b.load(this.digits, this.digits.length, this.getPos(), this.getStep())); }
    closed() { Store.save(); }
    key(k) {
      if (this.b.nav(k)) return true;
      if (k === 'Enter') this.b.next();
      else if (k === 'PageDown') this.b.jumpTo(this.b.place + 100);
      else if (k === 'PageUp') this.b.jumpTo(this.b.place - 100);
      else if (k === 'Home') this.b.jumpTo(0);
      else return false;
      return true;
    }
  }

  const digitItem = c => ({ text: c, color: 'var(--ink)' });

  class PiTest extends Screen {
    constructor() {
      super('pi');
      this.strip = new Strip(this.root);
      this.list = new ScoreList(this.root);
      this.items = []; this.st = 'ready'; this.typed = 0; this.start = 0;
      this.tick = 0;
    }
    get(i) { return this.items[i] || null; }
    enter(first) { if (first || this.st === 'ready') requestAnimationFrame(() => this.reset()); }
    closed() { clearInterval(this.tick); }
    wantsKeypad() { return true; }
    reset() {
      this.st = 'ready'; this.typed = 0;
      this.items = [digitItem('3')];
      this.strip.clear();
      this.strip.show(i => this.get(i), 0, false);
      this.setTimer('0:00', null);
      this.list.show(Store.data.PiTest, -1, null);
      this.listing(true);
    }
    listing(on) { this.list.visible = on; this.root.classList.toggle('listing', on); }
    digit(c) {
      if (this.st === 'done' || this.typed >= Data.pi.length) return;
      if (this.st === 'ready') {
        this.st = 'run'; this.start = secsNow();
        this.tick = setInterval(() => this.setTimer(clock(secsNow() - this.start), null), 100);
        this.listing(false);
      }
      const want = Data.pi[this.typed];
      if (c === want) {
        this.typed++;
        this.items.push(digitItem(c));
        this.strip.show(i => this.get(i), this.items.length - 1, true);
        if (this.typed === Data.pi.length) this.finish();
      } else {
        this.items.push({ text: c, color: ERR, bad: true });
        this.strip.sub.textContent = want;
        this.strip.show(i => this.get(i), this.items.length - 1, true);
        this.finish();
      }
    }
    finish() {
      this.st = 'done'; clearInterval(this.tick);
      const secs = Math.round((secsNow() - this.start) * 10) / 10;
      this.setTimer(time(secs), null);
      const s = { N: this.typed, Secs: secs, Date: stamp() };
      let rank = -1;
      if (this.typed > 0) { rank = Store.add(Store.data.PiTest, s); Store.save(); }
      this.list.show(Store.data.PiTest, rank, rank < 0 ? s : null);
      this.listing(true);
    }
    key(k) {
      if (k >= '0' && k <= '9') { this.digit(k); return true; }
      if ((k === 'Enter' || k === ' ') && this.st === 'done') { this.reset(); return true; }
      return false;
    }
  }

  class PiLevelRun extends Screen {
    constructor(level) {
      super('pi');
      this.level = level;
      this.strip = new Strip(this.root);
      this.chunk = el('div', 'chunk', this.root);
      const from = (level - 1) * 10;
      for (let i = from; i < from + 10 && i < Data.pi.length; i++) el('span', i - from === 5 ? 'g' : null, this.chunk, Data.pi[i]);
      this.chunk.addEventListener('click', () => this.key('Enter'));
      this.items = []; this.st = 'study'; this.typed = 0; this.started = false; this.tick = 0;
    }
    get goal() { return this.level * 10; }
    get(i) { return this.items[i] || null; }
    enter(first) { if (first) this.study(); }
    closed() { clearInterval(this.tick); }
    wantsKeypad() { return true; }
    study() {
      this.st = 'study'; clearInterval(this.tick);
      this.strip.clear();
      this.strip.el.style.visibility = 'hidden';
      this.chunk.style.visibility = '';
      this.setTimer('', null);
    }
    begin() {
      this.st = 'run'; this.typed = 0; this.started = false;
      this.chunk.style.visibility = 'hidden';
      this.strip.el.style.visibility = '';
      this.items = [digitItem('3')];
      this.strip.clear();
      this.strip.show(i => this.get(i), 0, false);
      this.setTimer('0:00', null);
    }
    digit(c) {
      if (this.st === 'study') this.begin();
      if (this.st !== 'run') return;
      if (!this.started) { this.started = true; this.start = secsNow(); this.tick = setInterval(() => this.setTimer(clock(secsNow() - this.start), null), 100); }
      const want = Data.pi[this.typed];
      if (c === want) {
        this.typed++;
        this.items.push(digitItem(c));
        this.strip.show(i => this.get(i), this.items.length - 1, true);
        if (this.typed >= this.goal) this.end(true);
      } else {
        this.items.push({ text: c, color: ERR, bad: true });
        this.strip.sub.textContent = want;
        this.strip.show(i => this.get(i), this.items.length - 1, true);
        this.end(false);
      }
    }
    end(pass) {
      clearInterval(this.tick);
      const secs = Math.round((secsNow() - this.start) * 10) / 10;
      this.st = pass ? 'pass' : 'fail';
      this.setTimer(time(secs), pass ? OK : ERR);
      if (pass) {
        Store.best(Store.data.PiBest, this.level, secs);
        Store.data.PiUnlocked = Math.max(Store.data.PiUnlocked, this.level + 1);
        Store.save();
      }
    }
    key(k) {
      if (k >= '0' && k <= '9') { this.digit(k); return true; }
      if (k !== 'Enter' && k !== ' ') return false;
      if (this.st === 'study') this.begin();
      else if (this.st === 'fail') this.study();
      else if (this.st === 'pass') Shell.backOne();   // back to the level tiles
      return true;
    }
  }

  // ================================================================ level tiles
  class LevelGrid extends Screen {
    constructor(theme, total, unlocked, sub, best, start) {
      super(theme);
      Object.assign(this, { total, unlocked, sub, best, start });
      this.box = el('div', 'tiles', this.root);
      this.wrap = el('div', 'wrap', this.box);
    }
    enter() {
      const wrap = this.wrap, tot = this.total(), un = this.unlocked();
      wrap.innerHTML = '';
      let next = null;
      for (let n = 1; n <= tot; n++) {
        const state = n < un ? 'done' : n === un ? 'next' : 'locked';
        const t = el('div', 'tile ' + state, wrap);
        el('div', 'n', t, n);
        if (this.sub) el('div', 's', t, this.sub(n));
        const bt = this.best(n);
        if (bt != null) el('div', 'b', t, time(bt));
        if (state !== 'locked') t.addEventListener('click', () => this.start(n));
        if (state === 'next') next = t;
      }
      if (next) requestAnimationFrame(() => { const r = next.offsetTop - this.box.clientHeight / 2; if (r > 0) this.box.scrollTop = r; });
    }
    key(k) {
      if (k !== 'Enter' && k !== ' ') return false;
      this.start(Math.min(this.unlocked(), this.total()));
      return true;
    }
  }

  // ================================================================ cards
  const Deck = {
    ranks: ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'],
    suits: ['♠︎', '♥︎', '♦︎', '♣︎'],
    name(c) { return this.ranks[c % 13] + this.suits[Math.floor(c / 13)]; },
    color(c) { const s = Math.floor(c / 13); return s === 1 || s === 2 ? 'var(--suit)' : 'var(--ink)'; },
    item(c) { return { text: this.name(c), color: this.color(c), card: c }; },
    shuffled() { const d = []; for (let i = 0; i < 52; i++) d.push(i); return shuffle(d); },
    rankOf(k) {
      k = k.toLowerCase();
      if (k === 'a') return 0;
      if (k >= '2' && k <= '9') return +k - 1;
      if (k === '0' || k === 't') return 9;
      return { j: 10, q: 11, k: 12 }[k] != null ? { j: 10, q: 11, k: 12 }[k] : -1;
    },
    suitOf(k) { return { s: 0, h: 1, d: 2, c: 3 }[k.toLowerCase()] != null ? { s: 0, h: 1, d: 2, c: 3 }[k.toLowerCase()] : -1; },
    levels: [[5, 30], [7, 35], [10, 45], [13, 55], [16, 65], [20, 80], [26, 100], [32, 120], [39, 140], [46, 160], [52, 180], [52, 150], [52, 120], [52, 90], [52, 60], [52, 45], [52, 30]]
  };
  const DURATIONS = [30, 60, 120, 300, 600];

  // The pieces cards and numbers share: ready screen with ▶ and top 10, a memorize timer, a result view.
  class TimedRun extends Screen {
    constructor(theme, level, store) {
      super(theme);
      this.level = level; this.store = store;
      this.st = 'ready'; this.passed = false; this.start = 0; this.memoSecs = 0; this.tick = 0;
      this.timerClick = () => {
        if (this.st === 'ready' && this.level === 0) this.stepDuration(1);
        else if (this.st === 'memo') this.startRecall();      // tap the timer to go to the test early
      };
      this.result = el('div', 'result', this.root);
      this.result.addEventListener('click', () => { if (this.st === 'result') this.key('Enter'); });
      this.big = el('div', 'big', this.result);
      this.review = el('div', 'review', this.result);
      this.play = el('div', 'play', this.root, '▶');
      this.play.addEventListener('click', () => this.startMemo());
      this.list = new ScoreList(this.root);
    }
    get secKey() { return String(this.seconds); }
    get scores() { const t = Store.data[this.store.test]; if (!t[this.secKey]) t[this.secKey] = []; return t[this.secKey]; }
    enter(first) { if (first || this.st === 'ready') this.ready(); }
    closed() { clearInterval(this.tick); }
    stepDuration(dir) {
      let i = DURATIONS.indexOf(this.seconds); if (i < 0) i = 1;
      this.seconds = DURATIONS[(i + dir + DURATIONS.length) % DURATIONS.length];
      Store.data[this.store.secs] = this.seconds; Store.save();
      this.list.show(this.scores, -1, null);
      this.setTimer(clock(this.seconds), null);
    }
    // stripResult: this run ends like the PI test (the strip stays, with the wrong one struck through)
    get stripResult() { return false; }
    showList(on) {
      this.list.visible = on;
      const strip = this.stripResult;
      if (on && this.st === 'result' && innerWidth <= 640 && !strip) this.result.appendChild(this.list.el);
      else if (this.list.el.parentNode !== this.root) this.root.appendChild(this.list.el);
      this.result.classList.toggle('withlist', on && this.st === 'result');
      // phones: the strip moves up above the top 10
      this.root.classList.toggle('listing', strip && on && this.st === 'result');
    }
    // a tap anywhere after a run that ended like the PI test: go again
    tapAfter() { this.root.addEventListener('click', () => { if (this.st === 'result' && this.stripResult) this.afterResult(); }); }
    beginMemoClock() {
      this.start = secsNow();
      clearInterval(this.tick);
      this.tick = setInterval(() => this.onTick(), 100);
      this.onTick();
    }
    onTick() {
      if (this.st !== 'memo') return;
      const rem = this.seconds - (secsNow() - this.start);
      if (rem <= 0) { this.startRecall(); return; }
      this.setTimer(clock(Math.ceil(rem)), rem <= 5 ? 'var(--ink)' : null);
    }
    stopMemoClock() {
      clearInterval(this.tick);
      this.memoSecs = Math.round(Math.min(this.seconds, secsNow() - this.start) * 10) / 10;
      this.setTimer(time(this.memoSecs), null);
    }
    finishResult(score, count) {
      this.big.textContent = score;
      if (this.level === 0) {
        const s = { N: score, Secs: this.memoSecs, Date: stamp() };
        const rank = score > 0 ? Store.add(this.scores, s) : -1;
        this.list.show(this.scores, rank, rank < 0 ? s : null);
        this.big.style.color = 'var(--ink)';
        this.setTimer(time(this.memoSecs), null);
      } else {
        this.passed = score === count;
        this.big.style.color = this.passed ? OK : 'var(--ink)';
        this.setTimer(time(this.memoSecs), this.passed ? OK : ERR);
        if (this.passed) {
          Store.best(Store.data[this.store.best], this.level, this.memoSecs);
          Store.data[this.store.unlocked] = Math.max(Store.data[this.store.unlocked], Math.min(this.level + 1, this.store.levels + 1));
        }
      }
      Store.save();
    }
    afterResult() {
      if (this.level > 0 && this.passed) Shell.backOne();   // back to the level tiles
      else this.ready();
    }
  }

  class CardRun extends TimedRun {
    constructor(level) {
      super('cards', level, { test: 'CardTest', secs: 'CardSecs', best: 'CardBest', unlocked: 'CardUnlocked', levels: Deck.levels.length });
      if (level > 0) { this.count = Deck.levels[level - 1][0]; this.seconds = Deck.levels[level - 1][1]; }
      else { this.count = 52; this.seconds = Store.data.CardSecs; }
      this.picks = []; this.deck = []; this.cur = 0; this.maxSeen = 0; this.pendingRank = -1;
      this.stripBox = el('div', 'recallstrip', this.root);
      this.stripBox.style.bottom = '0';
      this.strip = new Strip(this.stripBox);
      swipeTap(this.stripBox, () => this.next(), () => this.prev());
      this.gridBox = el('div', 'cardgrid', this.root);
      this.grid = el('div', 'grid', this.gridBox);
      this.cells = [];
      const portrait = innerWidth <= 640;
      const order = [];
      if (portrait) { for (let r = 0; r < 13; r++) for (let s = 0; s < 4; s++) order.push(s * 13 + r); }
      else for (let c = 0; c < 52; c++) order.push(c);
      for (const c of order) {
        // computer: small whole cards; phone: the top corner of each card, like a fanned hand, so 13 rows fit
        const cell = el('div', 'c ' + (portrait ? 'crop' : 'pic'), this.grid);
        const im = el('img', null, cell); im.src = CardArt.get(c); im.alt = Deck.name(c);
        cell.addEventListener('click', e => { e.stopPropagation(); this.pick(c); });
        this.cells[c] = cell;
      }
      this.done = el('div', 'done', this.gridBox, '✓');
      this.done.addEventListener('click', e => { e.stopPropagation(); this.submit(); });
      this.root.insertBefore(this.result, null);
      this.wrong = null;
      this.tapAfter();
    }
    // the test (not a level) ends on the first wrong card, like the PI test
    get stripResult() { return this.level === 0; }
    only(s) {
      this.st = s;
      const stripRes = s === 'result' && this.stripResult;
      this.stripBox.style.display = s === 'memo' || s === 'recall' || stripRes ? '' : 'none';
      this.stripBox.style.bottom = s === 'recall' ? (this.gridBox.offsetHeight + 60) + 'px' : '0';
      this.gridBox.style.display = s === 'recall' ? '' : 'none';
      if (s === 'recall') this.stripBox.style.bottom = (this.gridBox.offsetHeight + 60) + 'px';
      this.result.style.display = s === 'result' && !stripRes ? '' : 'none';
      this.play.style.display = s === 'ready' ? '' : 'none';
      this.showList(this.level === 0 && (s === 'ready' || s === 'result'));
    }
    ready() {
      clearInterval(this.tick);
      this.only('ready');
      this.strip.clear();
      if (this.level === 0) this.list.show(this.scores, -1, null);
      this.setTimer(clock(this.seconds), null);
      this.timerClickOn();
    }
    timerClickOn() { Shell.applyTimer(this); }
    memoItem(i) { return i >= 0 && i < this.count ? Deck.item(this.deck[i]) : null; }
    pickItem(i) {
      if (i === this.picks.length && this.wrong) return this.wrong;
      return i >= 0 && i < this.picks.length ? Deck.item(this.picks[i]) : null;
    }
    startMemo() {
      this.deck = Deck.shuffled();
      this.cur = 0; this.maxSeen = 0; this.picks = [];
      this.only('memo');
      this.strip.clear();
      this.strip.max = 220;
      this.strip.show(i => this.memoItem(i), 0, false);
      this.beginMemoClock();
    }
    next() { if (this.st !== 'memo' || this.cur >= this.count - 1) return; this.cur++; this.maxSeen = Math.max(this.maxSeen, this.cur); this.strip.show(i => this.memoItem(i), this.cur, true); }
    prev() { if (this.st !== 'memo' || this.cur <= 0) return; this.cur--; this.strip.show(i => this.memoItem(i), this.cur, true); }
    startRecall() {
      if (this.st !== 'memo') return;
      this.stopMemoClock();
      this.only('recall');
      this.strip.clear();
      this.strip.max = 130;
      this.picks = []; this.pendingRank = -1; this.wrong = null;
      for (const c of this.cells) c.classList.remove('used');
    }
    pick(c) {
      if (this.st !== 'recall' || this.picks.indexOf(c) >= 0) return;
      // test: the first wrong card ends it, struck through in red with the right card in green under it
      if (this.level === 0 && c !== this.deck[this.picks.length]) {
        this.wrong = { text: Deck.name(c), color: ERR, bad: true };
        this.strip.sub.textContent = Deck.name(this.deck[this.picks.length]);
        this.strip.show(i => this.pickItem(i), this.picks.length, true);
        this.submit();
        return;
      }
      this.picks.push(c);
      this.cells[c].classList.add('used');
      this.strip.show(i => this.pickItem(i), this.picks.length - 1, true);
      if ((this.level > 0 && this.picks.length >= this.count) || this.picks.length === 52) this.submit();
    }
    undo() {
      if (this.st !== 'recall' || !this.picks.length) return;
      const c = this.picks.pop();
      this.cells[c].classList.remove('used');
      if (!this.picks.length) this.strip.clear(); else this.strip.show(i => this.pickItem(i), this.picks.length - 1, true);
    }
    submit() {
      if (this.st !== 'recall') return;
      let score = 0;
      while (score < this.picks.length && score < this.count && this.picks[score] === this.deck[score]) score++;
      const shown = this.level > 0 ? this.count : 0;   // the test shows no review: it ended on the wrong card
      this.review.className = 'review';
      this.review.innerHTML = '';
      for (let i = 0; i < shown; i++) {
        const actual = this.deck[i], pick = i < this.picks.length ? this.picks[i] : -1, ok = pick === actual;
        const cell = el('div', 'cell' + (ok ? '' : ' bad'), this.review);
        const a = el('img', 'a', cell); a.src = CardArt.get(actual); a.alt = Deck.name(actual);
        const p = el('div', 'p', cell, ok ? '' : pick < 0 ? '–' : Deck.name(pick));
        if (!ok && pick >= 0) p.style.textDecoration = 'line-through';
      }
      this.st = 'result';
      this.finishResult(score, this.count);
      this.only('result');
    }
    key(k) {
      switch (this.st) {
        case 'ready':
          if (k === 'Enter' || k === ' ') this.startMemo();
          else if (this.level === 0 && (k === 'ArrowRight' || k === 'ArrowUp')) this.stepDuration(1);
          else if (this.level === 0 && (k === 'ArrowLeft' || k === 'ArrowDown')) this.stepDuration(-1);
          else return false;
          return true;
        case 'memo':
          if (k === 'ArrowRight' || k === ' ') this.next();
          else if (k === 'ArrowLeft' || k === 'Backspace') this.prev();
          else if (k === 'Enter') this.startRecall();
          else return false;
          return true;
        case 'recall':
          if (k === 'Backspace') { this.pendingRank = -1; this.undo(); return true; }
          if (k === 'Enter') { this.submit(); return true; }
          if (k.length === 1) {
            const s = Deck.suitOf(k);
            if (s >= 0 && this.pendingRank >= 0) { this.pick(s * 13 + this.pendingRank); this.pendingRank = -1; return true; }
            const r = Deck.rankOf(k);
            if (r >= 0) { this.pendingRank = r; return true; }
          }
          return false;
        case 'result':
          if (k !== 'Enter' && k !== ' ') return false;
          this.afterResult();
          return true;
      }
      return false;
    }
  }

  // numbers: memorize random digits against the clock, then type them back
  class NumRun extends TimedRun {
    constructor(level) {
      super('num', level, { test: 'NumTest', secs: 'NumSecs', best: 'NumBest', unlocked: 'NumUnlocked', levels: NumRun.levelCount });
      this.count = level > 0 ? level : 2000;
      this.seconds = level > 0 ? 60 : Store.data.NumSecs;
      this.digits = ''; this.typed = []; this.maxSeen = 0;
      this.b = new DigitBrowser(this.root, null, 'bottom');
      this.b.moved = () => { this.maxSeen = Math.max(this.maxSeen, this.b.lastShown); };
      this.b.stepChanged = () => { Store.data.NumStep = this.b.step; };
      swipeTap(this.b.view, () => this.b.next(), () => this.b.prev());
      this.recallBox = el('div', 'screen', this.root);
      this.recall = new Strip(this.recallBox);
      this.root.appendChild(this.result);
      this.root.appendChild(this.play);
      this.root.appendChild(this.list.el);
      this.root.addEventListener('wheel', e => { if (this.st !== 'memo') return; if (e.deltaY > 0) this.b.next(); else if (e.deltaY < 0) this.b.prev(); }, { passive: true });
      this.wrong = null;
      this.tapAfter();
    }
    // like the PI test: the first wrong digit ends it
    get stripResult() { return true; }
    wantsKeypad() { return this.st === 'recall'; }
    only(s) {
      this.st = s;
      this.b.view.style.display = s === 'memo' ? '' : 'none';
      this.b.tabs.style.display = s === 'memo' ? '' : 'none';
      this.recallBox.style.display = s === 'recall' || s === 'result' ? '' : 'none';
      this.result.style.display = 'none';
      this.play.style.display = s === 'ready' ? '' : 'none';
      this.showList(this.level === 0 && (s === 'ready' || s === 'result'));
      Shell.refreshKeypad();
    }
    ready() {
      clearInterval(this.tick);
      this.only('ready');
      this.b.clear(); this.recall.clear();
      if (this.level === 0) this.list.show(this.scores, -1, null);
      this.setTimer(clock(this.seconds), null);
    }
    startMemo() {
      this.digits = randomDigits(this.count);
      this.maxSeen = 0; this.typed = [];
      this.only('memo');
      this.b.load(this.digits, this.count, 1, Store.data.NumStep);
      this.maxSeen = this.b.lastShown;
      this.beginMemoClock();
    }
    startRecall() {
      if (this.st !== 'memo') return;
      this.stopMemoClock();
      this.only('recall');
      this.recall.clear();
      this.typed = []; this.wrong = null;
    }
    typedItem(i) {
      if (i === this.typed.length && this.wrong) return { text: this.wrong, color: ERR, bad: true };
      return i >= 0 && i < this.typed.length ? digitItem(this.typed[i]) : null;
    }
    type(c) {
      if (this.st !== 'recall' || this.typed.length >= this.count) return;
      // the first wrong digit ends the test, struck through in red with the right digit in green under it
      if (c !== this.digits[this.typed.length]) {
        this.wrong = c;
        this.recall.sub.textContent = this.digits[this.typed.length];
        this.recall.show(i => this.typedItem(i), this.typed.length, true);
        this.submit();
        return;
      }
      this.typed.push(c);
      this.recall.show(i => this.typedItem(i), this.typed.length - 1, true);
      if (this.level > 0 && this.typed.length >= this.count) this.submit();
    }
    undo() {
      if (this.st !== 'recall' || !this.typed.length) return;
      this.typed.pop();
      if (!this.typed.length) this.recall.clear(); else this.recall.show(i => this.typedItem(i), this.typed.length - 1, true);
    }
    submit() {
      if (this.st !== 'recall') return;
      // every digit so far is right (a wrong one ends the test at once)
      const score = this.typed.length;
      this.st = 'result';
      this.finishResult(score, this.count);
      this.only('result');
    }
    key(k) {
      switch (this.st) {
        case 'ready':
          if (k === 'Enter' || k === ' ') this.startMemo();
          else if (this.level === 0 && (k === 'ArrowRight' || k === 'ArrowUp')) this.stepDuration(1);
          else if (this.level === 0 && (k === 'ArrowLeft' || k === 'ArrowDown')) this.stepDuration(-1);
          else return false;
          return true;
        case 'memo':
          if (k === 'Enter') { this.startRecall(); return true; }
          return this.b.nav(k);
        case 'recall':
          if (k >= '0' && k <= '9') this.type(k);
          else if (k === 'Backspace') this.undo();
          else if (k === 'Enter') this.submit();
          else return false;
          return true;
        case 'result':
          if (k !== 'Enter' && k !== ' ') return false;
          this.afterResult();
          return true;
      }
      return false;
    }
  }
  NumRun.levelCount = 100;

  // ================================================================ geography
  const Geo = {
    continents: [], countries: [], error: null, loaded: false,
    world: [-180, -56, 180, 84],
    // what each continent view shows: lon0, lat0, lon1, lat1 (same order as geo.bin)
    boxes: [[-20, -36, 55, 38], [25, -11, 150, 56], [-25, 34, 45, 71], [-170, 6, -50, 75], [110, -48, 190, 2], [-82, -56, -34, 13]],
    parse(buf) {
      const dv = new DataView(buf), dec = new TextDecoder('utf-8');
      let p = 0;
      const u8 = () => dv.getUint8(p++);
      const i16 = () => { const v = dv.getInt16(p, true); p += 2; return v; };
      const i32 = () => { const v = dv.getInt32(p, true); p += 4; return v; };
      const f32 = () => { const v = dv.getFloat32(p, true); p += 4; return v; };
      const str = () => {
        let len = 0, shift = 0, b;
        do { b = u8(); len |= (b & 0x7f) << shift; shift += 7; } while (b & 0x80);
        const s = dec.decode(new Uint8Array(buf, p, len)); p += len; return s;
      };
      const alts = () => { const n = u8(), a = []; for (let i = 0; i < n; i++) a.push(str()); return a; };
      const box = () => [f32(), f32(), f32(), f32()];
      const rings = () => {
        const n = i32(), r = [];
        for (let i = 0; i < n; i++) {
          const m = i32();
          const a = new Int32Array(m * 2);
          for (let k = 0; k < a.length; k++) a[k] = dv.getInt32(p + k * 4, true);
          p += m * 8;
          r.push(a);
        }
        return r;
      };
      if (str() !== 'GEO1') throw new Error('not map data');
      const nCont = i32();
      for (let i = 0; i < nCont; i++) this.continents.push(str());
      const nc = i32();
      for (let i = 0; i < nc; i++) {
        const c = { code: str(), name: str() };
        c.alts = alts(); c.cont = u8(); c.box = box(); c.rings = rings(); c.regions = []; c.cities = [];
        const nr = i32();
        for (let j = 0; j < nr; j++) { const g = { name: str(), country: c, index: j }; g.alts = alts(); g.box = box(); g.rings = rings(); c.regions.push(g); }
        const ny = i32();
        for (let j = 0; j < ny; j++) {
          const y = { name: str() };
          y.alts = alts(); y.lon = f32(); y.lat = f32(); y.pop = i32(); y.flags = u8(); y.region = i16();
          c.cities.push(y);
        }
        this.countries.push(c);
      }
    },
    norm(s) { return (s || '').normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase(); },
    matches(place, typed) {
      const t = this.norm(typed);
      if (!t) return false;
      if (this.norm(place.name) === t) return true;
      return (place.alts || []).some(a => this.norm(a) === t);
    }
  };

  // The world uses Equal Earth; zoomed views use a plain map centered on the place,
  // squeezed sideways by cos(latitude) so shapes look right.
  class Proj {
    constructor(equalEarth, lon0, lat0) { this.ee = equalEarth; this.lon0 = lon0; this.k = Math.cos(lat0 * Math.PI / 180); this.s = 1; this.ox = 0; this.oy = 0; }
    static wrap(d) { while (d > 180) d -= 360; while (d < -180) d += 360; return d; }
    raw(lon, lat) {
      const l = Proj.wrap(lon - this.lon0) * Math.PI / 180, p = lat * Math.PI / 180;
      if (this.ee) {
        const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
        const th = Math.asin(M * Math.sin(p)), t2 = th * th, t6 = t2 * t2 * t2;
        return [2 * Math.sqrt(3) * l * Math.cos(th) / (3 * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))), th * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))];
      }
      return [l * this.k, p];
    }
    p(lon, lat) { const r = this.raw(lon, lat); return [this.ox + r[0] * this.s, this.oy - r[1] * this.s]; }
    // from a point on the map back to [lon, lat]; null off the edge of the world
    inverse(X, Y) {
      const x = (X - this.ox) / this.s, y = (this.oy - Y) / this.s;
      if (this.ee) {
        const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
        let th = y;
        for (let i = 0; i < 12; i++) {
          const t2 = th * th, t6 = t2 * t2 * t2;
          const step = (th * (A1 + A2 * t2 + t6 * (A3 + A4 * t2)) - y) / (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2));
          th -= step;
          if (Math.abs(step) < 1e-10) break;
        }
        const u2 = th * th, u6 = u2 * u2 * u2;
        const l = 3 * x * (A1 + 3 * A2 * u2 + u6 * (7 * A3 + 9 * A4 * u2)) / (2 * Math.sqrt(3) * Math.cos(th));
        const sp = Math.sin(th) / M;
        if (Math.abs(sp) > 1 || Math.abs(l) > Math.PI) return null;
        return [this.lon0 + l * 180 / Math.PI, Math.asin(sp) * 180 / Math.PI];
      }
      const lat = y * 180 / Math.PI;
      return Math.abs(lat) > 90 ? null : [this.lon0 + x / this.k * 180 / Math.PI, lat];
    }
    continuous(a, b) { return Math.abs(Proj.wrap(a - this.lon0) - Proj.wrap(b - this.lon0)) < 180; }
    rawBounds(b) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i <= 16; i++) {
        const f = i / 16, lon = b[0] + (b[2] - b[0]) * f, lat = b[1] + (b[3] - b[1]) * f;
        for (const q of [[lon, b[1]], [lon, b[3]], [b[0], lat], [b[2], lat]]) {
          const r = this.raw(q[0], q[1]);
          x0 = Math.min(x0, r[0]); x1 = Math.max(x1, r[0]); y0 = Math.min(y0, r[1]); y1 = Math.max(y1, r[1]);
        }
      }
      return { x: x0, y: y0, w: Math.max(1e-9, x1 - x0), h: Math.max(1e-9, y1 - y0) };
    }
    // Fits the box into area a. extra > 1 lets the map start bigger than "whole box visible"
    // (up to filling the area); returns how far to zoom out to see the whole box again.
    fit(box, a, extra) {
      const b = this.rawBounds(box);
      const contain = Math.min(a.w / b.w, a.h / b.h), cover = Math.max(a.w / b.w, a.h / b.h);
      // extra 'height': the place fills the area from top to bottom (phones)
      this.s = extra === 'height' ? a.h / b.h : Math.min(cover, contain * (extra || 1));
      this.ox = a.x + a.w / 2 - this.s * (b.x + b.w / 2);
      this.oy = a.y + a.h / 2 + this.s * (b.y + b.h / 2);
      return contain / this.s;
    }
    rect(box) { const b = this.rawBounds(box); return { x: this.ox + b.x * this.s, y: this.oy - (b.y + b.h) * this.s, w: b.w * this.s, h: b.h * this.s }; }
  }

  const MAP_PLAIN = { land: '#EAD6D4', hot: '#DCB9BC', ctx: '#F1E7E5', edge: '#FFFFFF', ctxEdge: '#F8F1F0', right: '#C6E0CC', wrong: '#F0C0B6', ring: '#C9A7AB' };
  // the same colors, see-through, for the satellite map
  // satellite: no wash over the place you look at, a light dark dim everywhere else, white borders with a dark edge
  const MAP_SAT = { land: 'rgba(0,0,0,0)', hot: 'rgba(255,255,255,.30)', ctx: 'rgba(20,14,16,.32)', edge: '#FFFFFF', ctxEdge: 'rgba(255,255,255,.30)',
    right: 'rgba(76,175,110,.6)', wrong: 'rgba(214,69,45,.6)', ring: '#FFFFFF' };
  let MAP = MAP_PLAIN;
  // the USA view frames the lower 48; Alaska and Hawaii get their own small boxes
  const USA48 = [-125, 21, -66.8, 49.5];
  // fixed frames for places whose outlying islands would make them tiny
  const REGION_BOX = { 'USA|Alaska': [-179.9, 51, -129.5, 71.6], 'USA|Hawaii': [-160.6, 18.8, -154.7, 22.4] };
  const regionBox = re => REGION_BOX[re.country.code + '|' + re.name] || re.box;

  // Satellite pictures: Sentinel-2 cloudless 2020 by EOX (s2maps.eu, CC BY-NC-SA 4.0, contains modified
  // Copernicus Sentinel data 2020), the same tiles the map printer uses. Web-Mercator tiles are redrawn
  // pixel by pixel in the map's own projection.
  const Sat = {
    tiles: new Map(),
    tile(z, x, y) {
      const key = z + '/' + x + '/' + y;
      if (!this.tiles.has(key)) this.tiles.set(key, new Promise(res => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => res(im);
        im.onerror = () => res(null);
        im.src = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/' + z + '/' + y + '/' + x + '.jpg';
      }));
      return this.tiles.get(key);
    },
    async render(P, area) {
      const d = Math.min(1, Math.sqrt(1.2e6 / Math.max(1, area.w * area.h)));
      const ow = Math.max(1, Math.floor(area.w * d)), oh = Math.max(1, Math.floor(area.h * d));
      const lons = new Float64Array(ow * oh), lats = new Float64Array(ow * oh), ok = new Uint8Array(ow * oh);
      const mid = P.inverse(area.x + area.w / 2, area.y + area.h / 2) || [0, 0], ref = mid[0];
      for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) {
        const r = P.inverse(area.x + (i + 0.5) / d, area.y + (j + 0.5) / d);
        if (!r || r[1] > 85 || r[1] < -85) continue;
        const k = j * ow + i;
        lons[k] = ref + Proj.wrap(r[0] - ref); lats[k] = r[1]; ok[k] = 1;
      }
      // zoom level: one tile pixel about one picture pixel
      let dlon = 0.05;
      const r2 = P.inverse(area.x + area.w / 2 + 1 / d, area.y + area.h / 2);
      if (r2) dlon = Math.max(1e-6, Math.abs(Proj.wrap(r2[0] - ref)));
      let z = Math.max(1, Math.min(10, Math.round(Math.log2(360 / (256 * dlon)))));
      const MX = (lon, n) => (lon + 180) / 360 * n;
      const MY = (lat, n) => { const f = lat * Math.PI / 180; return (1 - Math.log(Math.tan(f) + 1 / Math.cos(f)) / Math.PI) / 2 * n; };
      let x0, x1, y0, y1;
      for (;;) {
        x0 = y0 = Infinity; x1 = y1 = -Infinity;
        const n = 256 * (1 << z);
        for (let k = 0; k < ok.length; k += 7) {
          if (!ok[k]) continue;
          const tx = Math.floor(MX(lons[k], n) / 256), ty = Math.floor(MY(lats[k], n) / 256);
          if (tx < x0) x0 = tx; if (tx > x1) x1 = tx; if (ty < y0) y0 = ty; if (ty > y1) y1 = ty;
        }
        if (x0 > x1) return null;
        x0--; y0--; x1++; y1++;
        if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 60 || z === 1) break;
        z--;
      }
      const tiles = 1 << z;
      y0 = Math.max(0, y0); y1 = Math.min(tiles - 1, y1);
      const mosaic = document.createElement('canvas');
      mosaic.width = (x1 - x0 + 1) * 256; mosaic.height = (y1 - y0 + 1) * 256;
      const mc = mosaic.getContext('2d');
      const jobs = [];
      let got = 0;
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++)
        jobs.push(this.tile(z, ((tx % tiles) + tiles) % tiles, ty).then(im => { if (im) { got++; mc.drawImage(im, (tx - x0) * 256, (ty - y0) * 256); } }));
      await Promise.all(jobs);
      if (!got) return null;   // offline
      let src;
      try { src = mc.getImageData(0, 0, mosaic.width, mosaic.height).data; } catch (e) { return null; }
      const out = document.createElement('canvas');
      out.width = ow; out.height = oh;
      const oc = out.getContext('2d'), img = oc.createImageData(ow, oh), dst = img.data, size = 256 * tiles;
      for (let k = 0; k < ok.length; k++) {
        if (!ok[k]) continue;
        const mx = Math.floor(MX(lons[k], size)) - x0 * 256, my = Math.floor(MY(lats[k], size)) - y0 * 256;
        if (mx < 0 || my < 0 || mx >= mosaic.width || my >= mosaic.height) continue;
        const s = (my * mosaic.width + mx) * 4, o = k * 4;
        dst[o] = src[s]; dst[o + 1] = src[s + 1]; dst[o + 2] = src[s + 2]; dst[o + 3] = 255;
      }
      oc.putImageData(img, 0, 0);
      return await new Promise(res => out.toBlob(b => res(b ? URL.createObjectURL(b) : null), 'image/png'));
    }
  };

  class GeoScreen extends Screen {
    constructor() {
      super('geo');
      this.root.classList.add('geo');
      this.svg = sv('svg', { class: 'map' }, this.root);
      // the camera: drag to pan, pinch or wheel to zoom; maps are drawn inside it
      this.cam = sv('g', {}, this.svg);
      // on the satellite map the top and bottom edges fade to the page color, so names and words stay easy to read
      this.satGen = 0;
      this.z = 1; this.px = 0; this.py = 0; this.ratio = 1; this.scalers = [];
      this.ptrs = new Map(); this.gesture = null; this.pinch = null; this.justMoved = false;
      this.svg.addEventListener('pointerdown', e => this.down(e));
      this.svg.addEventListener('pointermove', e => this.drag(e));
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) this.svg.addEventListener(t, e => this.up(e));
      this.svg.addEventListener('wheel', e => {
        e.preventDefault();
        const r = this.svg.getBoundingClientRect();
        this.zoomAt(e.clientX - r.left, e.clientY - r.top, this.z * Math.exp(-e.deltaY * 0.0015));
      }, { passive: false });
      // tapping the sea on a phone clears the highlighted name
      this.svg.addEventListener('click', () => { if (!this.justMoved && !canHover && !this.testing) this.hover(null); });
      this.lv = 0; this.cont = -1; this.country = null; this.region = null; this.kind = 0;
      this.layer = null; this.proj = null; this.fitRect = null; this.spots = []; this.hot = null;
      this.testing = false; this.typing = false; this.finished = false; this.waiting = false;
      this.items = []; this.at = 0; this.misses = 0; this.score = 0; this.start = 0; this.tick = 0; this.testKey = '';
      this.bar = el('div', 'tabs bottom', this.root);
      this.prompt = el('div', 'prompt', this.root);
      this.prompt.addEventListener('click', () => { if (this.testing && this.finished) this.startTest(this.typing); });
      this.answerBox = el('div', 'answer', this.root);
      this.answer = el('input', null, this.answerBox);
      for (const [k, v] of [['autocomplete', 'off'], ['autocorrect', 'off'], ['autocapitalize', 'words'], ['spellcheck', 'false'], ['enterkeyhint', 'go']]) this.answer.setAttribute(k, v);
      this.answer.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); this.answerEnter(); } });
      this.answer.addEventListener('input', () => { if (!this.waiting) this.answer.className = ''; });
      this.answerBox.style.display = 'none';
      this.note = el('div', 'note', this.root);
      this.size = [0, 0];
      new ResizeObserver(() => {
        const w = this.root.clientWidth, h = this.root.clientHeight;
        if (!w || !h || (w === this.size[0] && h === this.size[1])) return;
        this.size = [w, h];
        if (this.testing && !this.typing) this.endTest();
        if (!this.testing) this.rebuild();
      }).observe(this.root);
    }
    enter(first) {
      if (Geo.error) this.setTimer('map data: ' + Geo.error, ERR);
      else if (!first) this.showName();
    }
    closed() { clearInterval(this.tick); }

    boxOf(lv, c, co, re) { return lv === 0 ? Geo.world : lv === 1 ? Geo.boxes[c] : lv === 2 ? (co.code === 'USA' ? USA48 : co.box) : regionBox(re); }
    currentName() { return this.lv === 1 ? Geo.continents[this.cont] : this.lv === 2 ? this.country.name : this.lv === 3 ? this.region.name : ''; }

    rebuild() { if (this.layer) this.layer.remove(); this.layer = null; this.build(); }

    build() {
      const w = this.root.clientWidth, h = this.root.clientHeight;
      if (w < 20 || h < 20 || !Geo.countries.length) return;
      this.spots = []; this.hot = null;
      this.svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      const touchType = this.testing && this.typing && coarse;
      // phones: keep the map above the bottom bar (and above the iPhone's home bar)
      const top = coarse ? 92 : 72, bottom = touchType ? h * 0.56 : coarse ? 96 + safeBottom() : 90, side = coarse ? 0 : 24;
      const area = { x: side, y: top, w: Math.max(10, w - 2 * side), h: Math.max(10, h - top - bottom) };
      this.area = area;
      const box = this.boxOf(this.lv, this.cont, this.country, this.region);
      this.proj = this.lv === 0 ? new Proj(true, 0, 0) : new Proj(false, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
      // phones: the place fills the screen from top to bottom and you can't zoom out past that
      this.ratio = this.proj.fit(box, area, coarse ? 'height' : 1);
      this.fitRect = this.proj.rect(box);
      // draw everything that can come into view (the whole place, plus the screen around it)
      const f = this.fitRect, x0 = Math.min(0, f.x), y0 = Math.min(0, f.y), x1 = Math.max(w, f.x + f.w), y1 = Math.max(h, f.y + f.h);
      this.view = { x: x0 - 80, y: y0 - 80, w: x1 - x0 + 160, h: y1 - y0 + 160 };
      this.scalers = []; this.insets = {};
      this.setCam(1, 0, 0);
      this.layer = sv('g', { class: 'layer' }, this.cam);
      const sat = !!Store.data.Satellite;
      MAP = sat ? MAP_SAT : MAP_PLAIN;
      // satellite: text sits on small backgrounds (see style.css) instead of fading the map
      this.root.classList.toggle('sat', sat);
      document.body.classList.toggle('satmap', sat);
      this.halo = null; this.haloD = ''; this.underlay = null;
      if (sat) {
        // plain land underneath, so the map still reads while the pictures load (or with no internet)
        const all = [];
        Geo.countries.forEach(c => all.push(...c.rings));
        const r = this.path(all);
        if (r.d) this.underlay = sv('path', { d: r.d, fill: MAP_PLAIN.land, 'fill-rule': 'evenodd', 'pointer-events': 'none' }, this.layer);
        this.loadSat(this.layer, this.proj, this.view);
      }
      const ctx = [];
      const C = Geo.countries;
      if (this.lv === 0) {
        Geo.continents.forEach((name, i) => {
          const s = this.spot({ name }, i, MAP.land);
          s.cont = i; s.opens = true;
          const rings = [];
          C.filter(c => c.cont === i).forEach(c => rings.push(...c.rings));
          this.shape(s, rings, null);
        });
      } else if (this.lv === 1) {
        C.filter(c => c.cont !== this.cont).forEach(c => ctx.push(...c.rings));
        this.context(ctx);
        C.filter(c => c.cont === this.cont).forEach(c => { const s = this.spot(c, c, MAP.land); s.opens = true; s.testable = true; this.shape(s, c.rings, MAP.edge); });
      } else if (this.lv === 2) {
        C.filter(c => c !== this.country).forEach(c => ctx.push(...c.rings));
        this.context(ctx);
        const away = this.country.code === 'USA' ? this.usaInsets() : {};
        if (this.country.regions.length) {
          this.country.regions.forEach(r => {
            const s = this.spot(r, r, MAP.land), ins = away[r.index];
            s.opens = true; s.testable = this.kind === 0;
            this.shape(s, r.rings, MAP.edge, ins && ins.proj, ins && ins.g);
          });
        } else this.shape(this.spot(this.country, this.country, MAP.land), this.country.rings, MAP.edge);
        if (this.kind === 1 || !this.country.regions.length) this.country.cities.filter(y => y.flags & 4).forEach(y => this.city(y, away[y.region] && away[y.region].proj));
      } else {
        C.filter(c => c !== this.country).forEach(c => ctx.push(...c.rings));
        this.country.regions.filter(r => r !== this.region).forEach(r => ctx.push(...r.rings));
        this.context(ctx);
        this.shape(this.spot(this.region, this.region, MAP.land), this.region.rings, MAP.edge);
        this.country.cities.filter(y => y.region === this.region.index).forEach(y => this.city(y));
      }
      if (this.halo) this.halo.setAttribute('d', this.haloD);
      // city dots above the shapes
      for (const d of [...this.layer.querySelectorAll('.citydot')]) this.layer.appendChild(d);
      this.buildBar();
      this.showName();
    }

    // USA: Alaska and Hawaii in small framed boxes at the bottom left, so the lower 48 can be big
    usaInsets() {
      const f = this.fitRect, out = {};
      const specs = [
        ['Alaska', { x: f.x + 4, y: f.y + f.h * 0.66, w: f.w * 0.26, h: f.h * 0.33 }],
        ['Hawaii', { x: f.x + f.w * 0.28, y: f.y + f.h * 0.765, w: f.w * 0.15, h: f.h * 0.225 }]
      ];
      for (const [name, rect] of specs) {
        const r = this.country.regions.find(q => q.name === name);
        if (!r) continue;
        const box = regionBox(r);
        const P = new Proj(false, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
        P.fit(box, { x: rect.x + 6, y: rect.y + 6, w: rect.w - 12, h: rect.h - 12 }, 1);
        const id = 'inset' + (++GeoScreen.clips);
        const cp = sv('clipPath', { id }, this.layer);
        sv('rect', { x: rect.x, y: rect.y, width: rect.w, height: rect.h, rx: 6 }, cp);
        sv('rect', { x: rect.x, y: rect.y, width: rect.w, height: rect.h, rx: 6, fill: MAP === MAP_SAT ? '#2E3A44' : THEMES.geo.bg, stroke: MAP === MAP_SAT ? '#FFFFFF' : MAP_PLAIN.ring, 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none' }, this.layer);
        out[r.index] = { rect, proj: P, g: sv('g', { 'clip-path': 'url(#' + id + ')' }, this.layer) };
      }
      this.insets = out;
      return out;
    }

    // the faint satellite picture under the map: made in the background, faded in when ready
    async loadSat(layer, P, v) {
      const gen = ++this.satGen;
      let url = null;
      try { url = await Sat.render(P, v); } catch (e) { url = null; }
      if (!url || gen !== this.satGen || layer !== this.layer) return;
      const im = sv('image', { x: v.x, y: v.y, width: v.w, height: v.h, preserveAspectRatio: 'none', href: url, 'pointer-events': 'none' });
      im.style.opacity = 0;
      im.style.transition = 'opacity .45s ease';
      layer.insertBefore(im, this.underlay && this.underlay.parentNode === layer ? this.underlay.nextSibling : layer.firstChild);
      void im.getBoundingClientRect();
      im.style.opacity = 0.92;
    }
    spot(place, ref, fill) {
      const s = { place, ref, cont: -1, base: fill, els: [], bounds: null, center: null, isCity: false, testable: false, opens: false };
      this.spots.push(s);
      return s;
    }
    setFill(s, color) { s.fill = color; for (const e of s.els) { if (e.getAttribute('data-ring')) e.style.color = color; else e.style.fill = color; } }

    // Projects rings into one path. Returns d, the visible bounds, and a fallback dot for tiny places.
    path(rings, proj) {
      const P = proj || this.proj, v = this.view;
      let d = '', bounds = null, dot = null, biggest = 0;
      for (const r of rings) {
        const n = r.length / 2;
        if (n < 3) continue;
        if (n > biggest) { biggest = n; dot = P.p(r[0] * 1e-4, r[1] * 1e-4); }
        const pts = [];
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, prev = 0, seam = false, lx = 1e9, ly = 1e9;
        for (let i = 0; i < n; i++) {
          const lon = r[2 * i] * 1e-4, lat = r[2 * i + 1] * 1e-4;
          if (i > 0 && !P.continuous(prev, lon)) { seam = true; break; }
          prev = lon;
          const q = P.p(lon, lat);
          if (Math.abs(q[0] - lx) + Math.abs(q[1] - ly) < (coarse ? 0.4 : 0.7) && i < n - 1) continue;
          lx = q[0]; ly = q[1];
          pts.push(q[0].toFixed(1) + ' ' + q[1].toFixed(1));
          if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1];
        }
        if (seam || pts.length < 3) continue;
        if (x1 < v.x || x0 > v.x + v.w || y1 < v.y || y0 > v.y + v.h) continue;
        d += 'M' + pts.join('L') + 'Z';
        bounds = bounds ? { x0: Math.min(bounds.x0, x0), y0: Math.min(bounds.y0, y0), x1: Math.max(bounds.x1, x1), y1: Math.max(bounds.y1, y1) } : { x0, y0, x1, y1 };
      }
      return { d, bounds, dot };
    }

    context(rings) {
      const r = this.path(rings);
      if (r.d) sv('path', { d: r.d, class: 'ctx', fill: MAP.ctx, stroke: MAP.ctxEdge, 'stroke-width': 1, 'fill-rule': 'evenodd', 'vector-effect': 'non-scaling-stroke' }, this.layer);
    }

    shape(s, rings, stroke, proj, parent) {
      const r = this.path(rings, proj);
      if (r.d) {
        const p = sv('path', { d: r.d, class: 'spot', 'fill-rule': 'evenodd', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }, parent || this.layer);
        if (stroke) {
          p.setAttribute('stroke', stroke);
          p.setAttribute('stroke-width', MAP === MAP_SAT ? 1.3 : 1);
          // satellite: one dark line under all the borders, so the white borders show on any ground
          if (MAP === MAP_SAT && !parent) {
            if (!this.halo) {
              this.halo = sv('path', { fill: 'none', stroke: 'rgba(0,0,0,.55)', 'stroke-width': 3.2, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none' });
              p.parentNode.insertBefore(this.halo, p);
            }
            this.haloD += r.d;
          }
        } else { p.style.stroke = 'currentColor'; p.setAttribute('stroke-width', 0.8); }
        s.els.push(p);
        this.wire(s, p);
        s.bounds = r.bounds;
      }
      this.setFill(s, s.base);
      if (!stroke) { s.els.forEach(e => { e.style.color = s.base; }); }
      if (this.lv === 0) { s.center = [this.fitRect.x + this.fitRect.w / 2, this.fitRect.y + this.fitRect.h / 2]; return; }
      let b = s.bounds;
      if (!b && r.dot && r.dot[0] > this.view.x && r.dot[0] < this.view.x + this.view.w && r.dot[1] > this.view.y && r.dot[1] < this.view.y + this.view.h) b = { x0: r.dot[0], y0: r.dot[1], x1: r.dot[0], y1: r.dot[1] };
      if (!b) return;
      s.center = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
      // places too small to see get a ring you can tap
      if (b.x1 - b.x0 < 8 && b.y1 - b.y0 < 8) {
        s.ring = this.dot(sv('circle', { cx: s.center[0], cy: s.center[1], r: 7, fill: 'none', stroke: MAP.ring, 'stroke-width': 1, 'pointer-events': 'none', 'vector-effect': 'non-scaling-stroke' }, this.layer), 7);
        const hit = this.dot(sv('circle', { cx: s.center[0], cy: s.center[1], r: coarse ? 14 : 9, fill: 'transparent' }, this.layer), coarse ? 14 : 9);
        this.wire(s, hit);
        if (!s.bounds) s.bounds = b;
      }
    }

    city(y, proj) {
      const c = (proj || this.proj).p(y.lon, y.lat), v = this.view;
      if (c[0] < v.x || c[0] > v.x + v.w || c[1] < v.y || c[1] > v.y + v.h) return;
      const sat = MAP === MAP_SAT;
      // satellite: white dots with a dark ring show on any ground
      const s = this.spot(y, y, sat ? '#FFFFFF' : 'var(--ink)');
      const edge = sat ? { stroke: 'rgba(0,0,0,.75)', 'stroke-width': 1.2, 'vector-effect': 'non-scaling-stroke' } : {};
      s.isCity = true; s.testable = true; s.center = c; s.bounds = { x0: c[0], y0: c[1], x1: c[0], y1: c[1] };
      // capitals (of the country or of a region) get a ring around the dot
      const g = sv('g', { class: 'citydot', 'pointer-events': 'none' }, this.layer);
      if (y.flags & 3) {
        const ring = this.dot(sv('circle', { cx: c[0], cy: c[1], r: 5.2, fill: 'none', 'stroke-width': 1.6, 'data-ring': 1, 'vector-effect': 'non-scaling-stroke' }, g), 5.2);
        ring.style.stroke = 'currentColor';
        s.els.push(ring);
        s.els.push(this.dot(sv('circle', Object.assign({ cx: c[0], cy: c[1], r: 2.6, class: 'spot' }, edge), g), 2.6));
      } else s.els.push(this.dot(sv('circle', Object.assign({ cx: c[0], cy: c[1], r: 3.6, class: 'spot' }, edge), g), 3.6));
      const hit = this.dot(sv('circle', { cx: c[0], cy: c[1], r: coarse ? 14 : 9, fill: 'transparent', class: 'citydot' }, this.layer), coarse ? 14 : 9);
      this.wire(s, hit);
      this.setFill(s, s.base);
    }

    wire(s, e) {
      if (canHover) {
        e.addEventListener('pointerenter', () => this.hover(s));
        e.addEventListener('pointerleave', () => { if (this.hot === s) this.hover(null); });
      }
      e.addEventListener('click', ev => { ev.stopPropagation(); if (!this.justMoved) this.tapped(s); });
    }

    hover(s) {
      if (this.testing && this.typing) s = null;
      if (s === this.hot) return;
      if (this.hot) this.paint(this.hot, this.hot.base);
      this.hot = s;
      if (s && (s.opens || s.testable || s.isCity)) this.paint(s, s.isCity ? 'var(--accent)' : MAP.hot);
      this.showName();
    }
    paint(s, color) {
      this.setFill(s, color);
      // a place too small to see shows its state on its ring
      if (s.ring) {
        const plain = color === MAP.land || color === MAP.hot;
        s.ring.style.stroke = plain ? '' : color;
        s.ring.setAttribute('stroke-width', plain ? 1 : 2.5);
      }
      for (const e of s.els) if (e.style.stroke === 'currentcolor' || e.getAttribute('stroke-width') === '0.8') e.style.color = color;
    }

    showName() {
      if (this.testing) return;
      if (this.hot) this.setTimer(this.hot.place.name, 'var(--ink)');
      else this.setTimer(this.currentName(), null);
    }

    // Desktop: click zooms in. Touch: the first tap shows the name, a second tap zooms in.
    tapped(s) {
      if (this.testing) { if (!this.typing && !this.finished) this.check(s); return; }
      if (!canHover && this.hot !== s) { this.hover(s); return; }
      if (!s.opens) return;
      if (this.lv === 0) this.navigate(1, s.cont, null, null, true);
      else if (this.lv === 1) this.navigate(2, this.cont, s.ref, null, true);
      else if (this.lv === 2 && s.ref.country) this.navigate(3, this.cont, this.country, s.ref, true);
    }

    onBack() {
      if (this.testing) { this.endTest(); this.rebuild(); return true; }
      if (this.lv === 3) { this.navigate(2, this.cont, this.country, null, false); return true; }
      if (this.lv === 2) { this.navigate(1, this.country.cont, null, null, false); return true; }
      if (this.lv === 1) { this.navigate(0, -1, null, null, false); return true; }
      return false;
    }

    // Zooms: the place you picked grows to fill the view (or shrinks back into its parent).
    navigate(lv, c, co, re, zoomIn) {
      const childBox = zoomIn ? this.boxOf(lv, c, co, re) : this.boxOf(this.lv, this.cont, this.country, this.region);
      const oldProj = this.proj, old = this.layer, oldFit = this.fitRect, oldInsets = this.insets || {}, oldRegion = this.region;
      const oz = this.z, opx = this.px, opy = this.py;     // where the camera was (build resets it)
      this.lv = lv; this.cont = c; this.country = co; this.region = re;
      this.kind = lv === 2 && co && !co.regions.length ? 1 : 0;
      this.layer = null;
      this.build();
      if (!old) return;
      if (!this.layer || !oldProj) { old.remove(); return; }
      let a = zoomIn ? oldProj.rect(childBox) : oldFit, b = zoomIn ? this.fitRect : this.proj.rect(childBox);
      // Alaska and Hawaii grow out of (and shrink back into) their boxes
      if (zoomIn && re && oldInsets[re.index]) a = oldInsets[re.index].rect;
      if (!zoomIn && oldRegion && this.insets[oldRegion.index]) b = this.insets[oldRegion.index].rect;
      // the old map keeps the pan and zoom it had, so nothing jumps when the animation starts
      const seen = { x: a.x * oz + opx, y: a.y * oz + opy, w: a.w * oz, h: a.h * oz };
      this.move(this.layer, b, seen, true);
      this.move(old, a, b, false, 'translate(' + opx + 'px,' + opy + 'px) scale(' + oz + ')');
    }
    move(g, from, to, entering, startAt) {
      let s = Math.sqrt((to.w * to.h) / Math.max(1e-6, from.w * from.h));
      if (!isFinite(s) || s <= 0) s = 1;
      const tx = to.x + to.w / 2 - s * (from.x + from.w / 2), ty = to.y + to.h / 2 - s * (from.y + from.h / 2);
      const moved = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
      g.style.transition = 'none';
      g.style.transform = entering ? moved : (startAt || 'none');
      g.style.opacity = entering ? 0 : 1;
      if (!entering) g.style.pointerEvents = 'none';
      void g.getBoundingClientRect();
      g.style.transition = 'transform .48s cubic-bezier(.65,0,.35,1), opacity ' + (entering ? '.3s' : '.48s') + ' ease';
      g.style.transform = entering ? 'none' : moved;
      g.style.opacity = entering ? 1 : 0;
      if (!entering) setTimeout(() => g.remove(), 520);
    }

    // ------------------------------------------------ the bar under the map
    buildBar() {
      const bar = this.bar;
      bar.innerHTML = '';
      bar.style.display = this.testing ? 'none' : '';
      if (this.lv === 0) return;
      const tab = (text, on, act) => { const t = el('div', 'tab' + (on ? ' on' : ''), bar, text); t.addEventListener('click', e => { e.stopPropagation(); act(); }); };
      if (this.lv === 2 && this.country.regions.length && this.country.cities.some(y => y.flags & 4)) {
        tab('regions', this.kind === 0, () => this.setKind(0));
        tab('cities', this.kind === 1, () => this.setKind(1));
        el('div', 'tab gap', bar);
      }
      if (this.pool().length < 2) { bar.innerHTML = ''; return; }
      tab('click', false, () => this.startTest(false));
      tab('type', false, () => this.startTest(true));
    }
    setKind(k) { if (k !== this.kind) { this.kind = k; this.rebuild(); } }

    // ------------------------------------------------ tests
    // Testable places that are on the map when it is zoomed out to show the whole place
    // (on a computer that is the normal view; on a phone the map starts zoomed in).
    pool() {
      const w = this.root.clientWidth, h = this.root.clientHeight, r = this.ratio, f = this.fitRect;
      return this.spots.filter(s => {
        if (!s.testable || !s.center) return false;
        if (coarse) return s.center[0] > f.x - 10 && s.center[0] < f.x + f.w + 10 && s.center[1] > f.y - 10 && s.center[1] < f.y + f.h + 10;
        const x = w / 2 + (s.center[0] - w / 2) * r, y = h / 2 + (s.center[1] - h / 2) * r;
        return x > 10 && x < w - 10 && y > 10 && y < h - 10;
      });
    }

    // ------------------------------------------------ the camera (pan and zoom)
    dot(c, r) { this.scalers.push([c, r]); c.setAttribute('r', r / this.z); return c; }
    setCam(z, px, py, moving) {
      this.z = z; this.px = px; this.py = py;
      this.cam.setAttribute('transform', 'translate(' + px + ' ' + py + ') scale(' + z + ')');
      // dots and rings keep their size on screen (while a finger is moving, only now and then)
      if (moving && this.dotZ && Math.abs(z / this.dotZ - 1) < 0.2) return;
      this.dotZ = z;
      for (const [c, r] of this.scalers) c.setAttribute('r', r / z);
    }
    // applies a camera change at the next frame, so fast finger moves don't pile up
    camSoon(z, px, py) {
      this.want = [z, px, py];
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => { this.frame = 0; const [a, b, c] = this.want; this.clampCam(a, b, c, true); });
    }
    get minZ() { return coarse ? 1 : this.ratio * 0.95; }
    // keeps the middle of the screen over the map, and the zoom between "all of it" and 10x
    clampCam(z, px, py, moving) {
      const w = this.root.clientWidth, h = this.root.clientHeight, f = this.fitRect;
      z = Math.max(this.minZ, Math.min(coarse ? 12 : 10, z));
      if (f && coarse) {
        // phones: the place always covers the map area; if it is smaller on one side, it stays centered
        const A = this.area, lock = (lo, size, aLo, aSize, t) => size * z >= aSize ? Math.min(aLo - lo * z, Math.max(aLo + aSize - (lo + size) * z, t)) : aLo + (aSize - size * z) / 2 - lo * z;
        px = lock(f.x, f.w, A.x, A.w, px);
        py = lock(f.y, f.h, A.y, A.h, py);
      } else if (f) {
        const mx = f.w * 0.1 + 20, my = f.h * 0.1 + 20;
        let cx = (w / 2 - px) / z, cy = (h / 2 - py) / z;
        cx = Math.max(f.x - mx, Math.min(f.x + f.w + mx, cx));
        cy = Math.max(f.y - my, Math.min(f.y + f.h + my, cy));
        px = w / 2 - cx * z; py = h / 2 - cy * z;
      }
      this.setCam(z, px, py, moving);
    }
    zoomAt(x, y, z) {
      const nz = Math.max(this.minZ, Math.min(coarse ? 12 : 10, z));
      const wx = (x - this.px) / this.z, wy = (y - this.py) / this.z;
      this.clampCam(nz, x - wx * nz, y - wy * nz);
    }
    down(e) {
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.ptrs.size === 1) {
        this.justMoved = false;
        this.gesture = { sx: e.clientX, sy: e.clientY, px: this.px, py: this.py, moving: false };
      } else if (this.ptrs.size === 2) this.startPinch();
    }
    startPinch() {
      const [a, b] = [...this.ptrs.values()], r = this.svg.getBoundingClientRect();
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: this.z,
        wx: ((a.x + b.x) / 2 - r.left - this.px) / this.z, wy: ((a.y + b.y) / 2 - r.top - this.py) / this.z };
      this.gesture = null;
      this.justMoved = true;
    }
    drag(e) {
      if (!this.ptrs.has(e.pointerId)) return;
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.ptrs.size >= 2 && this.pinch) {
        const [a, b] = [...this.ptrs.values()], r = this.svg.getBoundingClientRect(), p = this.pinch;
        const z = Math.max(this.minZ, Math.min(coarse ? 12 : 10, p.z * Math.hypot(a.x - b.x, a.y - b.y) / p.d));
        const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
        this.camSoon(z, mx - p.wx * z, my - p.wy * z);
        return;
      }
      const g = this.gesture;
      if (!g) return;
      const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
      if (!g.moving && Math.hypot(dx, dy) > 8) g.moving = true;
      if (!g.moving) return;
      this.justMoved = true;
      this.camSoon(this.z, g.px + dx, g.py + dy);
    }
    up(e) {
      if (!this.ptrs.has(e.pointerId)) return;
      this.ptrs.delete(e.pointerId);
      if (this.ptrs.size < 2) this.pinch = null;
      if (this.ptrs.size === 1) {
        // one finger left after a pinch: carry on panning from here
        const p = [...this.ptrs.values()][0];
        this.gesture = { sx: p.x, sy: p.y, px: this.px, py: this.py, moving: true };
      } else if (this.ptrs.size === 0) { this.gesture = null; this.setCam(this.z, this.px, this.py); }
    }
    // brings a place into the part of the screen you can see (above the keyboard when typing)
    showSpot(s) {
      if (!s.center) return;
      const w = this.root.clientWidth, h = this.root.clientHeight;
      const top = coarse ? 92 : 60, bottom = this.root.classList.contains('typetouch') ? h * 0.44 : h - 80;
      const x = s.center[0] * this.z + this.px, y = s.center[1] * this.z + this.py;
      if (x > 30 && x < w - 30 && y > top + 20 && y < bottom - 20) return;
      const from = [this.px, this.py], to = [w / 2 - s.center[0] * this.z, (top + bottom) / 2 - s.center[1] * this.z];
      tween(300, p => this.clampCam(this.z, from[0] + (to[0] - from[0]) * p, from[1] + (to[1] - from[1]) * p));
    }
    scope() {
      if (this.lv === 1) return Geo.continents[this.cont];
      if (this.lv === 2) return this.country.code + (this.kind === 1 ? '/cities' : '/regions');
      if (this.lv === 3) return this.country.code + '/' + this.region.name + '/cities';
      return 'world';
    }
    startTest(type) {
      if (this.testing) this.endTest();
      this.testing = true; this.typing = type; this.finished = false; this.waiting = false;
      this.root.classList.toggle('typetouch', type && coarse);
      this.rebuild();
      const pool = this.pool();
      if (pool.length < 2) { this.endTest(); this.rebuild(); return; }
      this.items = shuffle(pool);
      this.at = 0; this.misses = 0; this.score = 0;
      this.testKey = (type ? 'type|' : 'click|') + this.scope();
      this.hover(null);
      this.bar.style.display = 'none';
      this.note.textContent = ''; this.note.style.color = OK; this.note.style.fontWeight = 600;
      this.answerBox.style.display = type ? '' : 'none';
      this.prompt.style.display = type ? 'none' : '';
      this.prompt.style.color = 'var(--ink)';
      this.prompt.classList.remove('tap');
      this.start = secsNow();
      clearInterval(this.tick);
      this.tick = setInterval(() => { if (this.testing && !this.finished) this.setTimer(clock(secsNow() - this.start), null); }, 250);
      this.setTimer('0:00', null);
      this.showItem();
    }
    showItem() {
      const s = this.items[this.at];
      if (this.typing) {
        this.paint(s, 'var(--accent)');
        this.showSpot(s);
        this.answer.value = '';
        this.answer.className = '';
        this.note.textContent = '';
        this.answer.focus();
      } else this.prompt.textContent = s.place.name;
    }
    mark(s, ok) { s.base = s.isCity ? (ok ? OK : ERR) : (ok ? MAP.right : MAP.wrong); this.paint(s, s.base); }
    flash(s) {
      const back = s.base;
      this.paint(s, s.isCity ? ERR : MAP.wrong);
      setTimeout(() => { if (s.base === back) this.paint(s, back); }, 450);
    }
    // click test: right first time scores; three wrong taps show the answer and move on
    check(s) {
      const want = this.items[this.at];
      if (s === want) { if (this.misses === 0) this.score++; this.mark(want, this.misses === 0); this.advance(); return; }
      if (s.testable && s.base !== MAP.right && s.base !== OK) this.flash(s);
      this.misses++;
      if (this.misses >= 3) { this.mark(want, false); this.advance(); }
    }
    answerEnter() {
      if (!this.testing || this.finished) return;
      if (this.waiting) { this.waiting = false; this.advance(); return; }
      const want = this.items[this.at];
      if (Geo.matches(want.place, this.answer.value)) { this.score++; this.mark(want, true); this.advance(); }
      else {
        // wrong (or blank): show the right name, Enter moves on
        this.mark(want, false);
        this.waiting = true;
        this.answer.className = 'bad' + (this.answer.value ? ' struck' : '');
        this.note.textContent = want.place.name;
      }
    }
    advance() { this.misses = 0; this.at++; if (this.at >= this.items.length) this.finish(); else this.showItem(); }
    finish() {
      this.finished = true;
      clearInterval(this.tick);
      const secs = Math.round((secsNow() - this.start) * 10) / 10, perfect = this.score === this.items.length;
      this.setTimer(time(secs), perfect ? OK : null);
      const best = Store.data.GeoBest[this.testKey];
      const better = !best || this.score > best.N || (this.score === best.N && secs < best.Secs);
      if (better) { Store.data.GeoBest[this.testKey] = { N: this.score, Secs: secs, Date: stamp() }; Store.save(); }
      this.answerBox.style.display = 'none';
      this.answer.blur();
      this.prompt.style.display = '';
      this.prompt.textContent = this.score + ' / ' + this.items.length;
      this.prompt.style.color = perfect ? OK : 'var(--ink)';
      this.prompt.classList.add('tap');
      // the best before this run, if this one did not beat it
      this.note.style.color = 'var(--mute)'; this.note.style.fontWeight = 400;
      this.note.textContent = better ? '' : best.N + ' / ' + this.items.length + '   ' + time(best.Secs);
    }
    endTest() {
      const wasTouchType = this.root.classList.contains('typetouch');
      this.testing = false; this.finished = false; this.waiting = false;
      clearInterval(this.tick);
      this.root.classList.remove('typetouch');
      this.answerBox.style.display = 'none';
      this.answer.blur();
      this.prompt.textContent = ''; this.prompt.classList.remove('tap');
      this.note.textContent = '';
      this.bar.style.display = '';
      this.showName();
      return wasTouchType;
    }
    key(k) {
      if (this.testing && this.finished && (k === 'Enter' || k === ' ')) { this.startTest(this.typing); return true; }
      return false;
    }
  }

  GeoScreen.clips = 0;

  // ================================================================ questions and answers (periodic table, 00-99)
  // The question big in the middle (earlier ones shrink to the left, green or red) and an answer line.
  // A wrong answer shows the right one in green under the question; Enter goes on.
  class Asker {
    constructor(root) {
      this.box = el('div', 'qstrip', root);
      this.strip = new Strip(this.box);
      this.strip.max = 150;
      this.ans = el('div', 'qans', root);
      this.input = el('input', null, this.ans);
      for (const [k, v] of [['autocomplete', 'off'], ['autocorrect', 'off'], ['autocapitalize', 'none'], ['spellcheck', 'false'], ['enterkeyhint', 'go']]) this.input.setAttribute(k, v);
      this.input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (this.onEnter) this.onEnter(this.input.value); } });
      this.input.addEventListener('input', () => { if (!this.waiting) this.input.className = ''; });
      this.items = []; this.waiting = false; this.onEnter = null;
    }
    // numbers only: on a phone the app's own keypad (with ↵) types into the line, since the iPhone number pad has no Go key
    set numeric(on) {
      this.keypadMode = on && coarse;
      this.input.readOnly = this.keypadMode;
      if (this.keypadMode) this.input.setAttribute('inputmode', 'none');
      else if (on) this.input.setAttribute('inputmode', 'numeric');
      else this.input.removeAttribute('inputmode');
    }
    // a key from the app keypad (keypad mode only); returns true when used
    pad(k) {
      if (!this.keypadMode) return false;
      if (k === 'Enter') { if (this.onEnter) this.onEnter(this.input.value); return true; }
      if (this.waiting) return k === 'Backspace' || (k >= '0' && k <= '9');
      if (k === 'Backspace') this.input.value = this.input.value.slice(0, -1);
      else if (k >= '0' && k <= '9' && this.input.value.length < 2) this.input.value += k;
      else return false;
      this.input.className = '';
      return true;
    }
    visible(on) { this.box.style.display = on ? '' : 'none'; this.ans.style.display = on ? '' : 'none'; }
    clear() { this.items = []; this.strip.clear(); this.waiting = false; }
    get(i) { return this.items[i] || null; }
    ask(text) {
      this.items.push({ text, color: 'var(--ink)' });
      this.strip.sub.textContent = '';
      this.strip.show(i => this.get(i), this.items.length - 1, true);
      this.input.value = ''; this.input.className = ''; this.waiting = false;
      this.input.focus();
    }
    mark(ok, answer) {
      const n = this.items.length - 1;
      this.items[n] = { text: this.items[n].text, color: ok ? OK : ERR };
      if (!ok) {
        this.strip.sub.textContent = answer;
        this.waiting = true;
        this.input.className = 'bad' + (this.input.value ? ' struck' : '');
      }
      this.strip.show(i => this.get(i), n, false);
    }
  }

  // ================================================================ periodic table
  const Atoms = {
    // number order. Family: a alkali metal, e alkaline earth, t transition metal, p other metal,
    // m metalloid, n nonmetal, h halogen, g noble gas, l lanthanide, c actinide.
    // Masses in [ ] are the mass number of the longest-lived form.
    data: 'H Hydrogen 1.008 n;He Helium 4.0026 g;Li Lithium 6.94 a;Be Beryllium 9.0122 e;B Boron 10.81 m;' +
      'C Carbon 12.011 n;N Nitrogen 14.007 n;O Oxygen 15.999 n;F Fluorine 18.998 h;Ne Neon 20.180 g;' +
      'Na Sodium 22.990 a;Mg Magnesium 24.305 e;Al Aluminum 26.982 p;Si Silicon 28.085 m;P Phosphorus 30.974 n;' +
      'S Sulfur 32.06 n;Cl Chlorine 35.45 h;Ar Argon 39.95 g;K Potassium 39.098 a;Ca Calcium 40.078 e;' +
      'Sc Scandium 44.956 t;Ti Titanium 47.867 t;V Vanadium 50.942 t;Cr Chromium 51.996 t;Mn Manganese 54.938 t;' +
      'Fe Iron 55.845 t;Co Cobalt 58.933 t;Ni Nickel 58.693 t;Cu Copper 63.546 t;Zn Zinc 65.38 t;' +
      'Ga Gallium 69.723 p;Ge Germanium 72.630 m;As Arsenic 74.922 m;Se Selenium 78.971 n;Br Bromine 79.904 h;' +
      'Kr Krypton 83.798 g;Rb Rubidium 85.468 a;Sr Strontium 87.62 e;Y Yttrium 88.906 t;Zr Zirconium 91.224 t;' +
      'Nb Niobium 92.906 t;Mo Molybdenum 95.95 t;Tc Technetium [98] t;Ru Ruthenium 101.07 t;Rh Rhodium 102.91 t;' +
      'Pd Palladium 106.42 t;Ag Silver 107.87 t;Cd Cadmium 112.41 t;In Indium 114.82 p;Sn Tin 118.71 p;' +
      'Sb Antimony 121.76 m;Te Tellurium 127.60 m;I Iodine 126.90 h;Xe Xenon 131.29 g;Cs Cesium 132.91 a;' +
      'Ba Barium 137.33 e;La Lanthanum 138.91 l;Ce Cerium 140.12 l;Pr Praseodymium 140.91 l;Nd Neodymium 144.24 l;' +
      'Pm Promethium [145] l;Sm Samarium 150.36 l;Eu Europium 151.96 l;Gd Gadolinium 157.25 l;Tb Terbium 158.93 l;' +
      'Dy Dysprosium 162.50 l;Ho Holmium 164.93 l;Er Erbium 167.26 l;Tm Thulium 168.93 l;Yb Ytterbium 173.05 l;' +
      'Lu Lutetium 174.97 l;Hf Hafnium 178.49 t;Ta Tantalum 180.95 t;W Tungsten 183.84 t;Re Rhenium 186.21 t;' +
      'Os Osmium 190.23 t;Ir Iridium 192.22 t;Pt Platinum 195.08 t;Au Gold 196.97 t;Hg Mercury 200.59 t;' +
      'Tl Thallium 204.38 p;Pb Lead 207.2 p;Bi Bismuth 208.98 p;Po Polonium [209] p;At Astatine [210] h;' +
      'Rn Radon [222] g;Fr Francium [223] a;Ra Radium [226] e;Ac Actinium [227] c;Th Thorium 232.04 c;' +
      'Pa Protactinium 231.04 c;U Uranium 238.03 c;Np Neptunium [237] c;Pu Plutonium [244] c;Am Americium [243] c;' +
      'Cm Curium [247] c;Bk Berkelium [247] c;Cf Californium [251] c;Es Einsteinium [252] c;Fm Fermium [257] c;' +
      'Md Mendelevium [258] c;No Nobelium [259] c;Lr Lawrencium [266] c;Rf Rutherfordium [267] t;Db Dubnium [268] t;' +
      'Sg Seaborgium [269] t;Bh Bohrium [270] t;Hs Hassium [269] t;Mt Meitnerium [278] t;Ds Darmstadtium [281] t;' +
      'Rg Roentgenium [282] t;Cn Copernicium [285] t;Nh Nihonium [286] p;Fl Flerovium [289] p;Mc Moscovium [290] p;' +
      'Lv Livermorium [293] p;Ts Tennessine [294] h;Og Oganesson [294] g',
    cats: 'aetpmnhglc',
    // light family colors, in the order of cats
    colors: ['#F4D6D0', '#F5E4CB', '#E3E8EE', '#DCE9E0', '#E3EDD2', '#D3ECEF', '#D8E3F5', '#E5DCF3', '#F4DFEB', '#ECE2D6'],
    right: '#AEDBB9', wrong: '#F0C0B6',
    all: [],
    load() {
      this.all = this.data.split(';').map((p, i) => {
        const f = p.split(' ');
        const a = { z: i + 1, sym: f[0], name: f[1], mass: f[2], cat: this.cats.indexOf(f[3]), alts: [] };
        this.place(a);
        return a;
      });
      this.all[12].alts = ['Aluminium']; this.all[15].alts = ['Sulphur']; this.all[54].alts = ['Caesium'];
    },
    // where an element sits in the usual 18-column table
    place(a) {
      const z = a.z;
      if (z === 1) { a.col = 1; a.row = 0; }
      else if (z === 2) { a.col = 18; a.row = 0; }
      else if (z <= 10) { a.row = 1; a.col = z <= 4 ? z - 2 : z + 8; }
      else if (z <= 18) { a.row = 2; a.col = z <= 12 ? z - 10 : z; }
      else if (z <= 36) { a.row = 3; a.col = z - 18; }
      else if (z <= 54) { a.row = 4; a.col = z - 36; }
      else if (z <= 86) {
        if (z <= 56) { a.row = 5; a.col = z - 54; }
        else if (z <= 71) { a.row = 7.45; a.col = z - 54; }
        else { a.row = 5; a.col = z - 68; }
      } else {
        if (z <= 88) { a.row = 6; a.col = z - 86; }
        else if (z <= 103) { a.row = 8.45; a.col = z - 86; }
        else { a.row = 6; a.col = z - 100; }
      }
    },
    isName(a, t) { t = Geo.norm(t); return !!t && (Geo.norm(a.name) === t || a.alts.some(x => Geo.norm(x) === t)); },
    isSym(a, t) { t = Geo.norm(t); return !!t && Geo.norm(a.sym) === t; },
    // levels: groups of 5 in number order, an exam after every 3 groups
    get groups() { return Math.ceil(this.all.length / 5); },
    get levelCount() { return Math.ceil(this.groups / 3) * 4; },
    isExam(n) { return n % 4 === 0; },
    levelAtoms(n) {
      const block = Math.floor((n - 1) / 4), pos = (n - 1) % 4;
      if (pos === 3) return this.all.slice(0, Math.min(this.all.length, (block * 3 + 3) * 5));
      const g = block * 3 + pos;
      return this.all.slice(g * 5, g * 5 + 5);
    },
    label(n) {
      if (this.isExam(n)) return 'exam';
      const a = this.levelAtoms(n);
      return a.length ? a[0].sym + ' – ' + a[a.length - 1].sym : '';
    }
  };
  Atoms.load();

  // one element as a tile (study screens): number, symbol, name, mass
  function atomTile(a, size, parent) {
    const t = el('div', 'atile', parent);
    t.style.width = t.style.height = size + 'px';
    t.style.fontSize = size + 'px';
    t.style.background = Atoms.colors[a.cat];
    el('span', 'z', t, a.z); el('span', 's', t, a.sym); el('span', 'n', t, a.name); el('span', 'm', t, a.mass);
    return t;
  }

  // The whole table, drawn in SVG so it stays sharp when zoomed. Drag to move, pinch or wheel to zoom.
  class TableView {
    constructor(parent, pad, blank) {
      this.svg = sv('svg', { class: 'ptable' }, parent);
      this.cam = sv('g', {}, this.svg);
      this.pad = pad; this.blank = blank;
      this.tiles = new Map(); this.marks = new Map();
      this.z = 1; this.px = 0; this.py = 0;
      this.ptrs = new Map(); this.gesture = null; this.pinch = null; this.justMoved = false; this.hot = null;
      this.onHover = null; this.onPick = null;
      this.svg.addEventListener('pointerdown', e => this.down(e));
      this.svg.addEventListener('pointermove', e => this.drag(e));
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) this.svg.addEventListener(t, e => this.up(e));
      this.svg.addEventListener('wheel', e => {
        e.preventDefault();
        const r = this.svg.getBoundingClientRect();
        this.zoomAt(e.clientX - r.left, e.clientY - r.top, this.z * Math.exp(-e.deltaY * 0.0015));
      }, { passive: false });
      this.size = [0, 0];
      new ResizeObserver(() => {
        const w = this.svg.clientWidth, h = this.svg.clientHeight;
        if (!w || !h || (w === this.size[0] && h === this.size[1])) return;
        this.size = [w, h];
        this.build();
      }).observe(this.svg);
    }
    build() {
      const w = this.svg.clientWidth, h = this.svg.clientHeight;
      if (w < 40 || h < 40) return;
      this.svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      this.cam.innerHTML = '';
      this.tiles.clear(); this.hot = null;
      const p = this.pad(), aw = Math.max(10, w - p[1] - p[3]), ah = Math.max(10, h - p[0] - p[2]);
      const s = Math.min(aw / 18, ah / 9.45), x0 = p[3] + (aw - s * 18) / 2, y0 = p[0] + (ah - s * 9.45) / 2;
      const gap = Math.max(1.5, s * 0.06), t = s - gap;
      // where the two rows underneath belong
      for (const r of [5, 6]) sv('rect', { x: x0 + 2 * s + gap / 2, y: y0 + r * s + gap / 2, width: t, height: t, rx: s * 0.09, fill: 'none', stroke: 'var(--faint)', 'stroke-width': 1 }, this.cam);
      for (const a of Atoms.all) {
        const g = sv('g', { class: 'pt', transform: 'translate(' + (x0 + (a.col - 1) * s + gap / 2).toFixed(2) + ' ' + (y0 + a.row * s + gap / 2).toFixed(2) + ')' }, this.cam);
        const rect = sv('rect', { width: t, height: t, rx: s * 0.09, fill: Atoms.colors[a.cat] }, g);
        const full = sv('g', { class: 'full' }, g);
        const txt = (x, y, size, str, cls) => { const e = sv('text', { x, y, 'font-size': size, class: cls }, full); e.textContent = str; return e; };
        txt(t * 0.08, t * 0.19, t * 0.15, a.z, 'z');
        txt(t / 2, t * 0.52, t * 0.36, a.sym, 's');
        const name = txt(t / 2, t * 0.73, t * 0.125, a.name, 'n');
        const nw = textWidth(a.name, t * 0.125) * 0.92;
        if (nw > t * 0.9) { name.setAttribute('textLength', t * 0.88); name.setAttribute('lengthAdjust', 'spacingAndGlyphs'); }
        txt(t / 2, t * 0.9, t * 0.105, a.mass, 'm');
        const only = sv('text', { x: t / 2, y: t * 0.64, 'font-size': t * 0.4, class: 's only' }, g);
        only.textContent = a.sym;
        full.style.display = this.blank ? 'none' : '';
        only.style.display = 'none';
        const tile = { a, g, rect, only };
        g.addEventListener('pointerenter', () => { if (canHover) this.setHot(tile); });
        g.addEventListener('click', e => {
          e.stopPropagation();
          if (this.justMoved) return;
          if (!canHover) this.setHot(tile);   // phones: a tap shows its name
          if (this.onPick) this.onPick(a);
        });
        this.tiles.set(a.z, tile);
        const m = this.marks.get(a.z);
        if (m) this.paintMark(tile, m === 1);
      }
      this.setCam(1, 0, 0);
      // phones: the whole table is too small to read, so start zoomed in to readable tiles, at the left edge
      const z0 = Math.min(this.maxZ, 46 / s);
      if (coarse && z0 > 1.05) this.clampCam(z0, 6 - x0 * z0, (p[0] + (h - p[2])) / 2 - (y0 + s * 9.45 / 2) * z0);
    }
    setHot(t) {
      if (t === this.hot) return;
      if (this.hot) this.hot.rect.setAttribute('fill', this.fillOf(this.hot));
      this.hot = t;
      if (t) t.rect.setAttribute('fill', mix(this.fillOf(t), '#000000', 0.1));
      if (this.onHover) this.onHover(t ? t.a : null);
    }
    fillOf(t) { const m = this.marks.get(t.a.z); return m === 1 ? Atoms.right : m === 2 ? Atoms.wrong : Atoms.colors[t.a.cat]; }
    mark(z, ok) { this.marks.set(z, ok ? 1 : 2); const t = this.tiles.get(z); if (t) this.paintMark(t, ok); }
    paintMark(t, ok) { t.rect.setAttribute('fill', ok ? Atoms.right : Atoms.wrong); if (this.blank) t.only.style.display = ''; }
    flash(z) {
      const t = this.tiles.get(z);
      if (!t || this.marks.has(z)) return;
      t.rect.setAttribute('fill', Atoms.wrong);
      setTimeout(() => { if (!this.marks.has(z)) t.rect.setAttribute('fill', Atoms.colors[t.a.cat]); }, 450);
    }
    clearMarks() {
      this.marks.clear();
      for (const t of this.tiles.values()) { t.rect.setAttribute('fill', Atoms.colors[t.a.cat]); t.only.style.display = 'none'; }
    }
    // ---- the camera
    get maxZ() { return coarse ? 10 : 6; }
    setCam(z, px, py) { this.z = z; this.px = px; this.py = py; this.cam.setAttribute('transform', 'translate(' + px + ' ' + py + ') scale(' + z + ')'); }
    clampCam(z, px, py) {
      const w = this.svg.clientWidth, h = this.svg.clientHeight;
      z = Math.max(1, Math.min(this.maxZ, z));
      this.setCam(z, Math.max(w - w * z, Math.min(0, px)), Math.max(h - h * z, Math.min(0, py)));
    }
    zoomAt(x, y, z) {
      const nz = Math.max(1, Math.min(this.maxZ, z)), wx = (x - this.px) / this.z, wy = (y - this.py) / this.z;
      this.clampCam(nz, x - wx * nz, y - wy * nz);
    }
    camSoon(z, px, py) {
      this.want = [z, px, py];
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => { this.frame = 0; const [a, b, c] = this.want; this.clampCam(a, b, c); });
    }
    down(e) {
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.ptrs.size === 1) { this.justMoved = false; this.gesture = { sx: e.clientX, sy: e.clientY, px: this.px, py: this.py, moving: false }; }
      else if (this.ptrs.size === 2) {
        const [a, b] = [...this.ptrs.values()], r = this.svg.getBoundingClientRect();
        this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: this.z, wx: ((a.x + b.x) / 2 - r.left - this.px) / this.z, wy: ((a.y + b.y) / 2 - r.top - this.py) / this.z };
        this.gesture = null; this.justMoved = true;
      }
    }
    drag(e) {
      if (!this.ptrs.has(e.pointerId)) return;
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.ptrs.size >= 2 && this.pinch) {
        const [a, b] = [...this.ptrs.values()], r = this.svg.getBoundingClientRect(), p = this.pinch;
        const z = Math.max(1, Math.min(this.maxZ, p.z * Math.hypot(a.x - b.x, a.y - b.y) / p.d));
        this.camSoon(z, (a.x + b.x) / 2 - r.left - p.wx * z, (a.y + b.y) / 2 - r.top - p.wy * z);
        return;
      }
      const g = this.gesture;
      if (!g) return;
      const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
      if (!g.moving && Math.hypot(dx, dy) > 8 && this.z > 1.001) g.moving = true;
      if (!g.moving) return;
      this.justMoved = true;
      this.camSoon(this.z, g.px + dx, g.py + dy);
    }
    up(e) {
      if (!this.ptrs.has(e.pointerId)) return;
      this.ptrs.delete(e.pointerId);
      if (this.ptrs.size < 2) this.pinch = null;
      if (this.ptrs.size === 1) { const p = [...this.ptrs.values()][0]; this.gesture = { sx: p.x, sy: p.y, px: this.px, py: this.py, moving: true }; }
      else if (this.ptrs.size === 0) this.gesture = null;
    }
  }

  const tablePad = bottom => () => coarse ? [96, 6, bottom + safeBottom(), 6] : [70, 36, bottom, 36];

  class ElemExplore extends Screen {
    constructor() {
      super('elem');
      this.table = new TableView(this.root, tablePad(36), false);
      this.table.onHover = a => this.setTimer(a ? a.name : '', 'var(--ink)');
    }
    key(k) { if (k === 'Home' || k === '0') { this.table.setCam(1, 0, 0); return true; } return false; }
  }

  // Free tests (level 0): "number" (shown the number, type the symbol or name), "symbol" (type the name),
  // "name" (type the symbol), or "click" (find it on a blank table). Every element once, in random order.
  // A level first shows its 5 elements, then asks each of them all three ways; an exam asks every element
  // so far once, a random way. Every answer must be right to pass.
  class ElemQuiz extends Screen {
    constructor(mode, level) {
      super('elem');
      this.mode = mode || 'mixed'; this.level = level; this.click = mode === 'click';
      this.root.classList.add('qa');
      if (coarse && !this.click) this.root.classList.add('typetouch');
      if (this.click) {
        this.table = new TableView(this.root, tablePad(96), true);
        this.table.onPick = a => this.picked(a);
        this.prompt = el('div', 'qprompt', this.root);
        this.prompt.addEventListener('click', () => { if (this.st === 'done') this.key('Enter'); });
      } else {
        this.asker = new Asker(this.root);
        this.asker.onEnter = v => { if (this.st === 'wait') this.next(); else if (this.st === 'run') this.check(v); };
      }
      this.study = el('div', 'study', this.root);
      this.study.addEventListener('click', () => { if (this.st === 'study') this.begin(); });
      this.big = el('div', 'qbig', this.root);
      this.big.addEventListener('click', () => this.key('Enter'));
      this.play = el('div', 'play', this.root, '▶');
      this.play.addEventListener('click', e => { e.stopPropagation(); this.begin(); });
      this.note = el('div', 'qnote', this.root);
      // levels: a thin line along the top that fills as you answer
      this.progress = el('div', 'qprogress', this.root);
      this.progressFill = el('div', null, this.progress);
      // tests: a top 10 beside ▶ and the score
      this.list = new ScoreList(this.root);
      this.list.visible = false;
      this.st = 'study'; this.qs = []; this.at = 0; this.score = 0; this.misses = 0; this.tick = 0;
    }
    static get levelMax() { return 15; }
    static get testSecs() { return 60; }
    // tests (not levels) count down 60 seconds: as many right as you can
    get timed() { return this.level === 0; }
    get scores() { const d = Store.data.ElemTimed; return d[this.mode] || (d[this.mode] = []); }
    setProgress(done, animate) {
      const f = this.progressFill;
      if (!animate) { f.style.transition = 'none'; void f.offsetWidth; }
      f.style.transform = 'scaleX(' + done / Math.max(1, this.qs.length) + ')';
      if (!animate) { void f.offsetWidth; f.style.transition = ''; }
    }
    // a level shows its elements first; a test waits for ▶ with its top 10 beside it
    enter(first) { if (first) this.showStudy(); }
    closed() { clearInterval(this.tick); }
    only(s) {
      this.st = s;
      const run = s === 'run' || s === 'wait', waiting = s === 'study' || s === 'done';
      if (this.asker) this.asker.visible(run);
      this.study.style.display = s === 'study' ? '' : 'none';
      this.play.style.display = s === 'study' && !this.study.children.length ? '' : 'none';
      this.big.style.display = s === 'done' && (!this.click || this.timed) ? '' : 'none';
      if (this.prompt) {
        this.prompt.style.pointerEvents = s === 'done' ? 'auto' : 'none';
        this.prompt.style.display = this.timed && waiting ? 'none' : '';
      }
      this.list.visible = this.timed && waiting;
      this.root.classList.toggle('listing', this.timed && waiting);
      this.progress.style.display = this.level > 0 && s !== 'study' ? '' : 'none';
    }
    // a level shows its 5 new elements first (an exam just waits for ▶)
    showStudy() {
      clearInterval(this.tick);
      this.study.innerHTML = '';
      if (!Atoms.isExam(this.level)) {
        const size = Math.min(150, Math.floor((innerWidth - 40) / (innerWidth > 640 ? 5 : 3)) - 12);
        for (const a of Atoms.levelAtoms(this.level)) atomTile(a, size, this.study);
      }
      if (this.timed) this.list.show(this.scores, -1, null);
      this.only('study');
      this.note.textContent = '';
      this.setTimer(this.timed ? clock(ElemQuiz.testSecs) : '', null);
    }
    begin() {
      const kinds = ['number', 'symbol', 'name', 'click'];
      this.qs = [];
      if (this.level > 0) {
        const pool = Atoms.levelAtoms(this.level);
        if (Atoms.isExam(this.level)) for (const a of pool) this.qs.push({ a, kind: Math.floor(Math.random() * 3) });
        else for (const a of pool) for (let k = 0; k < 3; k++) this.qs.push({ a, kind: k });
      } else for (const a of Atoms.all) this.qs.push({ a, kind: kinds.indexOf(this.mode) });
      shuffle(this.qs);
      // a level is never longer than 15 questions (an exam: a random mix of the elements so far)
      if (this.level > 0 && this.qs.length > ElemQuiz.levelMax) this.qs.length = ElemQuiz.levelMax;
      this.at = 0; this.score = 0; this.misses = 0;
      if (this.asker) this.asker.clear();
      if (this.table) this.table.clearMarks();
      this.note.textContent = '';
      if (this.prompt) this.prompt.style.color = 'var(--ink)';
      this.setProgress(0, false);
      this.only('run');
      this.start = secsNow();
      clearInterval(this.tick);
      this.tick = setInterval(() => {
        if (this.st !== 'run' && this.st !== 'wait') return;
        const gone = secsNow() - this.start;
        if (!this.timed) { this.setTimer(clock(gone), null); return; }
        // tests count down; time up ends it
        const rem = ElemQuiz.testSecs - gone;
        if (rem <= 0) { this.finish(); return; }
        this.setTimer(clock(Math.ceil(rem)), rem <= 5 ? 'var(--ink)' : null);
      }, 100);
      this.setTimer(this.timed ? clock(ElemQuiz.testSecs) : '0:00', null);
      this.ask();
    }
    askText(q) { return q.kind === 0 ? String(q.a.z) : q.kind === 1 ? q.a.sym : q.a.name; }
    answerText(q) { return q.kind === 0 ? q.a.sym + '  ·  ' + q.a.name : q.kind === 1 ? q.a.name : q.a.sym; }
    right(q, t) { return q.kind === 0 ? Atoms.isSym(q.a, t) || Atoms.isName(q.a, t) : q.kind === 1 ? Atoms.isName(q.a, t) : Atoms.isSym(q.a, t); }
    ask() {
      const q = this.qs[this.at];
      this.setProgress(this.at, true);
      if (this.click) this.prompt.textContent = q.a.name;
      else this.asker.ask(this.askText(q));
    }
    check(t) {
      const q = this.qs[this.at];
      if (this.right(q, t)) { this.score++; this.asker.mark(true); this.next(); return; }
      this.asker.mark(false, this.answerText(q));
      this.st = 'wait';
    }
    // click test: right first time scores; three wrong taps show the answer and move on
    picked(a) {
      if (this.st !== 'run' || !this.click) return;
      const want = this.qs[this.at].a;
      if (a === want) { if (this.misses === 0) this.score++; this.table.mark(a.z, this.misses === 0); this.next(); return; }
      this.table.flash(a.z);
      this.misses++;
      if (this.misses >= 3) { this.table.mark(want.z, false); this.next(); }
    }
    next() {
      this.st = 'run'; this.misses = 0; this.at++;
      if (this.at >= this.qs.length) this.finish(); else this.ask();
    }
    finish() {
      clearInterval(this.tick);
      const secs = Math.round((secsNow() - this.start) * 10) / 10, n = this.qs.length, perfect = this.score === n;
      this.setProgress(n, true);
      this.only('done');
      if (this.asker) this.asker.input.blur();
      if (this.timed) {
        // how many right before the time ran out (or every element, if you got through them all)
        const used = Math.min(ElemQuiz.testSecs, secs);
        this.big.textContent = this.score;
        this.big.style.color = 'var(--ink)';
        this.note.textContent = '';
        this.setTimer(time(used), null);
        const s = { N: this.score, Secs: used, Date: stamp() };
        const rank = this.score > 0 ? Store.add(this.scores, s) : -1;
        Store.save();
        this.list.show(this.scores, rank, rank < 0 ? s : null);
        return;
      }
      const result = this.score + ' / ' + n;
      if (this.click) { this.prompt.textContent = result; this.prompt.style.color = perfect ? OK : 'var(--ink)'; }
      else { this.big.textContent = result; this.big.style.color = perfect ? OK : 'var(--ink)'; }
      const d = Store.data;
      if (this.level > 0) {
        this.setTimer(time(secs), perfect ? OK : ERR);
        if (perfect) {
          Store.best(d.ElemBest, this.level, secs);
          d.ElemUnlocked = Math.max(d.ElemUnlocked, Math.min(this.level + 1, Atoms.levelCount + 1));
          Store.save();
        }
      }
    }
    key(k) {
      if ((this.st === 'run' || this.st === 'wait') && this.asker) { this.asker.input.focus(); return false; }
      if (k !== 'Enter' && k !== ' ') return false;
      if (this.st === 'study') this.begin();
      else if (this.st === 'done') {
        if (this.level === 0) this.showStudy();   // back to ▶ and the top 10 (so a late Enter doesn't start the clock)
        else if (this.score === this.qs.length) Shell.backOne();   // passed: back to the level tiles
        else this.showStudy();
      } else return false;
      return true;
    }
  }

  // ================================================================ words
  const Words = {
    list: [],
    levels: [[5, 30], [6, 30], [8, 40], [10, 45], [12, 55], [15, 60], [18, 70], [20, 75], [25, 90], [30, 105],
      [35, 120], [40, 135], [45, 150], [50, 165], [60, 195], [70, 225], [80, 255], [90, 285], [100, 300], [100, 240]],
    same(a, b) { const x = Geo.norm(a); return !!x && x === Geo.norm(b); },
    // n words in random order (the list is reshuffled if n is more than the list holds)
    pick(n) { const res = []; while (res.length < n && this.list.length) res.push(...shuffle(this.list.slice()).slice(0, n - res.length)); return res; }
  };

  // memorize random words against the clock, then type them back in order. Like the PI test, the first
  // wrong word ends it.
  class WordRun extends TimedRun {
    constructor(level) {
      super('words', level, { test: 'WordTest', secs: 'WordSecs', best: 'WordBest', unlocked: 'WordUnlocked', levels: Words.levels.length });
      if (level > 0) { this.count = Words.levels[level - 1][0]; this.seconds = Words.levels[level - 1][1]; }
      else { this.count = 300; this.seconds = Store.data.WordSecs; }
      this.words = []; this.typed = []; this.cur = 0; this.wrong = null;
      this.root.classList.add('qa');
      this.stripBox = el('div', 'qstrip', this.root);
      this.strip = new Strip(this.stripBox);
      swipeTap(this.stripBox, () => this.next(), () => this.prev());
      this.ans = el('div', 'qans', this.root);
      this.input = el('input', null, this.ans);
      for (const [k, v] of [['autocomplete', 'off'], ['autocorrect', 'off'], ['autocapitalize', 'none'], ['spellcheck', 'false'], ['enterkeyhint', 'next']]) this.input.setAttribute(k, v);
      this.input.addEventListener('keydown', e => {
        if (this.st !== 'recall') return;
        const t = this.input.value.trim();
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault(); e.stopPropagation();
          if (t) this.type(t); else if (e.key === 'Enter') this.submit();
        } else if (e.key === 'Backspace' && !this.input.value) { e.preventDefault(); this.undo(); }
      });
      // phones may put a space in without a key press: each finished word goes in
      this.input.addEventListener('input', () => {
        if (this.st !== 'recall' || !/\s/.test(this.input.value)) return;
        const parts = this.input.value.split(/\s+/);
        const last = parts.pop();
        this.input.value = '';
        for (const p of parts) if (p && this.st === 'recall') this.type(p);
        if (this.st === 'recall') this.input.value = last;
      });
      this.doneBtn = el('div', 'qdone', this.ans, '✓');
      this.doneBtn.addEventListener('click', e => { e.stopPropagation(); this.submit(); });
      this.root.appendChild(this.result);
      this.root.appendChild(this.play);
      this.root.appendChild(this.list.el);
      this.root.addEventListener('wheel', e => { if (this.st !== 'memo') return; if (e.deltaY > 0) this.next(); else if (e.deltaY < 0) this.prev(); }, { passive: true });
      this.tapAfter();
    }
    get stripResult() { return true; }
    only(s) {
      this.st = s;
      this.stripBox.style.display = s === 'ready' ? 'none' : '';
      this.ans.style.display = s === 'recall' ? '' : 'none';
      this.result.style.display = 'none';
      this.play.style.display = s === 'ready' ? '' : 'none';
      // phones: while typing, the words sit above the on-screen keyboard
      this.root.classList.toggle('typetouch', coarse && s === 'recall');
      this.showList(this.level === 0 && (s === 'ready' || s === 'result'));
    }
    ready() {
      clearInterval(this.tick);
      this.only('ready');
      this.strip.clear();
      if (this.level === 0) this.list.show(this.scores, -1, null);
      if (!Words.list.length) this.setTimer('words.txt missing', ERR);
      else this.setTimer(clock(this.seconds), null);
    }
    memoItem(i) { return i >= 0 && i < this.words.length ? { text: this.words[i], color: 'var(--ink)' } : null; }
    typedItem(i) {
      if (i === this.typed.length && this.wrong) return { text: this.wrong, color: ERR, bad: true };
      return i >= 0 && i < this.typed.length ? { text: this.typed[i], color: 'var(--ink)' } : null;
    }
    startMemo() {
      if (!Words.list.length) return;
      this.words = Words.pick(this.count);
      this.cur = 0;
      this.only('memo');
      this.strip.clear();
      this.strip.max = 150;
      this.strip.show(i => this.memoItem(i), 0, false);
      this.beginMemoClock();
    }
    next() { if (this.st !== 'memo' || this.cur >= this.words.length - 1) return; this.cur++; this.strip.show(i => this.memoItem(i), this.cur, true); }
    prev() { if (this.st !== 'memo' || this.cur <= 0) return; this.cur--; this.strip.show(i => this.memoItem(i), this.cur, true); }
    startRecall() {
      if (this.st !== 'memo') return;
      this.stopMemoClock();
      this.only('recall');
      this.strip.clear();
      this.strip.max = 110;
      this.typed = []; this.wrong = null;
      this.input.value = '';
      this.input.focus();
    }
    type(w) {
      if (this.st !== 'recall' || this.typed.length >= this.count) return;
      w = w.trim().toLowerCase();
      this.input.value = '';
      if (!Words.same(w, this.words[this.typed.length])) {
        this.wrong = w;
        this.strip.sub.textContent = this.words[this.typed.length];
        this.strip.show(i => this.typedItem(i), this.typed.length, true);
        this.submit();
        return;
      }
      this.typed.push(w);
      this.strip.show(i => this.typedItem(i), this.typed.length - 1, true);
      if (this.level > 0 && this.typed.length >= this.count) this.submit();
    }
    undo() {
      if (!this.typed.length) return;
      this.typed.pop();
      if (!this.typed.length) this.strip.clear(); else this.strip.show(i => this.typedItem(i), this.typed.length - 1, true);
    }
    submit() {
      if (this.st !== 'recall') return;
      // a word still in the box counts (and may be the wrong one that ends it)
      const left = this.input.value.trim();
      this.input.value = '';
      if (left && !this.wrong && this.typed.length < this.count) { this.type(left); if (this.st !== 'recall') return; }
      this.input.blur();
      this.st = 'result';
      this.finishResult(this.typed.length, this.count);
      this.only('result');
    }
    key(k) {
      switch (this.st) {
        case 'ready':
          if (k === 'Enter' || k === ' ') this.startMemo();
          else if (this.level === 0 && (k === 'ArrowRight' || k === 'ArrowUp')) this.stepDuration(1);
          else if (this.level === 0 && (k === 'ArrowLeft' || k === 'ArrowDown')) this.stepDuration(-1);
          else return false;
          return true;
        case 'memo':
          if (k === 'ArrowRight' || k === ' ') this.next();
          else if (k === 'ArrowLeft' || k === 'Backspace') this.prev();
          else if (k === 'Enter') this.startRecall();
          else return false;
          return true;
        case 'recall':
          this.input.focus();
          return false;
        case 'result':
          if (k !== 'Enter' && k !== ' ') return false;
          this.afterResult();
          return true;
      }
      return false;
    }
  }

  // ================================================================ major system (00-99)
  // A word (later also a picture) for every number 00-99, and a drill both ways. Opened by holding down
  // the dial in the middle of the home screen.
  const MajorStarter = [
    'sauce', 'seed', 'sun', 'sumo', 'sewer', 'seal', 'sash', 'sock', 'sofa', 'soap',
    'toes', 'tattoo', 'tuna', 'dome', 'tire', 'doll', 'dish', 'duck', 'dove', 'tub',
    'nose', 'net', 'nun', 'gnome', 'winner', 'nail', 'notch', 'neck', 'knife', 'knob',
    'mouse', 'mat', 'moon', 'mummy', 'mower', 'mule', 'match', 'mug', 'movie', 'map',
    'rose', 'rat', 'rain', 'ram', 'rower', 'rail', 'roach', 'rock', 'roof', 'rope',
    'lace', 'light', 'lion', 'lime', 'lure', 'lily', 'leash', 'log', 'leaf', 'lip',
    'cheese', 'sheet', 'chain', 'jam', 'jar', 'jail', 'judge', 'jack', 'chef', 'ship',
    'goose', 'cat', 'coin', 'comb', 'car', 'coal', 'cage', 'cake', 'cave', 'cap',
    'vase', 'feet', 'fan', 'foam', 'fire', 'file', 'fish', 'fog', 'fife', 'fob',
    'bus', 'bat', 'pan', 'bomb', 'bear', 'bell', 'beach', 'book', 'beef', 'pipe'];
  function majorWords() {
    const d = Store.data;
    if (!Array.isArray(d.Major) || d.Major.length !== 100) d.Major = MajorStarter.slice();
    return d.Major;
  }
  const nn = n => String(n).padStart(2, '0');

  class MajorScreen extends Screen {
    constructor() {
      super('plain');
      this.root.classList.add('qa', 'major');
      if (coarse) this.root.classList.add('typetouch');
      this.gridBox = el('div', 'mgrid', this.root);
      const grid = el('div', 'g', this.gridBox);
      this.cells = []; this.words = [];
      for (let n = 0; n < 100; n++) {
        const c = el('div', 'mc', grid);
        el('span', 'mn', c, nn(n));
        this.words[n] = el('span', 'mw', c);
        c.addEventListener('click', e => { e.stopPropagation(); if (e.target !== this.editor) this.edit(n); });
        this.cells[n] = c;
      }
      this.editor = el('input');
      for (const [k, v] of [['autocomplete', 'off'], ['autocorrect', 'off'], ['autocapitalize', 'none'], ['spellcheck', 'false'], ['enterkeyhint', 'done']]) this.editor.setAttribute(k, v);
      this.editor.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); this.endEdit(); this.editor.blur(); }
        else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); const n = this.editing; this.endEdit(); this.edit((n + (e.shiftKey ? 99 : 1)) % 100); }
      });
      this.editor.addEventListener('blur', () => this.endEdit());
      this.editing = -1;
      this.bar = el('div', 'tabs bottom', this.root);
      for (const [label, toWord] of [['number', true], ['word', false]]) {
        const t = el('div', 'tab', this.bar, label);
        t.addEventListener('click', e => { e.stopPropagation(); this.startDrill(toWord); });
      }
      this.asker = new Asker(this.root);
      this.asker.onEnter = v => { if (this.st === 'wait') this.next(); else if (this.st === 'run') this.check(v); };
      this.big = el('div', 'qbig', this.root);
      this.big.addEventListener('click', () => this.key('Enter'));
      this.note = el('div', 'qnote', this.root);
      this.st = 'list'; this.order = []; this.at = 0; this.score = 0; this.tick = 0; this.toWord = true;
    }
    enter(first) { if (first) this.showList(); }
    closed() { clearInterval(this.tick); this.endEdit(); }
    only(s) {
      this.st = s;
      const list = s === 'list', run = s === 'run' || s === 'wait';
      this.gridBox.style.display = list ? '' : 'none';
      this.bar.style.display = list ? '' : 'none';
      this.asker.visible(run);
      this.big.style.display = s === 'done' ? '' : 'none';
      this.note.style.display = s === 'done' ? '' : 'none';
      Shell.refreshKeypad();
    }
    // phones, word -> number drill: the app keypad
    wantsKeypad() { return (this.st === 'run' || this.st === 'wait') && this.asker.keypadMode; }
    showList() {
      clearInterval(this.tick);
      this.only('list');
      const w = majorWords();
      for (let n = 0; n < 100; n++) this.words[n].textContent = w[n];
      this.setTimer('', null);
    }
    // ---- changing a word: Enter (or tapping elsewhere) keeps it, Tab keeps it and goes to the next number
    edit(n) {
      if (this.st !== 'list') return;
      if (this.editing >= 0) this.endEdit();
      this.editing = n;
      this.words[n].style.visibility = 'hidden';
      this.cells[n].appendChild(this.editor);
      this.editor.value = majorWords()[n];
      this.editor.focus();
      this.editor.select();
    }
    endEdit() {
      if (this.editing < 0) return;
      const n = this.editing, w = majorWords();
      this.editing = -1;
      const t = this.editor.value.trim().toLowerCase();
      if (t !== w[n]) { w[n] = t; Store.save(); }
      this.words[n].textContent = w[n];
      this.words[n].style.visibility = '';
      if (this.editor.parentNode) this.editor.remove();
    }
    // ---- the drill: every number that has a word, in random order
    startDrill(toWord) {
      this.endEdit();
      this.toWord = toWord;
      const w = majorWords();
      this.order = shuffle([...Array(100).keys()].filter(n => w[n]));
      if (!this.order.length) return;
      this.at = 0; this.score = 0;
      this.asker.numeric = !toWord;
      this.asker.clear();
      this.only('run');
      this.start = secsNow();
      clearInterval(this.tick);
      this.tick = setInterval(() => { if (this.st === 'run' || this.st === 'wait') this.setTimer(clock(secsNow() - this.start), null); }, 250);
      this.setTimer('0:00', null);
      this.ask();
    }
    askText(n) { return this.toWord ? nn(n) : majorWords()[n]; }
    answerText(n) { return this.toWord ? majorWords()[n] : nn(n); }
    ask() { this.asker.ask(this.askText(this.order[this.at])); }
    check(t) {
      const n = this.order[this.at];
      const ok = this.toWord ? Words.same(t, majorWords()[n]) : /^\s*\d{1,2}\s*$/.test(t) && +t === n;
      this.asker.mark(ok, this.answerText(n));
      if (ok) { this.score++; this.next(); } else this.st = 'wait';
    }
    next() { this.st = 'run'; this.at++; if (this.at >= this.order.length) this.finish(); else this.ask(); }
    finish() {
      clearInterval(this.tick);
      const secs = Math.round((secsNow() - this.start) * 10) / 10, n = this.order.length, perfect = this.score === n;
      this.only('done');
      this.asker.input.blur();
      this.big.textContent = this.score + ' / ' + n;
      this.big.style.color = perfect ? OK : 'var(--ink)';
      this.setTimer(time(secs), perfect ? OK : null);
      const key = this.toWord ? 'number' : 'word', d = Store.data, best = d.MajorBest[key];
      const better = !best || this.score > best.N || (this.score === best.N && secs < best.Secs);
      if (better) { d.MajorBest[key] = { N: this.score, Secs: secs, Date: stamp() }; Store.save(); }
      this.note.textContent = better ? '' : best.N + ' / ' + n + '   ' + time(best.Secs);
    }
    // back (‹ or Esc) during a drill goes back to the list
    onBack() { if (this.st === 'list') return false; this.asker.input.blur(); this.showList(); return true; }
    key(k) {
      if (this.st === 'done' && (k === 'Enter' || k === ' ')) { this.startDrill(this.toWord); return true; }
      if ((this.st === 'run' || this.st === 'wait') && this.asker.pad(k)) return true;
      if (this.st === 'run' || this.st === 'wait') { this.asker.input.focus(); return false; }
      return false;
    }
  }

  // ================================================================ the other games: maze
  // a random number maker that can be started from a seed
  function seeded(seed) {
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // A new maze every time: a perfect maze with a few extra gaps so some paths loop, around an open square
  // "home" in the middle with doorways on every side. Stars sit at far, spread-out dead ends.
  class Maze {
    constructor(w, h, hs, stars, seed) {
      Object.assign(this, { W: w, H: h, HS: hs, HX: Math.floor((w - hs) / 2), HY: Math.floor((h - hs) / 2) });
      this.east = new Uint8Array(w * h); this.south = new Uint8Array(w * h);
      const rnd = seeded(seed), ri = n => Math.floor(rnd() * n);
      const seen = new Uint8Array(w * h);
      for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (this.inHome(x, y)) seen[y * w + x] = 1;
      // 1. carve a perfect maze around the home square
      const stack = [[0, 0]];
      seen[0] = 1;
      while (stack.length) {
        const [cx, cy] = stack[stack.length - 1];
        const next = [];
        for (let d = 0; d < 4; d++) { const nx = cx + DIRS[d][0], ny = cy + DIRS[d][1]; if (nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[ny * w + nx]) next.push(d); }
        if (!next.length) { stack.pop(); continue; }
        const d = next[ri(next.length)], ax = cx + DIRS[d][0], ay = cy + DIRS[d][1];
        this.open(cx, cy, ax, ay);
        seen[ay * w + ax] = 1;
        stack.push([ax, ay]);
      }
      // 2. the home square: all open inside, doorways near both ends and in the middle of each side
      const { HX, HY } = this;
      for (let x = HX; x < HX + hs; x++) for (let y = HY; y < HY + hs; y++) {
        if (x < HX + hs - 1) this.east[y * w + x] = 1;
        if (y < HY + hs - 1) this.south[y * w + x] = 1;
      }
      for (const i of [0, Math.floor(hs / 2), hs - 1]) {
        this.south[(HY - 1) * w + HX + i] = 1; this.south[(HY + hs - 1) * w + HX + i] = 1;
        this.east[(HY + i) * w + HX - 1] = 1; this.east[(HY + i) * w + HX + hs - 1] = 1;
      }
      // 3. a few extra gaps
      for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
        if (this.inHome(x, y) || rnd() > 0.06) continue;
        if (ri(2) === 0 && x < w - 1 && !this.inHome(x + 1, y)) this.east[y * w + x] = 1;
        else if (y < h - 1 && !this.inHome(x, y + 1)) this.south[y * w + x] = 1;
      }
      this.stars = [];
      this.placeStars(stars, rnd);
    }
    inHome(x, y) { return x >= this.HX && x < this.HX + this.HS && y >= this.HY && y < this.HY + this.HS; }
    get homeX() { return this.HX + Math.floor(this.HS / 2); }
    get homeY() { return this.HY + Math.floor(this.HS / 2); }
    open(x0, y0, x1, y1) {
      const w = this.W;
      if (x1 === x0 + 1) this.east[y0 * w + x0] = 1; else if (x1 === x0 - 1) this.east[y1 * w + x1] = 1;
      else if (y1 === y0 + 1) this.south[y0 * w + x0] = 1; else this.south[y1 * w + x1] = 1;
    }
    can(x, y, dx, dy) {
      const w = this.W;
      if (dx === 1) return x < w - 1 && !!this.east[y * w + x];
      if (dx === -1) return x > 0 && !!this.east[y * w + x - 1];
      if (dy === 1) return y < this.H - 1 && !!this.south[y * w + x];
      if (dy === -1) return y > 0 && !!this.south[(y - 1) * w + x];
      return false;
    }
    distances(x0, y0) {
      const w = this.W, dist = new Int32Array(w * this.H).fill(-1), q = [[x0, y0]];
      dist[y0 * w + x0] = 0;
      for (let i = 0; i < q.length; i++) {
        const [x, y] = q[i];
        for (const [dx, dy] of DIRS) if (this.can(x, y, dx, dy) && dist[(y + dy) * w + x + dx] < 0) { dist[(y + dy) * w + x + dx] = dist[y * w + x] + 1; q.push([x + dx, y + dy]); }
      }
      return dist;
    }
    placeStars(n, rnd) {
      const w = this.W, dist = this.distances(this.homeX, this.homeY), ends = [];
      for (let x = 0; x < w; x++) for (let y = 0; y < this.H; y++) {
        if (this.inHome(x, y)) continue;
        if (DIRS.filter(([dx, dy]) => this.can(x, y, dx, dy)).length === 1) ends.push([x, y]);
      }
      if (!ends.length) return;
      const far = Math.max(...ends.map(e => dist[e[1] * w + e[0]]));
      let pool = ends.filter(e => dist[e[1] * w + e[0]] >= far * 0.45);
      if (pool.length < n) pool = ends;
      while (this.stars.length < n && pool.length) {
        let best = null, bestScore = -1;
        for (const e of pool) {
          const near = this.stars.length ? Math.min(...this.stars.map(s => Math.abs(s[0] - e[0]) + Math.abs(s[1] - e[1]))) : 1e9;
          const score = Math.min(near, w) * 3 + dist[e[1] * w + e[0]] * 0.2 + rnd() * 4;
          if (score > bestScore) { bestScore = score; best = e; }
        }
        this.stars.push(best);
        pool = pool.filter(e => e !== best);
      }
    }
  }

  function starPath(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r;
      if (i) ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function starIcon(size, filled) {
    const s = sv('svg', { viewBox: '0 0 20 20', width: size, height: size });
    let d = '';
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 4.2 : 9.5; d += (i ? 'L' : 'M') + (10 + Math.cos(a) * rr).toFixed(2) + ' ' + (10 + Math.sin(a) * rr).toFixed(2); }
    sv('path', { d: d + 'Z', fill: filled ? '#F2C14E' : 'none', stroke: filled ? '#F2C14E' : 'var(--faint)', 'stroke-width': 1.4, 'stroke-linejoin': 'round' }, s);
    return s;
  }

  // Top-down maze: start in the open home square, find the stars hidden at far dead ends, bring them all home.
  // Keys: arrows or WASD (hold to keep going). Touch: the screen is split into four sides from the middle
  // (left, right, top, bottom, marked by faint arrows). Tap a side to step that way, hold it to keep walking,
  // and slide your finger to another side to turn.
  class MazeScreen extends Screen {
    constructor() {
      super('maze');
      this.root.classList.add('mazeview');
      this.cv = el('canvas', 'mazecv', this.root);
      this.ctx = this.cv.getContext('2d');
      this.dots = el('div', 'mdots', this.root);
      this.note = el('div', 'qnote', this.root);
      this.cell = 46; this.zoom = coarse ? Math.min(1, innerWidth / (8.5 * 46)) : 1;
      this.held = []; this.touch = null; this.touchDir = null; this.frame = 0;
      // which side of the screen a point is on: the screen is cut corner to corner into four
      const sideOf = e => {
        const r = this.cv.getBoundingClientRect();
        const nx = (e.clientX - r.left - r.width / 2) / (r.width / 2), ny = (e.clientY - r.top - r.height / 2) / (r.height / 2);
        return Math.abs(nx) > Math.abs(ny) ? [Math.sign(nx) || 1, 0] : [0, Math.sign(ny) || 1];
      };
      this.cv.addEventListener('pointerdown', e => {
        if (this.done) { this.newMaze(); return; }
        try { this.cv.setPointerCapture(e.pointerId); } catch (err) { }
        this.touch = { id: e.pointerId };
        this.touchDir = sideOf(e);
        this.queued = this.touchDir;   // a quick tap still takes one step
      });
      this.cv.addEventListener('pointermove', e => {
        if (this.touch && this.touch.id === e.pointerId) this.touchDir = sideOf(e);
      });
      const up = e => {
        if (!this.touch || this.touch.id !== e.pointerId) return;
        this.touch = null; this.touchDir = null;
      };
      this.cv.addEventListener('pointerup', up);
      this.cv.addEventListener('pointercancel', up);
      this.cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom = Math.max(0.35, Math.min(1.6, this.zoom * Math.exp(-e.deltaY * 0.0012))); }, { passive: false });
      this.newMaze();
    }
    newMaze() {
      this.maze = new Maze(35, 35, 5, 5, (Math.random() * 2147483647) | 0);
      const m = this.maze;
      this.visited = new Uint8Array(m.W * m.H);
      this.px = m.homeX; this.py = m.homeY; this.fx = this.px; this.fy = this.py;
      this.moving = false; this.started = false; this.done = false; this.carried = 0; this.startAt = 0; this.shown = -1;
      this.left = m.stars.map(s => s.slice());
      this.visit(this.px, this.py);
      this.held = [];
      this.note.textContent = '';
      this.paintDots();
      this.setTimer('0:00', null);
      this.camX = null;
    }
    paintDots() {
      this.dots.innerHTML = '';
      for (let i = 0; i < this.maze.stars.length; i++) this.dots.appendChild(starIcon(16, i < this.carried));
    }
    visit(x, y) { this.visited[y * this.maze.W + x] = 1; }
    enter() {
      if (this.frame) return;
      let last = performance.now();
      const loop = t => {
        this.frame = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        this.update(dt, t);
        this.draw(t);
      };
      this.frame = requestAnimationFrame(loop);
    }
    closed() { cancelAnimationFrame(this.frame); this.frame = 0; }
    update(dt) {
      if (this.moving) {
        this.prog += dt / 0.085;
        if (this.prog >= 1) this.arrive();
        else { this.fx = this.px + this.mdx * this.prog; this.fy = this.py + this.mdy * this.prog; }
      }
      if (!this.moving && !this.done) {
        const d = this.touchDir || this.queued || (this.held.length ? this.held[this.held.length - 1] : null);
        this.queued = null;
        if (d && this.step(d[0], d[1]) && this.touch && this.touchDir) this.touch.stepped = true;
      }
      if (this.started && !this.done) {
        const s = Math.floor(secsNow() - this.startAt);
        if (s !== this.shown) { this.shown = s; this.setTimer(clock(s), null); }
      }
    }
    step(dx, dy) {
      if (this.moving || this.done || !this.maze.can(this.px, this.py, dx, dy)) return false;
      if (!this.started) { this.started = true; this.startAt = secsNow(); }
      this.mdx = dx; this.mdy = dy; this.prog = 0; this.moving = true;
      return true;
    }
    arrive() {
      this.px += this.mdx; this.py += this.mdy; this.fx = this.px; this.fy = this.py; this.moving = false;
      this.visit(this.px, this.py);
      const i = this.left.findIndex(s => s[0] === this.px && s[1] === this.py);
      if (i >= 0) { this.left.splice(i, 1); this.carried++; this.paintDots(); }
      if (this.carried === this.maze.stars.length && this.maze.inHome(this.px, this.py)) this.finish();
    }
    finish() {
      this.done = true;
      const secs = Math.round((secsNow() - this.startAt) * 10) / 10;
      this.setTimer(time(secs), OK);
      const best = Store.data.MazeBest || 0, better = best <= 0 || secs < best;
      if (better) { Store.data.MazeBest = secs; Store.save(); }
      // the best before this run, if this one did not beat it
      this.note.textContent = better ? '' : time(best);
      this.held = [];
    }
    draw(t) {
      const cv = this.cv, dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const ctx = this.ctx, m = this.maze, C = this.cell, z = this.zoom;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = THEMES.maze.bg; ctx.fillRect(0, 0, w, h);
      // the view follows you, a little behind
      const wantX = w / 2 - (this.fx + 0.5) * C * z, wantY = h / 2 - (this.fy + 0.5) * C * z;
      if (this.camX == null) { this.camX = wantX; this.camY = wantY; }
      this.camX += (wantX - this.camX) * 0.18; this.camY += (wantY - this.camY) * 0.18;
      ctx.save();
      ctx.translate(this.camX, this.camY); ctx.scale(z, z);
      const x0 = Math.max(0, Math.floor(-this.camX / (C * z)) - 1), y0 = Math.max(0, Math.floor(-this.camY / (C * z)) - 1);
      const x1 = Math.min(m.W - 1, Math.ceil((w - this.camX) / (C * z)) + 1), y1 = Math.min(m.H - 1, Math.ceil((h - this.camY) / (C * z)) + 1);
      // home floor, then the places you've been
      ctx.fillStyle = 'rgba(92,207,166,.13)';
      roundRect(ctx, m.HX * C + 4, m.HY * C + 4, m.HS * C - 8, m.HS * C - 8, 14); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++)
        if (this.visited[y * m.W + x] && !m.inHome(x, y)) { roundRect(ctx, x * C + 3, y * C + 3, C - 6, C - 6, 8); ctx.fill(); }
      // walls
      ctx.strokeStyle = 'rgba(196,205,214,.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      if (y0 === 0) { ctx.moveTo(x0 * C, 0); ctx.lineTo((x1 + 1) * C, 0); }
      if (x0 === 0) { ctx.moveTo(0, y0 * C); ctx.lineTo(0, (y1 + 1) * C); }
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        if (!m.east[y * m.W + x]) { ctx.moveTo((x + 1) * C, y * C); ctx.lineTo((x + 1) * C, (y + 1) * C); }
        if (!m.south[y * m.W + x]) { ctx.moveTo(x * C, (y + 1) * C); ctx.lineTo((x + 1) * C, (y + 1) * C); }
      }
      ctx.stroke();
      // stars, gently pulsing
      for (let i = 0; i < this.left.length; i++) {
        const [sx, sy] = this.left[i], cx = (sx + 0.5) * C, cy = (sy + 0.5) * C;
        const a = 0.65 + 0.35 * Math.sin(t / 290 + i);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, C * 0.55);
        g.addColorStop(0, 'rgba(242,193,78,' + 0.45 * a + ')'); g.addColorStop(1, 'rgba(242,193,78,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - C, cy - C, 2 * C, 2 * C);
        ctx.globalAlpha = a; ctx.fillStyle = '#F2C14E'; starPath(ctx, cx, cy, C * 0.25); ctx.fill(); ctx.globalAlpha = 1;
      }
      // you: a glowing mint dot
      const px = (this.fx + 0.5) * C, py = (this.fy + 0.5) * C;
      const pg = ctx.createRadialGradient(px, py, 0, px, py, C * 0.6);
      pg.addColorStop(0, 'rgba(92,207,166,.55)'); pg.addColorStop(1, 'rgba(92,207,166,0)');
      ctx.fillStyle = pg; ctx.fillRect(px - C, py - C, 2 * C, 2 * C);
      ctx.fillStyle = THEMES.maze.accent; ctx.beginPath(); ctx.arc(px, py, C * 0.23, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // the edges sink into the dark, like a lantern's reach
      const r = Math.max(w, h) * 0.72, v = ctx.createRadialGradient(w / 2, h / 2, r * 0.38, w / 2, h / 2, r);
      v.addColorStop(0, 'rgba(22,26,32,0)'); v.addColorStop(1, 'rgba(22,26,32,.92)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
      // touch screens: a faint arrow on each side shows where to tap; the side you hold lights up
      if (coarse && !this.done) {
        const d = this.touchDir, sb = safeBottom();
        const arrows = [[1, 0, w - 26, h / 2], [-1, 0, 26, h / 2], [0, 1, w / 2, h - 34 - sb], [0, -1, w / 2, 146]];
        ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const [ax, ay, x, y] of arrows) {
          const on = d && d[0] === ax && d[1] === ay;
          ctx.strokeStyle = on ? 'rgba(92,207,166,.85)' : 'rgba(231,234,238,.22)';
          ctx.beginPath();
          // a chevron pointing (ax, ay)
          const s = 10, px = -ay, py = ax;
          ctx.moveTo(x - ax * s + px * s, y - ay * s + py * s);
          ctx.lineTo(x, y);
          ctx.lineTo(x - ax * s - px * s, y - ay * s - py * s);
          ctx.stroke();
        }
      }
    }
    static dirOf(k) {
      if (k === 'ArrowRight' || k === 'd' || k === 'D') return [1, 0];
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') return [-1, 0];
      if (k === 'ArrowDown' || k === 's' || k === 'S') return [0, 1];
      if (k === 'ArrowUp' || k === 'w' || k === 'W') return [0, -1];
      return null;
    }
    key(k) {
      if (this.done && (k === 'Enter' || k === ' ')) { this.newMaze(); return true; }
      const d = MazeScreen.dirOf(k);
      if (!d) return false;
      this.held = this.held.filter(x => x.k !== k);
      d.k = k;
      this.held.push(d);
      if (!this.moving) this.step(d[0], d[1]);
      return true;
    }
    keyUp(k) { this.held = this.held.filter(x => x.k !== k); }
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ================================================================ the other games: sliding tiles
  // A new picture each game (made from shapes and colors), cut into 3 x 3, 4 x 4 or 5 x 5 tiles with one missing.
  function makePicture(size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), rnd = Math.random, hue = rnd() * 360;
    const hsl = (h, s, l, a) => 'hsla(' + (((h % 360) + 360) % 360).toFixed(0) + ',' + (s * 100).toFixed(0) + '%,' + (l * 100).toFixed(0) + '%,' + (a == null ? 1 : a) + ')';
    const bg = g.createLinearGradient(0, 0, size * rnd(), size);
    bg.addColorStop(0, hsl(hue, 0.55, 0.32)); bg.addColorStop(1, hsl(hue + 50, 0.6, 0.55));
    g.fillStyle = bg; g.fillRect(0, 0, size, size);
    const offs = [0, 30, 160, 190, 210];
    for (let i = 0; i < 9; i++) {
      g.fillStyle = hsl(hue + offs[Math.floor(rnd() * offs.length)] + rnd() * 24 - 12, 0.5 + rnd() * 0.35, 0.35 + rnd() * 0.4, (150 + rnd() * 100) / 255);
      const x = rnd() * size, y = rnd() * size, s = size * (0.12 + rnd() * 0.32), kind = Math.floor(rnd() * 3);
      g.save();
      if (kind === 0) { g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill(); }
      else if (kind === 1) { g.translate(x, y); g.rotate((rnd() * 60 - 30) * Math.PI / 180); roundRect(g, -s, -s * 0.6, s * 2, s * 1.2, s * 0.25); g.fill(); }
      else { g.translate(size / 2, size / 2); g.rotate(rnd() * Math.PI); g.translate(-size / 2, -size / 2); for (let k = 0; k < 4; k++) g.fillRect(-size, y + k * s * 0.5, size * 3, s * 0.18); }
      g.restore();
    }
    g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = size * 0.018;
    g.beginPath(); g.arc(size * (0.3 + rnd() * 0.4), size * (0.3 + rnd() * 0.4), size * 0.2, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.7)';
    for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(rnd() * size, rnd() * size, size * 0.012, 0, Math.PI * 2); g.fill(); }
    return c.toDataURL('image/jpeg', 0.9);
  }

  class TilesScreen extends Screen {
    constructor() {
      super('tiles');
      this.root.classList.add('tilesview');
      this.boardEl = el('div', 'tboard', this.root);
      this.boardEl.addEventListener('click', e => { if (!this.playing) { e.stopPropagation(); if (this.won) this.newGame(); else this.shuffle(); } });
      this.play = el('div', 'play tplay', this.root, '▶');
      this.note = el('div', 'qnote tnote', this.root);
      this.tabs = el('div', 'tabs bottom', this.root);
      this.tabEls = [3, 4, 5].map(k => {
        const t = el('div', 'tab', this.tabs, k + '×' + k);
        t.addEventListener('click', e => { e.stopPropagation(); this.n = k; this.newGame(); });
        return t;
      });
      this.n = 3;
      new ResizeObserver(() => this.layout()).observe(this.root);
      this.newGame();
    }
    newGame() {
      this.playing = false; this.won = false; this.started = false; this.moves = 0;
      this.picture = makePicture(600);
      this.board = [...Array(this.n * this.n).keys()];
      this.gap = -1;
      this.tabEls.forEach((t, i) => t.classList.toggle('on', [3, 4, 5][i] === this.n));
      this.note.textContent = this.best();
      this.play.style.display = '';
      this.setTimer('0:00', null);
      clearInterval(this.tick);
      this.build();
    }
    best() {
      const k = String(this.n), t = Store.data.TilesTime[k];
      return t == null ? '' : time(t) + '   ·   ' + Store.data.TilesMoves[k];
    }
    layout() {
      const w = this.root.clientWidth, h = this.root.clientHeight;
      this.side = Math.max(120, Math.min(w - (coarse ? 24 : 80), h - (coarse ? 230 : 210)));
      this.boardEl.style.width = this.boardEl.style.height = this.side + 'px';
      this.build();
    }
    build() {
      const b = this.boardEl, n = this.n, side = this.side;
      if (!side) return;
      b.innerHTML = '';
      b.classList.toggle('whole', !this.playing);
      if (!this.playing) { b.style.backgroundImage = 'url(' + this.picture + ')'; return; }
      b.style.backgroundImage = '';
      const cell = side / n;
      this.tiles = [];
      for (let t = 0; t < n * n; t++) {
        const d = el('div', 'tl');
        d.style.width = d.style.height = (cell - 3) + 'px';
        d.style.backgroundImage = 'url(' + this.picture + ')';
        d.style.backgroundSize = side + 'px ' + side + 'px';
        d.style.backgroundPosition = (-(t % n) * cell - 1.5) + 'px ' + (-Math.floor(t / n) * cell - 1.5) + 'px';
        d.addEventListener('click', e => { e.stopPropagation(); this.click(t); });
        this.tiles[t] = d;
        const at = this.board.indexOf(t);
        if (at < 0) continue;
        this.place(d, at);
        b.appendChild(d);
      }
    }
    place(d, at) { const cell = this.side / this.n; d.style.left = (at % this.n) * cell + 1.5 + 'px'; d.style.top = Math.floor(at / this.n) * cell + 1.5 + 'px'; }
    neighbours(c) {
      const n = this.n, x = c % n, y = Math.floor(c / n), r = [];
      if (x > 0) r.push(c - 1); if (x < n - 1) r.push(c + 1); if (y > 0) r.push(c - n); if (y < n - 1) r.push(c + n);
      return r;
    }
    solved() { for (let i = 0; i < this.n * this.n - 1; i++) if (this.board[i] !== i) return false; return true; }
    // mix by sliding from the solved board, so the puzzle can always be solved
    shuffle() {
      const n = this.n, last = n * n - 1;
      this.board[last] = -1; this.gap = last;
      let prev = -1;
      for (let i = 0; i < 60 * n * n; i++) {
        const opts = this.neighbours(this.gap).filter(c => c !== prev), c = opts[Math.floor(Math.random() * opts.length)];
        prev = this.gap; this.board[this.gap] = this.board[c]; this.board[c] = -1; this.gap = c;
      }
      if (this.solved()) { this.shuffle(); return; }
      this.playing = true;
      this.play.style.display = 'none';
      this.build();
    }
    // a tile in the gap's row or column slides (with any between) toward the gap
    click(tile) {
      if (!this.playing) return;
      const n = this.n, at = this.board.indexOf(tile), ax = at % n, ay = Math.floor(at / n), gx = this.gap % n, gy = Math.floor(this.gap / n);
      if (ax !== gx && ay !== gy) return;
      const step = ax === gx ? (ay < gy ? -n : n) : (ax < gx ? -1 : 1);
      while (this.gap !== at && this.playing) this.move(this.gap + step);
    }
    // (not called slide: every Screen has a slide setting already)
    move(c) {
      if (!this.playing || c < 0 || c >= this.n * this.n || this.neighbours(this.gap).indexOf(c) < 0) return;
      if (!this.started) {
        this.started = true; this.startAt = secsNow();
        this.tick = setInterval(() => { if (this.started && this.playing) this.setTimer(clock(secsNow() - this.startAt), null); }, 250);
      }
      const t = this.board[c];
      this.board[this.gap] = t; this.board[c] = -1;
      this.place(this.tiles[t], this.gap);
      this.gap = c;
      this.moves++;
      this.note.textContent = this.moves;
      if (this.solved()) this.win();
    }
    win() {
      this.playing = false; this.won = true;
      clearInterval(this.tick);
      const secs = Math.round((secsNow() - this.startAt) * 10) / 10, k = String(this.n), before = this.best();
      this.setTimer(time(secs), OK);
      let better = false;
      if (Store.data.TilesTime[k] == null || secs < Store.data.TilesTime[k]) { Store.data.TilesTime[k] = secs; better = true; }
      if (Store.data.TilesMoves[k] == null || this.moves < Store.data.TilesMoves[k]) { Store.data.TilesMoves[k] = this.moves; better = true; }
      Store.save();
      this.note.textContent = this.moves + (better || !before ? '' : '      ' + before);
      this.board[this.n * this.n - 1] = this.n * this.n - 1;
      setTimeout(() => this.build(), 150);
    }
    closed() { clearInterval(this.tick); }
    key(k) {
      if (!this.playing) { if (k === 'Enter' || k === ' ') { if (this.won) this.newGame(); else this.shuffle(); return true; } return false; }
      const n = this.n, gx = this.gap % n, gy = Math.floor(this.gap / n);
      if (k === 'ArrowLeft' && gx < n - 1) this.move(this.gap + 1);
      else if (k === 'ArrowRight' && gx > 0) this.move(this.gap - 1);
      else if (k === 'ArrowUp' && gy < n - 1) this.move(this.gap + n);
      else if (k === 'ArrowDown' && gy > 0) this.move(this.gap - n);
      else return false;
      return true;
    }
  }

  // ================================================================ school: the chalk look
  const CHALK = { white: '#ECE9E0', yellow: '#F1D27A', green: '#A8E0A0', red: '#F2918A', dim: '#8F9690', faint: '#55605B' };
  let chalkReady = false;
  function chalkSetup() {
    if (chalkReady) return;
    chalkReady = true;
    const rnd = seeded(11);
    // a grainy mask, so anything drawn through it looks like chalk
    const gc = document.createElement('canvas'); gc.width = gc.height = 160;
    const gx = gc.getContext('2d'), img = gx.createImageData(160, 160);
    for (let i = 0; i < 160 * 160; i++) {
      let a = 140 + Math.floor(rnd() * 116);
      if (rnd() < 0.11) a = 40 + Math.floor(rnd() * 80);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = a;
    }
    gx.putImageData(img, 0, 0);
    document.documentElement.style.setProperty('--grain', 'url(' + gc.toDataURL() + ')');
    // wiped areas and old, half-erased chalk marks
    const sc = document.createElement('canvas'); sc.width = 900; sc.height = 600;
    const s = sc.getContext('2d');
    for (let i = 0; i < 22; i++) {
      const x = rnd() * 900, y = rnd() * 600, rx = 900 * (0.08 + rnd() * 0.22), ry = 600 * (0.05 + rnd() * 0.12);
      s.save(); s.translate(x, y); s.scale(1, ry / rx);
      const g = s.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(236,233,224,.06)'); g.addColorStop(1, 'rgba(236,233,224,0)');
      s.fillStyle = g; s.beginPath(); s.arc(0, 0, rx, 0, Math.PI * 2); s.fill(); s.restore();
    }
    s.strokeStyle = 'rgba(236,233,224,.07)'; s.lineWidth = 1.4;
    for (let i = 0; i < 9; i++) {
      const x = rnd() * 900, y = rnd() * 600;
      s.beginPath(); s.moveTo(x, y);
      s.bezierCurveTo(x + (rnd() - 0.5) * 300, y + (rnd() - 0.5) * 200, x + (rnd() - 0.5) * 300, y + (rnd() - 0.5) * 200, x + (rnd() - 0.5) * 380, y + (rnd() - 0.5) * 120);
      s.stroke();
    }
    document.documentElement.style.setProperty('--smudge', 'url(' + sc.toDataURL() + ')');
  }
  // a chalkboard in a wooden frame
  function chalkBoard(parent) { chalkSetup(); return el('div', 'board', parent); }
  function chalk(cls, parent, text) { chalkSetup(); return el('div', 'chalk' + (cls ? ' ' + cls : ''), parent, text); }
  function chalkWord(text, parent, act) {
    const w = chalk('cword', parent, text);
    w.addEventListener('click', e => { e.stopPropagation(); act(); });
    return w;
  }

  // ================================================================ school: math questions
  // The same question maker as on the computer. Grades F to S+; each letter adds an idea: F addition,
  // D subtraction, C multiplication, B division and fractions, A algebra, S calculus.
  const MathGen = (() => {
    const Grades = ['F', 'D-', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S-', 'S', 'S+'];
    const Signs = ['+', '−', '×', '÷', 'x', '∫'];
    const People = ['Sam', 'Mia', 'Leo', 'Ava', 'Noah', 'Zoe', 'Eli', 'Ruby'];
    const conceptOf = g => g <= 0 ? 0 : Math.floor((g - 1) / 3) + 1;
    const topGradeOf = c => c === 0 ? 0 : c * 3;
    const testSecs = g => [120, 150, 180, 240, 300, 360][conceptOf(g)];
    const progressFor = s => s >= 9 ? 40 : s === 8 ? 30 : s === 7 ? 20 : s === 6 ? 10 : s === 5 ? 5 : 0;
    let negOk = false;
    const R = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
    const NZ = (lo, hi) => { let v; do v = R(lo, hi); while (v === 0); return v; };
    const N = n => n < 0 ? '−' + (-n) : String(n);
    const P = n => n < 0 ? '(' + N(n) + ')' : N(n);
    const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    const Sup = n => (n < 0 ? '⁻' : '') + String(Math.abs(n)).split('').map(d => SUP[+d]).join('');
    const Mono = (a, n, first) => {
      const sign = a < 0 ? (first ? '−' : ' − ') : (first ? '' : ' + '), m = Math.abs(a);
      if (n === 0) return sign + m;
      return sign + (m === 1 ? '' : m) + 'x' + (n === 1 ? '' : Sup(n));
    };
    const Poly = (coef, pow) => { let s = ''; coef.forEach((c, i) => { if (c !== 0) s += Mono(c, pow[i], s.length === 0); }); return s || '0'; };
    const Gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; };
    const Frac = (n, d) => { if (d < 0) { n = -n; d = -d; } const g = Gcd(n, d); n /= g; d /= g; return d === 1 ? N(n) : N(n) + '/' + d; };
    const FracRaw = (n, d) => N(n) + '/' + d;
    const Places = n => { const parts = [], sign = n < 0 ? -1 : 1; let m = Math.abs(n), unit = 1; while (m > 0) { const d = m % 10; if (d) parts.unshift(sign * d * unit); m = Math.floor(m / 10); unit *= 10; } return parts; };
    const shuf = a => shuffle(a);

    // an answer and likely mistakes -> four choices
    function Q(ask, answer, wrong, ...steps) {
      const q = { ask, answer, word: false, steps };
      const pick = [], posAns = !answer.startsWith('−');
      const fine = w => w != null && w !== '' && w !== answer && pick.indexOf(w) < 0 && (negOk || !posAns || !w.startsWith('−'));
      for (const w of wrong) if (fine(w)) pick.push(w);
      const v = Number(answer.replace('−', '-'));
      if (pick.length < 3 && !isNaN(v) && answer.indexOf('/') < 0)
        for (const d of [1, -1, 2, -2, 3, 10, -10, 5]) if (pick.length < 3 && fine(N(v + d))) pick.push(N(v + d));
      const fr = answer.replace('−', '-').split('/');
      if (pick.length < 3 && fr.length === 2) {
        const fn = +fr[0], fd = +fr[1];
        for (const w of [Frac(fn + 1, fd), Frac(fn, fd + 1), Frac(Math.max(1, fn - 1), fd), Frac(fn, fd + 2), Frac(fn + 2, fd + 1), Frac(fd, Math.max(1, fn))]) if (pick.length < 3 && fine(w)) pick.push(w);
      }
      let extra = 1;
      while (pick.length < 3) pick.push(answer + "'".repeat(extra++));
      const wrongs = shuf(pick.slice(0, 6)).slice(0, 3);
      wrongs.push(answer);
      q.choices = shuf(wrongs);
      return q;
    }
    const Near = (ans, ...mistakes) => [...mistakes.map(N), ...[1, -1, 10, -10, 2].map(d => N(ans + d))];

    function Add(L) {
      let a, b;
      if (L <= 0) { a = R(1, 9); b = R(1, 9); }
      else if (L <= 3) { a = R(10, 89); b = R(5, 89); }
      else if (L <= 6) { a = R(100, 899); b = R(20, 899); }
      else if (L <= 9) { a = R(1000, 8999); b = R(100, 8999); }
      else { a = NZ(-60, 60); b = NZ(-60, 60); }
      const ans = a + b, steps = [];
      if (L <= 0 && a + b > 10) { steps.push(a + ' + ' + (10 - a) + ' = 10', '10 + ' + (b - (10 - a)) + ' = ' + ans); }
      else if (b < 0) steps.push(N(a) + ' + ' + P(b) + ' = ' + N(a) + ' − ' + (-b) + ' = ' + N(ans));
      else { let cur = a; for (const p of Places(b)) { steps.push(N(cur) + ' + ' + p + ' = ' + N(cur + p)); cur += p; } }
      return Q(N(a) + ' + ' + P(b), N(ans), Near(ans, a - b, ans + 1), ...steps);
    }
    function Sub(L) {
      let a, b;
      if (L <= 1) { a = R(6, 20); b = R(1, a - 1); }
      else if (L === 2) { a = R(20, 99); b = R(3, a - 1); }
      else if (L === 3) { a = R(100, 999); b = R(10, a - 1); }
      else if (L <= 9) { a = R(1000, 9999); b = R(100, a - 1); }
      else { a = NZ(-50, 50); b = NZ(-50, 50); }
      const ans = a - b, steps = [];
      if (b < 0) steps.push(N(a) + ' − ' + P(b) + ' = ' + N(a) + ' + ' + (-b) + ' = ' + N(ans));
      else { let cur = a; for (const p of Places(b)) { steps.push(N(cur) + ' − ' + p + ' = ' + N(cur - p)); cur -= p; } }
      return Q(N(a) + ' − ' + P(b), N(ans), Near(ans, a + b, b - a), ...steps);
    }
    function Mul(L) {
      let a, b;
      if (L <= 4) { a = R(2, 10); b = R(2, 10); }
      else if (L === 5) { a = R(11, 99); b = R(2, 9); }
      else if (L === 6) { a = R(11, 30); b = R(11, 30); }
      else if (L <= 9) { a = R(100, 999); b = R(2, 9); }
      else { a = NZ(-12, 12); b = NZ(-12, 12); if (Math.abs(a) < 2) a = 7; if (Math.abs(b) < 2) b = -6; }
      const ans = a * b, steps = [];
      if (a < 0 || b < 0) { steps.push(Math.abs(a) + ' × ' + Math.abs(b) + ' = ' + Math.abs(ans), (a < 0) === (b < 0) ? '− × − = +' : '+ × − = −'); }
      else if (L <= 4) steps.push(Array(b).fill(a).join(' + ') + ' = ' + ans);
      else {
        const splitB = b >= 10, parts = Places(splitB ? b : a), partials = [];
        let sum = 0;
        for (const p of parts) { const v = splitB ? a * p : p * b; steps.push((splitB ? a + ' × ' + p : p + ' × ' + b) + ' = ' + v); partials.push(v); sum += v; }
        steps.push(partials.join(' + ') + ' = ' + sum);
      }
      return Q(P(a) + ' × ' + P(b), N(ans), Near(ans, a + b, ans + a, ans - b, -ans), ...steps);
    }
    function DivFrac(L) {
      const kind = L <= 7 ? 0 : L === 8 ? R(1, 2) : L === 9 ? R(3, 4) : R(1, 5);
      if (kind === 0) { const b = R(2, 12), q = R(2, 12), a = b * q; return Q(a + ' ÷ ' + b, N(q), Near(q, a - b, q + b), b + ' × ? = ' + a, b + ' × ' + q + ' = ' + a); }
      if (kind === 1) {
        const b = R(2, 9), q = R(12, 150), a = b * q, big = Math.floor(q / 10) * 10, small = q - big;
        const st = [b + ' × ' + big + ' = ' + b * big, a + ' − ' + b * big + ' = ' + b * small];
        if (small > 0) st.push(b + ' × ' + small + ' = ' + b * small);
        st.push(big + ' + ' + small + ' = ' + q);
        return Q(a + ' ÷ ' + b, N(q), Near(q, q + 10, q - 10, q * 10), ...st);
      }
      if (kind === 2) {
        const d0 = R(2, 9); let n0 = R(1, d0 - 1);
        while (Gcd(n0, d0) !== 1) n0 = R(1, d0 - 1);
        const k = R(2, 6), n = n0 * k, d = d0 * k;
        return Q(FracRaw(n, d) + ' = ?', Frac(n0, d0), [Frac(n0 + 1, d0), Frac(n0, d0 + 1), Frac(d0, n0), Frac(n0, d0 + 2)], n + ' ÷ ' + k + ' = ' + n0, d + ' ÷ ' + k + ' = ' + d0, Frac(n0, d0));
      }
      if (kind === 3) {
        const ds = [2, 3, 4, 5, 6, 8, 10, 12], d1 = ds[R(0, 7)], d2 = ds[R(0, 7)], n1 = R(1, d1 - 1), n2 = R(1, d2 - 1);
        const plus = R(0, 1) === 0 || n1 * d2 <= n2 * d1, lcd = d1 / Gcd(d1, d2) * d2, a1 = n1 * (lcd / d1), a2 = n2 * (lcd / d2), top = plus ? a1 + a2 : a1 - a2, op = plus ? ' + ' : ' − ';
        return Q(FracRaw(n1, d1) + op + FracRaw(n2, d2), Frac(top, lcd),
          [Frac(plus ? n1 + n2 : n1 - n2, plus ? d1 + d2 : Math.max(1, Math.abs(d1 - d2))), Frac(top + 1, lcd), Frac(top, lcd * 2), Frac(plus ? a1 + a2 : a2 - a1 + lcd, lcd)],
          FracRaw(n1, d1) + ' = ' + FracRaw(a1, lcd), FracRaw(n2, d2) + ' = ' + FracRaw(a2, lcd), FracRaw(a1, lcd) + op + FracRaw(a2, lcd) + ' = ' + FracRaw(top, lcd), '= ' + Frac(top, lcd));
      }
      if (kind === 4) {
        const d = R(2, 9), n = R(1, d - 1), m = R(2, 15), whole = d * m;
        return Q(FracRaw(n, d) + ' of ' + whole, N(n * m), Near(n * m, m, Math.floor(whole / n), n * m + d), whole + ' ÷ ' + d + ' = ' + m, m + ' × ' + n + ' = ' + n * m);
      }
      const a = R(1, 6), b = R(2, 9), c = R(1, 6), d = R(2, 9);
      return Q(FracRaw(a, b) + ' × ' + FracRaw(c, d), Frac(a * c, b * d), [Frac(a + c, b + d), Frac(a * d, b * c), Frac(a * c + 1, b * d), Frac(a * c, b + d)],
        '(' + a + ' × ' + c + ') / (' + b + ' × ' + d + ')', '= ' + FracRaw(a * c, b * d), '= ' + Frac(a * c, b * d));
    }
    function Algebra(L) {
      const kind = L <= 10 ? R(0, 2) : L === 11 ? R(3, 4) : R(5, 8);
      let x = NZ(-9, 12);
      if (L <= 10) x = R(1, 15);
      switch (kind) {
        case 0: { const a = R(2, 20), b = x + a; return Q('x + ' + a + ' = ' + b + '\nx = ?', N(x), Near(x, b + a), 'x = ' + b + ' − ' + a, 'x = ' + N(x)); }
        case 1: { const a = R(2, 20), b = x - a; return Q('x − ' + a + ' = ' + N(b) + '\nx = ?', N(x), Near(x, b - a, -x), 'x = ' + N(b) + ' + ' + a, 'x = ' + N(x)); }
        case 2: { const a = R(2, 9), b = a * x; return Q(a + 'x = ' + N(b) + '\nx = ?', N(x), Near(x, b - a, b * a), 'x = ' + N(b) + ' ÷ ' + a, 'x = ' + N(x)); }
        case 3: {
          const a = R(2, 9), b = NZ(-20, 20), c = a * x + b;
          return Q(Poly([a, b], [1, 0]) + ' = ' + N(c) + '\nx = ?', N(x), Near(x, Math.trunc((c + b) / a), -x, c - b), a + 'x = ' + N(c) + ' − ' + P(b) + ' = ' + N(c - b), 'x = ' + N(c - b) + ' ÷ ' + a + ' = ' + N(x));
        }
        case 4: {
          const a = R(2, 9), n = a <= 3 ? R(2, 5) : a <= 5 ? R(2, 4) : R(2, 3), v = Math.pow(a, n);
          return Q(a + Sup(n), N(v), Near(v, a * n, Math.pow(a, n - 1), a + n), Array(n).fill(a).join(' × ') + ' = ' + v);
        }
        case 5: {
          const a = R(2, 6), b = NZ(-9, 9), c = a * (x + b), inner = 'x ' + (b < 0 ? '− ' + (-b) : '+ ' + b);
          return Q(a + '(' + inner + ') = ' + N(c) + '\nx = ?', N(x), Near(x, c / a + b, -x, c - b), inner + ' = ' + N(c) + ' ÷ ' + a + ' = ' + N(c / a), 'x = ' + N(c / a) + (b < 0 ? ' + ' + (-b) : ' − ' + b) + ' = ' + N(x));
        }
        case 6: {
          const a = R(4, 9), c = R(1, a - 1), b = NZ(-15, 15), d = (a - c) * x + b;
          return Q(Poly([a, b], [1, 0]) + ' = ' + Poly([c, d], [1, 0]) + '\nx = ?', N(x), Near(x, -x, Math.trunc((d + b) / Math.max(1, a - c))), (a - c) + 'x = ' + N(d) + ' − ' + P(b), 'x = ' + N(d - b) + ' ÷ ' + (a - c) + ' = ' + N(x));
        }
        case 7: { const s = R(2, 20), v = s * s; return Q('√' + v, N(s), Near(s, Math.floor(v / 2), s + 1, s * 2), s + ' × ' + s + ' = ' + v, '√' + v + ' = ' + s); }
        default: {
          const a = NZ(-4, 5), b = NZ(-10, 10), k = NZ(-5, 5), v = a * k * k + b;
          return Q(Poly([a, b], [2, 0]) + '\nwhen x = ' + N(k), N(v), Near(v, a * 2 * k + b, -a * k * k + b, a * k + b),
            'x' + Sup(2) + ' = ' + P(k) + ' × ' + P(k) + ' = ' + k * k, N(a) + ' × ' + k * k + ' = ' + N(a * k * k), N(a * k * k) + ' + ' + P(b) + ' = ' + N(v));
        }
      }
    }
    function Calculus(L) {
      const kind = L <= 13 ? R(0, 1) : L === 14 ? R(2, 3) : R(4, 5);
      switch (kind) {
        case 0: {
          const a = NZ(-9, 9), n = R(2, 6), ans = Mono(a * n, n - 1, true);
          return Q('d/dx (' + Mono(a, n, true) + ')', ans, [Mono(a, n - 1, true), Mono(a * n, n, true), Mono(a * n, n + 1, true), Mono(a + n, n - 1, true)], 'd/dx xⁿ = n·xⁿ⁻¹', n + ' · ' + Mono(a, n - 1, true), '= ' + ans);
        }
        case 1: {
          const m = NZ(-6, 6), x1 = R(-5, 5), dx = R(1, 6), x2 = x1 + dx, y1 = R(-9, 9), y2 = y1 + m * dx;
          return Q('slope from (' + N(x1) + ', ' + N(y1) + ')\nto (' + N(x2) + ', ' + N(y2) + ')', N(m), Near(m, -m, m * dx, dx),
            '(' + N(y2) + ' − ' + P(y1) + ') ÷ (' + N(x2) + ' − ' + P(x1) + ')', N(y2 - y1) + ' ÷ ' + dx + ' = ' + N(m));
        }
        case 2: {
          const a = NZ(-4, 4), b = NZ(-6, 6), c = R(-9, 9), k = NZ(-3, 3), f = Poly([a, b, c], [3, 1, 0]), df = Poly([3 * a, b], [2, 0]), v = 3 * a * k * k + b;
          return Q('f(x) = ' + f + '\nf′(' + N(k) + ') = ?', N(v), Near(v, a * k * k * k + b * k + c, 3 * a * k + b, a * k * k + b), 'f′(x) = ' + df, 'f′(' + N(k) + ') = ' + 3 * a + ' · ' + k * k + ' + ' + P(b) + ' = ' + N(v));
        }
        case 3: {
          const a = NZ(-5, 5), b = NZ(-6, 6), c = NZ(-9, 9), n = R(3, 5), ans = Poly([a * n, 2 * b], [n - 1, 1]);
          return Q('d/dx (' + Poly([a, b, c], [n, 2, 0]) + ')', ans, [Poly([a * n, 2 * b, c], [n - 1, 1, 0]), Poly([a, b], [n - 1, 1]), Poly([a * n, 2 * b], [n, 2]), Poly([a * n, b], [n - 1, 1])],
            'each term: n·xⁿ⁻¹', 'a number alone → 0', '= ' + ans);
        }
        case 4: {
          const n = R(1, 4), k = NZ(-4, 5), a = k * (n + 1), ans = Mono(k, n + 1, true) + ' + C';
          return Q('∫ ' + Mono(a, n, true) + ' dx', ans, [Mono(a * (n + 1), n + 1, true) + ' + C', Mono(k, n, true) + ' + C', Mono(a, n + 1, true) + ' + C', Mono(a * n, n - 1, true) + ' + C'],
            '∫ xⁿ dx = xⁿ⁺¹ ÷ (n+1)', Mono(a, n + 1, true) + ' ÷ ' + (n + 1), '= ' + ans);
        }
        default: {
          const k = R(1, 4), sq = R(0, 1) === 0, a = sq ? 3 * R(1, 3) : 2 * R(1, 5), v = sq ? a / 3 * k * k * k : a / 2 * k * k;
          const f = Mono(a, sq ? 2 : 1, true), F = sq ? Mono(a / 3, 3, true) : Mono(a / 2, 2, true);
          return Q('∫₀' + Sup(k) + ' ' + f + ' dx', N(v), Near(v, sq ? a * k * k : a * k, v * 2, v + k), '[ ' + F + ' ] from 0 to ' + k, F.replace('x', '·' + k).replace(/^·/, '') + ' − 0 = ' + N(v));
        }
      }
    }
    function WordProblem(concept, L) {
      const who = People[R(0, People.length - 1)];
      let q;
      switch (concept) {
        case 0: { const a = R(12, L >= 7 ? 900 : 90), b = R(8, L >= 7 ? 900 : 90); q = Q(who + ' has ' + a + ' marbles and finds ' + b + ' more. How many marbles now?', N(a + b), Near(a + b, a - b), a + ' + ' + b + ' = ' + (a + b)); break; }
        case 1: { const a = R(40, L >= 7 ? 999 : 99), b = R(5, a - 1); q = Q('A shelf holds ' + a + ' books. ' + b + ' are taken out. How many are left?', N(a - b), Near(a - b, a + b), a + ' − ' + b + ' = ' + (a - b)); break; }
        case 2: { const a = R(3, 12), b = R(4, 25); q = Q('There are ' + a + ' boxes with ' + b + ' pencils in each. How many pencils?', N(a * b), Near(a * b, a + b), a + ' × ' + b + ' = ' + a * b); break; }
        case 3: {
          if (R(0, 1) === 0) { const b = R(3, 9), e = R(3, 15), a = b * e; q = Q(a + ' stickers are shared equally by ' + b + ' friends. How many does each get?', N(e), Near(e, a - b, e + b), a + ' ÷ ' + b + ' = ' + e); }
          else {
            const d = [6, 8, 10, 12][R(0, 3)], n = R(1, d - 1);
            q = Q('A pizza is cut into ' + d + ' slices. ' + who + ' eats ' + n + '. What fraction is left?', Frac(d - n, d), [Frac(n, d), FracRaw(d - n, n), Frac(d - n + 1, d)], d + ' − ' + n + ' = ' + (d - n), '= ' + FracRaw(d - n, d), '= ' + Frac(d - n, d));
          }
          break;
        }
        case 4: { const a = R(2, 9), b = R(1, 20), x = R(2, 15), c = a * x + b; q = Q(who + ' thinks of a number, times it by ' + a + ' and adds ' + b + '. The answer is ' + c + '. What was the number?', N(x), Near(x, Math.trunc((c + b) / a), c - b), a + 'x + ' + b + ' = ' + c, a + 'x = ' + (c - b), 'x = ' + x); break; }
        case 5: { const a = R(2, 6), b = R(1, 9), t = R(1, 5), v = 2 * a * t + b; q = Q('A car has gone d = ' + a + 't² + ' + b + 't metres after t seconds. How fast is it going at t = ' + t + '?', N(v), Near(v, a * t * t + b * t, a * t + b, 2 * a * t), 'speed = d′ = ' + 2 * a + 't + ' + b, 2 * a + ' · ' + t + ' + ' + b + ' = ' + v); break; }
        default: return null;
      }
      q.word = true;
      return q;
    }
    function make(concept, L, word) {
      negOk = L >= 10;
      if (word) { const q = WordProblem(concept, L); if (q) return q; }
      return [Add, Sub, Mul, DivFrac, Algebra, Calculus][concept](L);
    }
    return {
      Grades, Signs, Top: 15, conceptOf, topGradeOf, testSecs, progressFor,
      // a test question: mostly the newest idea, sometimes an earlier one (harder for your level); from C up, some word problems
      forTest(g) { const cur = conceptOf(g), c = cur === 0 || Math.random() < 0.6 ? cur : R(0, cur - 1); return make(c, g, g >= 4 && Math.random() < 0.2); },
      // practice for one idea: at your grade if it is your newest idea, otherwise at that idea's own top level
      forPractice(c, g) { const L = c === conceptOf(g) ? g : topGradeOf(c); return make(c, L, L >= 4 && Math.random() < 0.2); }
    };
  })();

  // ================================================================ school: coding (robot, grid, programs of arrows and blocks)
  // F a few arrows · D longer paths around walls · C repeat blocks · B "till wall" moves and finding a bug ·
  // A a named block (★) · S blocks inside blocks
  const CodeGen = (() => {
    const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], ARROW = ['↑', '→', '↓', '←'];
    const R = n => Math.floor(Math.random() * n);
    const move = d => ({ k: 0, d }), till = d => ({ k: 2, d }), star = () => ({ k: 3 }), rep = (n, body) => ({ k: 1, n, body });
    const copy = t => ({ ...t, body: t.body ? t.body.map(copy) : undefined });
    const text = t => t.k === 0 ? ARROW[t.d] : t.k === 1 ? t.n + '×(' + t.body.map(text).join('') + ')' : t.k === 2 ? ARROW[t.d] + '|' : '★';
    const progText = p => p.map(text).join(' ');
    const blocked = (z, x, y, d) => { const nx = x + DX[d], ny = y + DY[d]; return nx < 0 || ny < 0 || nx >= z.w || ny >= z.h || z.wall[ny * z.w + nx]; };
    // runs a program: every square moved to, with the top-level command doing it
    function run(z, prog, fn) {
      const steps = []; let x = z.sx, y = z.sy, bump = false;
      const exec = (toks, top) => {
        toks.forEach((t, i) => {
          if (steps.length >= 80) return;
          const at = top < 0 ? i : top;
          if (t.k === 0) { if (blocked(z, x, y, t.d)) { bump = true; return; } x += DX[t.d]; y += DY[t.d]; steps.push([x, y, at]); }
          else if (t.k === 1) { for (let n = 0; n < t.n; n++) exec(t.body, at); }
          else if (t.k === 2) { while (!blocked(z, x, y, t.d) && steps.length < 80) { x += DX[t.d]; y += DY[t.d]; steps.push([x, y, at]); } }
          else if (fn) exec(fn, at);
        });
      };
      exec(prog, -1);
      return { steps, bump };
    }
    const end = (z, prog, fn) => { const r = run(z, prog, fn), s = r.steps; return { e: s.length ? [s[s.length - 1][0], s[s.length - 1][1]] : [z.sx, z.sy], bump: r.bump }; };
    const size = L => L <= 0 ? 4 : L <= 3 ? 5 : L <= 9 ? 6 : 7;
    function newGrid(L) {
      const n = size(L), walls = L <= 0 ? 1 : L <= 3 ? 3 : L <= 6 ? 4 : 6;
      const z = { w: n, h: n, wall: new Uint8Array(n * n), spots: [] };
      for (let i = 0; i < walls; i++) z.wall[R(n * n)] = 1;
      do { z.sx = R(n); z.sy = R(n); } while (z.wall[z.sy * n + z.sx]);
      return z;
    }
    const moves = k => Array.from({ length: k }, () => move(R(4)));
    function make(c, L) {
      let prog = [], fn = null;
      if (c === 0) prog = moves(2 + R(2));
      else if (c === 1) prog = moves(4 + R(3));
      else if (c === 2) {
        if (R(2) === 0) prog.push(move(R(4)));
        const body = moves(1 + (L >= 5 ? R(2) : 0));
        prog.push(rep(body.length === 1 ? 2 + R(3) : 2 + R(2), body));
        if (R(2) === 0) prog.push(move(R(4)));
      } else if (c === 3) {
        prog.push(till(R(4)));
        prog.push(R(2) === 0 ? move(R(4)) : rep(2, moves(1)));
        if (L >= 8) prog.push(R(2) === 0 ? till(R(4)) : move(R(4)));
        prog = shuffle(prog);
      } else if (c === 4) {
        fn = moves(2 + R(2));
        prog.push(star(), R(2) === 0 ? move(R(4)) : star(), star());
        if (L >= 11) prog.push(move(R(4)));
      } else {
        fn = [rep(2, moves(1)), move(R(4))];
        prog.push(rep(2, [star()]), R(2) === 0 ? move(R(4)) : till(R(4)));
        if (L >= 14 && R(2) === 0) prog.unshift(move(R(4)));
      }
      return { prog, fn };
    }
    // a puzzle whose program works: no bumps, every command moves, no wobbling back, ends away from the start
    function puzzle(c, L) {
      for (let tries = 0; tries < 2000; tries++) {
        const z = newGrid(L), { prog, fn } = make(c, L), r = run(z, prog, fn), s = r.steps;
        if (r.bump || s.length < 2 || s.length > 26) continue;
        if (prog.some((_, i) => !s.some(st => st[2] === i))) continue;
        let wobble = s.length >= 2 && s[1][0] === z.sx && s[1][1] === z.sy;
        for (let i = 2; i < s.length; i++) if (s[i][0] === s[i - 2][0] && s[i][1] === s[i - 2][1]) wobble = true;
        if (wobble) continue;
        const e = s[s.length - 1];
        if (e[0] === z.sx && e[1] === z.sy) continue;
        Object.assign(z, { prog, fn, tx: e[0], ty: e[1] });
        return z;
      }
      throw new Error('no coding puzzle');
    }
    function mutate(p, dirsOnly) {
      const m = p.map(copy), kind = dirsOnly ? 0 : R(4), i = R(m.length);
      if (kind === 0 || kind === 3) {
        const spots = [];
        for (const t of m) { if (t.k === 0 || t.k === 2) spots.push(t); if (t.k === 1) spots.push(...t.body.filter(b => b.k === 0)); }
        if (spots.length) { const s = spots[R(spots.length)]; s.d = (s.d + 1 + R(3)) % 4; }
      } else if (kind === 1) {
        const r = m.find(t => t.k === 1);
        if (r) r.n = Math.max(1, r.n + (R(2) === 0 ? 1 : -1));
        else if (m.length > 1) { let j = Math.min(m.length - 1, i + 1); if (i === j) j = i - 1; [m[i], m[j]] = [m[j], m[i]]; }
      } else if (m.length > 1) { const j = (i + 1) % m.length; [m[i], m[j]] = [m[j], m[i]]; }
      return m;
    }
    // the drawing: (★ definition) (grid) (program as cards); a runner can act the program out on it
    function pic(z, grid, starOn, showProg, numbered, runProg) {
      return () => {
        const box = el('div', 'codepic');
        if (z.fn) chalk('fnline', box, '★ = ' + progText(z.fn));
        let view = null;
        if (grid) view = codeView(z, starOn, box);
        const cards = [];
        if (showProg) {
          const row = el('div', 'progrow', box);
          z.prog.forEach((t, i) => { const c = el('div', 'pcard', row); chalk(null, c, (numbered ? (i + 1) + ': ' : '') + text(t)); cards.push(c); });
        }
        if (view) z.runner = runner(z, view, runProg || z.prog, showProg ? cards : null);
        return box;
      };
    }
    function codeView(z, starOn, parent) {
      const C = 54, s = sv('svg', { class: 'codegrid chalkmask', viewBox: '0 0 ' + (z.w * C + 4) + ' ' + (z.h * C + 4), width: z.w * C + 4, height: z.h * C + 4 }, parent);
      const P = (x, y) => [2 + (x + 0.5) * C, 2 + (y + 0.5) * C];
      for (let i = 0; i <= z.w; i++) sv('line', { x1: 2 + i * C, y1: 2, x2: 2 + i * C, y2: 2 + z.h * C, class: 'gl' }, s);
      for (let i = 0; i <= z.h; i++) sv('line', { x1: 2, y1: 2 + i * C, x2: 2 + z.w * C, y2: 2 + i * C, class: 'gl' }, s);
      for (let y = 0; y < z.h; y++) for (let x = 0; x < z.w; x++) if (z.wall[y * z.w + x]) {
        const x0 = 2 + x * C + 5, y0 = 2 + y * C + 5, w = C - 10;
        sv('rect', { x: x0, y: y0, width: w, height: w, rx: 6, class: 'wl' }, s);
        sv('path', { d: 'M' + x0 + ' ' + y0 + 'L' + (x0 + w) + ' ' + (y0 + w) + 'M' + (x0 + w) + ' ' + y0 + 'L' + x0 + ' ' + (y0 + w), class: 'wx' }, s);
      }
      let starEl = null;
      if (starOn) {
        const [cx, cy] = P(z.tx, z.ty);
        let d = '';
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? 0.15 : 0.36) * C; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1); }
        starEl = sv('path', { d: d + 'Z', class: 'gstar' }, s);
      }
      const trail = sv('polyline', { class: 'trail', points: P(z.sx, z.sy).join(',') }, s);
      const robot = sv('g', {}, s);
      sv('circle', { cx: 0, cy: 0, r: C * 0.27, class: 'robot' }, robot);
      sv('circle', { cx: -C * 0.09, cy: -C * 0.04, r: C * 0.04, class: 'eye' }, robot);
      sv('circle', { cx: C * 0.09, cy: -C * 0.04, r: C * 0.04, class: 'eye' }, robot);
      // lettered squares go on top, so the robot never hides one
      z.spots.forEach((sp, i) => { const [x, y] = P(sp[0], sp[1]); const t = sv('text', { x, y: y + C * 0.17, class: 'spot', 'font-size': C * 0.5 }, s); t.textContent = 'ABCD'[i]; });
      const view = {
        pts: [P(z.sx, z.sy)],
        put(x, y) { const [px, py] = P(x, y); robot.setAttribute('transform', 'translate(' + px + ' ' + py + ')'); },
        reset() { this.pts = [P(z.sx, z.sy)]; trail.setAttribute('points', this.pts.join(' ')); this.put(z.sx, z.sy); if (starEl) starEl.classList.remove('reached'); },
        add(x, y) { this.pts.push(P(x, y)); trail.setAttribute('points', this.pts.join(' ')); this.put(x, y); },
        reached(ok) { if (starEl) starEl.classList.toggle('reached', ok); }
      };
      view.put(z.sx, z.sy);
      return view;
    }
    // acts a program out, one square at a time, lighting up the card doing it
    function runner(z, view, prog, cards) {
      const steps = run(z, prog, z.fn).steps;
      let at = 0, timer = 0;
      const r = {
        step() {
          if (at >= steps.length) return false;
          const s = steps[at++];
          view.add(s[0], s[1]);
          if (cards) cards.forEach((c, i) => c.classList.toggle('lit', i === s[2] && at < steps.length));
          if (at === steps.length) view.reached(s[0] === z.tx && s[1] === z.ty);
          return true;
        },
        play() { clearInterval(timer); at = 0; view.reset(); timer = setInterval(() => { if (!r.step()) clearInterval(timer); }, 380); },
        stop() { clearInterval(timer); }
      };
      return r;
    }
    function choice(ask, answer, wrong, p, z) {
      const w = [...new Set(wrong.filter(x => x !== answer))].slice(0, 3);
      w.push(answer);
      return { ask, answer, choices: shuffle(w), pic: p, data: z, steps: [] };
    }
    function build(kind, c, L) {
      const z = puzzle(c, L);
      if (kind === 'path') {
        const wrong = [];
        for (let i = 0; i < 80 && wrong.length < 3; i++) {
          const m = mutate(z.prog, false), r = end(z, m, z.fn), t = progText(m);
          if ((r.e[0] !== z.tx || r.e[1] !== z.ty) && t !== progText(z.prog) && wrong.indexOf(t) < 0) wrong.push(t);
        }
        if (wrong.length < 3) return null;
        return choice('Which reaches the ★?', progText(z.prog), wrong, pic(z, true, true, false, false), z);
      }
      if (kind === 'spot') {
        const cells = [[z.tx, z.ty]], has = (x, y) => cells.some(k => k[0] === x && k[1] === y);
        for (let i = 0; i < 80 && cells.length < 4; i++) { const e = end(z, mutate(z.prog, false), z.fn).e; if (!has(e[0], e[1]) && !(e[0] === z.sx && e[1] === z.sy)) cells.push(e); }
        for (let i = 0; i < 200 && cells.length < 4; i++) { const x = R(z.w), y = R(z.h); if (!z.wall[y * z.w + x] && !(x === z.sx && y === z.sy) && !has(x, y)) cells.push([x, y]); }
        z.spots = shuffle(cells);
        const ans = 'ABCD'[z.spots.findIndex(k => k[0] === z.tx && k[1] === z.ty)];
        return { ask: 'Where does it stop?', answer: ans, choices: ['A', 'B', 'C', 'D'], pic: pic(z, true, false, true, false), data: z, steps: [] };
      }
      if (kind === 'count') {
        const n = run(z, z.prog, z.fn).steps.length;
        const wrong = [n + 1, n - 1, n + 2, n - 2, z.prog.length, n * 2].filter(v => v > 0 && v !== n).map(String);
        return choice('How many squares does it move?', String(n), wrong, pic(z, true, false, true, false), z);
      }
      if (kind === 'order') {
        const cards = z.prog.map(text);
        if (new Set(cards).size < 2) return null;
        const byText = {}; z.prog.forEach(t => { byText[text(t)] = t; });
        return {
          ask: 'Tap the cards in order to reach the ★', answer: cards.join(' '), cards, pic: pic(z, true, true, false, false), data: z, steps: [],
          orderOk: got => { const r = end(z, got.map(s => byText[s]), z.fn); return !r.bump && r.e[0] === z.tx && r.e[1] === z.ty; }
        };
      }
      // bug: one card turned the wrong way (needs at least 3 cards to be fair)
      if (z.prog.length < 3) return null;
      for (let i = 0; i < 60; i++) {
        const k = R(z.prog.length), t = z.prog[k];
        if (t.k !== 0 && t.k !== 2) continue;
        const bad = z.prog.map(copy);
        bad[k].d = (t.d + 1 + R(3)) % 4;
        const r = end(z, bad, z.fn);
        if (r.e[0] === z.tx && r.e[1] === z.ty && !r.bump) continue;
        const shown = { ...z, prog: bad, spots: [] }, labels = bad.map((b, j) => (j + 1) + ': ' + text(b)), ans = labels[k];
        const others = shuffle(labels.filter(x => x !== ans)).slice(0, 3);
        others.push(ans);
        return { ask: 'Which card is wrong?', answer: ans, choices: others.sort(), pic: pic(shown, true, true, true, true, z.prog), data: shown, steps: [] };
      }
      return null;
    }
    function makeQ(c, L) {
      const kinds = c === 0 ? ['path', 'path', 'order'] : c === 1 ? ['path', 'spot', 'order'] : c === 2 ? ['path', 'spot', 'count', 'order'] : c === 3 ? ['path', 'spot', 'bug'] : ['path', 'spot', 'count'];
      for (let i = 0; i < 40; i++) { const q = build(kinds[R(kinds.length)], c, L); if (q) return q; }
      return build('path', c, L) || build('count', c, L);
    }
    return {
      forTest(g) { const cur = MathGen.conceptOf(g), c = cur === 0 || Math.random() < 0.6 ? cur : R(cur); return makeQ(c, g); },
      forPractice(c, g) { return makeQ(c, c === MathGen.conceptOf(g) ? g : MathGen.topGradeOf(c)); },
      example(c, g) { const z = puzzle(c, c === MathGen.conceptOf(g) ? g : MathGen.topGradeOf(c)); return { ask: '', answer: '', pic: pic(z, true, true, true, false), data: z, steps: [] }; }
    };
  })();

  // ================================================================ school: science
  // questions from science.txt, plus some made up on the spot (metric and imperial units, speed, force, density,
  // Ohm's law, element symbols, a circuit picture)
  const ScienceGen = (() => {
    let bank = [];
    const R = n => Math.floor(Math.random() * n);
    const N = n => n < 0 ? '−' + (-n) : String(n);
    function Q(ask, answer, wrong, why) {
      const w = [...new Set(wrong.filter(x => x !== answer))].slice(0, 3);
      w.push(answer);
      return { ask, answer, why, word: ask.length > 30, choices: shuffle(w), steps: [] };
    }
    const temp = () => {
      const cs = [-10, 0, 5, 10, 15, 20, 25, 30, 35, 40, 100], c = cs[R(cs.length)], f = c * 9 / 5 + 32;
      if (R(2) === 0) return Q(N(c) + ' °C = ? °F', N(f) + ' °F', [c + 32, f + 10, f - 18, c * 2].map(v => N(v) + ' °F'), '°F = °C × 9 ÷ 5 + 32');
      return Q(N(f) + ' °F = ? °C', N(c) + ' °C', [f - 32, c + 10, c - 10, Math.trunc(f / 2)].map(v => N(v) + ' °C'), '°C = (°F − 32) × 5 ÷ 9');
    };
    const distance = () => {
      const p = [[8, 5], [16, 10], [24, 15], [40, 25], [48, 30], [80, 50], [160, 100]][R(7)];
      if (R(2) === 0) return Q('About how many miles is ' + p[0] + ' km?', p[1] + ' mi', [p[0], p[1] * 2, Math.trunc(p[0] * 16 / 10), p[1] + 10].map(v => v + ' mi'), '1 mile ≈ 1.6 km');
      return Q('About how many km is ' + p[1] + ' miles?', p[0] + ' km', [p[1], Math.trunc(p[1] / 2), p[0] * 2, p[0] + 10].map(v => v + ' km'), '1 mile ≈ 1.6 km');
    };
    const mass = () => {
      const p = [[5, 11], [10, 22], [20, 44], [50, 110], [100, 220]][R(5)];
      if (R(2) === 0) return Q('About how many pounds is ' + p[0] + ' kg?', p[1] + ' lb', [p[0], Math.trunc(p[0] / 2), p[1] * 2, p[1] + 5].map(v => v + ' lb'), '1 kg ≈ 2.2 lb');
      return Q('About how many kg is ' + p[1] + ' lb?', p[0] + ' kg', [p[1], p[1] * 2, p[0] * 2, p[0] + 5].map(v => v + ' kg'), '1 kg ≈ 2.2 lb');
    };
    const speed = () => { const s = 10 * (3 + R(9)), t = 2 + R(4); return Q('A car goes ' + s + ' km/h for ' + t + ' hours. How far does it go?', s * t + ' km', [s + t, s * t + s, s * (t - 1), Math.trunc(s / t)].map(v => v + ' km'), 'distance = speed × time = ' + s + ' × ' + t); };
    const speedImp = () => { const v = 10 * (2 + R(6)), t = 2 + R(4), d = v * t; return Q('A train goes ' + d + ' miles in ' + t + ' hours. How fast is it?', v + ' mph', [d * t, d + t, v + 10, v * 2].map(x => x + ' mph'), 'speed = distance ÷ time = ' + d + ' ÷ ' + t); };
    const symbol = () => {
      const pool = Atoms.all.slice(0, 36), a = pool[R(pool.length)];
      const like = pool.filter(x => x !== a && x.sym[0] === a.sym[0]).map(x => x.sym).concat(shuffle(pool.filter(x => x !== a)).map(x => x.sym));
      return Q('What is the symbol for ' + a.name.toLowerCase() + '?', a.sym, like, a.name + ' is element ' + a.z + ': ' + a.sym);
    };
    const density = () => { const d = 1 + R(9), v = 10 * (1 + R(5)), m = d * v; return Q('A block has a mass of ' + m + ' g and a volume of ' + v + ' cm³. What is its density?', d + ' g/cm³', [m * v, m + v, d + 1, Math.max(1, d - 1)].map(x => x + ' g/cm³'), 'density = mass ÷ volume = ' + m + ' ÷ ' + v); };
    const force = () => { const m = 2 + R(19), a = 2 + R(9); return Q('A ' + m + ' kg cart speeds up at ' + a + ' m/s². What force pushes it?', m * a + ' N', [m + a, m * a + m, m * (a - 1), m * a * 2].map(x => x + ' N'), 'F = m × a = ' + m + ' × ' + a); };
    const ohm = () => { const i = 2 + R(4), r = 2 + R(11); return Q('A current of ' + i + ' A flows through ' + r + ' Ω. What is the voltage?', i * r + ' V', [i + r, r, i * r + i, i * r - i, i * r + 2].map(x => x + ' V'), 'V = I × R = ' + i + ' × ' + r); };
    // four little circuits A-D: only one has a battery, a closed switch and an unbroken loop
    const circuit = () => {
      const kinds = shuffle([0, 1, 2, 3]), ans = 'ABCD'[kinds.indexOf(0)];
      return { ask: 'Which bulb lights up?', answer: ans, choices: ['A', 'B', 'C', 'D'], why: 'A bulb lights only with a battery and an unbroken loop of wire.', steps: [], pic: () => circuitView(kinds) };
    };
    const GENS = [[6, 2, temp], [7, 3, distance], [8, 3, mass], [8, 3, circuit], [9, 3, speed], [10, 4, symbol], [13, 5, density], [14, 5, force], [14, 5, ohm], [13, 5, speedImp]];
    function pick(c, L) {
      let items = bank.filter(i => MathGen.conceptOf(i.g) === c && i.g <= L);
      const gens = GENS.filter(g => g[1] === c && g[0] <= L);
      let total = items.length + gens.length * 3;
      if (!total) { items = bank.filter(i => i.g <= L); if (!items.length) items = bank; total = items.length; if (!total) return Q('science.txt is missing', 'ok', ['–', '·', '…'], ''); }
      const k = R(total);
      if (k >= items.length) return gens[Math.floor((k - items.length) / 3)][2]();
      const it = items[k];
      return Q(it.q, it.a, it.w, it.why);
    }
    return {
      load(txt) {
        bank = [];
        for (const raw of txt.split(/\r?\n/)) {
          const line = raw.trim();
          if (!line || line.startsWith('#')) continue;
          const f = line.split('|').map(s => s.trim());
          const g = MathGen.Grades.indexOf(f[0]);
          if (f.length < 4 || g < 0) continue;
          bank.push({ g, q: f[1], a: f[2], w: f[3].split(';').map(s => s.trim()).filter(Boolean), why: f[4] || '' });
        }
      },
      forTest(g) { const cur = MathGen.conceptOf(g), c = cur === 0 || Math.random() < 0.6 ? cur : R(cur); return pick(c, g); },
      forPractice(c, g) { return pick(c, c === MathGen.conceptOf(g) ? g : MathGen.topGradeOf(c)); }
    };
  })();

  function circuitView(kinds) {
    const s = sv('svg', { class: 'circuits chalkmask', viewBox: '0 0 600 150', width: 600, height: 150 });
    kinds.forEach((k, i) => {
      const x0 = i * 150 + 20, y0 = 20, w = 110, h = 90, L = (a, b, c, d, cls) => sv('line', { x1: a, y1: b, x2: c, y2: d, class: cls || 'wire' }, s);
      L(x0, y0, x0 + 40, y0); L(x0 + 70, y0, x0 + w, y0);
      sv('circle', { cx: x0 + 40, cy: y0, r: 3, class: 'dot' }, s); sv('circle', { cx: x0 + 70, cy: y0, r: 3, class: 'dot' }, s);
      if (k === 1) L(x0 + 40, y0, x0 + 66, y0 - 16); else L(x0 + 40, y0, x0 + 70, y0);
      L(x0 + w, y0, x0 + w, y0 + 30);
      sv('circle', { cx: x0 + w, cy: y0 + 45, r: 15, class: 'wire', fill: 'none' }, s);
      L(x0 + w - 10, y0 + 35, x0 + w + 10, y0 + 55, 'thin'); L(x0 + w + 10, y0 + 35, x0 + w - 10, y0 + 55, 'thin');
      L(x0 + w, y0 + 60, x0 + w, y0 + h);
      if (k === 3) { L(x0, y0 + h, x0 + 45, y0 + h); L(x0 + 65, y0 + h, x0 + w, y0 + h); } else L(x0, y0 + h, x0 + w, y0 + h);
      if (k === 2) L(x0, y0, x0, y0 + h);
      else { L(x0, y0, x0, y0 + 38); L(x0 - 16, y0 + 38, x0 + 16, y0 + 38); L(x0 - 8, y0 + 50, x0 + 8, y0 + 50, 'thick'); L(x0, y0 + 50, x0, y0 + h); }
      const t = sv('text', { x: x0 + w / 2, y: y0 + h + 30, class: 'spot', 'font-size': 26 }, s); t.textContent = 'ABCD'[i];
    });
    return s;
  }

  // ================================================================ school: subjects
  const SUBJECTS = (() => {
    const G = k => (Store.data.SchoolGrade || {})[k] || 0, P = k => (Store.data.SchoolProgress || {})[k] || 0;
    const setG = k => v => { Store.data.SchoolGrade = Store.data.SchoolGrade || {}; Store.data.SchoolGrade[k] = v; };
    const setP = k => v => { Store.data.SchoolProgress = Store.data.SchoolProgress || {}; Store.data.SchoolProgress[k] = v; };
    return [
      { key: 'math', icon: '+ −\n× ÷', learn: 'example', tabs: MathGen.Signs, getGrade: () => Store.data.MathGrade, setGrade: v => { Store.data.MathGrade = v; }, getProgress: () => Store.data.MathProgress, setProgress: v => { Store.data.MathProgress = v; }, forTest: g => MathGen.forTest(g), forPractice: (c, g) => MathGen.forPractice(c, g) },
      { key: 'sci', icon: 'M38 12 H62 M43 12 V40 L22 82 Q19 89 27 89 H73 Q81 89 78 82 L57 40 V12 M29 68 H71 M45 76 A3 3 0 1 1 45.1 76 M56 58 A2.4 2.4 0 1 1 56.1 58', learn: 'practice', tabs: ['F', 'D', 'C', 'B', 'A', 'S'], getGrade: () => G('sci'), setGrade: setG('sci'), getProgress: () => P('sci'), setProgress: setP('sci'), forTest: g => ScienceGen.forTest(g), forPractice: (c, g) => ScienceGen.forPractice(c, g) },
      { key: 'code', icon: 'M34 28 L14 50 L34 72 M66 28 L86 50 L66 72 M58 22 L42 78', learn: 'run', tabs: ['→', '↑→', '2×', '→|', '★', '★★'], getGrade: () => G('code'), setGrade: setG('code'), getProgress: () => P('code'), setProgress: setP('code'), forTest: g => CodeGen.forTest(g), forPractice: (c, g) => CodeGen.forPractice(c, g) },
      // not built yet: faint on the board and blank on the report card
      { key: 'eng', icon: 'M80 10 C52 18 33 44 28 76 L24 90 M80 10 C76 40 58 62 31 73 M41 51 L55 47 M35 63 L49 59' },
      { key: 'hist', icon: 'M26 10 H74 M26 90 H74 M32 10 C32 38 50 42 50 50 C50 58 32 62 32 90 M68 10 C68 38 50 42 50 50 C50 58 68 62 68 90 M40 82 Q50 72 60 82' }
    ];
  })();
  const ready = s => !!s.forTest;

  // a subject's sign in chalk (or, on the report card, in marker)
  function schoolIcon(s, size, chalkOn) {
    if (!s.icon.startsWith('M')) {
      const t = el('div', chalkOn ? 'chalk csign' : 'marker msign', null, s.icon);
      t.style.fontSize = size * (chalkOn ? 0.8 : 0.55) + 'px';
      return t;
    }
    const svg = sv('svg', { viewBox: '0 0 100 100', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': chalkOn ? 6.5 : 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: chalkOn ? 'chalkmask' : '' });
    sv('path', { d: s.icon }, svg);
    return svg;
  }

  // ================================================================ school: shared pieces of the subject screens
  // big chalk boxes (2 or 4), easy to hit with a thumb (keys 1-4 on a computer)
  class Choices {
    constructor(parent) { this.el = el('div', 'choices', parent); this.boxes = []; this.locked = false; this.picked = null; }
    show(q) {
      this.q = q; this.locked = false;
      this.el.innerHTML = '';
      this.boxes = q.choices.map((c, i) => {
        const b = el('div', 'cbox', this.el);
        chalk('ctext', b, c);
        b.addEventListener('click', e => { e.stopPropagation(); if (!this.locked && this.picked) this.picked(i); });
        return b;
      });
    }
    get right() { return this.q.choices.indexOf(this.q.answer); }
    mark(i) {
      this.locked = true;
      this.boxes[this.right].classList.add('ok');
      if (i !== this.right) this.boxes[i].classList.add('bad');
      return i === this.right;
    }
  }

  // tap-to-order: shuffled chalk cards below; tap them in order to build the row above (tap a placed card to take it back)
  class OrderBoard {
    constructor(parent) {
      this.el = el('div', 'orderboard', parent);
      this.placed = el('div', 'placed', this.el);
      this.pool = el('div', 'pool', this.el);
      this.done = null; this.locked = false;
    }
    show(cards) {
      this.locked = false; this.order = [];
      this.placed.innerHTML = ''; this.pool.innerHTML = '';
      let mixed;
      do mixed = shuffle(cards.slice()); while (cards.length > 1 && mixed.join('\u0001') === cards.join('\u0001'));
      for (const s of mixed) {
        const c = el('div', 'pcard', this.pool);
        chalk(null, c, s);
        c.addEventListener('click', e => {
          e.stopPropagation();
          if (this.locked) return;
          if (c.parentNode === this.pool) { this.placed.appendChild(c); this.order.push(s); }
          else { const i = [...this.placed.children].indexOf(c); this.order.splice(i, 1); this.pool.appendChild(c); }
          if (!this.pool.children.length && this.done) this.done(this.order.slice());
        });
      }
    }
    mark(ok) { this.locked = true; for (const c of this.placed.children) c.classList.add(ok ? 'ok' : 'bad'); }
  }

  function questionEl(q, parent) {
    const box = el('div', 'qwrap', parent);
    if (q.ask) chalk('cq' + (q.word ? ' word' : '') + (q.pic ? ' small' : ''), box, q.ask);
    if (q.pic) box.appendChild(q.pic());
    return box;
  }
  function progressBar(parent) {
    const b = el('div', 'cbar', parent), f = el('div', 'fill', b);
    return { set(p, anim) { f.style.transition = anim ? 'width .9s cubic-bezier(.2,.7,.3,1)' : 'none'; f.style.width = Math.max(0, Math.min(100, p)) + '%'; } };
  }

  // a subject's menu: your grade, learn, test
  class SubjectMenu extends Screen {
    constructor(subject) {
      super('school');
      this.subject = subject;
      chalkBoard(this.root);
      const c = el('div', 'center', this.root);
      const ic = el('div', 'micon', c); ic.appendChild(schoolIcon(subject, 64, true));
      this.grade = chalk('cgrade', c);
      this.bar = progressBar(c);
      const row = el('div', 'row crow', c);
      chalkWord('learn', row, () => Shell.go(new SubjectLearn(subject)));
      chalkWord('test', row, () => Shell.go(new SubjectTest(subject)));
    }
    enter() { this.grade.textContent = MathGen.Grades[this.subject.getGrade()]; this.bar.set(this.subject.getProgress(), false); }
    key(k) {
      if (k === '1') Shell.go(new SubjectLearn(this.subject)); else if (k === '2') Shell.go(new SubjectTest(this.subject)); else return false;
      return true;
    }
  }

  // learn: math a worked example step by step; coding watch a program run; science straight to practice.
  // Practice is untimed; a miss shows the steps, the why, or the robot acting out the right program.
  class SubjectLearn extends Screen {
    constructor(subject) {
      super('school');
      this.subject = subject;
      chalkBoard(this.root);
      this.page = el('div', 'mpage', this.root);
      this.qbox = el('div', 'qbox', this.page);
      this.steps = el('div', 'csteps', this.page);
      this.choices = new Choices(this.page);
      this.choices.picked = i => this.pick(i);
      this.order = new OrderBoard(this.page);
      this.order.done = got => this.ordered(got);
      this.tabs = el('div', 'ctabs', this.root);
      this.concept = MathGen.conceptOf(subject.getGrade());
      this.root.addEventListener('click', () => this.advance());
      this.timer = 0;
      this.buildTabs();
    }
    buildTabs() {
      this.tabs.innerHTML = '';
      for (let c = 0; c <= MathGen.conceptOf(this.subject.getGrade()); c++) {
        const t = chalkWord(this.subject.tabs[c], this.tabs, () => { this.concept = c; this.buildTabs(); this.start(); });
        if (c === this.concept) t.classList.add('on');
      }
    }
    enter(first) { if (first) this.start(); }
    closed() { clearTimeout(this.timer); if (this.runner) this.runner.stop(); }
    start() { if (this.subject.learn === 'example') this.example(); else if (this.subject.learn === 'run') this.runExample(); else this.practice(); }
    show(q, withChoices) {
      this.q = q;
      if (this.runner) this.runner.stop();
      this.runner = null;
      this.qbox.innerHTML = ''; questionEl(q, this.qbox);
      this.steps.innerHTML = '';
      const ord = !!q.cards;
      this.choices.el.style.display = withChoices && !ord ? '' : 'none';
      this.order.el.style.display = withChoices && ord ? '' : 'none';
      if (withChoices) { if (ord) this.order.show(q.cards); else this.choices.show(q); }
    }
    example() { clearTimeout(this.timer); this.st = 'example'; this.show(this.subject.forPractice(this.concept, this.subject.getGrade()), false); this.shown = 0; }
    runExample() { clearTimeout(this.timer); this.st = 'example'; const q = CodeGen.example(this.concept, this.subject.getGrade()); this.show(q, false); this.runner = q.data.runner; }
    line(s, cls) { chalk('cstep' + (cls ? ' ' + cls : ''), this.steps, s); }
    practice() { clearTimeout(this.timer); this.st = 'practice'; this.show(this.subject.forPractice(this.concept, this.subject.getGrade()), true); }
    pick(i) { if (this.st !== 'practice') return; if (this.choices.mark(i)) { this.timer = setTimeout(() => this.practice(), 500); return; } this.missed(); }
    ordered(got) { if (this.st !== 'practice') return; const ok = this.q.orderOk(got); this.order.mark(ok); if (ok) { this.timer = setTimeout(() => this.practice(), 500); return; } this.missed(); }
    missed() {
      this.st = 'missed';
      if (this.q.cards) this.line(this.q.cards.join('  '), 'g');
      for (const s of this.q.steps || []) this.line(s);
      if (this.q.why) this.line(this.q.why, 'dim');
      if (this.q.data && this.q.data.runner) this.q.data.runner.play();
    }
    advance() {
      if (this.st === 'example') {
        if (this.runner) { if (!this.runner.step()) this.practice(); return; }
        if (this.shown < this.q.steps.length) this.line(this.q.steps[this.shown]);
        else if (this.shown === this.q.steps.length) this.line('= ' + this.q.answer, 'y');
        else { this.practice(); return; }
        this.shown++;
      } else if (this.st === 'missed') this.practice();
    }
    key(k) {
      if (this.st === 'practice' && !this.q.cards && k >= '1' && k <= '4' && +k <= this.q.choices.length) { this.pick(+k - 1); return true; }
      if (k === 'Enter' || k === ' ') { this.advance(); return true; }
      return false;
    }
  }

  // test: 10 questions against the clock
  class SubjectTest extends Screen {
    constructor(subject) {
      super('school');
      this.subject = subject;
      chalkBoard(this.root);
      this.grade = subject.getGrade();
      this.ready = el('div', 'center', this.root);
      const ic = el('div', 'micon', this.ready); ic.appendChild(schoolIcon(subject, 56, true));
      chalk('cgrade', this.ready, MathGen.Grades[this.grade]);
      const play = el('div', 'cplay', this.ready, '▶');
      play.addEventListener('click', e => { e.stopPropagation(); this.begin(); });
      this.dots = el('div', 'cdots', this.root);
      this.page = el('div', 'mpage test', this.root);
      this.qbox = el('div', 'qbox', this.page);
      this.choices = new Choices(this.page);
      this.choices.picked = i => this.pick(i);
      this.order = new OrderBoard(this.page);
      this.order.done = got => this.ordered(got);
      this.done = el('div', 'cdone', this.root);
      this.root.addEventListener('click', () => { if (this.st === 'done') Shell.backOne(); });
      this.tick = 0; this.after = 0;
      this.only('ready');
      this.setTimer(clock(MathGen.testSecs(this.grade)), null);
    }
    closed() { clearInterval(this.tick); clearTimeout(this.after); }
    only(s) {
      this.st = s;
      this.ready.style.display = s === 'ready' ? '' : 'none';
      this.page.style.display = this.dots.style.display = s === 'run' ? '' : 'none';
      this.done.style.display = s === 'done' ? '' : 'none';
    }
    begin() {
      this.at = 0; this.score = 0; this.missed = []; this.asked = [];
      this.dots.innerHTML = '';
      for (let i = 0; i < 10; i++) el('span', null, this.dots);
      this.only('run');
      this.start = secsNow();
      clearInterval(this.tick);
      this.tick = setInterval(() => this.onTick(), 200);
      this.ask();
    }
    ask() {
      // no question twice in one test
      for (let i = 0; i < 12; i++) { this.q = this.subject.forTest(this.grade); if (!this.asked.some(x => x.ask === this.q.ask && x.answer === this.q.answer)) break; }
      this.asked.push(this.q);
      this.qbox.innerHTML = ''; questionEl(this.q, this.qbox);
      const ord = !!this.q.cards;
      this.choices.el.style.display = ord ? 'none' : '';
      this.order.el.style.display = ord ? '' : 'none';
      if (ord) this.order.show(this.q.cards); else this.choices.show(this.q);
    }
    onTick() {
      if (this.st !== 'run') return;
      const rem = MathGen.testSecs(this.grade) - (secsNow() - this.start);
      if (rem <= 0) { this.finish(); return; }
      this.setTimer(clock(Math.ceil(rem)), rem <= 10 ? CHALK.yellow : null);
    }
    markDot(ok, pick) {
      this.dots.children[this.at].className = ok ? 'ok' : 'bad';
      if (ok) this.score++; else this.missed.push([this.q, pick]);
      this.after = setTimeout(() => { this.at++; if (this.at >= 10) this.finish(); else this.ask(); }, 420);
    }
    pick(i) { if (this.st !== 'run' || this.choices.locked) return; this.markDot(this.choices.mark(i), this.q.choices[i]); }
    ordered(got) { if (this.st !== 'run' || this.order.locked) return; const ok = this.q.orderOk(got); this.order.mark(ok); this.markDot(ok, got.join(' ')); }
    // the score, the grade bar filling (or a new grade), and the questions you missed
    finish() {
      clearInterval(this.tick); clearTimeout(this.after);
      const s = this.subject, was = s.getGrade(), pctWas = s.getProgress();
      let up = this.score === 10;
      if (!up) { s.setProgress(Math.min(100, s.getProgress() + MathGen.progressFor(this.score))); if (s.getProgress() >= 100) up = true; }
      if (up && s.getGrade() < MathGen.Top) { s.setGrade(s.getGrade() + 1); s.setProgress(0); } else if (up) s.setProgress(100);
      Store.save();
      this.setTimer(time(secsNow() - this.start), this.score === 10 ? CHALK.green : null);
      const box = this.done;
      box.innerHTML = '';
      const sc = chalk('cscore', box, this.score + ' / 10');
      if (this.score === 10) sc.style.color = CHALK.green;
      const g = chalk('cgrade small', box, MathGen.Grades[s.getGrade()]);
      const bar = progressBar(box), moved = s.getGrade() !== was;
      bar.set(moved ? 0 : pctWas, false);
      requestAnimationFrame(() => requestAnimationFrame(() => bar.set(s.getProgress(), true)));
      if (moved) g.classList.add('pop');
      for (const [q, pick] of this.missed) {
        const line = el('div', 'cmiss', box);
        chalk(null, line, (q.word ? q.ask : q.ask.replace('\n', '   ')) + '   = ' + (q.cards ? q.cards.join(' ') : q.answer));
        chalk('struck', line, pick);
      }
      this.only('done');
    }
    key(k) {
      if (this.st === 'ready' && (k === 'Enter' || k === ' ')) { this.begin(); return true; }
      if (this.st === 'run' && !this.q.cards && k >= '1' && k <= '4' && +k <= this.q.choices.length) { this.pick(+k - 1); return true; }
      if (this.st === 'done' && (k === 'Enter' || k === ' ')) { Shell.backOne(); return true; }
      return false;
    }
  }

  // the report card: lined paper with every subject's grade in red marker and a marker bar toward the next grade
  class ReportCard extends Screen {
    constructor() {
      super('plain');
      this.root.classList.add('report');
      const sheet = el('div', 'sheet', this.root);
      el('div', 'rname marker', sheet, Store.current);
      for (const s of SUBJECTS) {
        const row = el('div', 'rrow' + (ready(s) ? '' : ' off'), sheet);
        const ic = el('div', 'ricon', row); ic.appendChild(schoolIcon(s, 44, false));
        if (ready(s)) {
          el('div', 'rgrade marker', row, MathGen.Grades[s.getGrade()]);
          const bar = el('div', 'rbar', row); el('div', 'rfill', bar).style.width = s.getProgress() + '%';
        } else el('div', 'rblank', row);
      }
      this.root.addEventListener('click', () => Shell.backOne());
    }
    key(k) { if (k === 'Enter' || k === ' ') { Shell.backOne(); return true; } return false; }
  }

  // ================================================================ casino
  // The same casino as the Windows app: money (bank, wallet, $100 on each day you visit), a fair random source,
  // photo-real chips, the ATM, European roulette and Las Vegas Strip blackjack. Each table is drawn on a fixed
  // stage that scales to the screen: wide (computer, phone sideways) or tall (phone upright, the roulette table
  // running top to bottom like a real one seen from the end).
  THEMES.casino = { bg: '#0D0C0A', ink: '#F1E4C3', para: '#CDBE98', mute: '#8E8063', faint: '#3A3328', glyph: '#4A4031', tile: '#17150F', tilehot: '#211E16', accent: '#D4AF37', accenthot: '#F2D272', home: '#0B0A08' };
  const GOLD = '#D4AF37', GOLDHOT = '#F6DC86', GOLDDIM = '#8A7230', CREAM = '#F1E4C3', WIN = '#6BD49A', LOSE = '#E0705C';
  const SERIF = 'Georgia, Cambria, "Times New Roman", serif';

  function casinoStats() {
    return { BjHands: 0, BjWon: 0, BjLost: 0, BjPushed: 0, BjBlackjacks: 0, BjWagered: 0, BjNet: 0, BjBest: 0, RlSpins: 0, RlWagered: 0, RlNet: 0, RlBest: 0, RlHistory: [] };
  }

  const Money = {
    daily: 10000,
    get d() { return Store.data; },
    fmt(c) {
      const neg = c < 0; c = Math.abs(Math.round(c));
      let s = '$' + Math.floor(c / 100).toLocaleString('en-US');
      if (c % 100) s += '.' + String(c % 100).padStart(2, '0');
      return (neg ? '-' : '') + s;
    },
    signed(c) { return (c > 0 ? '+' : '') + this.fmt(c); },
    local(withTime) {
      const d = new Date(), p = n => String(n).padStart(2, '0');
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + (withTime ? ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) : '');
    },
    // $100 into the bank on each day you visit the casino (the first visit is day one)
    visit() {
      const t = this.local(false);
      if (this.d.CasinoDay === t) return false;
      this.d.CasinoDay = t; this.d.CasinoBank += this.daily;
      this.log('daily', this.daily); Store.save();
      return true;
    },
    log(what, amount) {
      const d = this.d;
      d.CasinoTxns.unshift({ Date: this.local(true), What: what, Amount: amount, Bank: d.CasinoBank });
      if (d.CasinoTxns.length > 60) d.CasinoTxns.length = 60;
    },
    withdraw(c) { const d = this.d; if (c <= 0 || c > d.CasinoBank) return false; d.CasinoBank -= c; d.CasinoWallet += c; this.log('withdraw', -c); Store.save(); return true; },
    deposit(c) { const d = this.d; if (c <= 0 || c > d.CasinoWallet) return false; d.CasinoWallet -= c; d.CasinoBank += c; this.log('deposit', c); Store.save(); return true; },
    take(c) { const d = this.d; if (c <= 0 || c > d.CasinoWallet) return false; d.CasinoWallet -= c; return true; },
    give(c) { if (c > 0) this.d.CasinoWallet += c; },
    get wallet() { return this.d.CasinoWallet; },
    get bank() { return this.d.CasinoBank; }
  };

  // every card and spin comes from the browser's cryptographic random source, without bias
  const Rng = {
    buf: new Uint32Array(1),
    next(n) {
      if (n <= 1) return 0;
      const lim = 4294967296 - (4294967296 % n);
      for (;;) { crypto.getRandomValues(this.buf); const v = this.buf[0]; if (v < lim) return v % n; }
    },
    unit() { return this.next(1 << 30) / (1 << 30); },
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.next(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  };

  // ---------------------------------------------------------------- chips, rendered like real clay chips
  function shadeHex(hex, f) {
    const c = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16)).map(v => f <= 1 ? Math.max(0, Math.min(255, v * f)) : Math.min(255, v + (255 - v) * (f - 1)));
    return 'rgb(' + c.map(Math.round).join(',') + ')';
  }
  const Chips = {
    tray: [100, 500, 2500, 10000, 50000, 100000],
    values: [100000, 50000, 10000, 2500, 500, 250, 100, 50],
    band: 0.12, cache: {},
    label(v) { return { 50: '50¢', 100: '1', 250: '2½', 500: '5', 2500: '25', 10000: '100', 50000: '500', 100000: '1000' }[v]; },
    look(v) {
      return {
        50: ['#C9CCD1', '#9AA0A8', '#4A4F57'], 100: ['#ECE8DF', '#1F4FA0', '#1F4FA0'], 250: ['#E68CB4', '#FFFFFF', '#9C2D62'], 500: ['#B5121B', '#F4F1EA', '#A3121A'],
        2500: ['#0F6B37', '#F4F1EA', '#0D5A2E'], 10000: ['#18181A', '#F4F1EA', '#18181A'], 50000: ['#5A2A8A', '#F2D16B', '#4B2275'], 100000: ['#E8730F', '#17171A', '#B8580A']
      }[v];
    },
    url(v) { if (!this.cache[v]) this.cache[v] = this.render(v); return this.cache[v]; },
    render(v) {
      const D = 128, R = D / 2, band = Math.round(D * this.band);
      const cv = document.createElement('canvas'); cv.width = D; cv.height = D + band + 1;
      const g = cv.getContext('2d');
      const [bas, spot, ink] = this.look(v);
      if (v === 50) {
        // 50 cents: a silver coin (only ever paid out)
        const r = D * 0.4, cx = R, cy = r;
        g.fillStyle = '#7D8188'; g.beginPath(); g.arc(cx, cy + band * 0.6, r, 0, Math.PI * 2); g.fill(); g.fillRect(cx - r, cy, 2 * r, band * 0.6);
        const fg = g.createRadialGradient(cx - r * 0.3, cy - r * 0.4, 0, cx, cy, r); fg.addColorStop(0, '#F3F4F6'); fg.addColorStop(1, '#9EA3AB');
        g.fillStyle = fg; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#B5BAC1'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r * 0.82, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#5A5F67'; g.font = 'bold ' + Math.round(r * 0.6) + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('50¢', cx, cy + 1);
        return cv.toDataURL();
      }
      // the edge seen below the face, with the inserts running down it
      const side = g.createLinearGradient(0, 0, D, 0);
      side.addColorStop(0, shadeHex(bas, 0.45)); side.addColorStop(0.45, shadeHex(bas, 0.8)); side.addColorStop(1, shadeHex(bas, 0.72));
      g.fillStyle = side;
      g.beginPath(); g.arc(R, R + band, R, 0, Math.PI * 2); g.fill(); g.fillRect(0, R, D, band);
      g.save(); g.beginPath(); g.arc(R, R + band, R, 0, Math.PI * 2); g.rect(0, R, D, band); g.clip();
      g.fillStyle = shadeHex(spot, 0.82);
      for (let i = 0; i < 6; i++) {
        const a = (i * 60 + 30) * Math.PI / 180, s = Math.sin(a);
        if (s < 0.1) continue;
        const w = R * 0.34 * s, x = R + Math.cos(a) * R, y = R + s * R;
        g.fillRect(x - w / 2, y - 2, w, band + 2);
      }
      g.restore();
      // the face
      const fg = g.createRadialGradient(R * 0.8, R * 0.68, 0, R * 0.92, R * 0.84, R * 1.44);
      fg.addColorStop(0, shadeHex(bas, 1.10)); fg.addColorStop(1, shadeHex(bas, 0.84));
      g.fillStyle = fg; g.beginPath(); g.arc(R, R, R, 0, Math.PI * 2); g.fill();
      g.fillStyle = spot;
      for (let i = 0; i < 6; i++) {
        const a0 = (i * 60 + 30 - 10.5) * Math.PI / 180, a1 = (i * 60 + 30 + 10.5) * Math.PI / 180;
        g.beginPath(); g.arc(R, R, R * 0.985, a0, a1); g.arc(R, R, R * 0.77, a1, a0, true); g.closePath(); g.fill();
      }
      const sp = [1, 3, 5].map(i => parseInt(spot.substr(i, 2), 16));
      g.strokeStyle = 'rgba(' + sp.join(',') + ',.67)'; g.lineWidth = R * 0.04; g.setLineDash([R * 0.08, R * 0.06]);
      g.beginPath(); g.arc(R, R, R * 0.68, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      const ig = g.createRadialGradient(R * 0.85, R * 0.8, 0, R, R, R * 0.57);
      ig.addColorStop(0, '#FBF7EE'); ig.addColorStop(1, '#E2D7C4');
      g.fillStyle = ig; g.beginPath(); g.arc(R, R, R * 0.57, 0, Math.PI * 2); g.fill();
      g.strokeStyle = shadeHex(bas, 0.75); g.lineWidth = R * 0.035; g.stroke();
      g.strokeStyle = 'rgba(190,150,60,.59)'; g.lineWidth = R * 0.02; g.beginPath(); g.arc(R, R, R * 0.505, 0, Math.PI * 2); g.stroke();
      const label = this.label(v), size = R * (label.length <= 2 ? 0.56 : label.length === 3 ? 0.46 : 0.36);
      g.fillStyle = ink; g.font = 'bold ' + Math.round(size) + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, R, R + size * 0.05);
      // clay grain and the shine of the room lights
      g.save(); g.beginPath(); g.arc(R, R, R, 0, Math.PI * 2); g.clip();
      let seed = v % 100000 + 7;
      const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      for (let i = 0; i < 420; i++) {
        const a = (10 + rnd() * 18) / 255;
        g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,' + a + ')' : 'rgba(255,255,255,' + a + ')';
        g.beginPath(); g.arc(rnd() * D, rnd() * D, 0.7, 0, Math.PI * 2); g.fill();
      }
      const sh = g.createRadialGradient(R * 0.66, R * 0.52, 0, R * 0.66, R * 0.52, R * 1.1);
      sh.addColorStop(0, 'rgba(255,255,255,.31)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sh; g.fillRect(0, 0, D, D);
      g.restore();
      g.strokeStyle = 'rgba(0,0,0,.43)'; g.lineWidth = 1.2; g.beginPath(); g.arc(R, R, R - 0.6, 0, Math.PI * 2); g.stroke();
      return cv.toDataURL();
    },
    // an amount as real chips, the biggest first (what a dealer would pay you with)
    breakUp(amount) { const l = []; for (const v of this.values) while (amount >= v) { l.push(v); amount -= v; } return l; },
    // a stack: the element's top-left is the bottom chip's face; higher chips sit above it
    stack(amount, size) {
      const d = el('div', 'chipstack');
      d.style.width = size + 'px'; d.style.height = size + 'px';
      const step = size * this.band * 0.92;
      this.breakUp(amount).slice(0, 16).forEach((v, i) => {
        const im = el('img', null, d);
        im.src = this.url(v); im.draggable = false;
        im.style.cssText = 'position:absolute;left:0;top:' + (-i * step) + 'px;width:' + size + 'px;height:' + (size * (1 + this.band)) + 'px';
      });
      return d;
    },
    one(v, size) { const im = el('img', 'chip1'); im.src = this.url(v); im.draggable = false; im.style.width = size + 'px'; im.style.height = (size * (1 + this.band)) + 'px'; return im; }
  };

  // the chip tray: pick the value to bet with (keys 1-6)
  class ChipTray {
    constructor(parent, size) {
      this.el = el('div', 'ctray', parent);
      this.pick = 1; this.items = [];
      Chips.tray.forEach((v, i) => {
        const b = el('div', 'tchip', this.el);
        b.style.width = (size + 12) + 'px';
        b.appendChild(Chips.one(v, size));
        b.addEventListener('click', e => { e.stopPropagation(); this.select(i); });
        this.items.push(b);
      });
      this.select(1);
    }
    get value() { return Chips.tray[this.pick]; }
    select(i) { this.pick = Math.max(0, Math.min(5, i)); this.items.forEach((b, k) => b.classList.toggle('on', k === this.pick)); }
    key(k) { if (k >= '1' && k <= '6') { this.select(+k - 1); return true; } return false; }
  }

  // a casino screen: a fixed stage that scales to fit; the wallet sits where the timer goes
  class CasinoScreen extends Screen {
    constructor(wide, tall) {
      super('casino');
      this.root.classList.add('casino');
      this.tall = innerHeight > innerWidth * 1.15;
      [this.W, this.H] = this.tall ? tall : wide;
      this.stage = el('div', 'cstage' + (this.tall ? ' tall' : ''), this.root);
      this.stage.style.width = this.W + 'px'; this.stage.style.height = this.H + 'px';
      this.timers = []; this.scale = 1;
      new ResizeObserver(() => this.fit()).observe(this.root);
    }
    fit() {
      const w = this.root.clientWidth, h = this.root.clientHeight;
      if (!w || !h) return;
      const top = this.tall ? 84 : 0, s = Math.min(w / this.W, (h - top) / this.H);
      this.scale = s;
      this.stage.style.transform = 'translate(' + (w - this.W * s) / 2 + 'px,' + (top + (h - top - this.H * s) / 2) + 'px) scale(' + s + ')';
    }
    pt(e) { const r = this.stage.getBoundingClientRect(); return [(e.clientX - r.left) / this.scale, (e.clientY - r.top) / this.scale]; }
    after(ms, fn) { const t = setTimeout(() => { this.timers = this.timers.filter(x => x !== t); fn(); }, ms); this.timers.push(t); }
    stopTimers() { this.timers.forEach(clearTimeout); this.timers = []; }
    showWallet() { this.setTimer(Money.fmt(Money.wallet), GOLD); }
    enter() { this.showWallet(); this.fit(); }
    closed() { this.stopTimers(); Store.save(); }
    cword(text, parent, act) { const w = el('div', 'cword', parent, text); w.addEventListener('click', e => { e.stopPropagation(); act(); }); return w; }
    static cplace(node, x, y) { node.style.left = x + 'px'; node.style.top = y + 'px'; }
  }
  const cplace = CasinoScreen.cplace;

  // ---------------------------------------------------------------- the casino home pieces
  function casinoSign(q, size) {
    const s = sv('svg', { viewBox: '0 0 120 120', width: size * 1.1, height: size * 1.1, fill: 'none', stroke: 'currentColor', 'stroke-width': 3.2, 'stroke-linejoin': 'round' });
    if (q === 0) {
      // two cards fanned: an ace of spades in front
      sv('rect', { x: 20, y: 14, width: 58, height: 84, rx: 7, transform: 'rotate(-14 49 98)' }, s);
      const g = sv('g', { transform: 'rotate(10 71 98)' }, s);
      sv('rect', { x: 42, y: 14, width: 58, height: 84, rx: 7, fill: '#0B0A08' }, g);
      const a = sv('text', { x: 50, y: 38, fill: 'currentColor', stroke: 'none', 'font-family': SERIF, 'font-weight': 'bold', 'font-size': 22 }, g); a.textContent = 'A';
      sv('path', { d: 'M71 52C64 60 58 64 58 70A6.5 6.5 0 0 0 69 74L67 82H75L73 74A6.5 6.5 0 0 0 84 70C84 64 78 60 71 52Z', fill: 'currentColor', stroke: 'none' }, g);
    } else {
      // a roulette wheel with the ball
      for (const r of [50, 37, 22]) sv('circle', { cx: 60, cy: 60, r }, s);
      for (let i = 0; i < 18; i++) { const a = i * Math.PI * 2 / 18; sv('line', { x1: 60 + Math.cos(a) * 22, y1: 60 + Math.sin(a) * 22, x2: 60 + Math.cos(a) * 37, y2: 60 + Math.sin(a) * 37 }, s); }
      sv('path', { d: 'M48 60H72M60 48V72' }, s);
      sv('circle', { cx: 60 + Math.cos(-0.9) * 43.5, cy: 60 + Math.sin(-0.9) * 43.5, r: 5.5, fill: 'currentColor', stroke: 'none' }, s);
    }
    return s;
  }

  // a small casino chip: the way to and from the casino
  function chipWayIcon() {
    const s = sv('svg', { viewBox: '0 0 60 60', width: 54, height: 54 });
    const m = sv('mask', { id: 'chipcut' + Math.floor(Math.random() * 1e9) }, s);
    sv('rect', { x: 0, y: 0, width: 60, height: 60, fill: 'white' }, m);
    for (let i = 0; i < 6; i++) sv('rect', { x: 27.4, y: 9, width: 5.2, height: 7, rx: 1, fill: 'black', transform: 'rotate(' + (i * 60 + 30) + ' 30 30)' }, m);
    sv('circle', { cx: 30, cy: 30, r: 10.5, fill: 'none', stroke: 'black', 'stroke-width': 2 }, m);
    sv('circle', { cx: 30, cy: 30, r: 19, fill: 'currentColor', mask: 'url(#' + m.id + ')' }, s);
    return s;
  }

  // a card back for face-down cards: black with a gold lattice and border
  let cardBackUrl = null;
  function cardBack() {
    if (cardBackUrl) return cardBackUrl;
    const w = 250, h = 375, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };
    g.fillStyle = '#FBF8F1'; rr(0, 0, w, h, 16); g.fill();
    const fill = g.createLinearGradient(0, 0, 0, h); fill.addColorStop(0, '#1B1A1E'); fill.addColorStop(1, '#0C0B0E');
    g.fillStyle = fill; rr(12, 12, w - 24, h - 24, 8); g.fill();
    g.save(); rr(12, 12, w - 24, h - 24, 8); g.clip();
    g.strokeStyle = 'rgba(212,175,55,.47)'; g.lineWidth = 1.4;
    for (let d = -h; d < w + h; d += 16) { g.beginPath(); g.moveTo(d, 0); g.lineTo(d + h, h); g.moveTo(d, h); g.lineTo(d + h, 0); g.stroke(); }
    g.restore();
    g.strokeStyle = GOLD; g.lineWidth = 3; rr(20, 20, w - 40, h - 40, 6); g.stroke();
    g.fillStyle = '#121115'; g.beginPath(); g.arc(w / 2, h / 2, 42, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = GOLD; g.font = '52px "Segoe UI Symbol", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♠', w / 2, h / 2);
    cardBackUrl = cv.toDataURL();
    return cardBackUrl;
  }

  // ---------------------------------------------------------------- the ATM
  class Atm extends CasinoScreen {
    constructor() {
      super([1200, 760], [600, 1000]);
      const x = (this.W - 560) / 2, y = this.tall ? 40 : 60;
      const body = el('div', 'atm', this.stage); cplace(body, x, y);
      el('div', 'atmtitle', body, 'A T M');
      const bezel = el('div', 'atmbezel', body);
      this.screen = el('div', 'atmscreen', bezel);
      el('div', 'atmglare', bezel);
      const pad = el('div', 'atmpad', body);
      for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '↵']) {
        const b = el('div', 'atmkey' + (k === 'C' ? ' c' : k === '↵' ? ' e' : ''), pad, k);
        b.addEventListener('click', e => { e.stopPropagation(); this.pad(k); });
      }
      el('div', 'atmslot', body);
      this.st = 'menu'; this.typed = ''; this.withdrawing = true;
      this.showMenu();
    }
    sword(text, parent, act) { const w = el('div', 'atmword', parent, text); w.addEventListener('click', e => { e.stopPropagation(); act(); }); return w; }
    row(parent, label, value, color, size) {
      const r = el('div', 'atmrow', parent);
      el('span', 'l', r, label);
      const v = el('span', 'v', r, value); v.style.color = color; v.style.fontSize = size + 'px';
    }
    showMenu() {
      this.st = 'menu'; this.screen.innerHTML = '';
      const c = el('div', 'atmcol', this.screen);
      this.row(c, 'bank', Money.fmt(Money.bank), '#E8F4FB', 40);
      this.row(c, 'wallet', Money.fmt(Money.wallet), GOLDHOT, 40);
      const w = el('div', 'atmwords', c);
      this.sword('withdraw', w, () => this.showAmount(true));
      this.sword('deposit', w, () => this.showAmount(false));
      this.sword('statement', w, () => this.showStatement());
      this.showWallet();
    }
    showAmount(take) {
      this.st = 'amount'; this.withdrawing = take; this.typed = ''; this.screen.innerHTML = '';
      const c = el('div', 'atmcol center', this.screen);
      el('div', 'atmhead', c, take ? 'withdraw' : 'deposit');
      el('div', 'atmfrom', c, Money.fmt(take ? Money.bank : Money.wallet));
      this.amount = el('div', 'atmamount', c, '$0');
      const w = el('div', 'atmwords', c);
      for (const v of [2000, 5000, 10000, 20000]) this.sword(Money.fmt(v), w, () => this.doIt(v));
      this.sword('all', w, () => this.doIt(take ? Money.bank : Money.wallet));
    }
    // keypad and keyboard: type an amount in dollars, Enter takes it
    pad(k) {
      if (this.st !== 'amount') { if (k === 'C' && this.st !== 'menu') this.showMenu(); return; }
      if (k === 'C') this.typed = '';
      else if (k === '↵' || k === 'Enter') { const v = parseInt(this.typed, 10); if (v > 0) this.doIt(v * 100); return; }
      else if (k === 'Backspace') this.typed = this.typed.slice(0, -1);
      else if (this.typed.length < 7) this.typed = (this.typed + k).replace(/^0+/, '');
      this.amount.textContent = '$' + (this.typed ? (+this.typed).toLocaleString('en-US') : '0');
      this.amount.style.color = '';
    }
    doIt(cents) {
      const ok = this.withdrawing ? Money.withdraw(cents) : Money.deposit(cents);
      if (!ok) { this.amount.textContent = Money.fmt(cents); this.amount.style.color = LOSE; this.typed = ''; return; }
      this.screen.innerHTML = '';
      const d = el('div', 'atmamount done', this.screen, Money.fmt(cents));
      d.style.color = WIN;
      this.showWallet();
      this.after(900, () => this.showMenu());
    }
    showStatement() {
      this.st = 'statement'; this.screen.innerHTML = '';
      const c = el('div', 'atmstate', this.screen);
      const head = (p, t) => el('div', 'atmsh', p, t);
      const row = (p, a, b, color) => { const r = el('div', 'atmsr', p); el('span', null, r, a); const v = el('span', 'v', r, b); if (color) v.style.color = color; };
      head(c, 'bank');
      for (const t of Store.data.CasinoTxns.slice(0, 6)) row(c, t.Date + '   ' + t.What, Money.signed(t.Amount) + '     ' + Money.fmt(t.Bank), t.Amount >= 0 ? WIN : LOSE);
      const s = Store.data.Casino, cols = el('div', 'atmcols', c), bj = el('div', null, cols), rl = el('div', null, cols);
      head(bj, 'blackjack');
      row(bj, 'hands', s.BjHands); row(bj, 'won', s.BjWon); row(bj, 'lost', s.BjLost); row(bj, 'pushed', s.BjPushed); row(bj, 'blackjacks', s.BjBlackjacks);
      row(bj, 'wagered', Money.fmt(s.BjWagered)); row(bj, 'net', Money.signed(s.BjNet), s.BjNet >= 0 ? WIN : LOSE); row(bj, 'best', Money.fmt(s.BjBest));
      head(rl, 'roulette');
      row(rl, 'spins', s.RlSpins); row(rl, 'wagered', Money.fmt(s.RlWagered)); row(rl, 'net', Money.signed(s.RlNet), s.RlNet >= 0 ? WIN : LOSE); row(rl, 'best', Money.fmt(s.RlBest));
    }
    onBack() { if (this.st === 'menu') return false; this.showMenu(); return true; }
    key(k) {
      if (this.st === 'amount' && ((k >= '0' && k <= '9') || k === 'Enter' || k === 'Backspace')) { this.pad(k); return true; }
      if (this.st === 'menu') {
        if (k === 'w') { this.showAmount(true); return true; }
        if (k === 'd') { this.showAmount(false); return true; }
        if (k === 's') { this.showStatement(); return true; }
      }
      return false;
    }
  }

  // ---------------------------------------------------------------- roulette: wheel order, bets, the layout
  const Rl = {
    order: [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26],
    reds: [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36],
    min: 500, max: 100000,
    red(n) { return this.reds.includes(n); },
    slot(n) { return this.order.indexOf(n); },
    color(n) { return n === 0 ? '#0E7A3E' : this.red(n) ? '#B3161E' : '#151517'; },
    // a number's cell centre: x across a row of three (0-3), y down the rows (0-12); zero above
    centre(n) { return n === 0 ? [1.5, -0.5] : [(n - 1) % 3 + 0.5, Math.floor((n - 1) / 3) + 0.5]; },
    inside(nums) {
      const s = [...new Set(nums)].sort((a, b) => a - b);
      const b = { key: s.join('-'), nums: s, pay: 36 / s.length - 1, outside: false, amount: 0 };
      if (s.length === 1) b.at = this.centre(s[0]);
      else if (s[0] === 0) b.at = s.length === 2 ? [(s[1] - 1) % 3 + 0.5, 0] : s.length === 3 ? [s[2] === 2 ? 1 : 2, 0] : [0, 0];
      else if (s.length === 3) b.at = [0, Math.floor((s[0] - 1) / 3) + 0.5];
      else if (s.length === 6) b.at = [0, Math.floor((s[0] - 1) / 3) + 1];
      else { const cs = s.map(n => this.centre(n)); b.at = [cs.reduce((a, c) => a + c[0], 0) / cs.length, cs.reduce((a, c) => a + c[1], 0) / cs.length]; }
      return b;
    },
    outsideKeys: ['low', 'even', 'red', 'black', 'odd', 'high', 'd1', 'd2', 'd3', 'c1', 'c2', 'c3'],
    outside(key) {
      const all = [...Array(36).keys()].map(i => i + 1);
      const b = { key, outside: true, amount: 0 };
      const em = { low: [n => n <= 18, 1], even: [n => n % 2 === 0, 3], red: [n => this.red(n), 5], black: [n => !this.red(n), 7], odd: [n => n % 2 === 1, 9], high: [n => n >= 19, 11] };
      if (em[key]) { b.nums = all.filter(em[key][0]); b.at = [-1.5, em[key][1]]; }
      else if (key[0] === 'd') { const d = +key[1] - 1; b.nums = all.filter(n => Math.floor((n - 1) / 12) === d); b.at = [-0.5, d * 4 + 2]; }
      else { const c = +key[1] - 1; b.nums = all.filter(n => (n - 1) % 3 === c); b.at = [c + 0.5, 12.5]; }
      b.pay = 36 / b.nums.length - 1;
      return b;
    },
    fromKey(key) { return this.outsideKeys.includes(key) ? this.outside(key) : this.inside(key.split('-').map(Number)); },
    // where a chip dropped at this table point goes (a cell, a line, a corner, an outside box)
    at(x, y) {
      if (y >= 0 && y < 12 && x < -0.12) {
        if (x >= -1) return this.outside('d' + (1 + Math.floor(y / 4)));
        if (x >= -2) return this.outside(this.outsideKeys[Math.floor(y / 2)]);
        return null;
      }
      if (y >= 12.12 && y < 13 && x >= 0 && x < 3) return this.outside('c' + (1 + Math.floor(x)));
      if (x < -0.12 || x > 3.12 || y < -1.05 || y > 12.12) return null;
      if (y < -0.2) return this.inside([0]);
      const snap = (v, max) => { const f = v - Math.floor(v); return f < 0.22 || f > 0.78 ? [true, Math.max(0, Math.min(max, Math.round(v)))] : [false, Math.floor(v)]; };
      let [xl, kx] = snap(x, 3), [yl, ky] = snap(y, 12);
      if (!xl && kx > 2) kx = 2;
      if (!yl && ky > 11) ky = 11;
      if (xl && kx === 3) { xl = false; kx = 2; }
      if (yl && ky === 12) { yl = false; ky = 11; }
      const num = (c, r) => r * 3 + c + 1;
      if (!xl && !yl) return this.inside([num(kx, ky)]);
      if (xl && !yl) return kx === 0 ? this.inside([num(0, ky), num(1, ky), num(2, ky)]) : this.inside([num(kx - 1, ky), num(kx, ky)]);
      if (!xl && yl) return ky === 0 ? this.inside([0, num(kx, 0)]) : this.inside([num(kx, ky - 1), num(kx, ky)]);
      if (ky === 0) return kx === 0 ? this.inside([0, 1, 2, 3]) : this.inside([0, kx, kx + 1]);
      if (kx === 0) return this.inside([num(0, ky - 1), num(1, ky - 1), num(2, ky - 1), num(0, ky), num(1, ky), num(2, ky)]);
      return this.inside([num(kx - 1, ky - 1), num(kx, ky - 1), num(kx - 1, ky), num(kx, ky)]);
    },
    // the French call bets from the racetrack, one chip per entry
    call(name) {
      const l = [], add = (t, n) => { for (let i = 0; i < t; i++) l.push(n); };
      if (name === 'voisins') { add(2, [0, 2, 3]); add(1, [4, 7]); add(1, [12, 15]); add(1, [18, 21]); add(1, [19, 22]); add(1, [32, 35]); add(2, [25, 26, 28, 29]); }
      else if (name === 'zero') { add(1, [0, 3]); add(1, [12, 15]); add(1, [26]); add(1, [32, 35]); }
      else if (name === 'tier') for (const s of [[5, 8], [10, 11], [13, 16], [23, 24], [27, 30], [33, 36]]) add(1, s);
      else if (name === 'orphelins') { add(1, [1]); add(1, [6, 9]); add(1, [14, 17]); add(1, [17, 20]); add(1, [31, 34]); }
      return l;
    },
    neighbours(n) { const i = this.slot(n), l = []; for (let k = -2; k <= 2; k++) l.push([this.order[(i + k + 37) % 37]]); return l; }
  };

  // the racetrack in its own flat coordinates: a stadium Lw long and Lh tall, measured clockwise from the right end
  const Track = {
    make(Lw, Lh, bt) { const rr = Lh / 2, rc = rr - bt / 2, ls = Lw - 2 * rr; return { Lw, Lh, bt, rr, rc, ls, per: 2 * ls + 2 * Math.PI * rc }; },
    at(t, d, off) {
      d = ((d % t.per) + t.per) % t.per;
      const r = t.rc + off, q = Math.PI * t.rc / 2, cRx = t.Lw - t.rr, cLx = t.rr, cy = t.Lh / 2;
      let a;
      if (d < q) { a = d / t.rc; return [cRx + Math.cos(a) * r, cy + Math.sin(a) * r]; }
      d -= q;
      if (d < t.ls) return [cRx - d, cy + r];
      d -= t.ls;
      if (d < Math.PI * t.rc) { a = Math.PI / 2 + d / t.rc; return [cLx + Math.cos(a) * r, cy + Math.sin(a) * r]; }
      d -= Math.PI * t.rc;
      if (d < t.ls) return [cLx + d, cy - r];
      d -= t.ls;
      a = 3 * Math.PI / 2 + d / t.rc;
      return [cRx + Math.cos(a) * r, cy + Math.sin(a) * r];
    },
    hit(t, x, y) {
      const cRx = t.Lw - t.rr, cLx = t.rr, cy = t.Lh / 2, rc = t.rc;
      let d, off;
      if (x >= cLx && x <= cRx) {
        off = Math.abs(y - cy) - rc;
        d = y >= cy ? Math.PI * rc / 2 + (cRx - x) : Math.PI * rc / 2 + t.ls + Math.PI * rc + (x - cLx);
      } else {
        const right = x > cRx, cx = right ? cRx : cLx;
        let a = Math.atan2(y - cy, x - cx);
        if (a < 0) a += 2 * Math.PI;
        off = Math.hypot(x - cx, y - cy) - rc;
        if (right) d = a < Math.PI ? a * rc : Math.PI * rc / 2 + 2 * t.ls + Math.PI * rc + (a - 3 * Math.PI / 2) * rc;
        else d = Math.PI * rc / 2 + t.ls + (a - Math.PI / 2) * rc;
      }
      if (Math.abs(off) <= t.bt / 2) return Math.round(d / (t.per / 37)) % 37;
      if (off < -t.bt / 2) { const f = x / t.Lw; return f < 0.337 ? 'tier' : f < 0.569 ? 'orphelins' : f < 0.835 ? 'voisins' : 'zero'; }
      return null;
    }
  };

  // where everything sits on the roulette table, wide or tall
  function rlLayout(tall) {
    if (!tall) return {
      W: 1200, H: 760, tall, GX: 396, GY: 330, U: 58, V: 66, Wb: 52, track: Track.make(812, 198, 46), TX: 338, TY: 88,
      wheel: { x: 36, y: 104, r: 140 }, board: { x: 58, y: 408, w: 236, h: 218 }, felt: { x: 18, y: 64, w: 1164, h: 590 },
      tray: { x: 120, y: 664, size: 54 }, words: { x: 640, y: 690 }, total: { x: 556, y: 696 }, chip: 34
    };
    return {
      W: 760, H: 1520, tall, GX: 180, GY: 560, U: 92, V: 60, Wb: 70, track: Track.make(800, 200, 50), TX: 520, TY: 500,
      wheel: { x: 40, y: 40, r: 175 }, board: { x: 452, y: 60, w: 268, h: 330 }, felt: { x: 10, y: 10, w: 740, h: 1340 },
      tray: { x: 40, y: 1372, size: 64 }, words: { x: 380, y: 1462 }, total: { x: 640, y: 1394 }, chip: 42
    };
  }
  function rlToScreen(L, tx, ty) {
    if (!L.tall) return [L.GX + ty * L.U, tx >= 0 ? L.GY + (3 - tx) * L.V : L.GY + 3 * L.V + (-tx) * L.Wb];
    return [tx >= 0 ? L.GX + tx * L.U : L.GX + tx * L.Wb, L.GY + ty * L.V];
  }
  function rlToTable(L, X, Y) {
    if (!L.tall) return [Y <= L.GY + 3 * L.V ? 3 - (Y - L.GY) / L.V : -(Y - L.GY - 3 * L.V) / L.Wb, (X - L.GX) / L.U];
    return [X >= L.GX ? (X - L.GX) / L.U : (X - L.GX) / L.Wb, (Y - L.GY) / L.V];
  }
  const trToScreen = (L, p) => L.tall ? [L.TX + p[1], L.TY + p[0]] : [L.TX + p[0], L.TY + p[1]];
  const trFromScreen = (L, X, Y) => L.tall ? [Y - L.TY, X - L.TX] : [X - L.TX, Y - L.TY];
  function rlRect(L, a, b) { const p = rlToScreen(L, a[0], a[1]), q = rlToScreen(L, b[0], b[1]); return { x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(p[0] - q[0]), h: Math.abs(p[1] - q[1]) }; }
  function rlNumberRect(L, n) {
    if (n === 0) return rlRect(L, [3, -1], [0, 0]);
    const c = Rl.centre(n);
    return rlRect(L, [c[0] + 0.5, c[1] - 0.5], [c[0] - 0.5, c[1] + 0.5]);
  }
  function rlTrackCell(L, slot, grow) {
    const t = L.track, cl = t.per / 37, d0 = (slot - 0.5) * cl, d1 = (slot + 0.5) * cl, pts = [];
    for (let i = 0; i <= 8; i++) pts.push(trToScreen(L, Track.at(t, d0 + (d1 - d0) * i / 8, t.bt / 2 + grow)));
    for (let i = 8; i >= 0; i--) pts.push(trToScreen(L, Track.at(t, d0 + (d1 - d0) * i / 8, -t.bt / 2 - grow)));
    return pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  }

  // the felt, drawn once as SVG
  function rouletteFelt(L) {
    const s = sv('svg', { class: 'cfelt', width: L.W, height: L.H, viewBox: '0 0 ' + L.W + ' ' + L.H });
    const defs = sv('defs', {}, s);
    const fg = sv('radialGradient', { id: 'rlfelt', cx: '50%', cy: '40%', r: '75%' }, defs);
    sv('stop', { offset: '0', 'stop-color': '#1D6E47' }, fg); sv('stop', { offset: '1', 'stop-color': '#0A321F' }, fg);
    const mg = sv('linearGradient', { id: 'rlgold', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    [['0', '#7A5C18'], ['.3', '#F3D57A'], ['.55', '#B38A2A'], ['.78', '#F7E4A2'], ['1', '#8C6A1F']].forEach(([o, c]) => sv('stop', { offset: o, 'stop-color': c }, mg));
    const F = L.felt;
    sv('rect', { x: F.x, y: F.y, width: F.w, height: F.h, rx: 34, fill: '#1E0F07' }, s);
    sv('rect', { x: F.x + 12, y: F.y + 12, width: F.w - 24, height: F.h - 24, rx: 26, fill: 'none', stroke: 'url(#rlgold)', 'stroke-width': 2 }, s);
    sv('rect', { x: F.x + 16, y: F.y + 16, width: F.w - 32, height: F.h - 32, rx: 24, fill: 'url(#rlfelt)' }, s);
    const line = 'rgba(236,224,190,.88)', txt = (x, y, t, size, rot, fill, bold) => {
      const e = sv('text', { x, y, 'font-family': SERIF, 'font-size': size, fill: fill || line, 'text-anchor': 'middle', 'dominant-baseline': 'central', transform: rot ? 'rotate(' + rot + ' ' + x + ' ' + y + ')' : '' }, s);
      if (bold) e.setAttribute('font-weight', 'bold');
      e.textContent = t; return e;
    };
    const box = r => sv('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: 'none', stroke: line, 'stroke-width': 1.6 }, s);
    for (let n = 1; n <= 36; n++) {
      const r = rlNumberRect(L, n);
      box(r);
      const pw = L.tall ? 16 : 9, ph = L.tall ? 10 : 13;
      sv('rect', { x: r.x + pw, y: r.y + ph, width: r.w - 2 * pw, height: r.h - 2 * ph, rx: 7, fill: Rl.red(n) ? '#B3161E' : '#141416' }, s);
      txt(r.x + r.w / 2, r.y + r.h / 2, n, L.tall ? 24 : 22, 0, '#FFFFFF');
    }
    const z = rlNumberRect(L, 0);
    const zp = L.tall
      ? [[z.x, z.y + z.h], [z.x, z.y + 16], [z.x + z.w / 2, z.y], [z.x + z.w, z.y + 16], [z.x + z.w, z.y + z.h]]
      : [[z.x + z.w, z.y], [z.x + 16, z.y], [z.x, z.y + z.h / 2], [z.x + 16, z.y + z.h], [z.x + z.w, z.y + z.h]];
    sv('polygon', { points: zp.map(p => p.join(',')).join(' '), fill: 'rgba(14,122,62,.8)', stroke: line, 'stroke-width': 1.6 }, s);
    txt(z.x + z.w / 2 + (L.tall ? 0 : 4), z.y + z.h / 2 + (L.tall ? 4 : 0), '0', 26, 0, '#FFFFFF');
    for (let c = 0; c < 3; c++) { const r = rlRect(L, [c + 1, 12], [c, 13]); box(r); txt(r.x + r.w / 2, r.y + r.h / 2, '2 to 1', 14, L.tall ? 0 : -90); }
    ['1st 12', '2nd 12', '3rd 12'].forEach((t, d) => { const r = rlRect(L, [0, d * 4], [-1, d * 4 + 4]); box(r); txt(r.x + r.w / 2, r.y + r.h / 2, t, 19, L.tall ? -90 : 0); });
    ['1 - 18', 'EVEN', '', '', 'ODD', '19 - 36'].forEach((t, i) => {
      const r = rlRect(L, [-1, i * 2], [-2, i * 2 + 2]); box(r);
      const mx = r.x + r.w / 2, my = r.y + r.h / 2;
      if (i === 2 || i === 3) {
        const a = L.tall ? 15 : 30, b = L.tall ? 30 : 15;
        sv('polygon', { points: [[mx - a, my], [mx, my - b], [mx + a, my], [mx, my + b]].map(p => p.join(',')).join(' '), fill: i === 2 ? '#B3161E' : '#151517', stroke: line, 'stroke-width': 1 }, s);
      } else txt(mx, my, t, 17, L.tall ? -90 : 0);
    });
    // the racetrack
    const t = L.track;
    for (let i = 0; i < 37; i++) {
      const n = Rl.order[i];
      sv('polygon', { points: rlTrackCell(L, i, 0), fill: n === 0 ? 'rgba(14,122,62,.86)' : Rl.red(n) ? 'rgba(179,22,30,.86)' : 'rgba(20,20,22,.9)', stroke: 'rgba(236,224,190,.78)', 'stroke-width': 1 }, s);
      const p = trToScreen(L, Track.at(t, i * t.per / 37, 0));
      txt(p[0], p[1], n, 15, 0, '#FFFFFF');
    }
    const inner = [];
    for (let i = 0; i <= 200; i++) inner.push(trToScreen(L, Track.at(t, t.per * i / 200, -t.bt / 2)));
    sv('polyline', { points: inner.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '), fill: 'none', stroke: 'rgba(236,224,190,.78)', 'stroke-width': 1.4 }, s);
    const top = t.Lh / 2 - (t.rc - t.bt / 2), bot = t.Lh / 2 + (t.rc - t.bt / 2);
    for (const f of [0.337, 0.569, 0.835]) {
      const a = trToScreen(L, [f * t.Lw, top]), b = trToScreen(L, [f * t.Lw, bot]);
      sv('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: 'rgba(236,224,190,.78)', 'stroke-width': 1.2 }, s);
    }
    [['TIER', (t.bt + 0.337 * t.Lw) / 2 + 10, 18], ['ORPHELINS', (0.337 + 0.569) / 2 * t.Lw, 16], ['VOISINS', (0.569 + 0.835) / 2 * t.Lw, 18], ['ZERO', (0.835 * t.Lw + t.Lw - t.bt) / 2 - 6, 15]].forEach(([w, x, size]) => {
      const p = trToScreen(L, [x, t.Lh / 2]);
      txt(p[0], p[1], w, size, L.tall ? -90 : 0, 'rgba(236,224,190,.86)');
    });
    return s;
  }

  // the wheel: drawn once on canvases; the rotor turns, the ball rides the track and drops into its pocket
  class RouletteWheel {
    constructor(parent, R) {
      this.R = R;
      this.el = el('div', 'rwheel', parent);
      this.el.style.width = this.el.style.height = 2 * R + 'px';
      const bowl = el('img', null, this.el); bowl.src = this.draw(true);
      this.rotor = el('img', 'rotor', this.el); this.rotor.src = this.draw(false);
      for (const im of [bowl, this.rotor]) { im.style.width = im.style.height = 2 * R + 'px'; im.draggable = false; }
      this.ball = el('div', 'rball', this.el);
      this.ball.style.width = this.ball.style.height = R * 0.075 + 'px';
      this.ball.style.visibility = 'hidden';
      this.phi = -40; this.last = performance.now(); this.spinning = false; this.showBall = false; this.rest = 0; this.alive = true;
      const tick = t => { if (!this.alive) return; this.tick(t); requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }
    stop() { this.alive = false; }
    pocket(slot, phi) { return -90 + slot * 360 / 37 + phi; }
    rotorAt(t) { return this.phi0 + 9 * t + (46 - 9) * 4 * (1 - Math.exp(-t / 4)); }
    put(r, deg) { const a = deg * Math.PI / 180, s = this.R * 0.0375; this.ball.style.transform = 'translate(' + (this.R + Math.cos(a) * r - s) + 'px,' + (this.R + Math.sin(a) * r - s) + 'px)'; }
    restOn(n) { this.rest = Rl.slot(n); this.showBall = true; this.ball.style.visibility = 'visible'; this.put(0.5 * this.R, this.pocket(this.rest, this.phi)); }
    spin(n, done) {
      this.target = Rl.slot(n); this.done = done; this.showBall = true; this.ball.style.visibility = 'visible';
      this.t0 = performance.now() / 1000; this.phi0 = this.phi;
      this.beta0 = -90 + Rng.next(360);
      const end = this.pocket(this.target, this.rotorAt(5.4)), need = (((this.beta0 - end) % 360) + 360) % 360;
      this.S = 360 * 8 + need;
      this.spinning = true;
    }
    tick(now) {
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      const R = this.R, ease = s => { s = Math.max(0, Math.min(1, s)); return s * s * (3 - 2 * s); };
      if (!this.spinning) {
        this.phi += 9 * dt;
        this.rotor.style.transform = 'rotate(' + (this.phi % 360) + 'deg)';
        if (this.showBall) this.put(0.5 * R, this.pocket(this.rest, this.phi));
        return;
      }
      const t = now / 1000 - this.t0, T1 = 5.4, T2 = 7.0;
      this.phi = this.rotorAt(t);
      this.rotor.style.transform = 'rotate(' + (this.phi % 360) + 'deg)';
      if (t < T1) {
        const u = t / T1, g = 1 - Math.pow(1 - u, 2.3), beta = this.beta0 - this.S * g;
        let r;
        if (u < 0.55) r = 0.82 + 0.004 * Math.sin(t * 40);
        else if (u < 0.70) r = 0.82 - (0.82 - 0.745) * ease((u - 0.55) / 0.15);
        else if (u < 0.78) r = 0.745 + 0.045 * Math.sin(Math.PI * (u - 0.70) / 0.08);
        else { const s = (u - 0.78) / 0.22; r = 0.745 - (0.745 - 0.5) * ease(s) + 0.035 * Math.abs(Math.sin(3 * Math.PI * s)) * (1 - s); }
        this.put(r * R, beta);
      } else {
        const k = t - T1;
        this.put((0.5 + 0.018 * Math.exp(-k * 5) * Math.abs(Math.sin(k * 14))) * R, this.pocket(this.target, this.phi));
        if (t >= T2) { this.spinning = false; this.rest = this.target; const d = this.done; this.done = null; if (d) d(); }
      }
    }
    // the bowl (mahogany rim, ball track, apron and diamonds) or the rotor (numbers, pockets, frets, cone, turret)
    draw(bowl) {
      const k = 2, R = this.R * k, cv = document.createElement('canvas');
      cv.width = cv.height = 2 * R;
      const g = cv.getContext('2d'), c = R, step = 2 * Math.PI / 37;
      const metal = (x0, y0, x1, y1) => { const m = g.createLinearGradient(x0, y0, x1, y1); [[0, '#7A5C18'], [0.3, '#F3D57A'], [0.55, '#B38A2A'], [0.78, '#F7E4A2'], [1, '#8C6A1F']].forEach(([o, col]) => m.addColorStop(o, col)); return m; };
      const ring = (r0, r1, a0, a1) => { g.beginPath(); g.arc(c, c, r1, a0, a1); g.arc(c, c, r0, a1, a0, true); g.closePath(); };
      if (bowl) {
        const wood = g.createRadialGradient(c * 0.9, c * 0.8, 0, c, c, R);
        wood.addColorStop(0.8, '#7A3B18'); wood.addColorStop(0.93, '#4A2310'); wood.addColorStop(1, '#2A1208');
        g.fillStyle = wood; g.beginPath(); g.arc(c, c, R * 0.99, 0, Math.PI * 2); g.fill();
        g.strokeStyle = metal(0, 0, 0, 2 * R); g.lineWidth = R * 0.02; g.stroke();
        const track = g.createRadialGradient(c * 0.8, c * 0.7, 0, c, c, R * 0.87);
        track.addColorStop(0, '#2A1A10'); track.addColorStop(1, '#120A06');
        g.fillStyle = track; g.beginPath(); g.arc(c, c, R * 0.87, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(212,175,55,.63)'; g.lineWidth = R * 0.008; g.stroke();
        g.strokeStyle = 'rgba(255,240,220,.18)'; g.lineWidth = R * 0.03; g.beginPath(); g.arc(c, c, R * 0.83, Math.PI * 1.05, Math.PI * 1.7); g.stroke();
        const ap = g.createRadialGradient(c, c, R * 0.7 * 0.78, c, c, R * 0.78);
        ap.addColorStop(0, '#0A0705'); ap.addColorStop(1, '#2A1C12');
        g.fillStyle = ap; g.beginPath(); g.arc(c, c, R * 0.78, 0, Math.PI * 2); g.fill();
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4 + Math.PI / 8, len = i % 2 === 0 ? R * 0.05 : R * 0.03, wid = i % 2 === 0 ? R * 0.018 : R * 0.026;
          const mx = c + Math.cos(a) * R * 0.745, my = c + Math.sin(a) * R * 0.745, tx = -Math.sin(a), ty = Math.cos(a), nx = Math.cos(a), ny = Math.sin(a);
          g.fillStyle = metal(mx - len, my, mx + len, my);
          g.beginPath(); g.moveTo(mx + tx * len, my + ty * len); g.lineTo(mx + nx * wid, my + ny * wid); g.lineTo(mx - tx * len, my - ty * len); g.lineTo(mx - nx * wid, my - ny * wid); g.closePath(); g.fill();
        }
        return cv.toDataURL();
      }
      for (let i = 0; i < 37; i++) {
        const n = Rl.order[i], mid = -Math.PI / 2 + i * step, col = Rl.color(n);
        g.fillStyle = col; ring(R * 0.585, R * 0.70, mid - step / 2, mid + step / 2); g.fill();
        g.fillStyle = shadeHex(col === '#151517' ? '#16161A' : col, 0.6); ring(R * 0.43, R * 0.585, mid - step / 2, mid + step / 2); g.fill();
        g.save(); g.translate(c + Math.cos(mid) * R * 0.643, c + Math.sin(mid) * R * 0.643); g.rotate(mid + Math.PI / 2);
        g.fillStyle = '#FFFFFF'; g.font = 'bold ' + Math.round(R * 0.062) + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 0, 0);
        g.restore();
      }
      const deep = g.createRadialGradient(c, c, R * 0.43, c, c, R * 0.585);
      deep.addColorStop(0, 'rgba(0,0,0,0)'); deep.addColorStop(0.55, 'rgba(0,0,0,.47)'); deep.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = deep; ring(R * 0.43, R * 0.585, 0, Math.PI * 2); g.fill();
      g.strokeStyle = metal(0, 0, 2 * R, 0); g.lineWidth = R * 0.008;
      for (let i = 0; i < 37; i++) { const a = -Math.PI / 2 + (i + 0.5) * step; g.beginPath(); g.moveTo(c + Math.cos(a) * R * 0.43, c + Math.sin(a) * R * 0.43); g.lineTo(c + Math.cos(a) * R * 0.7, c + Math.sin(a) * R * 0.7); g.stroke(); }
      g.strokeStyle = metal(0, 0, 0, 2 * R);
      g.lineWidth = R * 0.012; g.beginPath(); g.arc(c, c, R * 0.585, 0, Math.PI * 2); g.stroke();
      g.lineWidth = R * 0.014; g.beginPath(); g.arc(c, c, R * 0.70, 0, Math.PI * 2); g.stroke();
      const cone = g.createRadialGradient(c * 0.84, c * 0.76, 0, c, c, R * 0.43);
      cone.addColorStop(0, '#9A5A2C'); cone.addColorStop(0.6, '#6A3517'); cone.addColorStop(1, '#3C1C0B');
      g.fillStyle = cone; g.beginPath(); g.arc(c, c, R * 0.43, 0, Math.PI * 2); g.fill();
      g.lineWidth = R * 0.016; g.stroke();
      g.strokeStyle = metal(c - R * 0.3, 0, c + R * 0.3, 0); g.lineWidth = R * 0.03; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * R * 0.26, c + Math.sin(a) * R * 0.26); g.stroke();
        g.fillStyle = metal(0, c - R * 0.3, 0, c + R * 0.3); g.beginPath(); g.arc(c + Math.cos(a) * R * 0.27, c + Math.sin(a) * R * 0.27, R * 0.035, 0, Math.PI * 2); g.fill();
      }
      g.beginPath(); g.arc(c, c, R * 0.07, 0, Math.PI * 2); g.fill();
      return cv.toDataURL();
    }
  }

  class RouletteScreen extends CasinoScreen {
    constructor() {
      super([1200, 760], [760, 1520]);
      const L = this.L = rlLayout(this.tall);
      this.bets = new Map(); this.undo = []; this.lastSpin = null; this.spinning = false;
      this.stage.appendChild(rouletteFelt(L));
      this.wheel = new RouletteWheel(this.stage, L.wheel.r);
      cplace(this.wheel.el, L.wheel.x, L.wheel.y);
      const board = el('div', 'rboard', this.stage); cplace(board, L.board.x, L.board.y);
      board.style.width = L.board.w + 'px'; board.style.height = L.board.h + 'px';
      this.board = board;
      this.hover = el('div', 'clayer', this.stage); this.chips = el('div', 'clayer', this.stage); this.marks = el('div', 'clayer', this.stage);
      this.tray = new ChipTray(this.stage, L.tray.size); cplace(this.tray.el, L.tray.x, L.tray.y);
      this.total = el('div', 'ctotal', this.stage); cplace(this.total, L.total.x, L.total.y);
      const words = el('div', 'cwords' + (L.tall ? ' mid' : ''), this.stage); cplace(words, L.words.x, L.words.y);
      this.rebetW = this.cword('rebet', words, () => this.rebet());
      this.undoW = this.cword('undo', words, () => this.undoLast());
      this.clearW = this.cword('clear', words, () => this.clear());
      this.spinW = this.cword('spin', words, () => this.spin());
      // a tap or click places a chip; a right-click (or holding a finger down) picks the chips up again
      let hold = 0, held = false;
      this.stage.addEventListener('pointerdown', e => { held = false; clearTimeout(hold); const p = this.pt(e); hold = setTimeout(() => { held = true; this.drop(p, true); }, 550); });
      this.stage.addEventListener('pointerup', () => clearTimeout(hold));
      this.stage.addEventListener('pointercancel', () => clearTimeout(hold));
      this.stage.addEventListener('click', e => { if (held) { held = false; return; } this.drop(this.pt(e), false); });
      this.stage.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(hold); this.drop(this.pt(e), true); });
      if (canHover) {
        this.stage.addEventListener('pointermove', e => this.showHover(this.pt(e)));
        this.stage.addEventListener('pointerleave', () => { this.hover.innerHTML = ''; });
      }
      const h = Store.data.Casino.RlHistory;
      if (h.length) this.wheel.restOn(h[0]);
      this.showBoard(); this.refresh();
    }
    closed() {
      this.wheel.stop();
      // chips still on the table go back in your wallet when you leave
      for (const b of this.bets.values()) Money.give(b.amount);
      this.bets.clear();
      super.closed();
    }
    onBack() { return this.spinning; }
    get sum() { let s = 0; for (const b of this.bets.values()) s += b.amount; return s; }
    // a layout spot, or the racetrack (a number = neighbours, a section = its call bet)
    target(p) {
      const L = this.L, tt = rlToTable(L, p[0], p[1]);
      const onTrack = L.tall ? p[0] > L.TX - 6 : p[1] < L.TY + L.track.Lh + 6;
      if (!onTrack) { const b = Rl.at(tt[0], tt[1]); return b ? [b] : []; }
      const lp = trFromScreen(L, p[0], p[1]), t = Track.hit(L.track, lp[0], lp[1]);
      if (typeof t === 'number') return Rl.neighbours(Rl.order[t]).map(n => Rl.inside(n));
      if (typeof t === 'string') return Rl.call(t).map(n => Rl.inside(n));
      return [];
    }
    drop(p, remove) {
      if (this.spinning) return;
      const picks = this.target(p);
      if (!picks.length) return;
      this.marks.innerHTML = '';
      const action = [];
      if (remove) {
        for (const b of picks) {
          const have = this.bets.get(b.key);
          if (!have) continue;
          const take = picks.length === 1 ? have.amount : Math.min(have.amount, this.tray.value);
          Money.give(take); have.amount -= take; action.push([b.key, -take]);
          if (have.amount <= 0) this.bets.delete(b.key);
        }
      } else {
        const v = this.tray.value;
        if (v * picks.length > Money.wallet) { this.flash(picks); return; }
        const after = new Map();
        for (const b of picks) { const now = after.has(b.key) ? after.get(b.key) : (this.bets.get(b.key) || { amount: 0 }).amount; after.set(b.key, now + v); }
        if ([...after.values()].some(x => x > Rl.max)) { this.flash(picks); return; }
        for (const b of picks) {
          Money.take(v);
          let have = this.bets.get(b.key);
          if (!have) { have = b; have.amount = 0; this.bets.set(b.key, have); }
          have.amount += v; action.push([b.key, v]);
        }
      }
      if (action.length) this.undo.push(action);
      this.refresh();
    }
    undoLast() {
      if (this.spinning || !this.undo.length) return;
      for (const [key, amt] of this.undo.pop()) {
        let b = this.bets.get(key);
        if (amt > 0) { if (!b) continue; const back = Math.min(amt, b.amount); b.amount -= back; Money.give(back); if (b.amount <= 0) this.bets.delete(key); }
        else { const put = Math.min(-amt, Money.wallet); if (put <= 0) continue; if (!b) { b = Rl.fromKey(key); this.bets.set(key, b); } Money.take(put); b.amount += put; }
      }
      this.refresh();
    }
    clear() {
      if (this.spinning) return;
      for (const b of this.bets.values()) Money.give(b.amount);
      this.bets.clear(); this.undo = []; this.marks.innerHTML = '';
      this.refresh();
    }
    // the last spin's bets again (topping up spots already there)
    rebet() {
      if (this.spinning || !this.lastSpin) return;
      let need = 0;
      for (const [k, v] of this.lastSpin) need += Math.max(0, v - ((this.bets.get(k) || { amount: 0 }).amount));
      if (!need || need > Money.wallet) return;
      const action = [];
      for (const [k, v] of this.lastSpin) {
        let b = this.bets.get(k);
        if (!b) { b = Rl.fromKey(k); this.bets.set(k, b); }
        const add = Math.max(0, v - b.amount);
        if (!add) continue;
        Money.take(add); b.amount += add; action.push([k, add]);
      }
      this.undo.push(action); this.marks.innerHTML = '';
      this.refresh();
    }
    // the table minimum: each outside bet at least $5, the inside bets together at least $5
    underMinimum() {
      const all = [...this.bets.values()], bad = all.filter(b => b.outside && b.amount < Rl.min), inside = all.filter(b => !b.outside);
      if (inside.length && inside.reduce((a, b) => a + b.amount, 0) < Rl.min) bad.push(...inside);
      return bad;
    }
    spin() {
      if (this.spinning || !this.bets.size) return;
      const bad = this.underMinimum();
      if (bad.length) { this.flash(bad); return; }
      this.spinning = true;
      this.marks.innerHTML = ''; this.hover.innerHTML = '';
      this.lastSpin = new Map([...this.bets].map(([k, b]) => [k, b.amount]));
      const n = Rng.next(37);   // decided fairly before the ball is launched
      this.refresh();
      this.wheel.spin(n, () => this.settle(n));
    }
    settle(n) {
      const L = this.L, staked = this.sum, winners = [];
      let won = 0, lost = 0;
      for (const [k, b] of [...this.bets]) {
        if (b.nums.includes(n)) { won += b.amount * b.pay; winners.push(b); }
        else { lost += b.amount; this.bets.delete(k); }
      }
      // winnings are paid to you; winning bets stay on the table
      Money.give(won);
      const s = Store.data.Casino;
      s.RlSpins++; s.RlWagered += staked; s.RlNet += won - lost; s.RlBest = Math.max(s.RlBest, won - lost);
      s.RlHistory.unshift(n); if (s.RlHistory.length > 500) s.RlHistory.length = 500;
      Store.save();
      this.undo = []; this.spinning = false;
      const r = rlNumberRect(L, n);
      const frame = el('div', 'rframe', this.marks); cplace(frame, r.x, r.y); frame.style.width = r.w + 'px'; frame.style.height = r.h + 'px';
      const ts = sv('svg', { class: 'rtrack', width: L.W, height: L.H }, this.marks);
      sv('polygon', { points: rlTrackCell(L, Rl.slot(n), 0), fill: 'none', stroke: GOLDHOT, 'stroke-width': 3 }, ts);
      const dolly = el('div', 'dolly', this.marks); cplace(dolly, r.x + r.w / 2 - 15, r.y + r.h / 2 - 15);
      for (const b of winners) {
        const at = rlToScreen(L, b.at[0], b.at[1]), pay = Chips.stack(b.amount * b.pay, L.chip);
        cplace(pay, at[0] - L.chip / 2 + L.chip * 0.9, at[1] - L.chip / 2);
        this.marks.appendChild(pay);
        this.after(2600, () => { pay.style.transition = 'opacity .4s'; pay.style.opacity = 0; });
      }
      this.showBoard(); this.refresh();
    }
    flash(list) {
      for (const b of list) {
        const at = rlToScreen(this.L, b.at[0], b.at[1]), c = this.L.chip;
        const ring = el('div', 'cflash', this.hover); cplace(ring, at[0] - c / 2 - 6, at[1] - c / 2 - 6);
        ring.style.width = ring.style.height = (c + 12) + 'px';
        this.after(700, () => ring.remove());
      }
    }
    // where the chip would go, and which numbers it covers
    showHover(p) {
      this.hover.innerHTML = '';
      if (this.spinning) return;
      const picks = this.target(p);
      if (!picks.length) return;
      const L = this.L, nums = new Set(picks.flatMap(b => b.nums));
      const s = sv('svg', { class: 'rtrack', width: L.W, height: L.H }, this.hover);
      for (const n of nums) {
        const r = rlNumberRect(L, n);
        sv('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: 'rgba(246,220,134,.25)' }, s);
        sv('polygon', { points: rlTrackCell(L, Rl.slot(n), 0), fill: 'rgba(246,220,134,.32)' }, s);
      }
      const seen = new Set();
      for (const b of picks) {
        if (seen.has(b.key)) continue;
        seen.add(b.key);
        const at = rlToScreen(L, b.at[0], b.at[1]), g = Chips.one(this.tray.value, L.chip);
        g.classList.add('ghost'); cplace(g, at[0] - L.chip / 2, at[1] - L.chip / 2);
        this.hover.appendChild(g);
      }
    }
    refresh() {
      const L = this.L;
      this.chips.innerHTML = '';
      const list = [...this.bets.values()].sort((a, b) => rlToScreen(L, a.at[0], a.at[1])[1] - rlToScreen(L, b.at[0], b.at[1])[1]);
      for (const b of list) {
        const at = rlToScreen(L, b.at[0], b.at[1]), st = Chips.stack(b.amount, L.chip);
        cplace(st, at[0] - L.chip / 2, at[1] - L.chip / 2);
        this.chips.appendChild(st);
      }
      const total = this.sum;
      this.total.textContent = total ? Money.fmt(total) : '';
      this.spinW.classList.toggle('off', this.spinning || !total);
      this.undoW.classList.toggle('off', this.spinning || !this.undo.length);
      this.clearW.classList.toggle('off', this.spinning || !total);
      this.rebetW.classList.toggle('off', this.spinning || !this.lastSpin);
      this.showWallet();
    }
    showBoard() {
      this.board.innerHTML = '';
      Store.data.Casino.RlHistory.slice(0, this.tall ? 12 : 10).forEach((n, i) => {
        const t = el('div', 'rb' + (n === 0 ? ' z' : Rl.red(n) ? ' r' : ' b') + (i === 0 ? ' first' : ''), this.board, n);
      });
    }
    key(k) {
      if (this.tray.key(k)) return true;
      if (k === 'Enter' || k === ' ') { this.spin(); return true; }
      if (k === 'z' || k === 'Backspace') { this.undoLast(); return true; }
      if (k === 'c') { this.clear(); return true; }
      if (k === 'r') { this.rebet(); return true; }
      return false;
    }
  }

  // ---------------------------------------------------------------- blackjack
  const Bj = {
    min: 500, max: 100000,
    rank: c => c % 13 + 1,
    value(c) { const r = c % 13 + 1; return r === 1 ? 11 : Math.min(10, r); },
    // Hi-Lo: 2-6 count +1, 7-9 count 0, tens and aces count -1
    hilo(c) { const v = this.value(c); return v <= 6 ? 1 : v >= 10 ? -1 : 0; },
    total(cards) { let t = 0, aces = 0; for (const c of cards) { const v = this.value(c); if (v === 11) aces++; t += v; } while (t > 21 && aces) { t -= 10; aces--; } return { t, soft: aces > 0 }; },
    half: c => Math.floor(c / 2 / 50) * 50
  };

  // six decks, shuffled fairly; one card burned; the cut card 1.2 to 1.8 decks from the back
  class Shoe {
    constructor() { this.stacked = []; this.shuffle(); }
    shuffle() {
      this.cards = Rng.shuffle([...Array(52 * 6).keys()]);
      this.cut = this.cards.length - Math.floor(52 * (1.2 + Rng.unit() * 0.6));
      this.pos = 1; this.running = 0; this.cutReached = false;
    }
    draw() {
      if (this.stacked.length) return this.stacked.shift();
      if (this.pos >= this.cards.length) this.shuffle();
      const c = this.cards[this.pos++];
      if (this.pos >= this.cut) this.cutReached = true;
      return c;
    }
    seen(c) { this.running += Bj.hilo(c); }
    get left() { return this.cards.length - this.pos; }
    get decksLeft() { return this.left / 52; }
    get trueCount() { return this.running / Math.max(0.5, this.decksLeft); }
  }

  // where everything sits at the blackjack table, wide or tall
  function bjLayout(tall) {
    if (!tall) return { W: 1200, H: 760, tall, cx: 600, dealerY: 78, handY: 560, cardTop: 380, shoe: [1046, 46], discard: [70, 46], rack: [724, 0], tray: [70, 664], words: [560, 688], mid: false, gap: [300, 250], badgeY: 474 };
    return { W: 600, H: 1160, tall, cx: 300, dealerY: 150, handY: 830, cardTop: 640, shoe: [462, 16], discard: [14, 16], rack: [146, 0], tray: [36, 950], words: [300, 1060], mid: true, gap: [230, 150], badgeY: 734 };
  }

  function blackjackFelt(L) {
    const s = sv('svg', { class: 'cfelt', width: L.W, height: L.H, viewBox: '0 0 ' + L.W + ' ' + L.H });
    const defs = sv('defs', {}, s);
    const fg = sv('radialGradient', { id: 'bjfelt', cx: '50%', cy: '35%', r: '80%' }, defs);
    sv('stop', { offset: '0', 'stop-color': '#1D6E47' }, fg); sv('stop', { offset: '1', 'stop-color': '#0A321F' }, fg);
    const mg = sv('linearGradient', { id: 'bjgold', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    [['0', '#7A5C18'], ['.3', '#F3D57A'], ['.55', '#B38A2A'], ['.78', '#F7E4A2'], ['1', '#8C6A1F']].forEach(([o, c]) => sv('stop', { offset: o, 'stop-color': c }, mg));
    const rail = L.tall ? 'M6,-10 L594,-10 L594,740 A294,200 0 0 1 6,740 Z' : 'M20,-10 L1180,-10 L1180,400 A580,330 0 0 1 20,400 Z';
    const felt = L.tall ? 'M30,-10 L570,-10 L570,740 A270,176 0 0 1 30,740 Z' : 'M48,-10 L1152,-10 L1152,400 A552,302 0 0 1 48,400 Z';
    const rg = sv('linearGradient', { id: 'bjrail', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    sv('stop', { offset: '0', 'stop-color': '#2B2420' }, rg); sv('stop', { offset: '1', 'stop-color': '#0D0B0A' }, rg);
    sv('path', { d: rail, fill: 'url(#bjrail)' }, s);
    sv('path', { d: felt, fill: 'url(#bjfelt)', stroke: 'url(#bjgold)', 'stroke-width': 2.5 }, s);
    const cp = sv('clipPath', { id: 'bjclip' }, defs); sv('path', { d: felt }, cp);
    // the printing on the felt, curving like the table's edge
    const cx = L.cx, cy = L.tall ? -600 : -420;
    const arc = (id, r) => sv('path', { id, d: 'M' + (cx - r) + ',' + cy + ' A' + r + ',' + r + ' 0 0 0 ' + (cx + r) + ',' + cy, fill: 'none' }, defs);
    const curved = (id, r, text, size, fill, spacing) => {
      arc(id, r);
      const t = sv('text', { 'font-family': SERIF, 'font-size': size, fill, 'letter-spacing': spacing }, s);
      const tp = sv('textPath', { href: '#' + id, startOffset: '50%', 'text-anchor': 'middle' }, t);
      tp.textContent = text;
    };
    const R = L.tall ? [968, 938, 1037, 1028, 1060] : [682, 652, 753, 744, 776];
    curved('bjt1', R[0], 'BLACKJACK PAYS 3 TO 2', 28, 'rgba(214,182,92,.88)', L.tall ? 2.5 : 3.5);
    curved('bjt2', R[1], 'Dealer must stand on all 17s', 16, 'rgba(236,224,190,.67)', 1.4);
    const band = sv('g', { 'clip-path': 'url(#bjclip)' }, s);
    for (const r of [R[3], R[4]]) sv('circle', { cx, cy, r, fill: 'none', stroke: 'rgba(214,182,92,.88)', 'stroke-width': 1.6 }, band);
    curved('bjt3', R[2], 'INSURANCE PAYS 2 TO 1', 17, 'rgba(214,182,92,.88)', 3);
    // the dealer's chip rack
    const [rx, ry] = L.rack;
    sv('rect', { x: rx, y: ry, width: 300, height: 44, rx: 6, fill: '#15131A', stroke: 'url(#bjgold)', 'stroke-width': 1.5 }, s);
    [100000, 50000, 10000, 2500, 500, 250, 100].forEach((v, i) => {
      for (let k = 0; k < 2; k++) sv('image', { href: Chips.url(v), x: rx + 8 + (i * 2 + k) * 20.5, y: 6, width: 30, height: 30 * (1 + Chips.band) }, s);
    });
    return s;
  }

  // a card on the table: picture, face down or up, flips, slides
  class CardView {
    constructor(parent, card, at) {
      this.card = card; this.up = false; this.side = false;
      this.el = el('div', 'bjcard', parent);
      this.img = el('img', null, this.el); this.img.src = cardBack(); this.img.draggable = false;
      cplace(this.el, at[0], at[1]);
      this.flip = 1;
    }
    paint() { this.el.style.transform = 'scaleX(' + this.flip + ')' + (this.side ? ' rotate(90deg)' : ''); }
    moveTo(x, y) { requestAnimationFrame(() => cplace(this.el, x, y)); }
    show(up) {
      if (up === this.up) return;
      this.up = up;
      this.flip = 0; this.paint();
      setTimeout(() => { this.img.src = this.up ? CardArt.get(this.card % 52) : cardBack(); this.flip = 1; this.paint(); }, 110);
    }
    sideways() { this.side = true; this.paint(); }
  }

  class BlackjackScreen extends CasinoScreen {
    constructor() {
      super([1200, 760], [600, 1160]);
      const L = this.L = bjLayout(this.tall);
      this.shoe = new Shoe();
      this.hands = []; this.views = []; this.dealer = []; this.dviews = [];
      this.st = 'bet'; this.active = 0; this.bet = 0; this.lastBet = 0; this.insurance = 0; this.dealerBJ = false; this.discarded = 0;
      this.stage.appendChild(blackjackFelt(L));
      // the shoe (dealer's left) and the discard tray (dealer's right), filled to how many cards they hold
      const shoe = el('div', 'bjshoe', this.stage); cplace(shoe, L.shoe[0], L.shoe[1]);
      this.shoeCards = el('div', 'bjpile', this.stage);
      const tray = el('div', 'bjtray', this.stage); cplace(tray, L.discard[0], L.discard[1]);
      this.discardPile = el('div', 'bjpile', this.stage);
      this.shuffleNote = el('div', 'bjnote', this.stage); cplace(this.shuffleNote, L.shoe[0] + 6, L.shoe[1] + 126);
      this.spots = el('div', 'clayer', this.stage); this.chipsL = el('div', 'clayer', this.stage); this.info = el('div', 'clayer', this.stage);
      this.cards = el('div', 'clayer', this.stage);
      this.tray = new ChipTray(this.stage, this.tall ? 64 : 54); cplace(this.tray.el, L.tray[0], L.tray[1]);
      this.words = el('div', 'cwords' + (L.mid ? ' mid' : ''), this.stage); cplace(this.words, L.words[0], L.words[1]);
      this.stage.addEventListener('click', e => this.click(this.pt(e), false));
      this.stage.addEventListener('contextmenu', e => { e.preventDefault(); this.click(this.pt(e), true); });
      this.showShoe(); this.showBetting();
    }
    closed() { Money.give(this.bet); this.bet = 0; super.closed(); }
    onBack() {
      if (this.countBox) { this.hideCount(); return true; }
      return this.st !== 'bet' && this.st !== 'done';   // no walking away in the middle of a hand
    }
    showShoe() {
      const L = this.L, full = 88;
      const h1 = Math.max(2, full * this.shoe.left / 312);
      cplace(this.shoeCards, L.shoe[0] + 16, L.shoe[1] + 12 + full - h1); this.shoeCards.style.height = h1 + 'px';
      const h2 = full * this.discarded / 312;
      cplace(this.discardPile, L.discard[0] + 7, L.discard[1] + 100 - h2); this.discardPile.style.height = h2 + 'px';
    }
    // ---- betting
    get centre() { return [this.L.cx, this.L.handY]; }
    near(p) { return Math.hypot(p[0] - this.L.cx, p[1] - this.L.handY) < 75; }
    click(p, right) {
      if (this.st === 'done') { this.collect(); if (!right && this.near(p)) this.addChip(); return; }
      if (this.st !== 'bet' || !this.near(p)) return;
      if (right) { Money.give(this.bet); this.bet = 0; this.showBetting(); }
      else this.addChip();
    }
    addChip() {
      const v = this.tray.value;
      if (v > Money.wallet || this.bet + v > Bj.max) { this.flashCircle(); return; }
      Money.take(v); this.bet += v; this.showBetting();
    }
    placeBet(a) { if (a > Money.wallet) return; Money.take(a); this.bet += a; this.showBetting(); }
    stackAt(amount, c) { const size = this.tall ? 52 : 44, s = Chips.stack(amount, size); cplace(s, c[0] - size / 2, c[1] - size / 2); this.chipsL.appendChild(s); }
    drawSpots() {
      this.spots.innerHTML = '';
      const k = Math.max(1, this.hands.length);
      for (let i = 0; i < k; i++) {
        const c = this.hands.length ? this.handCentre(i) : this.centre;
        for (const [d, cls] of [[96, 'in'], [108, 'out']]) { const e = el('div', 'bjspot ' + cls, this.spots); cplace(e, c[0] - d / 2, c[1] - d / 2); }
      }
    }
    showBetting() {
      this.st = 'bet';
      this.chipsL.innerHTML = ''; this.info.innerHTML = '';
      this.drawSpots();
      if (this.bet) this.stackAt(this.bet, this.centre);
      this.words.innerHTML = '';
      const deal = this.cword('deal', this.words, () => this.deal());
      deal.classList.toggle('off', !(this.bet >= Bj.min || (!this.bet && this.lastBet >= Bj.min && this.lastBet <= Money.wallet)));
      if (this.bet) this.cword('clear', this.words, () => { Money.give(this.bet); this.bet = 0; this.showBetting(); });
      else if (this.lastBet && this.lastBet <= Money.wallet) this.cword('rebet', this.words, () => this.placeBet(this.lastBet));
      this.cword('count', this.words, () => this.askCount());
      this.tray.el.style.visibility = '';
      this.showWallet();
    }
    flashCircle() {
      const c = this.centre, r = el('div', 'cflash', this.info);
      cplace(r, c[0] - 54, c[1] - 54); r.style.width = r.style.height = '108px';
      this.after(700, () => r.remove());
    }
    // ---- dealing
    deal() {
      if (this.st !== 'bet') return;
      this.hideCount();
      if (!this.bet && this.lastBet >= Bj.min && this.lastBet <= Money.wallet) { Money.take(this.lastBet); this.bet = this.lastBet; }
      if (this.bet < Bj.min) { this.flashCircle(); return; }
      this.lastBet = this.bet;
      if (this.shoe.cutReached) {
        // the cut card came out last round: a fresh shoe
        this.shoe.shuffle(); this.discarded = 0;
        this.shuffleNote.textContent = 'shuffle';
        this.after(1400, () => { this.shuffleNote.textContent = ''; });
        this.showShoe();
      }
      this.hands = [{ cards: [], bet: this.bet }]; this.views = [[]]; this.dealer = []; this.dviews = [];
      this.bet = 0; this.insurance = 0; this.dealerBJ = false; this.active = 0;
      this.st = 'busy'; this.words.innerHTML = ''; this.tray.el.style.visibility = 'hidden';
      this.arrange();
      this.after(0, () => this.toHand(0));
      this.after(380, () => this.toDealer(true));
      this.after(760, () => this.toHand(0));
      this.after(1140, () => this.toDealer(false));
      this.after(1600, () => this.afterDeal());
    }
    newCard(c) { const L = this.L; return new CardView(this.cards, c, [L.shoe[0] + 10, L.shoe[1] + 20]); }
    toHand(i) {
      const c = this.shoe.draw();
      this.hands[i].cards.push(c); this.shoe.seen(c);
      const v = this.newCard(c); this.views[i].push(v);
      this.arrange(); v.show(true); this.showShoe();
    }
    toDealer(up) {
      const c = this.shoe.draw();
      this.dealer.push(c); if (up) this.shoe.seen(c);
      const v = this.newCard(c); this.dviews.push(v);
      this.arrange(); if (up) v.show(true); this.showShoe();
    }
    revealHole() {
      if (this.dviews.length < 2 || this.dviews[1].up) return;
      this.dviews[1].show(true); this.shoe.seen(this.dealer[1]); this.showTotals();
    }
    handCentre(i) { const k = this.hands.length, gap = k <= 2 ? this.L.gap[0] : this.L.gap[1]; return [this.L.cx + (i - (k - 1) / 2) * gap, this.L.handY]; }
    arrange() {
      const L = this.L, n = this.dviews.length, x0 = L.cx - (92 + Math.max(0, n - 1) * 40) / 2;
      this.dviews.forEach((v, j) => v.moveTo(x0 + j * 40, L.dealerY));
      this.hands.forEach((h, i) => { const c = this.handCentre(i); this.views[i].forEach((v, j) => v.moveTo(c[0] - 46 + j * 24, L.cardTop - j * 26)); });
      this.drawSpots();
      this.chipsL.innerHTML = '';
      this.hands.forEach((h, i) => {
        const c = this.handCentre(i);
        if (h.doubled) { this.stackAt(h.bet / 2, [c[0] - 26, c[1]]); this.stackAt(h.bet / 2, [c[0] + 26, c[1]]); }
        else this.stackAt(h.bet, c);
      });
      if (this.insurance) this.stackAt(this.insurance, [L.cx + 110, L.tall ? 452 : 345]);
      this.showTotals();
    }
    isBJ(h) { return h.cards.length === 2 && Bj.total(h.cards).t === 21 && !h.fromSplit; }
    showTotals() {
      const L = this.L;
      this.info.innerHTML = '';
      this.hands.forEach((h, i) => {
        if (!this.views[i].length) return;
        const c = this.handCentre(i);
        if (i === this.active && this.st === 'play') { const r = el('div', 'bjactive', this.info); cplace(r, c[0] - 48, c[1] - 48); }
        // (no totals on the table, like a real casino: you add up your own cards)
        if (h.result) {
          const r = el('div', 'bjresult ' + (h.result === 'win' || h.result === 'blackjack' ? 'w' : h.result === 'push' ? 'p' : 'l'), this.info, h.result);
          cplace(r, c[0] - 100, c[1] + 50);
        }
      });
    }
    // ---- insurance, the peek, playing
    afterDeal() {
      this.showTotals();
      if (Bj.value(this.dealer[0]) === 11) {
        // an ace showing: insurance (on a blackjack it's even money)
        this.st = 'insurance'; this.words.innerHTML = '';
        this.cword('insure', this.words, () => this.insure(true)).classList.toggle('off', Bj.half(this.hands[0].bet) > Money.wallet);
        this.cword('no', this.words, () => this.insure(false));
        return;
      }
      this.peek();
    }
    insure(take) {
      if (this.st !== 'insurance') return;
      const half = Bj.half(this.hands[0].bet);
      if (take && Money.take(half)) this.insurance = half;
      this.st = 'busy'; this.words.innerHTML = ''; this.arrange();
      this.after(500, () => this.peek());
    }
    // with an ace or a ten showing, the dealer checks the hole card for blackjack
    peek() {
      const up = Bj.value(this.dealer[0]);
      this.dealerBJ = (up === 11 || up === 10) && Bj.total(this.dealer).t === 21;
      if (this.dealerBJ) { this.revealHole(); this.after(700, () => this.finish()); return; }
      if (this.insurance) { const s = Store.data.Casino; s.BjWagered += this.insurance; s.BjNet -= this.insurance; this.insurance = 0; this.arrange(); }
      if (this.isBJ(this.hands[0])) { this.revealHole(); this.after(700, () => this.finish()); return; }
      this.st = 'play'; this.startHand(0);
    }
    startHand(i) {
      this.active = i;
      const h = this.hands[i];
      if (h.cards.length === 1) {
        this.st = 'busy'; this.words.innerHTML = '';
        this.after(200, () => { this.toHand(i); this.after(380, () => { this.st = 'play'; if (h.splitAces || Bj.total(h.cards).t === 21) this.nextHand(); else this.showActions(); }); });
        return;
      }
      if (Bj.total(h.cards).t === 21) { this.nextHand(); return; }
      this.showActions();
    }
    get canDouble() { const h = this.hands[this.active]; return h.cards.length === 2 && !h.splitAces && h.bet <= Money.wallet; }
    get canSplit() { const h = this.hands[this.active]; return h.cards.length === 2 && Bj.value(h.cards[0]) === Bj.value(h.cards[1]) && this.hands.length < 4 && h.bet <= Money.wallet && !h.splitAces; }
    get canSurrender() { return this.hands.length === 1 && this.hands[0].cards.length === 2 && !this.hands[0].fromSplit; }
    showActions() {
      this.st = 'play'; this.words.innerHTML = '';
      this.cword('hit', this.words, () => this.act('h'));
      this.cword('stand', this.words, () => this.act('s'));
      if (this.canDouble) this.cword('double', this.words, () => this.act('d'));
      if (this.canSplit) this.cword('split', this.words, () => this.act('p'));
      if (this.canSurrender) this.cword('surrender', this.words, () => this.act('r'));
      this.showTotals();
    }
    act(a) {
      if (this.st !== 'play') return;
      const h = this.hands[this.active];
      if (a === 'h') {
        this.st = 'busy'; this.words.innerHTML = '';
        this.toHand(this.active);
        this.after(380, () => { const t = Bj.total(h.cards).t; if (t >= 21) this.nextHand(); else this.showActions(); });
      } else if (a === 's') this.nextHand();
      else if (a === 'd') {
        if (!this.canDouble) return;
        Money.take(h.bet); h.bet *= 2; h.doubled = true;
        this.st = 'busy'; this.words.innerHTML = '';
        this.toHand(this.active);
        const vs = this.views[this.active]; vs[vs.length - 1].sideways();
        this.after(450, () => this.nextHand());
      } else if (a === 'p') {
        if (!this.canSplit) return;
        Money.take(h.bet);
        const aces = Bj.value(h.cards[0]) === 11;
        const n = { cards: [h.cards[1]], bet: h.bet, fromSplit: true, splitAces: aces };
        h.fromSplit = true; h.splitAces = aces; h.cards.splice(1, 1);
        this.hands.splice(this.active + 1, 0, n);
        this.views.splice(this.active + 1, 0, [this.views[this.active].splice(1, 1)[0]]);
        this.arrange();
        this.startHand(this.active);
      } else if (a === 'r') {
        if (!this.canSurrender) return;
        h.surrendered = true;
        this.st = 'busy'; this.words.innerHTML = '';
        this.revealHole();
        this.after(500, () => this.finish());
      }
    }
    nextHand() {
      if (this.active + 1 < this.hands.length) { this.startHand(this.active + 1); this.showTotals(); return; }
      this.st = 'busy'; this.words.innerHTML = ''; this.showTotals();
      this.after(350, () => this.dealerTurn());
    }
    // the dealer turns the hole card and draws to 17 (standing on soft 17), unless every hand is already lost
    dealerTurn() {
      this.revealHole();
      const live = this.hands.some(h => Bj.total(h.cards).t <= 21 && !h.surrendered);
      if (!live) { this.after(600, () => this.finish()); return; }
      this.after(600, () => this.dealerStep());
    }
    dealerStep() {
      if (Bj.total(this.dealer).t < 17) { this.toDealer(true); this.after(520, () => this.dealerStep()); return; }
      this.after(300, () => this.finish());
    }
    // ---- paying
    finish() {
      this.revealHole();
      const d = Bj.total(this.dealer).t, dBust = d > 21, s = Store.data.Casino;
      let roundNet = 0;
      if (this.insurance) {
        // insurance pays 2 to 1 (only reached here when the dealer has blackjack)
        Money.give(this.insurance * 3); s.BjWagered += this.insurance; s.BjNet += this.insurance * 2; roundNet += this.insurance * 2;
        this.insurance = 0;
      }
      this.hands.forEach((h, i) => {
        const t = Bj.total(h.cards).t, bj = this.isBJ(h);
        let back;
        if (h.surrendered) { back = h.bet - Bj.half(h.bet); h.result = 'surrender'; }
        else if (t > 21) { back = 0; h.result = 'bust'; }
        else if (bj && !this.dealerBJ) { back = h.bet + h.bet * 3 / 2; h.result = 'blackjack'; s.BjBlackjacks++; }
        else if (this.dealerBJ) { back = bj ? h.bet : 0; h.result = bj ? 'push' : 'lose'; if (bj) s.BjBlackjacks++; }
        else if (dBust || t > d) { back = h.bet * 2; h.result = 'win'; }
        else if (t === d) { back = h.bet; h.result = 'push'; }
        else { back = 0; h.result = 'lose'; }
        Money.give(back);
        const net = back - h.bet;
        s.BjHands++; s.BjWagered += h.bet; s.BjNet += net; roundNet += net;
        if (net > 0) s.BjWon++; else if (net === 0) s.BjPushed++; else s.BjLost++;
        const c = this.handCentre(i);
        if (back > h.bet) this.stackAt(back - h.bet, [c[0] + 58, c[1]]);
      });
      s.BjBest = Math.max(s.BjBest, roundNet);
      Store.save();
      this.st = 'done'; this.showTotals(); this.showWallet();
      this.words.innerHTML = '';
      this.cword('next', this.words, () => this.collect());
      this.after(2600, () => { if (this.st === 'done') this.collect(); });
    }
    // the dealer clears the cards into the discard tray
    collect() {
      if (this.st !== 'done') return;
      this.stopTimers();
      const L = this.L, all = this.dviews.concat(...this.views);
      for (const v of all) { v.moveTo(L.discard[0] + 9, L.discard[1] + 4); v.show(false); this.discarded++; }
      setTimeout(() => { for (const v of all) v.el.remove(); this.showShoe(); }, 320);
      this.hands = []; this.views = []; this.dealer = []; this.dviews = [];
      this.showBetting();
    }
    // ---- card counting practice
    askCount() {
      if (this.st !== 'bet' || this.countBox) return;
      this.words.innerHTML = '';
      el('div', 'cword lab', this.words, 'count');
      const box = this.countBox = el('input', 'bjcount', this.words);
      for (const [k, v] of [['autocomplete', 'off'], ['autocorrect', 'off'], ['spellcheck', 'false'], ['enterkeyhint', 'done']]) box.setAttribute(k, v);
      box.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); this.checkCount(box.value); }
        else if (e.key === 'Escape') { e.preventDefault(); this.hideCount(); }
      });
      box.addEventListener('click', e => e.stopPropagation());
      box.focus();
    }
    checkCount(typed) {
      const you = parseInt(String(typed).replace('+', '').trim(), 10), ok = !isNaN(you);
      if (this.countBox) this.countBox.blur();
      this.countBox = null;
      this.words.innerHTML = '';
      const sgn = n => (n > 0 ? '+' : '') + n;
      const mine = el('div', 'cword val', this.words, ok ? sgn(you) : '?'); mine.style.color = ok && you === this.shoe.running ? WIN : LOSE;
      for (const [a, b] of [['running', sgn(this.shoe.running)], ['true', (this.shoe.trueCount >= 0 ? '+' : '') + this.shoe.trueCount.toFixed(1)], ['decks', this.shoe.decksLeft.toFixed(1)]]) {
        el('div', 'cword lab', this.words, a); el('div', 'cword val', this.words, b);
      }
      this.after(4500, () => { if (this.st === 'bet' && !this.countBox) this.showBetting(); });
    }
    hideCount() { if (!this.countBox) return; this.countBox = null; this.showBetting(); }
    key(k) {
      if (this.st === 'bet' && this.tray.key(k)) return true;
      if (this.st === 'bet') {
        if (k === 'Enter' || k === ' ') this.deal();
        else if (k === 'ArrowUp' || k === 'b') this.addChip();
        else if (k === 'c') { Money.give(this.bet); this.bet = 0; this.showBetting(); }
        else if (k === 'k') this.askCount();
        else return false;
        return true;
      }
      if (this.st === 'insurance') {
        if (k === 'i' || k === 'y') this.insure(true);
        else if (k === 'n' || k === 'Enter' || k === ' ') this.insure(false);
        else return false;
        return true;
      }
      if (this.st === 'play') {
        const m = { h: 'h', s: 's', ' ': 's', d: 'd', p: 'p', r: 'r' }[k];
        if (!m) return false;
        this.act(m); return true;
      }
      if (this.st === 'done' && (k === 'Enter' || k === ' ')) { this.collect(); return true; }
      return false;
    }
  }

  // ================================================================ data, keys, keypad, start
  const Data = { pi: '', help: '' };

  function buildKeypad() {
    const kp = Shell.keypad;
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Backspace', '0', 'Enter']) {
      const b = el('button', k.length > 1 ? 'fn' : null, kp, k === 'Backspace' ? '⌫' : k === 'Enter' ? '↵' : k);
      b.addEventListener('click', e => { e.preventDefault(); const s = Shell.current; if (s) s.key(k); });
    }
  }

  // letting go of a key (the maze keeps walking while an arrow is held)
  document.addEventListener('keyup', e => { const s = Shell.current; if (s && s.keyUp) s.keyUp(e.key); });

  document.addEventListener('keydown', e => {
    const a = document.activeElement;
    if (a && a.tagName === 'INPUT') { if (e.key === 'Escape') a.blur(); return; }
    if (e.key === 'F1') { Shell.toggleHelp(); e.preventDefault(); return; }
    const s = Shell.current;
    if (!s) return;
    if (s.key(e.key)) { e.preventDefault(); return; }
    if (e.key === 'Escape') { Shell.backOne(); e.preventDefault(); }
  });

  Shell.back.addEventListener('click', () => Shell.backOne());
  Shell.help.addEventListener('click', () => Shell.toggleHelp());
  Shell.cog.addEventListener('click', () => Shell.toggleSettings());
  Shell.who.addEventListener('click', () => Shell.switchProfile());
  Shell.timer.addEventListener('click', () => { const s = Shell.current; if (s && s.timerClick) s.timerClick(); });
  window.addEventListener('resize', () => Shell.refreshKeypad());

  async function boot() {
    Store.load();
    buildKeypad();
    themeVars(document.body, 'plain');
    setPage(THEMES.plain.bg, true);
    // more than one person: log in first; just one: straight in
    if (Store.list.profiles.length > 1) Shell.go(new Profiles());
    else { Store.use(Store.list.profiles[0].name); Shell.go(new Home()); }
    try {
      const [pi, help, words, science] = await Promise.all(['pi.txt', 'help.txt', 'words.txt', 'science.txt'].map(f => fetch(f).then(r => r.ok ? r.text() : '')));
      ScienceGen.load(science);
      let d = pi.replace(/\D/g, '');
      if (d.startsWith('31415')) d = d.slice(1);
      Data.pi = d; Data.help = help;
      Words.list = [...new Set(words.split(/\r?\n/).map(w => w.trim().toLowerCase()).filter(w => w && !w.startsWith('#')))];
    } catch (e) { Data.help = '# Memory\nCould not load files: ' + e.message; }
    try {
      const buf = await fetch('geo.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
      Geo.parse(buf);
    } catch (e) { Geo.error = String(e.message || e); }
    if (Shell.current instanceof GeoScreen) Shell.current.rebuild();
  }
  boot();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
