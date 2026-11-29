// Since · 播放条。滚动就是拖进度；点播放，每 10 秒硬切到下一个镜头。
// 不劫持滚动：时间只是从滚动位置算出来的。访客一滚轮、一触摸、一按键，立刻暂停。
// 章节切（.chapter，整屏钴蓝或 signal）不占时间：滚过它时时间停在两个镜头之间；
// 自动播放时，经过章节就先切到那张整屏色 0.6 秒，再切到下一个镜头。

(function () {
  'use strict';

  const bar = document.querySelector('.playbar');
  if (!bar) return;
  const shots = Array.from(document.querySelectorAll('.shot'));
  const n = shots.length;
  if (!n) return;

  const home = document.body.classList.contains('home');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SEG = 10;
  const playBtn = bar.querySelector('.pb-play');
  const nowEl = bar.querySelector('.pb-time .now');
  const totEl = bar.querySelector('.pb-time .tot');
  const countEl = bar.querySelector('.pb-count');
  const track = bar.querySelector('.pb-track');
  const blackout = document.querySelector('.blackout');
  const CHAP = 600;
  // 每个镜头前面有没有章节切：chapterBefore[i] 是第 i 个镜头前面紧挨着的那张
  const chapterBefore = shots.map((s) => {
    const prev = s.previousElementSibling;
    return prev && prev.classList.contains('chapter') ? prev : null;
  });

  const pad = (x) => String(x).padStart(2, '0');
  const fmt = (t) => { t = Math.max(0, Math.floor(t + 1e-6)); return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };

  // ---------- 刻度 ----------
  track.innerHTML = '';
  shots.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    const name = s.dataset.name || `Shot ${pad(i + 1)}`;
    b.dataset.name = name;
    b.setAttribute('aria-label', `Jump to ${name}`);
    b.addEventListener('click', () => { jumpTo(i); if (playing) { base = i; t0 = performance.now(); } });
    track.appendChild(b);
  });
  // 章节的位置：刻度线加粗
  chapterBefore.forEach((c, i) => {
    if (!c) return;
    const m = document.createElement('i');
    m.className = 'pb-chap';
    m.style.left = (i / n * 100) + '%';
    track.appendChild(m);
  });
  const head = document.createElement('i');
  head.className = 'pb-head';
  track.appendChild(head);

  if (home) {
    totEl.textContent = '/ ' + fmt(n * SEG);
    if (!reduce) playBtn.hidden = false;
  } else {
    bar.classList.add('inner');
    bar.querySelector('.pb-time').hidden = true;
  }

  // ---------- 滚动 → 时间 ----------
  const topOf = (el) => el.getBoundingClientRect().top + scrollY;

  function fromScroll() {
    const y = scrollY;
    const maxY = document.documentElement.scrollHeight - innerHeight;
    const tops = shots.map(topOf);
    let k = 0;
    for (let i = 0; i < n; i++) if (tops[i] <= y + 2) k = i;
    // 用镜头自己的高度算：滚到章节切里时停在这个镜头的末尾
    const end = Math.min(k < n - 1 ? tops[k + 1] : maxY, tops[k] + shots[k].offsetHeight);
    let f;
    if (end - tops[k] < 2) f = y >= maxY - 2 ? 1 : 0;
    else f = Math.min(1, Math.max(0, (y - tops[k]) / (end - tops[k])));
    if (k === n - 1 && y >= maxY - 2) f = 1;
    return { k, t: (k + f) * SEG, tops };
  }

  let shown = -1;
  function paint(t, k) {
    const tt = Math.min(t, n * SEG);
    const s = Math.floor(tt);
    if (s !== shown) { nowEl.textContent = fmt(s); shown = s; }
    head.style.left = (tt / (n * SEG) * 100) + '%';
    if (!home) countEl.textContent = `${pad(k + 1)} / ${pad(n)}`;
    bar.classList.toggle('ended', home && tt >= n * SEG - 0.05);
    playBtn.setAttribute('aria-label', bar.classList.contains('ended') ? 'Replay' : playing ? 'Pause' : 'Play');
  }

  // 播放条永远和它下面的内容反色
  function tone() {
    const y = innerHeight - 8;
    const els = document.elementsFromPoint(Math.round(innerWidth * 0.25), y);
    for (const el of els) {
      if (bar.contains(el) || el === blackout) continue;
      const host = el.closest('[data-tone]');
      if (host && !bar.contains(host)) {
        // 纸面、钴蓝上用黑条；银幕、signal 上用纸色条
        const t = host.dataset.tone === 'paper' || host.dataset.tone === 'cobalt' ? 'screen' : 'paper';
        if (bar.dataset.tone !== t) bar.dataset.tone = t;
        return;
      }
    }
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      tone();
      if (!playing) { const r = fromScroll(); paint(r.t, r.k); }
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  addEventListener('since:tone', onScroll);

  // ---------- 跳镜头：瞬间跳转 + 120ms 黑场 ----------
  function jumpTo(i, el) {
    i = Math.max(0, Math.min(n - 1, i));
    const top = topOf(el || shots[i]);
    if (!reduce && blackout && !el) {
      blackout.classList.add('on');
      setTimeout(() => blackout.classList.remove('on'), 120);
    }
    scrollTo({ top, behavior: 'instant' });
    if (el) { onScroll(); return; }  // 只是经过章节切
    dispatchEvent(new CustomEvent('shot:jump', { detail: { index: i } }));
    onScroll();
    if (!playing) paint(i * SEG, i);
  }

  // ---------- 播放 ----------
  let playing = false, base = 0, t0 = 0, raf = 0, inChap = false;

  function loop() {
    if (!playing) return;
    const el = (performance.now() - t0) / 1000;
    if (inChap) {
      // 章节切那 0.6 秒：时间停在两个镜头之间
      if (el * 1000 >= CHAP) { inChap = false; t0 = performance.now(); jumpTo(base); paint(base * SEG, base); }
    } else if (el >= SEG) {
      if (base >= n - 1) { finish(); return; }
      base += 1;
      t0 = performance.now();
      if (chapterBefore[base]) { inChap = true; jumpTo(base, chapterBefore[base]); paint(base * SEG, base); }
      else { jumpTo(base); paint(base * SEG, base); }
    } else paint(base * SEG + el, base);
    raf = requestAnimationFrame(loop);
  }
  function play() {
    if (reduce || !home) return;
    if (bar.classList.contains('ended')) base = 0;
    else base = fromScroll().k;
    playing = true;
    inChap = false;
    bar.classList.add('playing');
    jumpTo(base);
    t0 = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }
  function pause() {
    if (!playing) return;
    playing = false;
    bar.classList.remove('playing');
    cancelAnimationFrame(raf);
    const r = fromScroll(); paint(r.t, r.k);
  }
  function finish() {
    playing = false;
    bar.classList.remove('playing');
    cancelAnimationFrame(raf);
    paint(n * SEG, n - 1);
  }

  playBtn.addEventListener('click', () => (playing ? pause() : play()));

  // 访客一动就停
  ['wheel', 'touchstart'].forEach((ev) => addEventListener(ev, pause, { passive: true }));
  addEventListener('pointerdown', (e) => { if (!bar.contains(e.target)) pause(); }, { passive: true });

  // 键盘：空格播放和暂停，上下方向键跳镜头
  const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || typing(e.target)) { if (!typing(e.target)) pause(); return; }
    if (e.key === ' ' && home && !reduce) {
      if (e.target.closest && e.target.closest('button, a, summary, [role=tab]')) { pause(); return; }
      e.preventDefault();
      playing ? pause() : play();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (e.target.closest && e.target.closest('[role=tablist]')) return;
      e.preventDefault();
      pause();
      const r = fromScroll();
      if (e.key === 'ArrowDown') jumpTo(r.k + 1);
      else jumpTo(scrollY > r.tops[r.k] + 4 ? r.k : r.k - 1);
      return;
    }
    pause();
  });

  window.Since = Object.assign(window.Since || {}, { playbar: { jumpTo, play, pause, refresh: onScroll } });
  onScroll();
})();
