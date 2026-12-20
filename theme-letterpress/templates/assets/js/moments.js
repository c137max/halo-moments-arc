(function () {
  'use strict';
  var root = document.querySelector('[data-moments]');
  if (!root) return;
  var grid = root.querySelector('[data-moments-grid]');
  var state = root.querySelector('[data-moments-state]');
  var endpoint = root.getAttribute('data-endpoint');

  function abs(u) {
    if (!u) return '';
    return u.charAt(0) === '/' ? location.origin + u : u;
  }
  function sized(u, w) {
    if (!u) return '';
    if (/myqcloud\.com|cos\./.test(u)) {
      return u + (u.indexOf('?') > -1 ? '&' : '?') + 'imageMogr2/thumbnail/' + w + 'x/format/webp/quality/80';
    }
    if (u.indexOf('/upload/') === 0) {
      return u + (u.indexOf('?') > -1 ? '&' : '?') + 'width=' + w;
    }
    return u;
  }
  function esc(s) {
    return String(s).replace(/[<>&"]/g, function (c) {
      return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c];
    });
  }
  function clean(html) {
    var d = document.createElement('div');
    d.innerHTML = html || '';
    var bad = d.querySelectorAll('script,style,iframe,img,video,audio,object,embed');
    for (var i = 0; i < bad.length; i++) bad[i].parentNode.removeChild(bad[i]);
    var heads = d.querySelectorAll('h1,h2,h3,h4,h5,h6');
    for (var q = 0; q < heads.length; q++) {
      var para = document.createElement('p');
      para.innerHTML = heads[q].innerHTML;
      heads[q].parentNode.replaceChild(para, heads[q]);
    }
    var all = d.querySelectorAll('*');
    for (var j = 0; j < all.length; j++) {
      var el = all[j];
      for (var k = el.attributes.length - 1; k >= 0; k--) {
        var n = el.attributes[k].name;
        if (n.indexOf('on') === 0 || n === 'style') el.removeAttribute(n);
      }
    }
    return d.innerHTML.trim();
  }
  function media(m) {
    var c = (m.spec && m.spec.content) || {};
    var out = [];
    if (c.medium && c.medium.length) {
      for (var i = 0; i < c.medium.length && out.length < 2; i++) {
        var it = c.medium[i];
        if (it && it.url && it.type !== 'VIDEO') out.push(it.url);
      }
    }
    if (!out.length && c.html) {
      var re = /<img[^>]+src="([^"]+)"/g, mt;
      while ((mt = re.exec(c.html)) && out.length < 2) out.push(mt[1]);
    }
    return out;
  }
  function date(t) {
    var d = new Date(t);
    if (isNaN(d.getTime())) return '';
    function p(n) { return ('0' + n).slice(-2); }
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate());
  }
  function frame(url, idx, eager) {
    if (!url) {
      return '<div class="plate__frame plate__frame--blank" aria-hidden="true"><span>未显影</span></div>';
    }
    var full = abs(url);
    var srcAttr, setAttr;
    if (eager) {
      srcAttr = ' src="' + esc(sized(url, 960)) + '" srcset="' + esc(sized(url, 480)) + ' 480w, ' + esc(sized(url, 960)) + ' 960w, ' + esc(sized(url, 1440)) + ' 1440w"';
      setAttr = ' fetchpriority="high"';
    } else {
      srcAttr = ' data-src="' + esc(sized(url, 960)) + '" data-srcset="' + esc(sized(url, 480)) + ' 480w, ' + esc(sized(url, 960)) + ' 960w, ' + esc(sized(url, 1440)) + ' 1440w"';
      setAttr = '';
    }
    return '<a class="plate__frame" href="' + esc(full) + '" rel="noopener">' +
      '<img alt="" sizes="(max-width: 760px) 92vw, 460px" decoding="async" loading="' + (eager ? 'eager' : 'lazy') + '"' +
      srcAttr + setAttr + ' data-plate-img>' +
      '</a>';
  }

  function render(items) {
    var html = '';
    items.forEach(function (m, i) {
      var pics = media(m);
      var t = clean((m.spec.content && m.spec.content.html) || '');
      if (!pics.length && !t) return;
      var href = '/moments/' + m.metadata.name;
      html += '<article class="plate reveal">' +
        '<div class="plate__media">' + frame(pics[0], 0, i === 0) + '</div>' +
        '<div class="plate__body">' +
          '<p class="plate__meta meta">' +
            '<span class="plate__no">' + ('0' + (i + 1)).slice(-2) + '</span>' +
            '<a class="plate__time" href="' + esc(href) + '">' + date(m.spec.releaseTime || m.spec.approvedTime) + '</a>' +
            (pics.length > 1 ? '<span class="plate__count">' + pics.length + ' 张</span>' : '') +
          '</p>' +
          (t ? '<div class="plate__text">' + t + '</div>' : '') +
        '</div>' +
      '</article>';
    });
    if (!html) {
      state.textContent = '这里还空着，等下一版付印。';
      return;
    }
    var probe = document.createElement('div');
    probe.className = 'wall__grid';
    probe.style.cssText = 'position:absolute;visibility:hidden;left:0;right:0;width:' + grid.getBoundingClientRect().width + 'px';
    probe.innerHTML = html;
    document.body.appendChild(probe);
    var h = probe.offsetHeight;
    document.body.removeChild(probe);
    grid.style.minHeight = h + 'px';
    grid.innerHTML = html;
    state.hidden = true;
    root.setAttribute('aria-busy', 'false');
    bind();
  }

  function blank(img) {
    var cell = img.parentNode;
    if (!cell) return;
    var div = document.createElement('div');
    div.className = 'plate__frame plate__frame--blank';
    div.setAttribute('aria-hidden', 'true');
    div.innerHTML = '<span>未显影</span>';
    cell.replaceChild(div, img);
  }
  function bind() {
    var imgs = grid.querySelectorAll('[data-plate-img]');
    for (var i = 0; i < imgs.length; i++) {
      imgs[i].addEventListener('error', function () { blank(this); });
    }
    function load(img) {
      var s2 = img.getAttribute('data-src');
      if (!s2) return;
      var ss = img.getAttribute('data-srcset');
      if (ss) img.srcset = ss;
      img.src = s2;
      img.removeAttribute('data-src');
      img.removeAttribute('data-srcset');
    }
    var lazy = grid.querySelectorAll('[data-plate-img][data-src]');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) { load(e.target); io.unobserve(e.target); }
        });
      }, { rootMargin: '600px 0px' });
      for (var j = 0; j < lazy.length; j++) io.observe(lazy[j]);
    } else {
      for (var k = 0; k < lazy.length; k++) load(lazy[k]);
    }
    if ('IntersectionObserver' in window && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      var io2 = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('is-in'); io2.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -6% 0px' });
      var plates = grid.querySelectorAll('.reveal');
      for (var m = 0; m < plates.length; m++) io2.observe(plates[m]);
    } else {
      var all = grid.querySelectorAll('.reveal');
      for (var n = 0; n < all.length; n++) all[n].classList.add('is-in');
    }
  }

  fetch(endpoint, { credentials: 'omit' })
    .then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    })
    .then(function (data) {
      render((data && data.items) || []);
    })
    .catch(function () {
      state.textContent = '印样暂时取不到，请稍后再试。';
      root.setAttribute('aria-busy', 'false');
    });
})();
