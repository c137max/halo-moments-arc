(function () {
  'use strict';
  var strip = document.querySelector('[data-moment-strip]');
  var list = document.querySelector('[data-moment-list]');
  if (!strip || !list) return;

  function text(html) {
    var d = document.createElement('div');
    d.innerHTML = html || '';
    var junk = d.querySelectorAll('script,style,iframe,img,video,audio');
    for (var i = 0; i < junk.length; i++) junk[i].parentNode.removeChild(junk[i]);
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function cut(s, n) {
    return s.length > n ? s.slice(0, n) + '…' : s;
  }
  function day(t) {
    var d = new Date(t);
    if (isNaN(d.getTime())) return '';
    var m = ('0' + (d.getMonth() + 1)).slice(-2);
    var dd = ('0' + d.getDate()).slice(-2);
    return m + '.' + dd;
  }

  fetch('/apis/api.moment.halo.run/v1alpha1/moments?page=0&size=3&sort=spec.releaseTime,desc', { credentials: 'omit' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !data.items || !data.items.length) return;
      var html = '';
      data.items.forEach(function (m, i) {
        var t = text(m.spec.content && m.spec.content.html);
        if (!t) return;
        html += '<li class="strip__item">' +
          '<span class="strip__no meta">' + ('0' + (i + 1)).slice(-2) + '</span>' +
          '<p class="strip__text">' + cut(t, 62).replace(/[<>&]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]; }) + '</p>' +
          '<span class="strip__date meta">' + day(m.spec.releaseTime) + '</span>' +
          '</li>';
      });
      if (!html) return;
      list.innerHTML = html;
      strip.hidden = false;
    })
    .catch(function () {});
})();
