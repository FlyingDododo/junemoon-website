// Since · 三个镜头模板：NUMBER、QUOTE、BEFORE / AFTER。
// 首页 SHOT 01、03、04 都调 playShot()；B2 线出片也用同样的长相，改这里两边一起变。
//
// 银幕按 1920 宽排版，再整体缩放到实际大小。
//   <div class="stage">            16:9，画布 1920×1080
//   <div class="stage" data-fill>  跟着容器的形状走，画布 1920×(1920×高/宽)，SHOT 01 用
// 全部是 DOM + CSS，不用视频、图片，不发任何请求。

(function () {
  'use strict';

  const DW = 1920;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.2,.7,.2,1)';
  const HOLD = { number: 1500, quote: 1500, ba: 1600 };

  // ---------- 画布 ----------

  function canvasOf(stage) {
    let cv = stage.querySelector(':scope > .cv');
    if (cv) return cv;
    stage.querySelectorAll(':scope > .stage-fallback').forEach((n) => n.remove());
    cv = document.createElement('div');
    cv.className = 'cv';
    cv.setAttribute('aria-hidden', 'true');
    stage.appendChild(cv);
    sizeCanvas(stage);
    if ('ResizeObserver' in window) {
      let w0 = 0, h0 = 0;
      new ResizeObserver(() => {
        const r = stage.getBoundingClientRect();
        if (Math.abs(r.width - w0) < 1 && Math.abs(r.height - h0) < 1) return;
        w0 = r.width; h0 = r.height;
        const changed = sizeCanvas(stage);
        // 形状变了要重新排字；没在放就直接停在终态
        if (changed && stage._last && !stage._playing) render(stage, stage._last.type, stage._last.data, stage._last.opts, true);
      }).observe(stage);
    }
    return cv;
  }

  function sizeCanvas(stage) {
    const cv = stage.querySelector(':scope > .cv');
    const r = stage.getBoundingClientRect();
    const w = r.width || 1;
    const dh = stage.hasAttribute('data-fill') ? Math.round(DW * (r.height || w * 9 / 16) / w) : 1080;
    const changed = +cv.dataset.h !== dh;
    cv.dataset.h = dh;
    cv.style.width = DW + 'px';
    cv.style.height = dh + 'px';
    cv.style.transform = `scale(${w / DW})`;
    stage._scale = w / DW;
    return changed;
  }

  // ---------- 小工具 ----------

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  function clock() {
    const ids = []; let dead = false;
    return {
      at(ms, fn) { ids.push(setTimeout(() => { if (!dead) fn(); }, ms)); },
      stop() { dead = true; ids.forEach(clearTimeout); },
      get dead() { return dead; },
    };
  }

  // 按行出现：硬出现，上移 12px（屏幕像素），280ms
  function lineIn(el, scale, delay) {
    el.style.opacity = 0;
    return el.animate(
      [{ opacity: 1, transform: `translateY(${12 / scale}px)` }, { opacity: 1, transform: 'none' }],
      { duration: 280, delay, easing: EASE, fill: 'both' });
  }
  function draw(line, delay, dur = 300) {
    return line.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: dur, delay, easing: EASE, fill: 'both' });
  }

  // 二分找最大字号，ok(size) 为真就行
  function fit(el, lo, hi, ok) {
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) / 2;
      el.style.fontSize = mid + 'px';
      if (ok()) lo = mid; else hi = mid;
    }
    el.style.fontSize = lo + 'px';
    return lo;
  }

  function geom(stage, opts) {
    const cv = canvasOf(stage);
    const W = DW, H = +cv.dataset.h;
    const m = Math.round((opts.inset != null ? opts.inset : 0.045) * Math.min(W, H) * (H > W ? 1 : 1.6));
    const scale = stage._scale || 1;
    // 银幕里的等宽小字，缩到屏幕上也不小于 9px
    cv.style.setProperty('--tag', Math.max(34, 9 / scale) + 'px');
    return { cv, W, H, m, portrait: H > W * 0.8, scale };
  }

  // 画面：data.img 是 assets/img/ 下的文件名（已过材质处理的 catfish 截图）。
  // 放在 box 里（画布坐标），右上角标出处。没有 data.img 就是纯文字镜头。
  const CREDIT = 'Footage · Our series No.004';
  function footage(root, g, name, box, credit = true) {
    const el = h('div', 'cv-img');
    Object.assign(el.style, {
      left: box.l + 'px', top: box.t + 'px', width: box.w + 'px', height: box.h + 'px',
      backgroundImage: `url(assets/img/${name}.png)`,
    });
    if (box.pos) el.style.backgroundPosition = box.pos;
    root.prepend(el);
    if (credit) root.append(h('div', 'cv-tag cv-credit', `<span class="chip">${CREDIT}</span>`));
    return el;
  }

  // ---------- NUMBER ----------
  // 0.0 标签 → 0.3 Before → 1.2 里程表一位一位滚到 After，旧数字缩到左上、删除线、变灰 → 2.2 划线 → 停 1.5s

  function splitNum(s) { return Array.from(String(s).trim()); }

  function number(stage, d, opts, still, tl) {
    const g = geom(stage, opts);
    const before = splitNum(d.before || '');
    const after = splitNum(d.after || '');
    const unit = (d.unit || '').trim();
    const n = Math.max(before.length, after.length, 1);
    const padL = (a) => Array(n - a.length).fill('').concat(a);
    const B = padL(before), A = padL(after);

    const root = h('div', 't-number');
    root.style.setProperty('--m', g.m + 'px');
    const label = h('div', 'cv-tag n-label', esc(d.label || ''));
    const old = h('div', 'n-old', `<s>${esc(before.join(''))}${unit ? ' ' + esc(unit) : ''}</s>`);
    const big = h('div', 'n-big');
    const digits = h('span', 'n-digits');
    const cols = A.map((a, i) => {
      const col = h('span', 'n-col');
      const strip = h('span', 'n-strip');
      col.appendChild(strip);
      digits.appendChild(col);
      return { col, strip, b: B[i], a };
    });
    const unitEl = h('span', 'n-unit', esc(unit));
    const rule = h('i', 'rule-sig n-rule');
    big.append(digits, unitEl);
    digits.appendChild(rule);
    const src = h('div', 'cv-tag cv-grey n-src', 'From the published case study');
    root.append(label, old, big, src);
    if (d.img) {
      root.classList.add('with-img');
      label.innerHTML = `<span class="chip">${label.innerHTML}</span>`;
      footage(root, g, d.img, { l: 0, t: 0, w: g.W, h: Math.round(g.H * (g.portrait ? 0.42 : 0.52)), pos: '60% 50%' }, opts.credit !== false);
    }
    g.cv.replaceChildren(root);
    // 出处那行在窄银幕里会折行，大数字跟着它往上让
    big.style.bottom = `calc(${g.m + src.offsetHeight + 14}px + 0.16em)`;

    // 字号：数字和单位撑满宽度，高不超过画布 52%
    const longest = A.length >= B.length ? A : B;
    cols.forEach((c, i) => { c.strip.textContent = longest[i] || '0'; });
    fit(big, 40, 900, () => big.scrollWidth <= g.W - 2 * g.m && big.offsetHeight <= g.H * (d.img ? (g.portrait ? 0.3 : 0.38) : (g.portrait ? 0.42 : 0.56)));

    // 每一位做成一条竖着的数字带
    const isD = (c) => /^[0-9]$/.test(c);
    const down = +after.join('').replace(/[^0-9.]/g, '') < +before.join('').replace(/[^0-9.]/g, '');
    cols.forEach((c) => {
      let seq;
      if (isD(c.b) && isD(c.a)) {
        seq = [+c.b]; let x = +c.b;
        while (x !== +c.a) { x = (x + (down ? 9 : 1)) % 10; seq.push(x); }
      } else seq = c.b === c.a ? [c.a] : [c.b, c.a];
      c.seq = seq.map(String);
      c.strip.innerHTML = c.seq.map((v) => `<b>${v === '' ? '&nbsp;' : esc(v)}</b>`).join('');
      if (c.b === '' && c.a === '') c.col.classList.add('gone');
    });

    const settle = () => cols.forEach((c) => {
      c.strip.style.transform = `translateY(${-(c.seq.length - 1)}em)`;
      if (c.a === '') c.col.classList.add('gone');
    });

    if (still) {
      settle(); old.classList.add('on');
      rule.style.transform = 'scaleX(1)';
      return 0;
    }

    [label, big, src].forEach((e) => (e.style.visibility = 'hidden'));
    tl.at(0, () => { label.style.visibility = ''; src.style.visibility = ''; });
    tl.at(300, () => { big.style.visibility = ''; });
    tl.at(1200, () => {
      // 旧数字从大数字的位置缩到左上
      old.classList.add('on');
      const r0 = digits.getBoundingClientRect(), r1 = old.getBoundingClientRect();
      const k = r0.height / Math.max(r1.height, 1);
      old.animate([
        { transform: `translate(${(r0.left - r1.left) / g.scale}px, ${(r0.top - r1.top) / g.scale}px) scale(${k})`, color: 'var(--cv-fg)' },
        { transform: 'none', color: 'var(--cv-grey)' },
      ], { duration: 520, easing: EASE, fill: 'both' });
      // 里程表：从个位开始，一位一位滚
      cols.slice().reverse().forEach((c, j) => {
        const steps = c.seq.length - 1;
        if (!steps) return;
        const a = c.strip.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-steps}em)` }],
          { duration: 260 + 70 * steps, delay: j * 140, easing: EASE, fill: 'both' });
        a.onfinish = () => { if (c.a === '') c.col.classList.add('gone'); };
      });
    });
    tl.at(2200, () => draw(rule, 0));
    return 2200 + 300 + HOLD.number;
  }

  // ---------- QUOTE ----------
  // 引语排满左侧 10 列，最多 4 行；按行出现，每行错开 180ms；最后一行出完，在最长的词组下面划线 → 停 1.5s

  function cleanQuote(q) {
    q = String(q || '').trim().replace(/^["“”']+|["“”']+$/g, '').trim();
    return q ? `“${q}”` : '';
  }
  // 最长的词组：标点切开后最长的一段，超过三个词就退回最长的那个词
  function pickPhrase(words) {
    const bare = words.map((w) => w.replace(/[^\p{L}\p{N}'’-]/gu, ''));
    const runs = []; let cur = [];
    words.forEach((w, i) => { cur.push(i); if (/[,.;:!?—–]$/.test(w) || i === words.length - 1) { runs.push(cur); cur = []; } });
    const len = (r) => r.reduce((s, i) => s + bare[i].length, 0);
    const best = runs.slice().sort((a, b) => len(b) - len(a))[0] || [];
    if (best.length && best.length <= 3 && runs.length > 1) return best;
    let k = 0; bare.forEach((w, i) => { if (w.length > bare[k].length) k = i; });
    return [k];
  }

  function quote(stage, d, opts, still, tl) {
    const g = geom(stage, opts);
    const text = cleanQuote(d.quote);
    const words = text.split(/\s+/).filter(Boolean);
    const maxLines = g.portrait ? 6 : 4;

    const root = h('div', 't-quote');
    root.style.setProperty('--m', g.m + 'px');
    const q = h('div', 'q-text' + (g.m ? ' hang' : ''));
    const imgL = Math.round(g.W * 0.6), imgH = Math.round(g.H * 0.42);
    q.style.width = (d.img && !g.portrait ? imgL - 2 * g.m
      : g.portrait ? g.W - 2 * g.m : (g.W - 2 * g.m) * 10 / 12) + 'px';
    const hit = new Set(pickPhrase(words));
    q.innerHTML = words.map((w, i) => `<span class="w${hit.has(i) ? ' hit' : ''}">${esc(w)}</span>`).join(' ');
    const who = h('div', 'cv-tag cv-grey q-who', esc(d.who || ''));
    root.append(q, who);
    if (d.img) {
      root.classList.add('with-img');
      const cr = opts.credit !== false;
      if (g.portrait) footage(root, g, d.img, { l: 0, t: 0, w: g.W, h: imgH, pos: '50% 40%' }, cr);
      else footage(root, g, d.img, { l: imgL, t: 0, w: g.W - imgL, h: g.H }, cr);
      who.style.maxWidth = q.style.width;
    }
    g.cv.replaceChildren(root);

    const lineCount = () => new Set(Array.from(q.children, (s) => s.offsetTop)).size;
    const maxH = g.H - 2 * g.m - who.offsetHeight - g.H * 0.06 - (d.img && g.portrait ? imgH : 0);
    fit(q, 24, 420, () => lineCount() <= maxLines && q.scrollWidth <= q.clientWidth + 1 && q.offsetHeight <= maxH);

    // 量出每一行，再按行包起来
    const lines = [];
    Array.from(q.children).forEach((s) => {
      const top = s.offsetTop;
      if (!lines.length || lines[lines.length - 1].top !== top) lines.push({ top, ws: [] });
      lines[lines.length - 1].ws.push(s);
    });
    q.replaceChildren(...lines.map((L) => {
      const ln = h('div', 'ln');
      L.ws.forEach((s, i) => { if (i) ln.append(' '); ln.append(s); });
      return ln;
    }));
    // 被选中的词组下面一条线（跨行时每行各一段）
    const rules = [];
    q.querySelectorAll('.ln').forEach((ln) => {
      const hs = ln.querySelectorAll('.hit');
      if (!hs.length) return;
      const a = hs[0], b = hs[hs.length - 1];
      const r = h('i', 'rule-sig q-rule');
      r.style.left = a.offsetLeft + 'px';
      r.style.width = (b.offsetLeft + b.offsetWidth - a.offsetLeft) + 'px';
      r.style.top = (a.offsetTop + a.offsetHeight * 0.96) + 'px';
      ln.appendChild(r);
      rules.push(r);
    });

    if (still) { rules.forEach((r) => (r.style.transform = 'scaleX(1)')); return 0; }

    const lns = Array.from(q.querySelectorAll('.ln'));
    who.style.opacity = 0;
    lns.forEach((ln, i) => lineIn(ln, g.scale, i * 180));
    const end = (lns.length - 1) * 180 + 280;
    lineIn(who, g.scale, end - 100);
    rules.forEach((r, i) => draw(r, end + i * 150, 300));
    return end + rules.length * 150 + 300 + HOLD.quote;
  }

  // ---------- BEFORE / AFTER ----------
  // 满屏 BEFORE 和三行短句（灰）；1.4s 硬切；满屏 AFTER 和三行短句（白，第一行下有线）

  function baFrame(g, word, rows, dim, img, credit) {
    const root = h('div', 't-ba' + (dim ? ' dim' : '') + (img ? ' with-img on-paper' : ''));
    root.style.setProperty('--m', g.m + 'px');
    const big = h('div', 'ba-word', word);
    const ul = h('ul', 'ba-rows', rows.filter((r) => r && r.trim()).map((r) => `<li><span>${esc(r.trim())}</span></li>`).join(''));
    root.append(big, ul);
    const imgH = Math.round(g.H * (g.portrait ? 0.38 : 0.44));
    if (img) footage(root, g, img, { l: 0, t: 0, w: g.W, h: imgH, pos: '50% 80%' }, credit);
    g.cv.replaceChildren(root);
    fit(big, 40, 700, () => big.scrollWidth <= (g.W - 2 * g.m) * 0.94 && big.offsetHeight <= g.H * (img ? (g.portrait ? 0.13 : 0.17) : (g.portrait ? 0.24 : 0.36)));
    const rowsMaxH = g.H - 2 * g.m - big.offsetHeight - g.H * 0.08 - (img ? imgH - g.m : 0);
    fit(ul, 20, g.portrait ? 120 : 92, () => ul.scrollWidth <= g.W - 2 * g.m && ul.offsetHeight <= rowsMaxH);
    return root;
  }

  function ba(stage, d, opts, still, tl) {
    const g = geom(stage, opts);
    const afterFrame = () => {
      const root = baFrame(g, 'After', d.after || [], false);
      const first = root.querySelector('li span');
      if (first) { const r = h('i', 'rule-sig ba-rule'); first.appendChild(r); return r; }
    };
    if (still) { const r = afterFrame(); if (r) r.style.transform = 'scaleX(1)'; return 0; }
    baFrame(g, 'Before', d.before || [], true, d.img, opts.credit !== false);
    tl.at(1400, () => { const r = afterFrame(); if (r) draw(r, 120); });
    return 1400 + HOLD.ba;
  }

  // ---------- 入口 ----------

  const T = { number, quote, ba };

  function render(stage, type, data, opts, still) {
    const tl = clock();
    const fn = T[type];
    if (!fn) throw new Error('unknown shot ' + type);
    const dur = fn(stage, data, opts || {}, still, tl);
    stage.dataset.shot = type;
    return { tl, dur };
  }

  // playShot(stageEl, 'number' | 'quote' | 'ba', data, opts?) → { done: Promise, stop() }
  // opts.still: 直接停在终态；opts.inset: 画布内边距（占短边的比例）
  function playShot(stage, type, data, opts = {}) {
    if (stage._ctl) stage._ctl.stop();
    const still = !!opts.still || reduce();
    stage._last = { type, data, opts };
    stage._playing = !still;
    let resolve;
    const done = new Promise((r) => (resolve = r));
    const { tl, dur } = render(stage, type, data, opts, still);
    const finish = setTimeout(() => { stage._playing = false; resolve(true); }, still ? 0 : dur);
    const ctl = {
      done,
      stop() { tl.stop(); clearTimeout(finish); stage._playing = false; resolve(false); },
    };
    stage._ctl = ctl;
    return ctl;
  }

  window.Since = Object.assign(window.Since || {}, { playShot, sizeCanvas });
})();
