/* =============================================================
   瞬间 · 弧面玻璃切片  原型脚本
   —— 列表由公开接口在运行时 fetch，再复刻 build.py 的 transform
   ============================================================= */
(function () {
  'use strict';


  /* ---------- 数据层：fetch + 复刻 build.py 的 transform ---------- */
  var ARC_API_DEFAULT = '/apis/api.moment.halo.run/v1alpha1/moments';
  var WEEK = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  /* 站点 origin 由接口地址反推：同域部署时自动跟随当前站点，无需硬编码 */
  var ORIGIN = (function () {
    try {
      return new URL(window.__ARC_LIST_API || ARC_API_DEFAULT, location.href).origin;
    } catch (e) {
      return location.origin;
    }
  })();
  var CST_OFFSET = 8 * 60 * 60 * 1000;

  function arcPad(n, w) {
    var s = String(n);
    while (s.length < w) s = '0' + s;
    return s;
  }

  function arcEscape(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function arcDecodeEntities(s) {
    var ta = document.createElement('textarea');
    ta.innerHTML = s;
    return ta.value;
  }

  function arcCleanHtml(h) {
    h = h || '';
    h = h.replace(/<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, '');
    h = h.replace(/<(script|style|iframe|object|embed)[^>]*\/?>/gi, '');
    h = h.replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '');
    h = h.replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '');
    h = h.replace(/\sstyle\s*=\s*"[^"]*"/gi, '');
    h = h.replace(/\sstyle\s*=\s*'[^']*'/gi, '');
    h = h.replace(/javascript\s*:/gi, '');
    return h.trim();
  }

  function arcPlain(h) {
    var t = String(h == null ? '' : h);
    t = t.replace(/<br\s*\/?>/gi, '\n');
    t = t.replace(/<\/p\s*>/gi, '\n');
    t = t.replace(/<[^>]+>/g, '');
    t = arcDecodeEntities(t);
    t = t.replace(/[ \t\u3000]+/g, ' ');
    t = t.replace(/\n{2,}/g, '\n');
    return t.trim();
  }

  function arcFirstSentence(t, limit, soft) {
    limit = limit || 64;
    soft = soft || 34;
    t = String(t == null ? '' : t).replace(/\s*\n\s*/g, ' ').trim();
    var parts = t.split(/(?<=[。！？!?…])/).filter(function (p) { return p.trim(); });
    if (!parts.length) parts = [t];
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      if (out.length >= soft) break;
      if (out.length + parts[i].length > limit) break;
      out += parts[i];
    }
    if (!out) out = parts[0];
    if (out.length > limit) {
      out = out.slice(0, limit - 1).replace(/[，,、；; ]+$/, '') + '…';
    }
    return out.trim();
  }

  function arcResolve(url) {
    var u = String(url == null ? '' : url).trim();
    if (u.indexOf('//') === 0) return 'https:' + u;
    if (u.charAt(0) === '/') return ORIGIN + u;
    if (/^https?:\/\//i.test(u)) return u;
    return ORIGIN + '/' + u.replace(/^\/+/, '');
  }

  /* Halo 的 releaseTime 是 UTC；换算到 Asia/Shanghai（固定 +8，无夏令时），
     同时保留原始 6 位微秒，保证 iso 与 build.py 的 datetime.isoformat() 一致。 */
  function arcParseRelease(s) {
    var str = String(s == null ? '' : s).trim();
    var m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})?$/.exec(str);
    var epoch, frac = '';
    if (m) {
      var y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5], se = +(m[6] || 0);
      frac = m[7] || '';
      var tz = m[8] || '';
      var ms = frac ? +(frac + '000').slice(0, 3) : 0;
      epoch = Date.UTC(y, mo - 1, d, h, mi, se, ms);
      if (tz && tz !== 'Z' && tz !== 'z') {
        var tm = /^([+-])(\d{2}):?(\d{2})$/.exec(tz);
        if (tm) {
          var off = (+tm[2]) * 60 + (+tm[3]);
          epoch -= (tm[1] === '-' ? -1 : 1) * off * 60000;
        }
      }
    } else {
      epoch = Date.parse(str);
      if (isNaN(epoch)) epoch = 0;
    }
    var dt = new Date(epoch + CST_OFFSET);
    var year = dt.getUTCFullYear();
    var month = dt.getUTCMonth() + 1;
    var day = dt.getUTCDate();
    var hh = dt.getUTCHours();
    var ss = dt.getUTCSeconds();
    var min = dt.getUTCMinutes();
    var micro = frac ? (frac + '000000').slice(0, 6) : '';
    var iso = year + '-' + arcPad(month, 2) + '-' + arcPad(day, 2) + 'T' +
      arcPad(hh, 2) + ':' + arcPad(min, 2) + ':' + arcPad(ss, 2) +
      (micro ? '.' + micro : '') + '+08:00';
    var wd = WEEK[(dt.getUTCDay() + 6) % 7];
    return {
      epoch: epoch,
      iso: iso,
      year: String(year),
      mm: arcPad(month, 2),
      dd: arcPad(day, 2),
      md: arcPad(month, 2) + '.' + arcPad(day, 2),
      hm: arcPad(hh, 2) + ':' + arcPad(min, 2),
      weekday: wd,
      dateLabel: year + ' 年 ' + month + ' 月 ' + day + ' 日 · ' + wd
    };
  }

  /* 与 build.py: main() 的 transform 逐条对应；输出字段名与 window.MOMENTS_DATA 一致。 */
  function transformMoments(raw) {
    var items = raw && raw.items ? raw.items : [];
    var rows = [];
    for (var idx = 0; idx < items.length; idx++) {
      var it = items[idx] || {};
      var spec = it.spec || {};
      var content = spec.content || {};
      var parsed = arcParseRelease(spec.releaseTime);
      var source = content.raw || content.html || '';
      var text = arcPlain(source);
      var body = arcCleanHtml(content.html || '');
      if (!body) {
        body = '<p>' + arcEscape(text).replace(/\n/g, '<br>') + '</p>';
      }
      var photos = [];
      var medium = content.medium || [];
      for (var k = 0; k < medium.length; k++) {
        var md = medium[k] || {};
        if (String(md.type || '').toUpperCase() === 'PHOTO' && md.url) {
          photos.push(arcResolve(md.url));
        }
      }
      var stats = it.stats || {};
      rows.push({
        name: (it.metadata && it.metadata.name) || '',
        _t: parsed.epoch,
        iso: parsed.iso,
        year: parsed.year,
        mm: parsed.mm,
        dd: parsed.dd,
        md: parsed.md,
        hm: parsed.hm,
        weekday: parsed.weekday,
        dateLabel: parsed.dateLabel,
        snippet: arcFirstSentence(text) || '（空白）',
        html: body,
        photos: photos,
        upvote: parseInt(stats.upvote || 0, 10) || 0,
        comments: parseInt(stats.totalComment || 0, 10) || 0
      });
    }

    rows.sort(function (a, b) { return b._t - a._t; });
    var n = rows.length;
    var prevYear = null;
    for (var i = 0; i < n; i++) {
      var r = rows[i];
      var t = n > 1 ? i / (n - 1) : 0;
      r.age = Math.round(Math.pow(t, 0.92) * 10000) / 10000;
      r.warm = Math.round(Math.max(0, 1 - t / 0.16) * 10000) / 10000;
      r.isYearStart = r.year !== prevYear;
      prevYear = r.year;
    }

    return rows.map(function (r) {
      return {
        name: r.name, iso: r.iso, year: r.year, mm: r.mm, dd: r.dd,
        md: r.md, hm: r.hm, weekday: r.weekday, dateLabel: r.dateLabel,
        snippet: r.snippet, html: r.html, photos: r.photos,
        upvote: r.upvote, comments: r.comments, age: r.age, warm: r.warm,
        isYearStart: r.isYearStart
      };
    });
  }

  function arcApiBase() {
    var b = window.__ARC_LIST_API || ARC_API_DEFAULT;
    return String(b).replace(/\/+$/, '');
  }

  function loadMoments() {
    var base = arcApiBase();
    var url = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'page=0&size=50';
    return fetch(url, {
      headers: { 'Accept': 'application/json' },
      credentials: 'omit'
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(transformMoments);
  }

  function showLoadError(err) {
    var stage = document.getElementById('stage');
    if (stage) {
      var box = document.createElement('div');
      box.className = 'stage-error';
      box.setAttribute('role', 'alert');
      box.innerHTML = '瞬间加载失败，请刷新重试' +
        '<span class="stage-error__hint">请检查网络连接后重试</span>';
      stage.appendChild(box);
    }
    var sk = document.getElementById('skeleton');
    if (sk) sk.style.display = 'none';
    try {
      if (window.console && console.warn) console.warn('[moments] 列表加载失败：', err);
    } catch (e) {}
  }

  function arcUpdateStatsDom(i, up, cm) {
    var card = document.querySelector('.slice[data-i="' + i + '"]');
    var bubble = document.querySelector('.bubble[data-i="' + i + '"]');
    if (card) {
      var cu = card.querySelector('[data-stat="upvote"]');
      var cc = card.querySelector('[data-stat="comments"]');
      if (cu) cu.textContent = '♡ ' + up;
      if (cc) cc.textContent = '评论 ' + cm;
    }
    if (bubble) {
      var bu = bubble.querySelector('[data-stat="upvote"]');
      var bc = bubble.querySelector('[data-stat="comments"]');
      if (bu) bu.textContent = '♡ ' + up;
      if (bc) bc.textContent = '评论 ' + cm;
    }
  }

  /* 列表接口已带 stats，仍按单条接口刷新一次点赞/评论数；失败静默忽略，不阻塞首屏。 */
  function enrichStats(DATA, focusIdx) {
    var base = arcApiBase();
    var queue = [];
    var N = DATA.length;
    var cur = focusIdx || 0;
    cur = ((cur % N) + N) % N;
    // 只刷新焦点附近 ±6 片：避免每次访问打 33 个单条请求
    for (var d = 0; d <= 6; d++) {
      var a = ((cur - d) % N + N) % N, b2 = ((cur + d) % N + N) % N;
      if (queue.indexOf(a) < 0) queue.push(a);
      if (d && queue.indexOf(b2) < 0) queue.push(b2);
    }
    queue = queue.filter(function (i) { return !DATA[i].__arcStats; });
    var active = 0, MAX = 4;

    function one(i) {
      fetch(base + '/' + encodeURIComponent(DATA[i].name), {
        headers: { 'Accept': 'application/json' },
        credentials: 'omit'
      }).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).then(function (it) {
        var s = (it && it.stats) || {};
        var up = s.upvote != null ? (parseInt(s.upvote, 10) || 0) : DATA[i].upvote;
        var cm = s.totalComment != null ? (parseInt(s.totalComment, 10) || 0) : DATA[i].comments;
        if (up !== DATA[i].upvote || cm !== DATA[i].comments) {
          DATA[i].upvote = up;
          DATA[i].comments = cm;
          arcUpdateStatsDom(i, up, cm);
        }
      }).catch(function () {
        /* 单条接口失败不影响列表与动画 */
      }).then(function () {
        DATA[i].__arcStats = true;
        active--;
        pump();
      });
    }

    function pump() {
      while (active < MAX && queue.length) {
        var i = queue.shift();
        active++;
        one(i);
      }
    }
    pump();
  }

  /* ---------- 启动：先拉列表，成功后进入原有渲染/动画流程 ---------- */
  function boot(DATA) {
    var N = DATA.length;

  /* 卡片样式 A/B 预览：默认 A（缩略图玻璃卡）；?card=b 切到图片全幅海报卡。
     只在有 PHOTO 的条目上生效，无图条目两种模式一致。 */
  var POSTER = (function () {
    try { return /(?:^|[?&])card=b(?:&|$)/.test(String(location.search || '').toLowerCase()); }
    catch (e) { return false; }
  })();
  if (POSTER) document.body.classList.add('is-poster');

  /* ---------- 3D 常量 ----------
     圆柱半径 R=640、每片 28°：相邻棱柱之间留出 6~10px 可见缝隙，
     后方棱柱从缝隙中透出；最外侧 4 片仍在 1280/1440 视口内。
     卡片局部坐标：rotateY(θ) 后 translateZ(R)，即
        x = R·sinθ, z = R·cosθ - R（以弧心为原点）
     deck 预先 translateZ(-R)，使当前片落在 z=0 平面（不变形放大）。
     CSS 里 --radius 必须与 RADIUS 相同（下方会再同步一次）。 */
  var STEP = 28;
  var RADIUS = 640;
  var PUSH_CURRENT = 80;   // 当前片轻微前移（透视 ≈1.027，字号观感几乎不变）
  var PUSH_FOCUS = 80;     // 聚焦与当前片同 z，只靠宽高展开，避免文字被透视放大
  var PERSPECTIVE = 3000;
  document.body.style.setProperty('--radius', RADIUS + 'px');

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
  var focusObserver = ('ResizeObserver' in window) ? new ResizeObserver(function () {
    var el = state.focus && cards[state.focusIdx];
    if (el && atm) atm.setFocusHeight(el.offsetHeight);
  }) : null;

  var state = {
    pos: 0, vel: 0, target: 0,
    cur: 0, focusIdx: 0, focus: false,
    view: 'arc',
    dragging: false, dragStartX: 0, dragStartY: 0, dragStartPos: 0, dragMoved: false,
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

  /* 内嵌图延后到聚焦/进入列表视口再请求：避免远端的隐藏卡片
     在首屏就去拉第三方图（慢网关的失败也会污染控制台）。 */
  var deferredObserver = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) loadDeferredImage(entries[i].target);
    }
  }, { root: null, rootMargin: '240px 0px' }) : null;

  function loadDeferredImage(img) {
    var src = img.getAttribute('data-src');
    if (!src) return;
    img.removeAttribute('data-src');
    if (deferredObserver) { try { deferredObserver.unobserve(img); } catch (e) {} }
    img.src = src;
  }

  function loadDeferredImages(root) {
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll('img[data-src]'), loadDeferredImage);
  }

  function observeDeferredImages(root) {
    if (!root) return;
    if (!deferredObserver) { loadDeferredImages(root); return; }
    Array.prototype.forEach.call(root.querySelectorAll('img[data-src]'), function (img) {
      deferredObserver.observe(img);
    });
  }

  /* 正文里内嵌的 <img>（非 medium 字段）也包进 .f-media，
     限宽 + 加载失败显示占位，避免撑破卡片 */
  function wrapInlineImages(root) {
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll('img'), function (img) {
      if (img.closest('.f-media') || img.closest('.b-thumb')) return;
      var src = img.getAttribute('src');
      if (src) { img.setAttribute('data-src', src); img.removeAttribute('src'); }
      img.loading = 'lazy';
      img.decoding = 'async';
      if (!img.getAttribute('referrerpolicy')) img.setAttribute('referrerpolicy', 'no-referrer');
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

    var poster = '';
    if (POSTER && m.photos.length) {
      el.classList.add('has-photo');
      poster = '<img class="slice__poster" src="' + esc(m.photos[0]) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">';
    }

    var thumb = '';
    if (!POSTER && m.photos.length) {
      thumb = '<div class="b-thumb">' +
        '<img src="' + esc(m.photos[0]) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
        '<i class="b-thumb__ph">影</i></div>';
    }

    var media = '';
    if (!POSTER) {
      for (var k = 0; k < m.photos.length && k < 3; k++) {
        media += '<span class="f-media">' +
          '<img src="' + esc(m.photos[k]) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' +
          '<i class="f-media__ph">影像未能载入</i></span>';
      }
    }

    el.innerHTML =
      '<div class="slice__tilt"><div class="slice__zoom">' +
        poster +
        '<span class="slice__wall slice__wall--1"></span>' +
        '<span class="slice__wall slice__wall--2"></span>' +
        '<span class="slice__wall slice__wall--3"></span>' +
        '<span class="slice__edge"></span>' +
        '<span class="slice__tint slice__tint--cold"></span>' +
        '<span class="slice__tint slice__tint--warm"></span>' +
        '<span class="slice__glass"></span>' +
        '<span class="slice__sheen"></span>' +

        '<div class="slice__brief" data-md="' + esc(m.md) + '">' +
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
            '<span data-stat="upvote">♡ ' + m.upvote + '</span>' +
            '<span data-stat="comments">评论 ' + m.comments + '</span>' +
            '<span class="sp"></span>' +
            '<span class="f-count">第 ' + String(i + 1).padStart(2, '0') + ' / ' + N + ' 片</span>' +
            '<a class="f-link" href="' + ORIGIN + '/moments/' + encodeURIComponent(m.name) + '" target="_blank" rel="noopener">原文 ↗</a>' +
          '</div>' +
        '</div>' +
      '</div></div>';

    wrapInlineImages(el.querySelector('.slice__full'));

    /* Liquid Glass：镜面高光跟随指针。
       只写 --gx/--gy 两个 CSS 变量，由 .slice::after 与 .slice__glass::before
       消费；rAF 合并事件，每帧最多一次 getBoundingClientRect。 */
    var glareRaf = 0, glareX = 0, glareY = 0;
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      glareX = e.clientX; glareY = e.clientY;
      if (glareRaf) return;
      glareRaf = requestAnimationFrame(function () {
        glareRaf = 0;
        var r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        el.style.setProperty('--gx', (clamp((glareX - r.left) / r.width, 0, 1) * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (clamp((glareY - r.top) / r.height, 0, 1) * 100).toFixed(1) + '%');
      });
    }, { passive: true });
    el.addEventListener('pointerleave', function () {
      if (glareRaf) { cancelAnimationFrame(glareRaf); glareRaf = 0; }
      el.style.removeProperty('--gx');
      el.style.removeProperty('--gy');
    });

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
  function syncFocusHeight() {
    if (!atm) return;
    var el = state.focus && cards[state.focusIdx];
    if (!el) {
      if (focusObserver) focusObserver.disconnect();
      atm.setFocusHeight(0);
      return;
    }
    var fi = state.focusIdx;
    function measure() {
      if (!state.focus || state.focusIdx !== fi) return;
      atm.setFocusHeight(el.offsetHeight);
    }
    if (focusObserver) {
      focusObserver.disconnect();
      focusObserver.observe(el);
    }
    requestAnimationFrame(measure);
    /* 字体 swap / 延迟图片加载后会再变一次高度，ResizeObserver 兜底。 */
    setTimeout(measure, 180);
  }

  function applyClasses() {
    var focusChanged = false;
    for (var i = 0; i < N; i++) {
      var el = cards[i];
      var f = state.focus && i === state.focusIdx;
      if (el._focus !== f) { el.classList.toggle('is-focus', f); el._focus = f; focusChanged = true; }
      var c = i === state.cur;
      if (el._cur !== c) {
        el.setAttribute('aria-current', c ? 'true' : 'false');
        el._cur = c;
      }
    }
    document.body.classList.toggle('is-focused', state.focus);
    if (state.focus && cards[state.focusIdx]) loadDeferredImages(cards[state.focusIdx]);
    if (focusChanged) syncFocusHeight();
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
        styleProp(el, 'transform', 'none', '_tf');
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
      var op = Math.max(0.10, 1 - ad * 0.155);
      if (state.focus && !isCur) op = Math.min(op, 0.08);

      setVisibility(el, true);
      styleProp(el, 'opacity', op.toFixed(3), '_op');
      styleProp(el, 'pointerEvents', op > 0.34 ? 'auto' : 'none', '_pe');
      /* 不再对卡片做 scale：弧面深度交给 rotateY + translateZ + 透视，
         聚焦只改 CSS 宽高；这样卡片内文字在任何位置都保持同一字号。 */
      styleProp(el, 'transform',
        'rotateY(' + th.toFixed(2) + 'deg) translateZ(' +
        (RADIUS + push) + 'px)', '_tf');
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
    resetTilt();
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
    if (!state.__enrichT) {
      state.__enrichT = setTimeout(function () { state.__enrichT = 0; enrichStats(DATA, state.focusIdx); }, 500);
    }
  }

  function setFocus(on) {
    resetTilt();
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
    if (!card) {
      /* 点空白处退出放大 */
      if (state.focus) setFocus(false);
      return;
    }
    var i = parseInt(card.dataset.i, 10);

    if (i !== state.cur) {
      goTo(i, { focus: true });          // 点击它片：转向前台并展开
    } else {
      setFocus(!state.focus);            // 点击当前片：展开 / 收起
    }
  });

  /* 3D deck 在部分视口下不覆盖整块舞台，空白点击可能落在 stage 上；
     补一个舞台层兜底，保证 Esc / 点空白都能退出放大。 */
  stage.addEventListener('click', function (e) {
    if (state.suppressClick) return;
    if (e.target.closest && (e.target.closest('.slice') || e.target.closest('.f-link'))) return;
    var sel = window.getSelection();
    if (sel && sel.toString().length > 0) return;
    if (state.focus) setFocus(false);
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
    if (e.target.closest('.slice__scroll')) return;   // 让聚焦正文可选择
    if (e.target.closest('.f-link')) return;
    state.dragging = true;
    state.dragMoved = false;
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
    state.dragStartPos = state.pos;
    state.target = state.pos;
    state.vel = 0;
    state.lastX = e.clientX;
    state.lastT = performance.now();
    state.flickVel = 0;
    stage.classList.add('is-dragging');
    document.body.classList.add('is-dragging');
    state.pointerId = e.pointerId;
    /* 判断为拖动意图：阻止指针按下触发的原生文本选择。
       click 仍会正常派发；指针捕获推迟到确实超过 6px 后再接管，
       避免 capture 把 click 的 target 改成 stage。 */
    e.preventDefault();
  });

  stage.addEventListener('pointermove', function (e) {
    if (!state.dragging) return;
    var dx = e.clientX - state.dragStartX;
    var dy = e.clientY - state.dragStartY;
    if (!state.dragMoved && Math.sqrt(dx * dx + dy * dy) >= 6) {
      state.dragMoved = true;
      e.preventDefault();   // 超过 6px 才算拖动，继续压住原生选择
      try { stage.setPointerCapture(state.pointerId != null ? state.pointerId : e.pointerId); } catch (_) {}
    }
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
    document.body.classList.remove('is-dragging');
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
    try { stage.releasePointerCapture(state.pointerId != null ? state.pointerId : e.pointerId); } catch (_) {}
    state.pointerId = null;
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  /* ---------- 鼠标跟随朝向（只作用于内层 .slice__tilt） ----------
     · mousemove 只记录指针与卡片矩形，不在事件里写 style；
     · 独立 rAF 以 0.22 阻尼逼近目标角，松手/移开 300ms 内回正；
     · 外层圆柱的 rotateY(θ)+translateZ(R) 由 paint() 独占，绝不被覆盖；
     · ≤1024px / reduced-motion / 拖动 / 聚焦态一律不启用。 */
  var TILT_MAX = 3.5;
  var TILT_DAMP = 0.22;
  var tilt = {
    el: null, card: null, rect: null,
    tx: 0, ty: 0, targetX: 0, targetY: 0,
    raf: 0, leaveTimer: 0, active: false
  };

  function canTilt() {
    return !reduceMotion && !mqMobile.matches && window.innerWidth > 1024 &&
      state.view === 'arc' && !state.dragging && !state.focus;
  }

  function tiltFrame() {
    tilt.raf = 0;
    var dx = tilt.targetX - tilt.tx;
    var dy = tilt.targetY - tilt.ty;
    tilt.tx += dx * TILT_DAMP;
    tilt.ty += dy * TILT_DAMP;
    if (Math.abs(dx) < 0.002 && Math.abs(dy) < 0.002) {
      tilt.tx = tilt.targetX; tilt.ty = tilt.targetY;
    }
    if (tilt.el) {
      if (tilt.tx === 0 && tilt.ty === 0) tilt.el.style.transform = '';
      else tilt.el.style.transform =
        'perspective(800px) rotateY(' + tilt.tx.toFixed(2) + 'deg) rotateX(' +
        tilt.ty.toFixed(2) + 'deg)';
    }
    if (tilt.tx !== tilt.targetX || tilt.ty !== tilt.targetY) {
      tilt.raf = requestAnimationFrame(tiltFrame);
    }
  }

  function scheduleTilt() {
    if (!tilt.raf) tilt.raf = requestAnimationFrame(tiltFrame);
  }

  function resetTilt() {
    if (tilt.leaveTimer) { clearTimeout(tilt.leaveTimer); tilt.leaveTimer = 0; }
    tilt.targetX = 0; tilt.targetY = 0;
    if (tilt.el) {
      tilt.el.style.transform = '';
      tilt.el = null;
    }
    tilt.card = null; tilt.rect = null;
    tilt.tx = 0; tilt.ty = 0; tilt.active = false;
    if (tilt.raf) { cancelAnimationFrame(tilt.raf); tilt.raf = 0; }
  }

  function tiltLeave() {
    tilt.targetX = 0; tilt.targetY = 0;
    if (tilt.el) scheduleTilt();
    if (tilt.leaveTimer) clearTimeout(tilt.leaveTimer);
    tilt.leaveTimer = setTimeout(function () {
      tilt.leaveTimer = 0;
      resetTilt();
    }, 300);
  }

  function onTiltMove(e) {
    if (!canTilt()) {
      if (tilt.el) resetTilt();
      return;
    }
    var card = e.target && e.target.closest ? e.target.closest('.slice') : null;
    if (!card || card.classList.contains('is-focus')) { tiltLeave(); return; }
    if (tilt.leaveTimer) { clearTimeout(tilt.leaveTimer); tilt.leaveTimer = 0; }

    if (card !== tilt.card) {
      if (tilt.el && tilt.el !== card.firstElementChild) tilt.el.style.transform = '';
      tilt.card = card;
      tilt.el = card.querySelector('.slice__tilt');
      tilt.rect = card.getBoundingClientRect();
      tilt.tx = 0; tilt.ty = 0;
    }
    var r = tilt.rect || card.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var x = (e.clientX - r.left) / r.width - 0.5;
    var y = (e.clientY - r.top) / r.height - 0.5;
    tilt.targetX = clamp(x, -0.5, 0.5) * TILT_MAX * 2;   // ±3.5deg
    tilt.targetY = clamp(y, -0.5, 0.5) * -TILT_MAX * 2;
    tilt.active = true;
    scheduleTilt();
  }

  deck.addEventListener('pointermove', onTiltMove, { passive: true });
  deck.addEventListener('pointerleave', tiltLeave, { passive: true });
  stage.addEventListener('pointerleave', tiltLeave, { passive: true });
  if (mqNarrow.addEventListener) mqNarrow.addEventListener('change', function () {
    if (!canTilt()) resetTilt();
  });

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
      var poster = '';
      if (POSTER && m.photos.length) {
        b.classList.add('has-photo');
        poster = '<span class="bubble__poster"><img src="' + esc(m.photos[0]) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>';
      }
      var media = '';
      if (!POSTER) {
        for (var k = 0; k < m.photos.length && k < 4; k++) {
          media += '<span class="f-media"><img src="' + esc(m.photos[k]) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"><i class="f-media__ph">影</i></span>';
        }
      }
      b.innerHTML =
        poster +
        '<div class="bubble__head"><span class="bubble__date">' + esc(m.dateLabel) + '</span>' +
        '<span class="bubble__day">' + esc(m.hm) + '</span></div>' +
        '<div class="bubble__body">' + m.html + '</div>' +
        (media ? '<div class="bubble__media">' + media + '</div>' : '') +
        '<div class="bubble__foot"><span data-stat="upvote">♡ ' + m.upvote + '</span>　<span data-stat="comments">评论 ' + m.comments + '</span></div>';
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
    observeDeferredImages(list);
  })();

  /* ---------- 氛围层：Canvas 2D 极光尘 / 暖光 / 镜面湿地 ----------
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

    var W = 0, H = 0, DPR = 1;
    var groundTop = 0, groundBottom = 0;
    var stageBox = { left: 0, top: 0, width: 0, height: 0 };
    var timeMs = 0;
    var seed = 0x5EEDBEEF;
    var buildRng = mulberry32(seed);
    var runRng = mulberry32(0x9E3779B9);
    var layers = [];
    var counts = { far: 0, mid: 0, near: 0, total: 0 };
    var lamp = { x: 0, y: 0, axis: 0, half: 0, ax: 0, ay: 1, cosHalf: 0 };
    var palette = [];
    var lampSprite = null, shadowSprite = null, reflectSprite = null;
    var volActive = false;          // WebGL 极光幕接管时，关掉 2D 底光避免双份光
    var focusCssH = 0;              // 聚焦卡内容驱动的实际 CSS 高度，用于地面投影
    var rafId = 0, lastDrawTs = 0, draws = 0, litNow = 0;
    var fpsAcc = 0, fpsFrames = 0, measuredFps = 0;
    var lastDrawnAt = 0, lastDrawMs = 0, drawMsAcc = 0;

    var LAYER_CFG = [
      { key: 'far', base: 220, lenMin: 1.2, lenMax: 2.2, wMin: .8, wMax: 1.3, aMin: .10, aMax: .22, sMin: 8, sMax: 18, segs: 1 },
      { key: 'mid', base: 64, lenMin: 1.6, lenMax: 2.8, wMin: 1.2, wMax: 1.8, aMin: .16, aMax: .30, sMin: 14, sMax: 30, segs: 1 },
      { key: 'near', base: 10, lenMin: 2.2, lenMax: 3.6, wMin: 1.8, wMax: 2.6, aMin: .22, aMax: .38, sMin: 22, sMax: 42, segs: 1 }
    ];

    function buildPalette() {
      palette.length = 0;
      /* 极光尘：薄荷 → 浅青 → 玫瑰金 → 长春花蓝，和背景绸带同色系。 */
      var stops = [
        [126, 255, 214],
        [208, 255, 240],
        [255, 164, 182],
        [150, 170, 255]
      ];
      for (var i = 0; i < 32; i++) {
        var t = i / 31 * (stops.length - 1);
        var j = Math.min(stops.length - 2, Math.floor(t));
        var f = t - j;
        var a = stops[j], b = stops[j + 1];
        var r = Math.round(a[0] + (b[0] - a[0]) * f);
        var g = Math.round(a[1] + (b[1] - a[1]) * f);
        var bl = Math.round(a[2] + (b[2] - a[2]) * f);
        palette.push('rgb(' + r + ',' + g + ',' + bl + ')');
      }
    }

    /* 极光带亮度：以舞台中心为心的宽椭圆，dust 在带内更亮。 */
    function updateLamp() {
      lamp.x = W * 0.5;
      lamp.y = H * 0.38;
      lamp.r = Math.max(1, W * 0.62);
    }

    function lampFactor(x, y) {
      var dx = (x - lamp.x) / (W * 0.62);
      var dy = (y - lamp.y) / (H * 0.42);
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d >= 1) return 0;
      var t = 1 - d;
      return t * t * (3 - 2 * t);
    }

    /* 聚焦卡高度由内容决定，地面阴影/倒影必须跟随真实高度，避免悬空。 */
    function setFocusHeight(h) {
      focusCssH = h > 0 ? h : 0;
      if (reduce) drawStatic();
    }

    function makeParticle(cfg, rng) {
      var p = { x: 0, y: 0, len: 0, w: 0, alpha: 0, speed: 0, wind: 0, phase: 0, gust: 0, tone: 0, dx: 0, dy: 1 };
      p.len = cfg.lenMin + rng() * (cfg.lenMax - cfg.lenMin);
      p.w = cfg.wMin + rng() * (cfg.wMax - cfg.wMin);
      p.alpha = cfg.aMin + rng() * (cfg.aMax - cfg.aMin);
      p.speed = cfg.sMin + rng() * (cfg.sMax - cfg.sMin);
      p.wind = (14 + rng() * 18) * Math.PI / 180;
      p.gust = (0.8 + rng() * 2.0) * Math.PI / 180;
      p.phase = rng() * Math.PI * 2;
      p.tone = rng();
      p.x = rng() * W;
      p.y = rng() * H;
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
          if (p.x > W + 48) p.x -= W + 96;
          else if (p.x < -48) p.x += W + 96;
          /* 极光尘缓慢下沉，出底边后从顶部重新进入；不落地、不生成涟漪。 */
          if (p.y > H + 24) {
            p.y = -24;
            p.x = runRng() * W;
            p.phase = runRng() * Math.PI * 2;
          }
        }
      }
    }

    function drawDust() {
      litNow = 0;
      for (var li = 0; li < layers.length; li++) {
        var layer = layers[li];
        var near = layer.cfg.key === 'near';
        var parts = layer.parts;
        for (var j = 0; j < parts.length; j++) {
          var p = parts[j];
          var f = lampFactor(p.x, p.y);
          if (f > 0.15) litNow++;
          var ci = (p.tone * 0.55 + f * 0.45) * 31;
          ci = (ci + 0.5) | 0;
          if (ci > 31) ci = 31;
          var a = p.alpha * (0.78 + 0.50 * f);
          if (a > 1) a = 1;
          ctx.fillStyle = palette[ci];
          ctx.globalAlpha = a;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.w, 0, Math.PI * 2);
          ctx.fill();
          if (near) {
            /* 近景尘埃带一圈极淡的柔光，增加景深，不改变粒子数量。 */
            ctx.globalAlpha = a * 0.12;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.w * 3.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.globalAlpha = 1;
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
      grad.addColorStop(0, 'rgba(220,255,244,0)');
      grad.addColorStop(0.045, 'rgba(220,255,244,.58)');
      grad.addColorStop(0.14, 'rgba(170,245,222,.38)');
      grad.addColorStop(0.34, 'rgba(130,210,200,.15)');
      grad.addColorStop(0.64, 'rgba(110,180,175,.045)');
      grad.addColorStop(1, 'rgba(90,150,145,0)');
      g.filter = 'blur(6px)';
      g.fillStyle = grad;
      roundRectPath(g, 16, 0, 208, 310, 24);
      g.fill();
      g.filter = 'none';
      /* 玻璃片的亮顶边 + 两条侧边，倒影才有“卡片”轮廓而不是一团雾。 */
      g.globalCompositeOperation = 'lighter';
      var top = g.createLinearGradient(0, 0, 240, 0);
      top.addColorStop(0, 'rgba(255,255,255,0)');
      top.addColorStop(0.12, 'rgba(190,255,235,.18)');
      top.addColorStop(0.5, 'rgba(255,255,255,.46)');
      top.addColorStop(0.88, 'rgba(190,255,235,.18)');
      top.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = top;
      g.fillRect(20, 4, 200, 2.4);
      var sideL = g.createLinearGradient(0, 0, 0, 220);
      sideL.addColorStop(0, 'rgba(170,240,220,.26)');
      sideL.addColorStop(1, 'rgba(170,240,220,0)');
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

      g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';

      /* 以椭圆柔光拼出极光幕：薄荷主带、长春花蓝副带、玫瑰金地平线。
         不依赖 WebGL，WebGL 关闭或 fps 降级时由这一层接管。 */
      function ribbon(cx, cy, rx, ry, stops) {
        g.save();
        g.translate(cx, cy);
        g.scale(1, ry / Math.max(1, rx));
        var rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        for (var i = 0; i < stops.length; i++) rg.addColorStop(stops[i][0], stops[i][1]);
        g.fillStyle = rg;
        g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
        g.restore();
      }

      ribbon(W * 0.42, H * 0.25, W * 0.58, H * 0.20, [
        [0, 'rgba(96,255,212,.19)'],
        [0.42, 'rgba(72,220,186,.09)'],
        [1, 'rgba(72,220,186,0)']
      ]);
      ribbon(W * 0.70, H * 0.32, W * 0.42, H * 0.16, [
        [0, 'rgba(150,170,255,.13)'],
        [0.50, 'rgba(138,160,240,.055)'],
        [1, 'rgba(138,160,240,0)']
      ]);
      ribbon(W * 0.50, H * 0.53, W * 0.34, H * 0.12, [
        [0, 'rgba(230,255,248,.07)'],
        [1, 'rgba(230,255,248,0)']
      ]);

      /* 极光边缘的细碎雾团：低 alpha 随机分布，避免大片渐变显得塑料。 */
      var nrng = mulberry32(0xBAC9F0);
      for (var k = 0; k < 42; k++) {
        var a = nrng() * Math.PI * 2;
        var d = 0.25 + 0.75 * nrng();
        var bx = W * 0.52 + Math.cos(a) * W * 0.44 * d;
        var by = H * 0.30 + Math.sin(a) * H * 0.20 * d;
        var br = W * (0.035 + 0.10 * nrng());
        var tone = nrng();
        var cr, cg, cb;
        if (tone < 0.52) { cr = 110; cg = 255; cb = 214; }
        else if (tone < 0.80) { cr = 150; cg = 170; cb = 255; }
        else { cr = 255; cg = 170; cb = 185; }
        var ng = g.createRadialGradient(bx, by, 0, bx, by, br);
        ng.addColorStop(0, 'rgba(' + cr + ',' + cg + ',' + cb + ',' + (0.012 + 0.026 * nrng()).toFixed(3) + ')');
        ng.addColorStop(1, 'rgba(' + cr + ',' + cg + ',' + cb + ',0)');
        g.fillStyle = ng;
        g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
      }

      /* 玫瑰金地平线 + 薄荷地面辉光：和 CSS 的 .bg__lamp/.bg__reflect 同位置。 */
      ribbon(W * 0.50, H * 0.84, W * 0.44, H * 0.10, [
        [0, 'rgba(255,164,178,.13)'],
        [0.46, 'rgba(255,150,166,.055)'],
        [1, 'rgba(255,150,166,0)']
      ]);
      ribbon(W * 0.42, H * 0.86, W * 0.30, H * 0.07, [
        [0, 'rgba(120,255,220,.11)'],
        [1, 'rgba(120,255,220,0)']
      ]);

      /* 右下深青余晖 */
      ribbon(W * 0.92, H * 0.96, W * 0.40, H * 0.22, [
        [0, 'rgba(26,150,128,.10)'],
        [0.45, 'rgba(20,110,95,.04)'],
        [1, 'rgba(20,110,95,0)']
      ]);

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
        var wCss, hCss;
        if (isFocusCard) {
          wCss = clamp(420, W * 0.36, 520);
          hCss = focusCssH || clamp(220, H * 0.27, 320);
        } else {
          wCss = 300;
          hCss = clamp(300, H * 0.38, 350);
        }
        var cardW = wCss * ps;
        var cardH = hCss * ps;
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
        var refAlpha = isFocusCard ? 0.15 : (isCur ? 0.10 : 0.075);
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

      /* 画布本身是透明层，极光底光用 source-over 叠上来已经是“加光”效果；
         这里不用全屏 addition 合成，省掉一次昂贵的逐像素 add（实测 60fps 的关键）。 */
      ctx.globalCompositeOperation = 'source-over';
      if (lampSprite && !volActive) {
        ctx.globalAlpha = reduce ? 0.90 : (0.88 + 0.06 * Math.sin(timeMs * 0.0011));
        ctx.drawImage(lampSprite, 0, 0, W, H);
      }
      ctx.globalAlpha = 1;
      drawDust();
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

    /* WebGL 极光幕生效/降级时切换 2D 底光。
       reduce 模式下画布是静态帧，必须立刻重绘一次才能去掉/恢复底光。 */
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
      setFocusHeight: setFocusHeight,
      counts: counts,
      getStats: function () {
        return {
          particles: counts.total, far: counts.far, mid: counts.mid, near: counts.near,
          targetFps: targetFps, measuredFps: measuredFps, draws: draws,
          reduced: reduce, lowEnd: lowEnd, running: rafId !== 0,
          dpr: DPR, width: W, height: H,
          groundTop: groundTop, groundBottom: groundBottom,
          litParticles: litNow,
          focusHeight: focusCssH,
          lampX: lamp.x, lampY: lamp.y, lampRadius: lamp.r,
          lastDrawnAt: lastDrawnAt, lastDrawMs: +lastDrawMs.toFixed(2),
          avgDrawMs: +drawMsAcc.toFixed(2)
        };
      },
      pause: stop,
      resume: start
    };
  })();

  /* ---------- WebGL2 极光幕（原生手写，无第三方库） ----------
     · 一个全屏 quad + fragment shader：两条横向极光带 + 3 八度 fbm 雾，
       薄荷 / 长春花蓝 / 玫瑰金三色流动，与 CSS 极光底景同色系。
     · 亮度压在中低区间，screen 叠加只提亮背景，不压正文。
     · 手机（≤768px）默认开启，同样跑前 3 秒 fps 自检，< 45 降级到 2D 极光底光；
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
    var perfElapsed = 0, perfFrames = 0, perfStart = 0, perfDone = false, measuredFps = 0;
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
      try { console.info('[vol] WebGL 极光幕关闭：' + reason + '，回退到 2D 极光底光'); } catch (e) {}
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
      'float fbm3(vec2 p){\n' +
      '  float s = 0.5 * vnoise(p);\n' +
      '  p = p * 2.03 + vec2(19.1, 7.3);\n' +
      '  s += 0.25 * vnoise(p);\n' +
      '  p = p * 2.01 + vec2(7.7, 13.9);\n' +
      '  s += 0.125 * vnoise(p);\n' +
      '  return s;\n' +
      '}\n' +
      'void main(){\n' +
      '  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);\n' +
      '  vec2 p = uv * u_res;\n' +
      '  float x = uv.x;\n' +
      '  float y = uv.y;\n' +
      '  float t = u_time;\n' +
      /* 两条缓慢起伏的横向极光带，代替原来的圆形背光 */
      '  float c1 = 0.27 + 0.045 * sin(x * 6.2831 + t * 0.10) + 0.018 * sin(x * 13.0 - t * 0.07);\n' +
      '  float c2 = 0.43 + 0.035 * sin(x * 5.1 - t * 0.08 + 1.7);\n' +
      '  float d1 = (y - c1) / 0.13;\n' +
      '  float d2 = (y - c2) / 0.09;\n' +
      '  float b1 = exp(-d1 * d1);\n' +
      '  float b2 = exp(-d2 * d2);\n' +
      /* fbm 打碎成流动雾，极光边缘不会像硬边渐变 */
      '  vec2 q = vec2(p.x / max(u_res.y, 1.0) * 2.1, p.y / max(u_res.y, 1.0) * 3.2);\n' +
      '  float fog = fbm3(q + vec2(t * 0.012, -t * 0.008));\n' +
      '  float dens = 0.52 + 0.72 * fog;\n' +
      '  float halo = (b1 * 0.85 + b2 * 0.38) * dens;\n' +
      '  float side = smoothstep(0.02, 0.20, x) * (1.0 - smoothstep(0.78, 0.98, x));\n' +
      '  halo *= 0.35 + 0.65 * side;\n' +
      '  vec3 mint = vec3(0.36, 0.96, 0.78);\n' +
      '  vec3 peri = vec3(0.56, 0.64, 1.0);\n' +
      '  vec3 rose = vec3(1.0, 0.64, 0.72);\n' +
      '  vec3 col = mix(mint, peri, smoothstep(0.35, 0.95, fog));\n' +
      '  col = mix(col, rose, smoothstep(0.62, 1.0, b2 + 0.18 * fog));\n' +
      /* 总亮度压在中低区间，screen 叠加只提亮背景，不压正文 */
      '  vec3 rgb = col * halo * 0.40 * u_alpha;\n' +
      '  rgb = min(rgb, vec3(1.0));\n' +
      '  outColor = vec4(rgb, 1.0);\n' +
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
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE);

    function render(t) {
      if (!gl || !prog || !vao) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniform1f(uTime, t);
      gl.uniform2f(uRes, W, H);
      gl.uniform1f(uAlpha, 1.0);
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
      /* 长帧也要计入自检：软件渲染/极低端机常出现 >1.5s 的帧，
         过去直接 return 会让极光幕永远不降级。后台恢复的单个长帧
         由 onVisibility 重置 perfStart，不会误杀。 */
      var perfElapsedNow = 0;
      if (!perfDone) {
        if (!perfStart) perfStart = ts;
        perfFrames++;
        perfElapsedNow = ts - perfStart;
      }

      timeSec += Math.min(dt, 50) / 1000;
      render(timeSec);

      if (!perfDone && perfElapsedNow >= 3000) {
        perfDone = true;
        perfElapsed = perfElapsedNow;
        measuredFps = perfFrames * 1000 / Math.max(1, perfElapsedNow);
        if (measuredFps < 45) {
          deactivate('前 3 秒实测均值 ' + measuredFps.toFixed(1) + ' fps < 45');
          return;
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
      else {
        if (!perfDone) { perfStart = 0; perfFrames = 0; }
        if (!reduce) start();
        else if (active) render(0);
      }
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
  function onBreak() {
    rulerRect = null;
    if (!canTilt()) resetTilt();
    scheduleFrame();
    if (state.focus) setTimeout(syncFocusHeight, 80);
  }
  if (mqMobile.addEventListener) {
    mqMobile.addEventListener('change', onBreak);
    mqNarrow.addEventListener('change', onBreak);
  }
  window.addEventListener('resize', onBreak);

  // 调试/自检钩子（原型用；移植时可删）
  window.__moments = {
    state: state, data: DATA, goTo: goTo, paint: paint, setView: setView,
    cardStyle: POSTER ? 'b' : 'a',
    atmos: atm,
    vol: vol,
    frames: 0,
    isRunning: function () { return rafId !== 0; }
  };

    setTimeout(function () { enrichStats(DATA, state.focusIdx); }, 800);
  }

  /* 数据来源二选一：页面内联的 #moments-data（构建产物）优先，否则走接口 */
  var inlineEl = document.getElementById('moments-data');
  if (inlineEl) {
    try {
      boot(JSON.parse(inlineEl.textContent));
    } catch (e) {
      showLoadError();
    }
  } else {
    loadMoments().then(boot).catch(showLoadError);
  }
})();
