/* =============================================================
   瞬间 · 弧面玻璃切片  原型脚本
   —— 数据由构建脚本内联为 JSON，运行时不依赖网络
   ============================================================= */
(function () {
  'use strict';

  var DATA = JSON.parse(document.getElementById('moments-data').textContent);
  var N = DATA.length;

  /* ---------- 3D 常量 ----------
     圆柱半径 R=900，每片 8°：曲率更紧、侧片内收，最外侧 4 片不再被视口切边。
     卡片局部坐标：rotateY(θ) 后 translateZ(R)，即
        x = R·sinθ, z = R·cosθ - R（以弧心为原点）
     deck 预先 translateZ(-R)，使当前片落在 z=0 平面（不变形放大）。
     CSS 里 --radius 必须与 RADIUS 相同（下方会再同步一次）。 */
  var STEP = 8;
  var RADIUS = 900;
  var PUSH_CURRENT = 110;   // 当前片沿法线前移
  var PUSH_FOCUS = 190;     // 聚焦片前移（≈ scale 1.068 @ perspective 3000）
  var PERSPECTIVE = 3000;
  document.documentElement.style.setProperty('--radius', RADIUS + 'px');

  /* 可见范围按视口分档：≥1240 显示左右各 4 片；980–1239 各 3 片；
     更窄各 2 片（≤768 由 CSS scroll-snap 接管，不走进这里）。 */
  function cullLimit() {
    var w = window.innerWidth;
    if (w >= 1240) return 4.45;
    if (w >= 980) return 3.45;
    return 2.45;
  }

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mqMobile = window.matchMedia('(max-width: 768px)');
  var mqNarrow = window.matchMedia('(max-width: 1160px)');

  var stage = document.getElementById('stage');
  var deck = document.getElementById('deck');
  var ruler = document.getElementById('ruler');
  var track = document.getElementById('rulerTrack');
  var cursor = document.getElementById('rulerCursor');
  var bubble = document.getElementById('rulerBubble');
  var readYear = document.getElementById('readoutYear');
  var readMonth = document.getElementById('readoutMonth');
  var readIndex = document.getElementById('readoutIndex');

  var cards = [];

  var state = {
    pos: 0, vel: 0, target: 0,
    cur: 0, focusIdx: 0, focus: false,
    view: 'arc',
    dragging: false, dragStartX: 0, dragStartPos: 0, dragMoved: false,
    lastX: 0, lastT: 0, flickVel: 0,
    suppressClick: false,
    scrolling: false
  };

  /* ---------- 工具 ---------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function wrapIndex(i) { return ((i % N) + N) % N; }

  /* 环形最短距离：把 i - pos 归一化到 (-N/2, N/2]，
     N=33、STEP=8 时圆柱首尾相邻，32 的右边就是 0。 */
  function ringDelta(i, pos) {
    var d = i - pos;
    d = ((d % N) + N) % N;
    if (d > N / 2) d -= N;
    return d;
  }

  /* 取与当前 pos 最近的 i 等价位置（i + k·N），避免闭环时整圈甩动 */
  function nearestWrap(i, ref) {
    return i + Math.round((ref - i) / N) * N;
  }

  function styleProp(el, prop, value, key) {
    if (el[key] !== value) { el.style[prop] = value; el[key] = value; }
  }
  function setVisibility(el, on) {
    var v = on ? 'visible' : 'hidden';
    if (el._visStyle !== v) { el.style.visibility = v; el._visStyle = v; }
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 正文里内嵌的 <img>（非 medium 字段）也包进 .f-media，
     限宽 + 加载失败显示占位，避免撑破卡片 */
  function wrapInlineImages(root) {
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll('img'), function (img) {
      if (img.closest('.f-media') || img.closest('.b-thumb')) return;
      var wrap = document.createElement('span');
      wrap.className = 'f-media';
      var ph = document.createElement('i');
      ph.className = 'f-media__ph';
      ph.textContent = '影像未能载入';
      img.parentNode.insertBefore(wrap, img);
      wrap.appendChild(img);
      wrap.appendChild(ph);
      img.addEventListener('error', function () { wrap.classList.add('is-broken'); });
    });
  }

  /* ---------- 构建切片 ---------- */
  function makeCard(m, i) {
    var el = document.createElement('div');
    el.className = 'slice';
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.dataset.i = i;
    el.dataset.name = m.name;
    el.setAttribute('aria-label', m.dateLabel + '，' + m.snippet);
    el.style.setProperty('--age', m.age);
    el.style.setProperty('--warm', m.warm);

    var thumb = '';
    if (m.photos.length) {
      thumb = '<div class="b-thumb">' +
        '<img src="' + esc(m.photos[0]) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
        '<i class="b-thumb__ph">影</i></div>';
    }

    var media = '';
    for (var k = 0; k < m.photos.length && k < 3; k++) {
      media += '<span class="f-media">' +
        '<img src="' + esc(m.photos[k]) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
        '<i class="f-media__ph">影像未能载入</i></span>';
    }

    el.innerHTML =
      '<span class="slice__edge"></span>' +
      '<span class="slice__tint slice__tint--cold"></span>' +
      '<span class="slice__tint slice__tint--warm"></span>' +
      '<span class="slice__glass"></span>' +
      '<span class="slice__sheen"></span>' +

      '<div class="slice__brief">' +
        '<span class="b-year">' + esc(m.year) + '</span>' +
        '<span class="b-md">' + esc(m.md) + '</span>' +
        '<span class="b-sub">' + esc(m.weekday) + ' · ' + esc(m.hm) + '</span>' +
        '<p class="b-text">' + esc(m.snippet) + '</p>' +
        thumb +
      '</div>' +

      '<div class="slice__full">' +
        '<div class="f-head">' +
          '<span class="f-date">' + esc(m.year) + '.' + esc(m.mm) + '.' + esc(m.dd) + '</span>' +
          '<span class="f-sub">' + esc(m.weekday) + ' · ' + esc(m.hm) + '</span>' +
        '</div>' +
        '<div class="f-rule"></div>' +
        '<div class="slice__scroll" tabindex="0">' +
          '<div class="f-body">' + m.html + '</div>' +
          media +
        '</div>' +
        '<div class="f-foot">' +
          '<span>♡ ' + m.upvote + '</span>' +
          '<span>评论 ' + m.comments + '</span>' +
          '<span class="sp"></span>' +
          '<span class="f-count">第 ' + String(i + 1).padStart(2, '0') + ' / ' + N + ' 片</span>' +
          '<a class="f-link" href="https://yijianhao.cn/moments/' + encodeURIComponent(m.name) + '" target="_blank" rel="noopener">原文 ↗</a>' +
        '</div>' +
      '</div>';

    wrapInlineImages(el.querySelector('.slice__full'));

    el.querySelectorAll('img').forEach(function (img) {
      img.addEventListener('error', function () {
        var box = img.closest('.b-thumb, .f-media');
        if (box) box.classList.add('is-broken');
      });
    });

    return el;
  }

  DATA.forEach(function (m, i) { var el = makeCard(m, i); deck.appendChild(el); cards.push(el); });

  /* ---------- 状态应用 ---------- */
  function applyClasses() {
    for (var i = 0; i < N; i++) {
      var el = cards[i];
      var f = state.focus && i === state.focusIdx;
      if (el._focus !== f) { el.classList.toggle('is-focus', f); el._focus = f; }
      var c = i === state.cur;
      if (el._cur !== c) {
        el.setAttribute('aria-current', c ? 'true' : 'false');
        el._cur = c;
      }
    }
    document.body.classList.toggle('is-focused', state.focus);
  }

  function updateReadout(i) {
    var m = DATA[i];
    if (!m) return;
    readYear.textContent = m.year;
    readMonth.textContent = m.mm;
    readIndex.textContent = String(i + 1).padStart(2, '0') + ' / ' + N;
    bubble.textContent = m.year + '.' + m.mm;
    ruler.setAttribute('aria-valuenow', i + 1);
    ruler.setAttribute('aria-valuetext', m.dateLabel);
  }

  function updateHash(i) {
    var h = '#moment-' + DATA[i].name;
    if (location.hash === h) return;
    try { history.replaceState(null, '', h); }
    catch (e) { try { location.hash = h; } catch (_) {} }
  }

  function idxFromHash() {
    var m = /^#moment-(.+)$/.exec(location.hash || '');
    if (!m) return -1;
    var n;
    try { n = decodeURIComponent(m[1]); } catch (e) { n = m[1]; }
    for (var i = 0; i < N; i++) if (DATA[i].name === n) return i;
    return -1;
  }

  /* ---------- 渲染 ---------- */
  function paint() {
    if (state.view !== 'arc') return;

    var cur = wrapIndex(Math.round(state.pos));
    if (cur !== state.cur) {
      state.cur = cur;
      if (!state.focus) state.focusIdx = cur;
      applyClasses();
      updateReadout(cur);
      updateHash(cur);
    }

    var mobile = mqMobile.matches;
    if (cursor) {
      var left = (N > 1 ? (clamp(state.pos, 0, N - 1) / (N - 1)) * 100 : 0) + '%';
      styleProp(cursor, 'left', left, '_left');
    }

    if (mobile) return;   // 移动端交给 CSS + 原生滚动

    var cull = cullLimit();

    for (var i = 0; i < N; i++) {
      var el = cards[i];
      var d = ringDelta(i, state.pos);   // 环形最短距离，闭环首尾相邻
      var ad = Math.abs(d);

      if (reduceMotion) {
        var show = state.focus ? (i === state.focusIdx) : (i === state.cur);
        styleProp(el, 'transform', 'translate(-50%,-50%)', '_tf');
        styleProp(el, 'opacity', show ? '1' : '0', '_op');
        setVisibility(el, show);
        styleProp(el, 'pointerEvents', show ? 'auto' : 'none', '_pe');
        el._vis = show;
        continue;
      }

      if (ad > cull) {
        if (el._vis !== false) {
          setVisibility(el, false);
          styleProp(el, 'opacity', '0', '_op');
          styleProp(el, 'pointerEvents', 'none', '_pe');
          el._vis = false;
        }
        continue;
      }
      el._vis = true;

      var th = d * STEP;
      var isCur = (i === state.cur);
      var push = isCur ? (state.focus ? PUSH_FOCUS : PUSH_CURRENT) : -Math.min(ad, 4) * 9;
      var scale = isCur ? 1 : Math.max(0.895, 1 - ad * 0.026);
      var op = Math.max(0.10, 1 - ad * 0.155);
      if (state.focus && !isCur) op *= 0.52;

      setVisibility(el, true);
      styleProp(el, 'opacity', op.toFixed(3), '_op');
      styleProp(el, 'pointerEvents', op > 0.34 ? 'auto' : 'none', '_pe');
      styleProp(el, 'transform',
        'translate(-50%,-50%) rotateY(' + th.toFixed(2) + 'deg) translateZ(' +
        (RADIUS + push) + 'px) scale(' + scale.toFixed(3) + ')', '_tf');
    }
  }

  /* ---------- 弹簧 ---------- */
  var rafId = 0;
  var REST_DIST = 0.004;   // 约 0.03°，肉眼不可见
  var REST_VEL = 0.004;

  function scheduleFrame() {
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  function loop() {
    rafId = 0;
    var animating = false;

    if (!state.dragging) {
      state.vel += (state.target - state.pos) * 0.14;
      state.vel *= 0.755;
      state.pos += state.vel;
      if (Math.abs(state.target - state.pos) < REST_DIST && Math.abs(state.vel) < REST_VEL) {
        state.pos = state.target;
        state.vel = 0;
        // 静止时把等价位置折回 [0, N)，避免 pos 无限增大；环形映射下画面不变
        var turns = Math.floor(state.pos / N);
        if (turns !== 0) { state.pos -= turns * N; state.target -= turns * N; }
      } else {
        animating = true;
      }
    }

    if (window.__moments) window.__moments.frames++;
    paint();
    if (animating) scheduleFrame();
  }

  /* ---------- 导航 ---------- */
  function goTo(i, opts) {
    i = Math.round(i);
    if (mqMobile.matches) {
      i = wrapIndex(i);
      state.target = i;
    } else {
      // 选与当前 pos 最近的等价位置：32 再往右 → 33（视觉等于 0），而不是甩回 0
      state.target = nearestWrap(i, state.pos);
    }
    var fi = wrapIndex(state.target);
    if (state.focus) { state.focusIdx = fi; applyClasses(); }
    if (opts && opts.focus) { state.focus = true; state.focusIdx = fi; applyClasses(); }
    if (mqMobile.matches) scrollToCard(fi);
    scheduleFrame();
  }

  function setFocus(on) {
    state.focus = on;
    state.focusIdx = state.cur;
    applyClasses();
    scheduleFrame();
  }

  function scrollToCard(i) {
    if (!mqMobile.matches) return;
    var el = cards[wrapIndex(i)];
    var left = el.offsetLeft - (deck.clientWidth - el.offsetWidth) / 2;
    state.scrolling = true;
    deck.scrollTo({ left: left, behavior: reduceMotion ? 'auto' : 'smooth' });
    setTimeout(function () { state.scrolling = false; }, 520);
  }

  /* ---------- 点击 ---------- */
  deck.addEventListener('click', function (e) {
    if (state.suppressClick) { state.suppressClick = false; return; }
    var sel = window.getSelection();
    if (sel && sel.toString().length > 0) return;
    if (e.target.closest('.f-link')) return;
    var card = e.target.closest('.slice');
    if (!card) return;
    var i = parseInt(card.dataset.i, 10);

    if (i !== state.cur) {
      goTo(i, { focus: true });          // 点击它片：转向前台并展开
    } else {
      setFocus(!state.focus);            // 点击当前片：展开 / 收起
    }
  });

  deck.addEventListener('keydown', function (e) {
    var card = e.target.closest('.slice');
    if (!card) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      if (e.target.closest('.f-link')) return;
      e.preventDefault();
      var i = parseInt(card.dataset.i, 10);
      if (i !== state.cur) goTo(i, { focus: true });
      else setFocus(!state.focus);
    }
  });

  /* 焦点落到某片时，把它带到前台 */
  deck.addEventListener('focusin', function (e) {
    var card = e.target.closest('.slice');
    if (!card) return;
    var i = parseInt(card.dataset.i, 10);
    if (i !== state.cur && i !== state.target) goTo(i);
  });

  /* ---------- 滚轮 ---------- */
  var wheelAcc = 0, wheelLock = 0;
  window.addEventListener('wheel', function (e) {
    if (state.view !== 'arc') return;
    if (mqMobile.matches) return;

    var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    var dx = e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX;
    var d = Math.abs(dx) > Math.abs(dy) ? dx : dy;

    // 聚焦态：正文可滚动时优先滚正文
    if (state.focus) {
      var sc = cards[state.focusIdx] && cards[state.focusIdx].querySelector('.slice__scroll');
      if (sc) {
        var top = sc.scrollTop <= 0;
        var bottom = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1;
        if ((d > 0 && !bottom) || (d < 0 && !top)) return;
      }
    }

    e.preventDefault();
    var now = performance.now();
    if (now - wheelLock < 75) { wheelAcc = 0; return; }

    wheelAcc += d;
    if (Math.abs(wheelAcc) >= 46) {
      goTo(state.target + Math.sign(wheelAcc));
      wheelAcc = 0;
      wheelLock = now;
    }
  }, { passive: false });

  /* ---------- 拖拽舞台 ---------- */
  stage.addEventListener('pointerdown', function (e) {
    if (mqMobile.matches || state.view !== 'arc') return;
    if (e.button !== 0) return;
    if (e.target.closest('.slice__scroll')) return;   // 让正文可选择
    if (e.target.closest('.f-link')) return;
    state.dragging = true;
    state.dragMoved = false;
    state.dragStartX = e.clientX;
    state.dragStartPos = state.pos;
    state.target = state.pos;
    state.vel = 0;
    state.lastX = e.clientX;
    state.lastT = performance.now();
    state.flickVel = 0;
    stage.classList.add('is-dragging');
    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  });

  stage.addEventListener('pointermove', function (e) {
    if (!state.dragging) return;
    var dx = e.clientX - state.dragStartX;
    if (Math.abs(dx) > 5) state.dragMoved = true;
    var now = performance.now();
    var dt = Math.max(now - state.lastT, 8);
    state.flickVel = (e.clientX - state.lastX) / dt;   // px/ms
    state.lastX = e.clientX;
    state.lastT = now;

    var stepPx = 150;   // R=900 / STEP=8 时相邻片屏幕位移约 125–150px，拖拽接近 1:1
    state.pos = state.dragStartPos - dx / stepPx;   // 不夹取端点，闭环可连续滚过 32→0
    state.target = state.pos;
    scheduleFrame();
  });

  function endDrag(e) {
    if (!state.dragging) return;
    state.dragging = false;
    stage.classList.remove('is-dragging');
    if (state.dragMoved) {
      state.suppressClick = true;
      setTimeout(function () { state.suppressClick = false; }, 60);
    }
    // 甩动惯性：只认 90ms 内的最后速度，且最多 +-2.5 片
    var stale = (performance.now() - state.lastT) > 90;
    var momentum = stale ? 0 : clamp(-state.flickVel * 2.2, -2.5, 2.5);
    state.target = Math.round(state.pos + momentum);   // 保留连续位置，闭环自然吸附
    if (state.focus) { state.focusIdx = wrapIndex(state.target); applyClasses(); }
    state.vel = 0;
    scheduleFrame();
    try { stage.releasePointerCapture(e.pointerId); } catch (_) {}
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  /* ---------- 键盘 ---------- */
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (state.view === 'list') { setView('arc'); return; }
      if (state.focus) { setFocus(false); return; }
      return;
    }
    if (state.view !== 'arc') return;
    if (e.target.closest && e.target.closest('input,textarea')) return;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goTo(state.target + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goTo(state.target - 1);
    } else if (e.key === 'Home') {
      e.preventDefault(); goTo(0);
    } else if (e.key === 'End') {
      e.preventDefault(); goTo(N - 1);
    }
  });

  /* ---------- 时间刻度 ---------- */
  (function buildRuler() {
    var inner = document.getElementById('rulerTicks');
    DATA.forEach(function (m, i) {
      var p = (N > 1 ? i / (N - 1) : 0) * 100;
      var t = document.createElement('i');
      t.className = 'tick' + (m.isYearStart ? ' tick--year' : '');
      t.style.left = p + '%';
      inner.appendChild(t);
      if (m.isYearStart) {
        var l = document.createElement('b');
        l.className = 'tick__label';
        l.textContent = m.year;
        l.style.left = p + '%';
        inner.appendChild(l);
      }
    });
  })();

  var rulerDrag = false;
  var rulerRect = null;   // 按下时缓存一次，pointermove 不再反复 getBoundingClientRect
  function rulerSet(clientX) {
    var r = rulerRect || track.getBoundingClientRect();
    var f = clamp((clientX - r.left) / r.width, 0, 1);
    state.pos = f * (N - 1);
    state.target = state.pos;
    state.vel = 0;
    scheduleFrame();
  }
  ruler.addEventListener('pointerdown', function (e) {
    if (state.view !== 'arc') return;
    rulerDrag = true;
    rulerRect = track.getBoundingClientRect();
    ruler.setPointerCapture(e.pointerId);
    rulerSet(e.clientX);
    e.preventDefault();
  });
  ruler.addEventListener('pointermove', function (e) {
    if (rulerDrag) rulerSet(e.clientX);
  });
  ruler.addEventListener('pointerup', function (e) {
    if (!rulerDrag) return;
    rulerDrag = false;
    rulerRect = null;
    state.target = clamp(Math.round(state.pos), 0, N - 1);
    if (state.focus) { state.focusIdx = wrapIndex(state.target); applyClasses(); }
    if (mqMobile.matches) scrollToCard(state.target);
    scheduleFrame();
    try { ruler.releasePointerCapture(e.pointerId); } catch (_) {}
  });
  ruler.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(state.target + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(state.target - 1); }
  });

  /* ---------- 列表视图 ---------- */
  (function buildList() {
    var list = document.getElementById('list');
    var frag = document.createDocumentFragment();
    DATA.forEach(function (m, i) {
      var b = document.createElement('article');
      b.className = 'bubble';
      b.id = 'moment-' + m.name;
      b.dataset.i = i;
      b.setAttribute('role', 'button');
      b.setAttribute('tabindex', '0');
      var media = '';
      for (var k = 0; k < m.photos.length && k < 4; k++) {
        media += '<span class="f-media"><img src="' + esc(m.photos[k]) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"><i class="f-media__ph">影</i></span>';
      }
      b.innerHTML =
        '<div class="bubble__head"><span class="bubble__date">' + esc(m.dateLabel) + '</span>' +
        '<span class="bubble__day">' + esc(m.hm) + '</span></div>' +
        '<div class="bubble__body">' + m.html + '</div>' +
        (media ? '<div class="bubble__media">' + media + '</div>' : '') +
        '<div class="bubble__foot">♡ ' + m.upvote + '　评论 ' + m.comments + '</div>';
      wrapInlineImages(b);
      b.querySelectorAll('img').forEach(function (img) {
        img.addEventListener('error', function () {
          var box = img.closest('.f-media'); if (box) box.classList.add('is-broken');
        });
      });
      b.addEventListener('click', function () {
        setView('arc');
        goTo(i, { focus: true });
      });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault(); setView('arc'); goTo(i, { focus: true });
        }
      });
      frag.appendChild(b);
    });
    list.appendChild(frag);
  })();

  /* ---------- 氛围层：Canvas 2D 雨 / 灯锥 / 湿地 ----------
     与卡片弹簧完全解耦：本层有自己的 rAF（可常驻），卡片静止后
     window.__moments.isRunning() 仍是 false。 */
  var atm = (function () {
    var canvas = document.getElementById('rainCanvas');
    if (!canvas) return null;
    var ctx = canvas.getContext('2d');
    if (!ctx) { document.body.classList.add('no-rain-canvas'); return null; }

    function mulberry32(a) {
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        var t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    var reduce = reduceMotion;
    var lowEnd = (navigator.hardwareConcurrency || 8) <= 4;
    var targetFps = lowEnd ? 30 : 60;
    var frameMs = 1000 / targetFps;
    var DPR_CAP_MOBILE = 1.5;
    var DPR_CAP_DESKTOP = 2;
    var MAX_PARTICLES = 450;
    var MAX_RIPPLES = 220;

    var W = 0, H = 0, DPR = 1;
    var groundTop = 0, groundBottom = 0;
    var stageBox = { left: 0, top: 0, width: 0, height: 0 };
    var timeMs = 0;
    var seed = 0x5EEDBEEF;
    var buildRng = mulberry32(seed);
    var runRng = mulberry32(0x9E3779B9);
    var layers = [];
    var counts = { far: 0, mid: 0, near: 0, total: 0 };
    var ripples = new Array(MAX_RIPPLES);
    var rippleHead = 0;
    var lamp = { x: 0, y: 0, axis: 0, half: 0, ax: 0, ay: 1, cosHalf: 0 };
    var palette = [];
    var lampSprite = null, shadowSprite = null, reflectSprite = null;
    var volActive = false;          // WebGL 体积光接管时，关掉 2D 灯锥避免双份光
    var rafId = 0, lastDrawTs = 0, draws = 0, litNow = 0;
    var fpsAcc = 0, fpsFrames = 0, measuredFps = 0;
    var lastDrawnAt = 0, lastDrawMs = 0, drawMsAcc = 0;

    for (var ri = 0; ri < MAX_RIPPLES; ri++) {
      ripples[ri] = { x: 0, y: 0, age: 0, life: 0, active: false, warm: 0 };
    }

    var LAYER_CFG = [
      { key: 'far', base: 300, lenMin: 6, lenMax: 14, wMin: 1, wMax: 1, aMin: .06, aMax: .14, sMin: 420, sMax: 620, segs: 1 },
      { key: 'mid', base: 110, lenMin: 16, lenMax: 34, wMin: 1.2, wMax: 1.2, aMin: .10, aMax: .22, sMin: 700, sMax: 1000, segs: 1 },
      { key: 'near', base: 16, lenMin: 40, lenMax: 90, wMin: 1.8, wMax: 2.4, aMin: .18, aMax: .30, sMin: 1200, sMax: 1600, segs: 4 }
    ];

    function buildPalette() {
      palette.length = 0;
      for (var i = 0; i < 32; i++) {
        var t = i / 31;
        var r = Math.round(200 + 55 * t);
        var g = Math.round(220 - 24 * t);
        var b = Math.round(245 - 105 * t);
        palette.push('rgb(' + r + ',' + g + ',' + b + ')');
      }
    }

    function updateLamp() {
      lamp.x = W * 0.29;
      lamp.y = H * 0.185;
      lamp.axis = 0.20;          // 向右偏约 11.5°
      lamp.half = 0.26;          // 半张角约 15°
      lamp.ax = Math.sin(lamp.axis);
      lamp.ay = Math.cos(lamp.axis);
      lamp.cosHalf = Math.cos(lamp.half);
    }

    /* 灯锥判定：向量与灯轴夹角 + 距离衰减。
       dy<0（光源上方）直接 0；cos 夹角小于 cos(半张角) 直接 0；
       中心 1、边缘 0，并用 smoothstep 柔化。 */
    function lampFactor(x, y) {
      var dx = x - lamp.x;
      var dy = y - lamp.y;
      if (dy < 0) return 0;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 0.0001) return 1;
      var proj = dx * lamp.ax + dy * lamp.ay;
      if (proj <= 0) return 0;
      var cosA = proj / dist;
      if (cosA <= lamp.cosHalf) return 0;
      var radial = (cosA - lamp.cosHalf) / (1 - lamp.cosHalf);
      radial = radial * radial * (3 - 2 * radial);
      var fall = 1 - dist / (H * 1.45);
      if (fall < 0) fall = 0;
      return radial * (0.42 + 0.58 * fall);
    }

    function makeParticle(cfg, rng) {
      var p = { x: 0, y: 0, len: 0, w: 0, alpha: 0, speed: 0, wind: 0, phase: 0, gust: 0, landY: 0, dx: 0, dy: 1 };
      p.len = cfg.lenMin + rng() * (cfg.lenMax - cfg.lenMin);
      p.w = cfg.wMin + rng() * (cfg.wMax - cfg.wMin);
      p.alpha = cfg.aMin + rng() * (cfg.aMax - cfg.aMin);
      p.speed = cfg.sMin + rng() * (cfg.sMax - cfg.sMin);
      p.wind = (8 + rng() * 4) * Math.PI / 180;
      p.gust = (0.25 + rng() * 0.5) * Math.PI / 180;
      p.phase = rng() * Math.PI * 2;
      p.landY = groundTop + 6 + rng() * Math.max(1, groundBottom - groundTop - 12);
      p.x = rng() * W;
      p.y = rng() * p.landY;
      return p;
    }

    function buildParticles() {
      var areaScale = clamp((W * H) / (1440 * 900), 0.62, 1.25);
      var farN = Math.round(300 * areaScale);
      var midN = Math.round(110 * areaScale);
      var nearN = clamp(Math.round(16 * areaScale), 14, 18);
      var total = farN + midN + nearN;
      if (total > MAX_PARTICLES) {
        var k = MAX_PARTICLES / total;
        farN = Math.round(farN * k);
        midN = Math.round(midN * k);
        nearN = clamp(Math.round(nearN * k), 14, 18);
      }
      if (W <= 768) {                       // 移动端数量减半
        farN = Math.round(farN / 2);
        midN = Math.round(midN / 2);
        nearN = Math.round(nearN / 2);
      }
      if (lowEnd) {                         // 低端机再减 40%
        farN = Math.round(farN * 0.6);
        midN = Math.round(midN * 0.6);
        nearN = Math.round(nearN * 0.6);
      }
      while (farN + midN + nearN > MAX_PARTICLES && farN > 0) farN--;
      counts.far = farN; counts.mid = midN; counts.near = nearN;
      counts.total = farN + midN + nearN;

      buildRng = mulberry32(seed);
      layers.length = 0;
      for (var c = 0; c < LAYER_CFG.length; c++) {
        var cfg = LAYER_CFG[c];
        var n = cfg.key === 'far' ? farN : (cfg.key === 'mid' ? midN : nearN);
        var parts = new Array(n);
        for (var i = 0; i < n; i++) parts[i] = makeParticle(cfg, buildRng);
        layers.push({ cfg: cfg, parts: parts });
      }
    }

    function spawnRipple(x, y) {
      if (y < groundTop || y > groundBottom) return;   // 只在湿地面反光带
      var r = ripples[rippleHead];
      rippleHead = (rippleHead + 1) % MAX_RIPPLES;
      r.x = x; r.y = y; r.age = 0;
      r.life = 0.25 + runRng() * 0.15;
      r.warm = lampFactor(x, y);
      r.active = true;
    }

    function updateRipples(dt) {
      for (var i = 0; i < MAX_RIPPLES; i++) {
        var r = ripples[i];
        if (!r.active) continue;
        r.age += dt;
        if (r.age >= r.life) r.active = false;
      }
    }

    function update(dt) {
      timeMs += dt * 1000;
      var t = timeMs;
      for (var li = 0; li < layers.length; li++) {
        var parts = layers[li].parts;
        for (var j = 0; j < parts.length; j++) {
          var p = parts[j];
          var ang = p.wind + Math.sin(t * 0.001 + p.phase) * p.gust;
          p.dx = Math.sin(ang);
          p.dy = Math.cos(ang);
          p.x += p.dx * p.speed * dt;
          p.y += p.dy * p.speed * dt;
          if (p.x > W + 64) p.x -= W + 128;
          else if (p.x < -64) p.x += W + 128;
          if (p.y >= p.landY) {
            spawnRipple(p.x, p.landY);
            p.landY = groundTop + 6 + runRng() * Math.max(1, groundBottom - groundTop - 12);
            p.x = runRng() * W;
            p.y = -runRng() * H * 0.22 - 8;
          }
        }
      }
      updateRipples(dt);
    }

    function drawRipples() {
      ctx.lineWidth = 0.9;
      for (var i = 0; i < MAX_RIPPLES; i++) {
        var r = ripples[i];
        if (!r.active) continue;
        var t = r.age / r.life;
        var radius = 3 + 11 * t;
        var a = 0.35 * (1 - t);
        var ci = (r.warm * 31 + 0.5) | 0;
        if (ci > 31) ci = 31;
        ctx.strokeStyle = palette[ci];
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, radius * 1.25, radius * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    function drawRain() {
      ctx.lineCap = 'round';
      litNow = 0;
      for (var li = 0; li < layers.length; li++) {
        var layer = layers[li];
        var cfg = layer.cfg;
        var parts = layer.parts;
        var near = cfg.key === 'near';
        for (var j = 0; j < parts.length; j++) {
          var p = parts[j];
          var midX = p.x - p.dx * p.len * 0.5;
          var midY = p.y - p.dy * p.len * 0.5;
          var f = lampFactor(midX, midY);
          if (f > 0.15) litNow++;
          var ci = (f * 31 + 0.5) | 0;
          if (ci > 31) ci = 31;
          var a = p.alpha * (1 + 0.4 * f);          // 灯锥内亮度 +40%
          if (a > 1) a = 1;
          ctx.strokeStyle = palette[ci];
          var tailX = p.x - p.dx * p.len;
          var tailY = p.y - p.dy * p.len;
          ctx.lineWidth = p.w;
          if (near) {
            for (var s = 0; s < cfg.segs; s++) {
              var t0 = s / cfg.segs, t1 = (s + 1) / cfg.segs;
              ctx.globalAlpha = a * (0.18 + 0.82 * t1);   // 尾淡头亮，模拟竖向虚化
              ctx.beginPath();
              ctx.moveTo(tailX + (p.x - tailX) * t0, tailY + (p.y - tailY) * t0);
              ctx.lineTo(tailX + (p.x - tailX) * t1, tailY + (p.y - tailY) * t1);
              ctx.stroke();
            }
            ctx.globalAlpha = a * 0.10;
            ctx.lineWidth = p.w * 2.6;
            ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(p.x, p.y); ctx.stroke();
          } else {
            ctx.globalAlpha = a;
            ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(p.x, p.y); ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1;
      ctx.lineCap = 'butt';
    }

    function roundRectPath(g, x, y, w, h, r) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.lineTo(x + w - r, y);
      g.quadraticCurveTo(x + w, y, x + w, y + r);
      g.lineTo(x + w, y + h);
      g.lineTo(x, y + h);
      g.lineTo(x, y + r);
      g.quadraticCurveTo(x, y, x + r, y);
      g.closePath();
    }

    function buildShadowSprite() {
      var c = document.createElement('canvas');
      c.width = 256; c.height = 96;
      var g = c.getContext('2d');
      if (!g) { shadowSprite = null; return; }
      g.save();
      g.translate(128, 48);
      g.scale(1, 0.42);
      var rad = g.createRadialGradient(0, 0, 2, 0, 0, 120);
      rad.addColorStop(0, 'rgba(0,0,0,.86)');
      rad.addColorStop(0.48, 'rgba(0,0,0,.46)');
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rad;
      g.beginPath(); g.arc(0, 0, 120, 0, Math.PI * 2); g.fill();
      g.restore();
      shadowSprite = c;
    }

    function buildReflectSprite() {
      var c = document.createElement('canvas');
      c.width = 240; c.height = 320;
      var g = c.getContext('2d');
      if (!g) { reflectSprite = null; return; }
      var grad = g.createLinearGradient(0, 0, 0, 320);
      grad.addColorStop(0, 'rgba(232,242,255,.98)');
      grad.addColorStop(0.10, 'rgba(208,226,252,.58)');
      grad.addColorStop(0.30, 'rgba(166,196,236,.20)');
      grad.addColorStop(0.62, 'rgba(134,168,212,.055)');
      grad.addColorStop(1, 'rgba(120,152,196,0)');
      g.filter = 'blur(6px)';
      g.fillStyle = grad;
      roundRectPath(g, 16, 0, 208, 310, 24);
      g.fill();
      g.filter = 'none';
      /* 玻璃片的亮顶边 + 两条侧边，倒影才有“卡片”轮廓而不是一团雾。 */
      g.globalCompositeOperation = 'lighter';
      var top = g.createLinearGradient(0, 0, 240, 0);
      top.addColorStop(0, 'rgba(255,255,255,0)');
      top.addColorStop(0.12, 'rgba(214,232,255,.18)');
      top.addColorStop(0.5, 'rgba(255,255,255,.46)');
      top.addColorStop(0.88, 'rgba(214,232,255,.18)');
      top.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = top;
      g.fillRect(20, 4, 200, 2.4);
      var sideL = g.createLinearGradient(0, 0, 0, 220);
      sideL.addColorStop(0, 'rgba(190,216,250,.26)');
      sideL.addColorStop(1, 'rgba(190,216,250,0)');
      g.fillStyle = sideL;
      g.fillRect(24, 8, 1.8, 212);
      g.fillRect(214, 8, 1.8, 212);
      g.globalCompositeOperation = 'source-over';
      reflectSprite = c;
    }

    function buildLampSprite() {
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(W));
      c.height = Math.max(1, Math.round(H));
      var g = c.getContext('2d');
      if (!g) { lampSprite = null; return; }
      var dist = Math.sqrt(W * W + H * H) * 1.25;
      var x1 = lamp.x + Math.sin(lamp.axis - lamp.half) * dist;
      var y1 = lamp.y + Math.cos(lamp.axis - lamp.half) * dist;
      var x2 = lamp.x + Math.sin(lamp.axis + lamp.half) * dist;
      var y2 = lamp.y + Math.cos(lamp.axis + lamp.half) * dist;

      g.globalCompositeOperation = 'lighter';
      var grad = g.createLinearGradient(
        lamp.x, lamp.y,
        lamp.x + lamp.ax * dist * 0.88, lamp.y + lamp.ay * dist * 0.88
      );
      grad.addColorStop(0, 'rgba(255,226,182,.17)');
      grad.addColorStop(0.26, 'rgba(255,205,142,.095)');
      grad.addColorStop(0.64, 'rgba(255,188,118,.032)');
      grad.addColorStop(1, 'rgba(255,178,108,0)');
      g.fillStyle = grad;
      g.filter = 'blur(16px)';   // 把几何直边先柔化，再用噪声擦出缺口
      g.beginPath(); g.moveTo(lamp.x, lamp.y); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.fill();
      g.filter = 'none';

      var rg = g.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, Math.max(90, H * 0.22));
      rg.addColorStop(0, 'rgba(255,232,190,.18)');
      rg.addColorStop(0.42, 'rgba(255,208,150,.07)');
      rg.addColorStop(1, 'rgba(255,196,136,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(lamp.x, lamp.y, Math.max(90, H * 0.22), 0, Math.PI * 2); g.fill();

      /* 在锥体边缘擦出噪声缺口，避免两条笔直的几何边。 */
      g.globalCompositeOperation = 'destination-out';
      var nrng = mulberry32(0xA17C0DE);
      for (var k = 0; k < 88; k++) {
        var side = (k & 1) ? 1 : -1;
        var d = dist * (0.14 + 0.74 * nrng());
        var a = lamp.axis + side * lamp.half * (0.78 + 0.28 * nrng());
        var ex = lamp.x + Math.sin(a) * d;
        var ey = lamp.y + Math.cos(a) * d;
        var rr = 12 + 40 * nrng();
        g.globalAlpha = 0.12 + 0.30 * nrng();
        g.beginPath(); g.arc(ex, ey, rr, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      lampSprite = c;
    }

    function measureStage() {
      var r = stage.getBoundingClientRect();   // 只在 resize / 视图切换调用，帧内 0 次
      stageBox.left = r.left; stageBox.top = r.top;
      stageBox.width = r.width; stageBox.height = r.height;
    }

    function drawGround() {
      if (!stageBox.width || !shadowSprite || !reflectSprite) return;
      if (mqMobile.matches || state.view !== 'arc') return;

      var cx = stageBox.left + stageBox.width * 0.5;
      var oy = stageBox.top + stageBox.height * 0.44;
      var cy = stageBox.top + stageBox.height * 0.47;
      var cull = cullLimit();
      var focusIdx = state.focus ? state.focusIdx : -1;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, groundTop, W, groundBottom - groundTop);
      ctx.clip();

      for (var i = 0; i < N; i++) {
        var d = ringDelta(i, state.pos);
        var ad = Math.abs(d);
        if (ad > cull) continue;
        if (reduce && i !== (state.focus ? state.focusIdx : state.cur)) continue;

        var isCur = i === state.cur;
        var isFocusCard = i === focusIdx;
        var th = d * STEP * Math.PI / 180;
        var push = isCur ? (isFocusCard ? PUSH_FOCUS : PUSH_CURRENT) : -Math.min(ad, 4) * 9;
        var cz = -RADIUS + (RADIUS + push) * Math.cos(th);
        var ps = PERSPECTIVE / (PERSPECTIVE - cz);
        var wx = (RADIUS + push) * Math.sin(th);
        var sx = cx + wx * ps;
        var sy = oy + (cy - oy) * ps;
        var cssScale = isCur ? 1 : Math.max(0.895, 1 - ad * 0.026);
        var wCss, hCss;
        if (isFocusCard) {
          wCss = clamp(432, W * 0.36, 520);
          hCss = clamp(452, H * 0.60, 552);
        } else {
          wCss = 320;
          hCss = clamp(352, H * 0.50, 420);
        }
        var cardW = wCss * ps * cssScale;
        var cardH = hCss * ps * cssScale;
        var bottom = sy + cardH * 0.5;
        var bandY = Math.max(bottom + 1, groundTop);
        if (bandY >= groundBottom) continue;

        var op = Math.max(0.10, 1 - ad * 0.155);
        if (state.focus && !isCur) op *= 0.52;

        var shW = cardW * 0.84;
        var shH = Math.max(16, cardW * 0.13);
        var shAlpha = isFocusCard ? 0.58 : (isCur ? 0.40 : 0.20 * op);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = shAlpha;
        ctx.drawImage(shadowSprite, sx - shW * 0.5, bandY - shH * 0.42, shW, shH);

        var stretch = isFocusCard ? 1.95 : (1.65 + (i % 4) * 0.14);
        var refH = cardH * stretch;
        var sway = Math.sin(timeMs * 0.00055 + i * 1.7) * 1.5;   // ±1.5px
        var refAlpha = isFocusCard ? 0.18 : (isCur ? 0.12 : 0.10);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = refAlpha;
        ctx.drawImage(reflectSprite, sx - cardW * 0.5 + sway, bandY + 1, cardW, refH);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.restore();
    }

    function drawFrame() {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      drawGround();

      /* 画布本身是透明层，暖色光用 source-over 叠上来已经是“加光”效果；
         这里不用全屏 addition 合成，省掉一次昂贵的逐像素 add（实测 60fps 的关键）。 */
      ctx.globalCompositeOperation = 'source-over';
      if (lampSprite && !volActive) {
        ctx.globalAlpha = reduce ? 0.94 : (0.92 + 0.08 * Math.sin(timeMs * 0.0011));
        ctx.drawImage(lampSprite, 0, 0, W, H);
      }
      ctx.globalAlpha = 1;
      drawRipples();
      drawRain();
      ctx.globalCompositeOperation = 'source-over';
      draws++;
      lastDrawnAt = performance.now();
    }

    function tick(ts) {
      rafId = requestAnimationFrame(tick);
      if (!lastDrawTs) { lastDrawTs = ts; return; }
      var elapsed = ts - lastDrawTs;
      if (elapsed < frameMs - 0.75) return;
      lastDrawTs = ts;
      var dt = elapsed / 1000;
      if (dt > 0.05) dt = 0.05;
      var t0 = performance.now();
      update(dt);
      drawFrame();
      lastDrawMs = performance.now() - t0;
      drawMsAcc = drawMsAcc ? drawMsAcc * 0.9 + lastDrawMs * 0.1 : lastDrawMs;
      fpsFrames++;
      fpsAcc += elapsed;
      if (fpsAcc >= 1000) {
        measuredFps = Math.round(fpsFrames * 1000 / fpsAcc);
        fpsAcc = 0; fpsFrames = 0;
      }
    }

    function start() {
      if (reduce || rafId || document.hidden) return;
      lastDrawTs = 0;
      rafId = requestAnimationFrame(tick);
    }
    function stop() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    }

    function drawStatic() {
      timeMs = 0;
      drawFrame();
    }

    function refresh() {
      var nw = window.innerWidth, nh = window.innerHeight;
      var cap = nw <= 768 ? DPR_CAP_MOBILE : DPR_CAP_DESKTOP;
      var ndpr = Math.min(window.devicePixelRatio || 1, cap);
      if (nw === W && nh === H && ndpr === DPR && lampSprite) {
        measureStage();
        return;
      }
      W = Math.max(1, nw);
      H = Math.max(1, nh);
      DPR = ndpr;
      canvas.width = Math.max(1, Math.round(W * DPR));
      canvas.height = Math.max(1, Math.round(H * DPR));
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

      groundTop = H * 0.70;
      groundBottom = H * 0.97;
      updateLamp();
      measureStage();
      buildPalette();
      buildParticles();
      buildShadowSprite();
      buildReflectSprite();
      buildLampSprite();
      rippleHead = 0;
      for (var i = 0; i < MAX_RIPPLES; i++) ripples[i].active = false;
      timeMs = 0;
      litNow = 0;

      if (reduce) { stop(); drawStatic(); }
      else { lastDrawTs = 0; if (!rafId) start(); }
    }

    function onView(v) {
      if (v === 'arc') {
        measureStage();
        if (reduce) drawStatic();
        else start();
      }
    }

    function onVisibility() {
      if (document.hidden) stop();
      else if (!reduce) start();
      else drawStatic();
    }

    var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    function onReduceChange() {
      reduce = mqReduce.matches;
      if (reduce) { stop(); drawStatic(); }
      else { start(); }
    }
    if (mqReduce.addEventListener) mqReduce.addEventListener('change', onReduceChange);
    else if (mqReduce.addListener) mqReduce.addListener(onReduceChange);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', refresh, { passive: true });
    window.addEventListener('orientationchange', function () { setTimeout(refresh, 120); });

    refresh();

    function countRipples() {
      var n = 0;
      for (var i = 0; i < MAX_RIPPLES; i++) if (ripples[i].active) n++;
      return n;
    }

    /* WebGL 体积光生效/降级时切换 2D 灯锥。
       reduce 模式下画布是静态帧，必须立刻重绘一次才能去掉/恢复灯锥。 */
    function setVolActive(on) {
      on = !!on;
      if (volActive === on) return;
      volActive = on;
      if (reduce) drawStatic();
    }

    return {
      refresh: refresh,
      onView: onView,
      lampFactor: lampFactor,
      setVolActive: setVolActive,
      counts: counts,
      getStats: function () {
        return {
          particles: counts.total, far: counts.far, mid: counts.mid, near: counts.near,
          targetFps: targetFps, measuredFps: measuredFps, draws: draws,
          reduced: reduce, lowEnd: lowEnd, running: rafId !== 0,
          dpr: DPR, width: W, height: H,
          groundTop: groundTop, groundBottom: groundBottom,
          litParticles: litNow, activeRipples: countRipples(),
          lampX: lamp.x, lampY: lamp.y, lampAxis: lamp.axis, lampHalf: lamp.half,
          lastDrawnAt: lastDrawnAt, lastDrawMs: +lastDrawMs.toFixed(2),
          avgDrawMs: +drawMsAcc.toFixed(2)
        };
      },
      pause: stop,
      resume: start
    };
  })();

  /* ---------- WebGL2 体积光柱（原生手写，无第三方库） ----------
     · 一个全屏 quad + fragment shader：32 步步进 × 2 八度 fbm 密度，
       再用 3 八度 fbm 打碎锥体边缘。
     · 光源 (0.29W, 0.185H) / 轴 0.20rad / 半张角 0.26rad 与 atm.lampFactor 完全一致。
     · 手机（≤768px）默认开启，同样跑前 3 秒 fps 自检，< 45 降级到 2D 光晕；
       ?vol=0 强制关闭，?volhold=1 跳过自检并只画一帧保持住（无 GPU 机器截图用）。
     · WebGL2 / 着色器失败静默回退，不抛未捕获异常。 */
  var vol = (function () {
    var canvas = document.getElementById('volCanvas');
    if (!canvas) return null;

    var search = '';
    try { search = String(location.search || '').toLowerCase(); } catch (e) { search = ''; }
    var qForce = /(?:^|[?&])vol=1(?:&|$)/.test(search);
    var qOff = /(?:^|[?&])vol=0(?:&|$)/.test(search);
    var qHold = /(?:^|[?&])volhold=1(?:&|$)/.test(search);
    var mqMobileVol = window.matchMedia('(max-width: 768px)');

    var DPR_CAP = 2;
    var STEPS = 32;

    var gl = null, prog = null, vao = null;
    var uTime = null, uRes = null, uAlpha = null;
    var W = 0, H = 0, DPR = 1;
    var rafId = 0, active = false, degraded = false;
    var reduce = reduceMotion;
    var timeSec = 0, lastTs = 0;
    var perfElapsed = 0, perfFrames = 0, perfDone = false, measuredFps = 0;
    var failReason = '';

    window.__vol = {
      getStats: function () {
        return {
          active: active, degraded: degraded, running: rafId !== 0,
          reduced: reduce, mobile: mqMobileVol.matches, forced: qForce, off: qOff,
          hold: qHold, webgl2: !!gl,
          dpr: DPR, width: W, height: H, steps: STEPS,
          measuredFps: +measuredFps.toFixed(1), perfDone: perfDone,
          failReason: failReason, display: canvas.style.display
        };
      },
      pause: function () { stop(); },
      resume: function () { if (active && !reduce) start(); }
    };

    function note(reason) {
      failReason = reason;
      try { console.info('[vol] WebGL 体积光关闭：' + reason + '，回退到 2D 光晕'); } catch (e) {}
    }

    function deactivate(reason) {
      if (degraded) return;
      degraded = true;
      stop();
      active = false;
      canvas.classList.remove('is-on');
      canvas.style.display = 'none';
      if (atm && atm.setVolActive) atm.setVolActive(false);
      note(reason);
    }

    /* ?vol=0：完全不创建 WebGL 上下文；手机默认同样初始化（保留 3 秒 fps 自检）。 */
    if (qOff) { canvas.style.display = 'none'; failReason = '?vol=0'; return null; }

    var VERT =
      '#version 300 es\n' +
      'in vec2 a_pos;\n' +
      'out vec2 v_uv;\n' +
      'void main(){\n' +
      '  v_uv = a_pos * 0.5 + 0.5;\n' +
      '  gl_Position = vec4(a_pos, 0.0, 1.0);\n' +
      '}\n';

    var FRAG =
      '#version 300 es\n' +
      'precision highp float;\n' +
      'in vec2 v_uv;\n' +
      'out vec4 outColor;\n' +
      'uniform vec2 u_res;\n' +
      'uniform float u_time;\n' +
      'uniform float u_alpha;\n' +
      'const float AXIS = 0.20;\n' +
      'const float HALF = 0.26;\n' +
      'const int STEPS = ' + STEPS + ';\n' +
      'float hash21(vec2 p){\n' +
      '  p = fract(p * vec2(123.34, 456.21));\n' +
      '  p += dot(p, p + 45.32);\n' +
      '  return fract(p.x * p.y);\n' +
      '}\n' +
      'float vnoise(vec2 p){\n' +
      '  vec2 i = floor(p);\n' +
      '  vec2 f = fract(p);\n' +
      '  f = f * f * (3.0 - 2.0 * f);\n' +
      '  float a = hash21(i);\n' +
      '  float b = hash21(i + vec2(1.0, 0.0));\n' +
      '  float c = hash21(i + vec2(0.0, 1.0));\n' +
      '  float d = hash21(i + vec2(1.0, 1.0));\n' +
      '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);\n' +
      '}\n' +
      'float fbm2(vec2 p){\n' +
      '  float s = 0.5 * vnoise(p);\n' +
      '  p = p * 2.03 + vec2(19.1, 7.3);\n' +
      '  s += 0.25 * vnoise(p);\n' +
      '  return s;\n' +
      '}\n' +
      'float fbm3(vec2 p){\n' +
      '  float s = 0.5 * vnoise(p);\n' +
      '  p = p * 2.03 + vec2(19.1, 7.3);\n' +
      '  s += 0.25 * vnoise(p);\n' +
      '  p = p * 2.01 + vec2(7.7, 13.9);\n' +
      '  s += 0.125 * vnoise(p);\n' +
      '  return s;\n' +
      '}\n' +
      'void main(){\n' +
      '  vec2 p = vec2(v_uv.x, 1.0 - v_uv.y) * u_res;\n' +
      '  vec2 light = u_res * vec2(0.29, 0.185);\n' +
      '  vec2 v = p - light;\n' +
      '  vec2 ax = vec2(sin(AXIS), cos(AXIS));\n' +
      '  float proj = dot(v, ax);\n' +
      '  if (proj <= 0.0 || v.y < -0.02 * u_res.y) { outColor = vec4(0.0); return; }\n' +
      '  float dist = max(length(v), 0.001);\n' +
      '  float tanHalf = tan(HALF);\n' +
      '  float crossD = (v.x * ax.y - v.y * ax.x) / proj / tanHalf;\n' +
      '  if (abs(crossD) > 1.80) { outColor = vec4(0.0); return; }\n' +
      '  vec2 bp = v / u_res.y;\n' +
      '  float along = dot(bp, ax);\n' +
      '  float side = dot(bp, vec2(-ax.y, ax.x));\n' +
      '  float en = fbm3(vec2(along * 3.2 + u_time * 0.030, side * 8.0 - u_time * 0.018));\n' +
      '  float edgeCoord = abs(crossD) + (en - 0.5) * 0.95;\n' +
      '  float cone = 1.0 - smoothstep(0.55, 1.02, edgeCoord);\n' +
      '  float mist = 0.55 + 0.90 * en;\n' +
      '  float acc = 0.0;\n' +
      '  float wsum = 0.0;\n' +
      '  for (int i = 0; i < STEPS; i++){\n' +
      '    float f = (float(i) + 0.5) / float(STEPS);\n' +
      '    vec2 sp = bp * f;\n' +
      '    float a = dot(sp, ax);\n' +
      '    float s = dot(sp, vec2(-ax.y, ax.x));\n' +
      '    float n = fbm2(vec2(a * 6.5 - u_time * 0.055, s * 13.0 + u_time * 0.022));\n' +
      '    float w = (1.0 - f) * (0.55 + 0.45 * (1.0 - abs(crossD)));\n' +
      '    acc += n * w;\n' +
      '    wsum += w;\n' +
      '  }\n' +
      '  acc /= max(wsum, 0.0001);\n' +
      '  float fall = clamp(1.0 - dist / (u_res.y * 1.45), 0.0, 1.0);\n' +
      '  fall *= fall;\n' +
      '  float density = smoothstep(0.12, 0.72, acc * 1.65);\n' +
      '  float glow = cone * fall * (0.20 + 0.80 * density) * mist * u_alpha;\n' +
      '  glow = clamp(glow, 0.0, 0.92);\n' +
      '  vec3 warm = vec3(1.0, 0.769, 0.549);\n' +
      '  outColor = vec4(warm, glow);\n' +
      '}\n';

    function compile(type, src) {
      var sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        failReason = 'shader 编译失败';
        return null;
      }
      return sh;
    }

    try {
      gl = canvas.getContext('webgl2', {
        alpha: true, antialias: false, depth: false, stencil: false,
        premultipliedAlpha: true, powerPreference: 'high-performance'
      });
    } catch (e) { gl = null; }

    if (!gl) {
      canvas.style.display = 'none';
      failReason = 'WebGL2 不可用';
      return null;
    }

    var vs = compile(gl.VERTEX_SHADER, VERT);
    var fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      canvas.style.display = 'none';
      failReason = failReason || 'shader 编译失败';
      return null;
    }
    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      canvas.style.display = 'none';
      failReason = 'shader 链接失败';
      return null;
    }

    uTime = gl.getUniformLocation(prog, 'u_time');
    uRes = gl.getUniformLocation(prog, 'u_res');
    uAlpha = gl.getUniformLocation(prog, 'u_alpha');

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'a_pos');
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);

    function render(t) {
      if (!gl || !prog || !vao) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniform1f(uTime, t);
      gl.uniform2f(uRes, W, H);
      gl.uniform1f(uAlpha, 0.72);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    }

    function resize() {
      var nw = Math.max(1, window.innerWidth);
      var nh = Math.max(1, window.innerHeight);
      var dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      if (nw === W && nh === H && dpr === DPR && canvas.width) return;
      W = nw; H = nh; DPR = dpr;
      canvas.width = Math.max(1, Math.round(W * DPR));
      canvas.height = Math.max(1, Math.round(H * DPR));
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
    }

    function start() {
      if (qHold || reduce || degraded || rafId || document.hidden || !active) return;
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }
    function stop() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      lastTs = 0;
    }

    function tick(ts) {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) { lastTs = ts; return; }
      if (!lastTs) { lastTs = ts; return; }
      var dt = ts - lastTs;
      lastTs = ts;
      if (dt <= 0) return;
      /* 从后台恢复时的个别异常长帧不计入 fps 统计，避免误杀。 */
      if (dt > 1500) return;

      timeSec += Math.min(dt, 50) / 1000;
      render(timeSec);

      if (!perfDone) {
        perfElapsed += dt;
        perfFrames++;
        if (perfElapsed >= 3000) {
          perfDone = true;
          measuredFps = perfFrames * 1000 / perfElapsed;
          if (measuredFps < 45) {
            deactivate('前 3 秒实测均值 ' + measuredFps.toFixed(1) + ' fps < 45');
            return;
          }
        }
      }
    }

    function activate() {
      if (active || degraded) return;
      active = true;
      /* ?volhold=1：只画 t=0 这一帧并保持，不启动 rAF，也不跑 fps 自检。 */
      render(qHold || reduce ? 0 : timeSec);
      canvas.classList.add('is-on');
      if (atm && atm.setVolActive) atm.setVolActive(true);
      if (qHold) { perfDone = true; stop(); }
    }

    function onVisibility() {
      if (document.hidden) stop();
      else if (qHold) { if (active) render(0); }
      else if (!reduce) start();
      else if (active) render(0);
    }

    var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    function onReduceChange() {
      reduce = mqReduce.matches;
      if (reduce) {
        stop();
        if (active) { render(0); if (atm && atm.setVolActive) atm.setVolActive(true); }
      } else if (active) {
        start();
      }
    }
    if (mqReduce.addEventListener) mqReduce.addEventListener('change', onReduceChange);
    else if (mqReduce.addListener) mqReduce.addListener(onReduceChange);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', function () {
      if (!active) return;
      /* 手机默认也开；窗口缩到 ≤768 不再自动关闭，?vol=0 才关。 */
      resize();
      if (reduce || qHold) render(0);
    }, { passive: true });
    canvas.addEventListener('webglcontextlost', function (e) {
      if (e.preventDefault) e.preventDefault();
      deactivate('WebGL context lost');
    }, false);

    resize();
    activate();
    if (!reduce && !qHold) start();

    return {
      getStats: window.__vol.getStats,
      pause: stop,
      resume: start
    };
  })();

  /* ---------- 视图切换 ---------- */
  var vsBtns = Array.prototype.slice.call(document.querySelectorAll('#viewswitch button'));
  function setView(v) {
    state.view = v;
    document.body.dataset.view = v;
    if (atm) atm.onView(v);
    vsBtns.forEach(function (b) {
      var on = b.dataset.view === v;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (v === 'arc') {
      document.getElementById('listview').scrollTop = 0;
      if (mqMobile.matches) scrollToCard(state.cur);
      scheduleFrame();
    }
  }
  vsBtns.forEach(function (b) {
    b.addEventListener('click', function () { setView(b.dataset.view); });
  });

  /* ---------- 移动端滚动同步 ---------- */
  var scrollTick = false;
  deck.addEventListener('scroll', function () {
    if (!mqMobile.matches || state.view !== 'arc' || state.scrolling) return;
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(function () {
      scrollTick = false;
      var dr = deck.getBoundingClientRect();
      var mid = dr.left + dr.width / 2;
      var best = 0, bd = Infinity;
      for (var i = 0; i < N; i++) {
        var r = cards[i].getBoundingClientRect();
        var c = r.left + r.width / 2;
        var dd = Math.abs(c - mid);
        if (dd < bd) { bd = dd; best = i; }
      }
      if (best !== state.cur) {
        state.pos = state.target = best;
        state.cur = best;
        if (!state.focus) state.focusIdx = best;
        applyClasses();
        updateReadout(best);
        updateHash(best);
      }
    });
  }, { passive: true });

  /* ---------- 初始化 ---------- */
  var start = idxFromHash();
  if (start >= 0) {
    state.pos = state.target = state.cur = state.focusIdx = start;
    state.focus = true;
  }
  applyClasses();
  updateReadout(state.cur);
  if (start < 0) updateHash(state.cur);

  requestAnimationFrame(function () {
    paint();
    requestAnimationFrame(function () { document.body.classList.add('is-ready'); });
  });

  window.addEventListener('hashchange', function () {
    var i = idxFromHash();
    if (i >= 0 && wrapIndex(state.target) !== i) {
      state.pos = state.target = state.cur = state.focusIdx = i;
      state.focus = true;
      state.vel = 0;
      applyClasses(); updateReadout(i);
      scheduleFrame();
    }
  });

  // 视口跨断点切换 / resize 时重绘一次（rAF 静止后也能被重新唤醒）
  function onBreak() { rulerRect = null; scheduleFrame(); }
  if (mqMobile.addEventListener) {
    mqMobile.addEventListener('change', onBreak);
    mqNarrow.addEventListener('change', onBreak);
  }
  window.addEventListener('resize', onBreak);

  // 调试/自检钩子（原型用；移植时可删）
  window.__moments = {
    state: state, data: DATA, goTo: goTo, paint: paint, setView: setView,
    atmos: atm,
    vol: vol,
    frames: 0,
    isRunning: function () { return rafId !== 0; }
  };
})();
