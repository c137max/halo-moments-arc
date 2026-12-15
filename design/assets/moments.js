/* 瞬间 · 弧面玻璃 — 原型交互（~5KB，无依赖）
   与 src/app.js 同源思路：一个浮点 pos 是唯一真值，其余全部派生。
   这里只保留原型的必要部分：滚轮 / 拖拽 / 方向键 / 点击聚焦 / 刻度条 / 列表回退。 */
(function () {
  'use strict';

  var page = document.querySelector('.m-page');
  var deck = document.getElementById('deck');
  var stage = document.getElementById('stage');
  var ruler = document.getElementById('ruler');
  var ticks = document.getElementById('ticks');
  var cursor = document.getElementById('cursor');
  var bubble = document.getElementById('bubble');
  var listview = document.getElementById('list');
  var viewBtns = Array.prototype.slice.call(document.querySelectorAll('.m-switch button'));
  var yearEl = document.getElementById('readoutYear');
  var monthEl = document.getElementById('readoutMonth');
  var indexEl = document.getElementById('readoutIndex');

  /* ---------- 数据（线上由 Halo /apis/api.moment 提供） ---------- */
  var DATA = [
    {
      y: '2026', md: '11.26', sub: '周四 · 00:12', fullDate: '2026 年 11 月 26 日 · 周四',
      tag: '生活 · 01 / 10',
      brief: '爷爷的房顶是铁皮的。床小，爷孙分头睡。下雨的时候，雨点砸在铁皮上，噼里啪啦，满屋子都是响的。',
      body: [
        '爷爷的房顶是铁皮的。床小，爷孙分头睡。下雨的时候，雨点砸在铁皮上，噼里啪啦，满屋子都是响的。',
        '我把头缩进被子，闭上眼，把自己想成在一条船上，船在暴风雨里走。被子外头是雨，被子里头是船。船晃着，我就睡着了。',
        '现在，我租住在楼里，外面好像下雨了。我试着缩一缩身子——床太宽，被子太松，过了好久，船也没来。'
      ]
    },
    {
      y: '2026', md: '03.20', sub: '周五 · 02:00', fullDate: '2026 年 3 月 20 日 · 周五',
      tag: '情绪 · 02 / 10',
      brief: '吃醋',
      body: ['吃醋。']
    },
    {
      y: '2025', md: '03.18', sub: '周一 · 00:27', fullDate: '2025 年 3 月 18 日 · 周一',
      tag: '写作 · 03 / 10',
      brief: '想到一句很适合二号主角说的话：「与其让法律来审批你这种人，还不如让法律来审批我」。',
      body: [
        '想到一句很适合二号主角说的话：「与其让法律来审批你这种人，还不如让法律来审批我」；说罢，二号用手中的匕首往反派胸口猛地刺了过去，瞬间，鲜血喷涌而出。'
      ]
    },
    {
      y: '2025', md: '02.23', sub: '周日 · 01:29', fullDate: '2025 年 2 月 23 日 · 周日',
      tag: '自省 · 04 / 10',
      brief: '学习总是痛苦的，尤其是对于我这种没有毅力的人来说。',
      body: ['学习总是痛苦的，尤其是对于我这种没有毅力的人来说。']
    },
    {
      y: '2025', md: '01.20', sub: '周一 · 12:36', fullDate: '2025 年 1 月 20 日 · 周一',
      tag: '疑问 · 05 / 10',
      brief: '是不够努力还是太过努力？方向不对吗？为什么我总是求而不得？',
      body: ['是不够努力还是太过努力？方向不对吗？为什么我总是求而不得？']
    },
    {
      y: '2025', md: '01.19', sub: '周日 · 22:40', fullDate: '2025 年 1 月 19 日 · 周日',
      tag: '自嘲 · 06 / 10',
      brief: '身为一个男的，却总是喜欢可爱的人物，我时常怀疑我是不是有点心理变态？',
      body: ['身为一个男的，却总是喜欢可爱的人物，我时常怀疑我是不是有点心理变态？']
    },
    {
      y: '2024', md: '07.29', sub: '周一 · 00:19', fullDate: '2024 年 7 月 29 日 · 周一',
      tag: '状态 · 07 / 10',
      brief: '年龄越大，我变得越来越浮躁了，很多东西都没办法沉下心来去做，我该怎么办。',
      body: ['年龄越大，我变得越来越浮躁了，很多东西都没办法沉下心来去做，我该怎么办。']
    },
    {
      y: '2024', md: '07.22', sub: '周一 · 00:40', fullDate: '2024 年 7 月 22 日 · 周一',
      tag: '计划 · 08 / 10',
      brief: '玩游戏可以歇一歇了，适时侯学习一下了，先考个证吧，既然已经落后大家太多。',
      body: ['玩游戏可以歇一歇了，适时侯学习一下了，先考个证吧，既然已经落后大家太多。']
    },
    {
      y: '2024', md: '07.18', sub: '周四 · 08:41', fullDate: '2024 年 7 月 18 日 · 周四',
      tag: '日常 · 09 / 10',
      brief: '一下班就打游戏，我又把理想抱负抛之脑后了；不过说实话，这日子过得挺舒服的。',
      body: ['一下班就打游戏，我又把理想抱负抛之脑后了；不过说实话，这日子过得挺舒服的。']
    },
    {
      y: '2024', md: '06.10', sub: '周一 · 01:32', fullDate: '2024 年 6 月 10 日 · 周一',
      tag: '独处 · 10 / 10',
      brief: '有点孤独的生活',
      body: ['有点孤独的生活。']
    }
  ];

  /* ---------- 常量（与 CSS 的 --radius 思路一致） ---------- */
  var STEP = 28;         // 每片角度
  var RADIUS = 640;      // 圆柱半径，必须与 CSS/视觉基准同步
  var VIS = 4.6;         // 可视范围（片）
  var DRAG = 232;        // 232px ≈ 1 片

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobileMq = window.matchMedia('(max-width: 768px)');
  var mobile = mobileMq.matches;

  var pos = 0, target = 0, vel = 0;
  var focusIdx = -1, cur = 0;
  var slices = [];
  var wheelLock = 0;

  /* ---------- 构建切片 ---------- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function build() {
    var html = DATA.map(function (m, i) {
      var body = m.body.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
      var aria = m.fullDate + '，' + m.brief;
      return '' +
        '<article class="m-slice" role="button" tabindex="0" data-i="' + i + '" aria-label="' + esc(aria) + '">' +
          '<span class="m-slice__rim" aria-hidden="true"></span>' +
          '<i class="m-wall" aria-hidden="true"></i>' +
          '<i class="m-wall" aria-hidden="true"></i>' +
          '<i class="m-wall" aria-hidden="true"></i>' +
          '<span class="m-edge" aria-hidden="true"></span>' +
          '<span class="m-glass" aria-hidden="true"></span>' +
          '<div class="m-brief" aria-hidden="true">' +
            '<span class="m-year">' + m.y + '</span>' +
            '<span class="m-date">' + m.md + '</span>' +
            '<span class="m-sub">' + m.sub + '</span>' +
            '<p class="m-text">' + esc(m.brief) + '</p>' +
            '<span class="m-thumb">Moment</span>' +
          '</div>' +
          '<div class="m-full">' +
            '<div class="m-fhead"><span class="m-fdate">' + esc(m.fullDate) + '</span><span class="m-fsub">' + esc(m.tag) + '</span></div>' +
            '<div class="m-frule"></div>' +
            '<div class="m-scroll"><div class="m-body">' + body + '</div></div>' +
            '<div class="m-ffoot"><a class="m-flink" href="#" onclick="return false">原文 ↗</a><span class="sp"></span><span>' + esc(m.tag.split('·')[1] || '') + '</span></div>' +
          '</div>' +
        '</article>';
    }).join('');

    deck.innerHTML = html;
    slices = Array.prototype.slice.call(deck.querySelectorAll('.m-slice'));

    slices.forEach(function (el, i) {
      el.addEventListener('click', function () {
        if (suppressClick) return;
        if (mobile) {
          setFocus(focusIdx === i ? -1 : i);
          if (focusIdx === i) centerMobile(el);
          return;
        }
        setFocus(focusIdx === i ? -1 : i);
      });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setFocus(focusIdx === i ? -1 : i);
        }
      });
    });
  }

  /* ---------- 读数与刻度 ---------- */
  function buildRuler() {
    var n = DATA.length;
    var frag = '';
    DATA.forEach(function (m, i) {
      var left = (i / (n - 1)) * 100;
      var isYear = i === 0 || DATA[i - 1].y !== m.y;
      frag += '<i class="m-tick' + (isYear ? ' m-tick--year' : '') + '" style="left:' + left.toFixed(3) + '%"></i>';
      if (isYear) frag += '<span class="m-tick__label" style="left:' + left.toFixed(3) + '%">' + m.y + '</span>';
    });
    ticks.innerHTML = frag;
  }

  function updateReadout() {
    var n = DATA.length;
    var i = Math.max(0, Math.min(n - 1, Math.round(pos)));
    if (i !== cur) cur = i;
    var m = DATA[cur];
    if (yearEl) yearEl.textContent = m.y;
    if (monthEl) monthEl.textContent = m.md.split('.')[0];
    if (indexEl) indexEl.textContent = ('0' + (cur + 1)).slice(-2) + ' / ' + ('0' + n).slice(-2);
    var ratio = n > 1 ? pos / (n - 1) : 0;
    if (cursor) cursor.style.left = (ratio * 100).toFixed(3) + '%';
    if (bubble) bubble.textContent = m.y + '.' + m.md.split('.')[0];
  }

  /* ---------- 3D 排版 ---------- */
  function paint() {
    var n = slices.length;
    for (var i = 0; i < n; i++) {
      var el = slices[i];
      if (mobile) {
        el.style.transform = '';
        el.style.opacity = '';
        el.style.visibility = '';
        continue;
      }
      var n = slices.length;
      var d = i - pos;
      /* 环状映射：本次原型只有 10 条，环状能让两端不空。
         线上 33 条请改回线性映射（12.8 片/圈，环状会重叠）。 */
      d = ((d + n / 2) % n + n) % n - n / 2;
      if (Math.abs(d) > VIS) {
        if (el.dataset.vis !== '0') { el.style.visibility = 'hidden'; el.dataset.vis = '0'; }
        continue;
      }
      if (el.dataset.vis !== '1') { el.style.visibility = 'visible'; el.dataset.vis = '1'; }
      var a = d * STEP;
      var z = RADIUS * Math.cos(a * Math.PI / 180) - RADIUS;
      var lift = (i === cur && focusIdx < 0) ? 42 : 0;
      var s = 1 - Math.min(Math.abs(d), 4) * 0.026;
      el.style.transform = 'rotateY(' + a.toFixed(3) + 'deg) translateZ(' + (RADIUS + lift).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
      el.style.opacity = String(Math.max(0.18, 1 - Math.abs(d) * 0.19).toFixed(3));
    }
  }

  /* ---------- 状态机 ---------- */
  function setFocus(i) {
    focusIdx = i;
    page.classList.toggle('is-focused', i >= 0);
    slices.forEach(function (el, k) { el.classList.toggle('is-focus', k === i); });
    if (i >= 0) target = i;
  }

  function goTo(i) {
    var n = DATA.length;
    target = Math.max(0, Math.min(n - 1, i));
    if (focusIdx >= 0) setFocus(-1);
  }

  function centerMobile(el) {
    var left = el.offsetLeft - (deck.clientWidth - el.clientWidth) / 2;
    deck.scrollTo({ left: left, behavior: reduced ? 'auto' : 'smooth' });
  }

  function tick() {
    if (!mobile) {
      if (!reduced) {
        vel += (target - pos) * 0.14;
        vel *= 0.76;
        pos += vel;
        if (Math.abs(target - pos) < 0.0004 && Math.abs(vel) < 0.0004) { pos = target; vel = 0; }
      } else {
        pos = target;
      }
      paint();
      updateReadout();
    }
    requestAnimationFrame(tick);
  }

  /* ---------- 滚轮 ---------- */
  stage.addEventListener('wheel', function (e) {
    if (mobile) return;
    if (focusIdx >= 0) return;              // 聚焦时把滚动让给正文
    e.preventDefault();
    var now = Date.now();
    if (now - wheelLock < 120) return;
    wheelLock = now;
    var dir = (e.deltaY || e.deltaX) > 0 ? 1 : -1;
    goTo(Math.round(target) + dir);
  }, { passive: false });

  /* ---------- 拖拽 ---------- */
  var drag = null;
  var suppressClick = false;

  stage.addEventListener('pointerdown', function (e) {
    if (mobile || e.button !== 0) return;
    drag = { x: e.clientX, start: pos, moved: false };
    suppressClick = false;
    stage.classList.add('is-drag');
  });

  stage.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6) drag.moved = true;
    if (!drag.moved) return;
    pos = drag.start - dx / DRAG;
    var n = DATA.length;
    pos = Math.max(-0.4, Math.min(n - 0.6, pos));
    target = pos;
    if (focusIdx >= 0) setFocus(-1);
  });

  function endDrag() {
    if (!drag) return;
    stage.classList.remove('is-drag');
    if (drag.moved) {
      suppressClick = true;
      target = Math.round(pos);
      setTimeout(function () { suppressClick = false; }, 60);
    }
    drag = null;
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  /* ---------- 键盘 ---------- */
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(Math.round(target) + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(Math.round(target) - 1); }
    else if (e.key === 'Home') { e.preventDefault(); goTo(0); }
    else if (e.key === 'End') { e.preventDefault(); goTo(DATA.length - 1); }
    else if (e.key === 'Escape' && focusIdx >= 0) { setFocus(-1); }
  });

  /* ---------- 刻度条 ---------- */
  var rulerDrag = false;
  function rulerPos(e) {
    var rect = ruler.getBoundingClientRect();
    var x = (e.clientX - rect.left - 26) / Math.max(1, rect.width - 52);
    return Math.max(0, Math.min(1, x)) * (DATA.length - 1);
  }
  ruler.addEventListener('pointerdown', function (e) {
    if (mobile) return;
    rulerDrag = true;
    pos = target = rulerPos(e);
    if (focusIdx >= 0) setFocus(-1);
    if (ruler.setPointerCapture) { try { ruler.setPointerCapture(e.pointerId); } catch (err) {} }
  });
  ruler.addEventListener('pointermove', function (e) {
    if (!rulerDrag) return;
    pos = target = rulerPos(e);
  });
  ruler.addEventListener('pointerup', function () {
    if (!rulerDrag) return;
    rulerDrag = false;
    target = Math.round(pos);
  });

  /* ---------- 视图切换 ---------- */
  function setView(v) {
    page.setAttribute('data-view', v);
    viewBtns.forEach(function (b) {
      var on = b.getAttribute('data-view') === v;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (v === 'arc' && mobile) {
      var el = slices[cur];
      if (el) centerMobile(el);
    }
  }
  viewBtns.forEach(function (b) {
    b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
  });

  function buildList() {
    listview.innerHTML = DATA.map(function (m, i) {
      return '' +
        '<button class="m-item" type="button" data-i="' + i + '">' +
          '<span class="m-item__head"><span class="m-item__date">' + esc(m.fullDate) + '</span><span class="m-item__day">' + esc(m.tag.split('·')[0]) + '</span></span>' +
          '<span class="m-item__body"><p>' + esc(m.brief) + '</p></span>' +
          '<span class="m-item__foot">在弧面中查看 →</span>' +
        '</button>';
    }).join('');
    Array.prototype.forEach.call(listview.querySelectorAll('.m-item'), function (btn) {
      btn.addEventListener('click', function () {
        var i = Number(btn.getAttribute('data-i'));
        setView('arc');
        target = pos = i;
        setFocus(i);
      });
    });
  }

  /* ---------- 雨（仅此页，DPR 封顶 1.5） ---------- */
  function initRain() {
    var canvas = document.getElementById('rain');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    var W = 0, H = 0;
    var drops = [];
    function resize() {
      W = canvas.width = Math.floor(window.innerWidth * DPR);
      H = canvas.height = Math.floor(window.innerHeight * DPR);
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      drops = [];
      var count = window.innerWidth < 768 ? 34 : 64;
      for (var i = 0; i < count; i++) {
        drops.push({
          x: Math.random() * W,
          y: Math.random() * H,
          len: (7 + Math.random() * 16) * DPR,
          v: (0.35 + Math.random() * 1.1) * DPR,
          a: 0.04 + Math.random() * 0.12
        });
      }
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1 * DPR;
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i];
        ctx.strokeStyle = 'rgba(214, 232, 255, ' + d.a.toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 2.4 * DPR, d.y + d.len);
        ctx.stroke();
      }
    }
    function loop() {
      if (page.getAttribute('data-view') === 'list' || document.hidden) {
        requestAnimationFrame(loop);
        return;
      }
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i];
        d.y += d.v;
        d.x -= 0.28 * DPR;
        if (d.y - d.len > H) { d.y = -d.len; d.x = Math.random() * W; }
      }
      draw();
      requestAnimationFrame(loop);
    }
    resize();
    window.addEventListener('resize', resize);
    if (reduced) { draw(); } else { loop(); }
  }

  /* ---------- 启动 ---------- */
  build();
  buildRuler();
  buildList();

  mobileMq.addEventListener('change', function (e) {
    mobile = e.matches;
    paint();
  });

  requestAnimationFrame(function () {
    paint();
    updateReadout();
    page.classList.add('is-ready');
    tick();
  });

  if (mobile) {
    deck.addEventListener('scroll', function () {
      var w = deck.clientWidth;
      var center = deck.scrollLeft + w / 2;
      var best = 0, bestD = Infinity;
      slices.forEach(function (el, i) {
        var c = el.offsetLeft + el.clientWidth / 2;
        var d = Math.abs(c - center);
        if (d < bestD) { bestD = d; best = i; }
      });
      if (best !== cur) {
        cur = best;
        updateReadout();
      }
    }, { passive: true });
  }

  initRain();
})();
