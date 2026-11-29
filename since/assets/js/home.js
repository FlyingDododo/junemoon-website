// Since · 首页：SHOT 01 连切三下、SHOT 03 字幕卡加三镜头循环、SHOT 04 访客改字幕、SHOT 07 静帧硬切循环、章节词撑满宽。
// 全部在浏览器里算，不发任何请求，不用浏览器存储。

(function () {
  'use strict';

  const S = window.Since;
  const motion = document.documentElement.classList.contains('motion');
  const EASE = 'cubic-bezier(.2,.7,.2,1)';

  // SHOT 01 那段示例文字，三个镜头都从它来
  const EXAMPLE = {
    number: { label: 'Month-end close', before: '11', after: '3', unit: 'days', img: 'dock_s' },
    quote: { quote: 'We were reconciling by hand until the 11th.', who: 'Controller · 40-person freight broker', img: 'ship_s' },
    ba: {
      img: 'trucks_p',
      before: ['Reconciled by hand', 'Eleven days to close', 'Still at it on the 11th'],
      after: ['Closed in three days', 'No more hand reconciling', 'Last quarter, and since'],
    },
  };

  // 画面先载好，之后改字重放、硬切都不再等图
  ['dock_s', 'ship_s', 'trucks_p', 'idealx_c', 'idealx_g', 'cranes_s', 'waiting_s', 'highway_s', 'funeral_s']
    .forEach((n) => { new Image().src = `assets/img/${n}.png`; });
  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(init);

  function init() {
    shot02();
    shot06();
    runPaperSequence('shot-05', '.s05-strike', 's05', [0, 1, 2, 4, 3]);
    runPaperSequence('shot-08', '.s08-row', 's08', [0, 1, 2]);
    setupStoryForm();
    fitWords();
    shot01();
    shot03();
    shot04();
    shot07();
    let raf = 0;
    addEventListener('resize', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fitWords); });
  }

  // 只在看得见的时候动
  function watch(el, onIn, onOut, threshold = 0.35) {
    if (!('IntersectionObserver' in window)) { onIn(); return; }
    new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? onIn() : onOut && onOut())), { threshold }).observe(el);
  }
  const wait = (ms, alive) => new Promise((r) => setTimeout(() => r(alive()), ms));

  // ---------- 撑满宽的大词 ----------
  // 单词撑到容器宽的 94%；横屏上字太高就让一点，不超过整屏高的 46%
  function fitWords() {
    document.querySelectorAll('.word[data-fit]').forEach((el) => {
      const box = el.parentElement;
      const cs = getComputedStyle(box);
      const w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const host = el.closest('.chapter, .s01-f') || box;
      el.style.fontSize = '100px';
      const k = 100 / el.scrollWidth;
      el.style.fontSize = Math.min(w * +el.dataset.fit * k, host.clientHeight * 0.46 / 0.8) + 'px';
    });
    fitDeliveryDate();
    fitPaperHeadlines();
    fitCredits();
  }

  function fitCredits() {
    const title = document.querySelector('.end-frame [data-fit]');
    if (matchMedia('(max-width: 860px)').matches) {
      title.style.removeProperty('font-size');
      return;
    }
    title.style.fontSize = '100px';
    const range = document.createRange();
    range.selectNodeContents(title);
    title.style.fontSize = 100 * title.parentElement.clientWidth / range.getBoundingClientRect().width + 'px';
  }

  // Fit the headlines into the space left by the archive or the schedule.
  function fitPaperHeadlines() {
    for (const title of document.querySelectorAll('.paper-foot [data-fitlines]')) {
      const foot = title.parentElement;
      const shot = foot.parentElement;
      const style = getComputedStyle(shot);
      const gap = parseFloat(style.rowGap);
      const top = foot.previousElementSibling.getBoundingClientRect().bottom - shot.getBoundingClientRect().top;
      const note = foot.nextElementSibling;
      const side = title.nextElementSibling;
      const stacked = matchMedia('(max-width: 860px)').matches;
      const below = stacked && !side.hidden ? side.offsetHeight + parseFloat(getComputedStyle(foot).rowGap) : 0;
      const room = innerHeight - top - gap - parseFloat(style.paddingBottom) - below - (note ? note.offsetHeight + gap : 0);
      const height = Math.min(room, innerHeight * .62);
      let low = 44, high = Math.max(low, Math.min(Number(title.dataset.maxSize) || Infinity, Math.ceil(height / .88)));
      while (low < high) {
        const size = Math.ceil((low + high) / 2);
        title.style.fontSize = size + 'px';
        if (title.offsetHeight <= height && title.scrollWidth <= title.clientWidth) low = size;
        else high = size - 1;
      }
      title.style.fontSize = low + 'px';
    }
  }

  function shot02() {
    runPaperSequence('shot-02', '.s02-row', 's02');
  }

  function runPaperSequence(id, selector, prefix, order) {
    const shot = document.getElementById(id);
    if (!shot || !motion || !('IntersectionObserver' in window)) return;
    shot.querySelectorAll(selector).forEach((row, i) => {
      row.style.setProperty('--row-delay', 150 * (order ? order[i] : i) + 'ms');
    });
    shot.classList.add(prefix + '-queued');
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .5) return;
      observer.disconnect();
      shot.classList.replace(prefix + '-queued', prefix + '-playing');
    }, { threshold: .5 });
    observer.observe(shot);
  }

  function setupStoryForm() {
    const form = document.querySelector('.s09-form');
    const input = form.elements.story;
    form.addEventListener('submit', event => {
      event.preventDefault();
      const url = input.value.trim();
      if (!url || !input.validity.valid) {
        input.focus();
        return;
      }
      const draft = form.getAttribute('action') + '?subject=A%20case%20study%20for%20Since&body=' + encodeURIComponent(url);
      window.location.href = draft;
    });
    form.hidden = false;
    document.querySelector('.s09-email').hidden = true;
  }

  function fitDeliveryDate() {
    const result = document.querySelector('.s06-result');
    if (!result || !result.textContent) return;
    result.style.fontSize = '100px';
    result.style.fontSize = (100 * result.parentElement.clientWidth / result.getBoundingClientRect().width) + 'px';
  }

  function shot06() {
    const calc = document.querySelector('.s06-calc');
    if (!calc) return;
    const input = calc.querySelector('input');
    const result = calc.querySelector('.s06-result');
    const spoken = calc.querySelector('output .vh');
    const labels = document.querySelectorAll('.s06-stop .tag span');
    const formatter = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
    let previousDay = '';
    let revision = 0;

    // A date input is a calendar date at UTC midnight. Only "today" uses the visitor's clock.
    function weekday(date, advance) {
      const d = new Date(date);
      d.setUTCDate(d.getUTCDate() + advance);
      while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
      return d;
    }

    function render(animate) {
      const edit = ++revision;
      const chosen = input.valueAsDate;
      result.replaceChildren();
      result.classList.remove('rolling');
      if (!chosen) {
        labels.forEach(label => { label.hidden = true; });
        spoken.textContent = previousDay = '';
        return;
      }
      const days = [weekday(chosen, 0)];
      while (days.length < 5) days.push(weekday(days[days.length - 1], 1));
      [0, 1, 3, 4].forEach((day, i) => {
        labels[i].textContent = ' · ' + formatter.format(days[day]).toUpperCase();
        labels[i].hidden = false;
      });
      const end = days[4];
      const day = String(end.getUTCDate());
      const date = formatter.format(end);
      spoken.textContent = date + '.';
      result.append(date.slice(0, -day.length));
      const roll = animate && previousDay && day !== previousDay && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (roll) {
        const old = previousDay.padStart(day.length, '0').slice(-day.length);
        const rolls = [];
        let duration = 0;
        Array.from(day).forEach((digit, i) => {
          const reel = document.createElement('span');
          const strip = document.createElement('span');
          reel.className = 's06-reel';
          strip.className = 's06-strip';
          reel.append(strip);
          result.append(reel);
          const steps = (Number(digit) - Number(old[i]) + 10) % 10;
          for (let n = 0; n <= steps; n++) {
            const frame = document.createElement('span');
            frame.textContent = (Number(old[i]) + n) % 10;
            strip.append(frame);
          }
          if (steps) {
            const time = 400 + i * 120;
            duration = Math.max(duration, time);
            const animation = strip.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-' + steps * .96 + 'em)' }],
              { duration: time, easing: 'linear', fill: 'forwards' });
            rolls.push(animation.finished);
          }
        });
        result.style.setProperty('--roll-time', duration + 'ms');
        // Commit the reset so a second edit can restart the underline mid-roll.
        void result.offsetWidth;
        result.classList.add('rolling');
        Promise.allSettled(rolls).then(() => {
          if (edit === revision) result.textContent = date + '.';
        });
      } else {
        result.append(day);
      }
      result.append('.');
      previousDay = day;
      fitDeliveryDate();
    }

    const now = new Date();
    input.valueAsDate = weekday(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())), 1);
    calc.hidden = false;
    render(false);
    input.addEventListener('input', () => render(true));
  }

  // 字幕卡：一句话撑到片子宽的 90%，高不超过 62%
  function card(film, text) {
    const tc = film.querySelector('.titlecard');
    const word = tc.querySelector('.tc-word');
    if (text == null) { tc.classList.remove('on'); return; }
    word.textContent = text;
    tc.classList.add('on');
    word.style.fontSize = '100px';
    const k = 100 / word.scrollWidth;
    word.style.fontSize = Math.min(film.clientWidth * 0.9 * k, film.clientHeight * 0.62 / 0.88) + 'px';
  }

  // ---------- SHOT 01 · THE PAGE ----------
  // 纸面 → 1.5s 划线 → 2.3s 硬切黑屏引语 → 3.5s 钴蓝 SCREEN → 3.8s signal SCREEN → 4.1s 银幕 Put it on screen.
  function shot01() {
    const sec = document.getElementById('shot-01');
    if (!sec || !motion) return;
    const head = document.querySelector('.site-head');
    const stage = sec.querySelector('.s01-stage');
    const rule = sec.querySelector('.pick .rule-sig');
    const fScreen = sec.querySelector('.f-screen');
    const TONE = { page: 'paper', quote: 'screen', c: 'cobalt', g: 'signal', end: 'screen' };
    const Q = { quote: EXAMPLE.quote.quote, who: EXAMPLE.quote.who };  // 引语那一帧是纯文字
    let timers = [];

    const frame = (f) => {
      sec.dataset.frame = f;
      sec.dataset.tone = TONE[f];
      fScreen.dataset.tone = f === 'c' || f === 'g' ? TONE[f] : 'screen';
      if (head) head.dataset.tone = TONE[f];
      dispatchEvent(new Event('since:tone'));
    };

    function run() {
      timers.forEach(clearTimeout);
      timers = [];
      frame('page');
      rule.getAnimations().forEach((a) => a.cancel());
      rule.style.transform = 'scaleX(0)';
      const at = (ms, fn) => timers.push(setTimeout(fn, ms));
      at(1500, () => rule.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 300, easing: EASE, fill: 'forwards' }));
      at(2300, () => { frame('quote'); S.playShot(stage, 'quote', Q, { inset: 0 }); });
      at(3500, () => frame('c'));
      at(3800, () => frame('g'));
      at(4100, () => frame('end'));
    }

    // 从中间进来（带锚点、刷新时停在下面）就直接给终态
    if (scrollY > innerHeight * 0.5) frame('end');
    else run();

    addEventListener('shot:jump', (e) => { if (e.detail.index === 0) run(); });
  }

  // ---------- SHOT 03 · WHAT COMES BACK ----------
  // 字幕卡 Their words. → 引语镜头 → Their numbers. → 数字镜头 → Sixty seconds. → 前后对比镜头 → 循环
  function shot03() {
    const sec = document.getElementById('shot-03');
    if (!sec) return;
    const film = sec.querySelector('.s03-film');
    const stage = sec.querySelector('.s03-stage');
    const titles = Array.from(sec.querySelectorAll('.s03-title > span'), (s) => s.textContent.trim());
    const order = ['quote', 'number', 'ba'];

    if (!motion) { S.playShot(stage, 'number', EXAMPLE.number, { still: true }); return; }

    let on = false, run = 0;
    async function loop(id) {
      const alive = () => on && run === id;
      for (let i = 0; alive(); i = (i + 1) % order.length) {
        card(film, titles[i]);
        S.playShot(stage, order[i], EXAMPLE[order[i]], { still: true });  // 先在卡底下排好
        if (!(await wait(900, alive))) break;
        card(film, null);
        const ok = await S.playShot(stage, order[i], EXAMPLE[order[i]]).done;
        if (!ok || !alive()) break;
      }
    }
    watch(sec, () => { if (!on) { on = true; loop(++run); } }, () => {
      on = false; run++;
      if (stage._ctl) stage._ctl.stop();
      card(film, null);
    });
  }

  // ---------- SHOT 04 · YOUR TURN ----------
  function shot04() {
    const sec = document.getElementById('shot-04');
    if (!sec) return;
    const film = sec.querySelector('.s04-film');
    const stage = sec.querySelector('.s04-stage');
    const form = sec.querySelector('.s04-sub');
    const tabs = Array.from(form.querySelectorAll('[role=tab]'));
    const count = form.querySelector('.count');
    const titles = Array.from(sec.querySelectorAll('.s04-title > span'), (s) => s.textContent.trim());
    let type = 'number', intro = 0;

    const val = (name) => form.elements[name].value;
    function data() {
      const img = EXAMPLE[type].img;  // 画面先用示范片的；客户的片子用客户自己的画面
      if (type === 'number') return { label: val('label'), before: val('before'), after: val('after'), unit: val('unit'), img };
      if (type === 'quote') return { quote: val('quote'), who: val('who'), img };
      return { before: [val('b1'), val('b2'), val('b3')], after: [val('a1'), val('a2'), val('a3')], img };
    }
    function describe(d) {
      if (type === 'number') return `${d.label}: ${d.before} ${d.unit} to ${d.after} ${d.unit}.`;
      if (type === 'quote') return `Quote: “${d.quote}” ${d.who}.`;
      return `Before: ${d.before.join(', ')}. After: ${d.after.join(', ')}.`;
    }
    function play() {
      intro++;
      card(film, null);
      const d = data();
      stage.setAttribute('aria-label', 'Your shot. ' + describe(d));
      if (count) count.textContent = `${val('quote').length} / 140`;
      S.playShot(stage, type, d);
    }
    // 进到这一屏：两张字幕卡（标题的两句），再放镜头
    async function enter() {
      const id = ++intro;
      const alive = () => intro === id;
      S.playShot(stage, type, data(), { still: true });
      for (const t of titles) {
        card(film, t);
        if (!(await wait(800, alive))) return;
      }
      play();
    }
    function select(t, focus) {
      type = t;
      tabs.forEach((b) => {
        const on = b.dataset.type === t;
        b.setAttribute('aria-selected', on);
        b.tabIndex = on ? 0 : -1;
        document.getElementById(b.getAttribute('aria-controls')).hidden = !on;
        if (on && focus) b.focus();
      });
      play();
    }

    tabs.forEach((b, i) => {
      b.addEventListener('click', () => select(b.dataset.type));
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const j = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
        select(tabs[j].dataset.type, true);
      });
    });
    // 字幕一改，镜头立刻重放
    form.addEventListener('input', play);
    form.addEventListener('submit', (e) => e.preventDefault());

    if (!motion) { play(); return; }
    S.playShot(stage, type, data(), { still: true });
    let seen = false;
    watch(sec, () => { if (!seen) { seen = true; enter(); } }, () => { seen = false; intro++; card(film, null); });
    addEventListener('shot:jump', (e) => { if (e.detail.index === 3) enter(); });
  }

  // ---------- SHOT 07 · WHO'S MAKING IT ----------
  // B2 的 10 秒静音循环到之前：No.004 的五张静帧，每 1.2 秒硬切一张
  function shot07() {
    const sec = document.getElementById('shot-07');
    if (!sec || !motion) return;
    const ims = Array.from(sec.querySelectorAll('.s07-film .im'));
    let i = 0, t = 0;
    const step = () => {
      ims[i].classList.remove('on');
      i = (i + 1) % ims.length;
      ims[i].classList.add('on');
    };
    watch(sec, () => { if (!t) t = setInterval(step, 1200); }, () => { clearInterval(t); t = 0; }, 0.2);
  }
})();
