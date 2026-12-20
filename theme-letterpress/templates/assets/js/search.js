(function () {
  'use strict';
  var f = document.querySelector('[data-search-form]');
  var i = document.querySelector('[data-search-input]');
  var l = document.querySelector('[data-search-list]');
  var b = document.querySelector('[data-search-block]');
  var st = document.querySelector('[data-search-stat]');
  var em = document.querySelector('[data-search-empty]');
  var h = document.querySelector('[data-search-hint]');
  if (!f || !i || !l) return;

  var k = (new URLSearchParams(location.search).get('keyword') || '').trim();
  i.value = k;
  if (!k) return;
  h.hidden = true;
  st.textContent = '检索「' + k + '」…';

  function e(s) {
    return String(s).replace(/[<>&"]/g, function (c) {
      return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c];
    });
  }
  function d(t) { return t ? String(t).slice(0, 10).replace(/-/g, '.') : ''; }
  function r(u, t, dt, ty) {
    return '<li class="entry"><time class="entry__date meta">' + e(d(dt)) + '</time>' +
      '<a class="entry__title" href="' + e(u) + '">' + e(t) + '</a>' +
      '<span class="entry__cat meta">' + ty + '</span></li>';
  }

  var q = k.toLowerCase();
  Promise.all([
    fetch('/apis/api.content.halo.run/v1alpha1/posts?page=0&size=100', { credentials: 'omit' }).then(function (x) { return x.ok ? x.json() : { items: [] }; }),
    fetch('/apis/api.moment.halo.run/v1alpha1/moments?page=0&size=60&sort=spec.releaseTime,desc', { credentials: 'omit' }).then(function (x) { return x.ok ? x.json() : { items: [] }; })
  ]).then(function (a) {
    var out = '', n = 0;
    (a[0].items || []).forEach(function (p) {
      var s = p.spec || {};
      var x = (s.excerpt && s.excerpt.raw) || '';
      if ((s.title || '').toLowerCase().indexOf(q) < 0 && x.toLowerCase().indexOf(q) < 0) return;
      out += r(p.status.permalink, s.title, s.publishTime, '文章');
      n++;
    });
    (a[1].items || []).forEach(function (m) {
      var t = ((m.spec.content && m.spec.content.html) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      if (t.toLowerCase().indexOf(q) < 0) return;
      var j = Math.max(0, t.toLowerCase().indexOf(q) - 16);
      out += r('/moments/' + m.metadata.name, (j > 0 ? '…' : '') + t.slice(j, j + 56), m.spec.releaseTime, '瞬间');
      n++;
    });
    st.textContent = '「' + k + '」共 ' + n + ' 条';
    b.hidden = n === 0;
    em.hidden = n !== 0;
    l.innerHTML = out;
  }).catch(function () {
    st.textContent = '检索暂时不可用，请稍后再试。';
  });
})();
