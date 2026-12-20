(function () {
'use strict';
var api = '/apis/api.moment.halo.run/v1alpha1/moments?page=1&size=6';
function text(html) {
return String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ')
.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}
function part(m) {
var d = new Date(m.spec.releaseTime || m.metadata.creationTimestamp);
var f = new Intl.DateTimeFormat('zh-CN', {
timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
}).formatToParts(d).reduce(function (o, p) { o[p.type] = p.value; return o; }, {});
return {
y: f.year,
md: f.month + '.' + f.day,
sub: (f.weekday || '') + ' · ' + f.hour + ':' + f.minute,
brief: text(m.spec.content && m.spec.content.html)
};
}
function typeOnce(el, str) {
if (!el || el.dataset.typed) return;
el.dataset.typed = '1';
try {
if (sessionStorage.getItem('snowfield-typed-145')) return;
sessionStorage.setItem('snowfield-typed-145', '1');
} catch (e) {}
if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
var out = document.createElement('span');
out.className = 'poster__typed';
out.setAttribute('aria-hidden', 'true');
el.classList.add('is-typing');
el.appendChild(out);
var i = 0, timer = 0, done = false;
var step = window.innerWidth < 880 ? 22 : 30;
var cap = Math.min(str.length, window.innerWidth < 880 ? 78 : 92);
function tick() {
out.textContent = str.slice(0, ++i);
if (i >= cap) { out.textContent = str; out.classList.add('is-done'); done = true; return; }
timer = setTimeout(tick, step);
}
tick();
document.addEventListener('visibilitychange', function () {
if (done) return;
clearTimeout(timer);
if (!document.hidden) timer = setTimeout(tick, 160);
});
}
fetch(api, { credentials: 'omit' })
.then(function (r) { return r.ok ? r.json() : null; })
.then(function (d) {
if (!d || !d.items || !d.items.length) return;
var list = d.items.map(part);
var stat = document.getElementById('statMoments');
if (stat) stat.textContent = d.total;
var p = list[0];
var poster = document.getElementById('heroPoster');
if (poster) {
poster.querySelector('[data-poster-index]').textContent = '01 / ' + ('0' + d.total).slice(-2);
poster.querySelector('[data-poster-date]').textContent = p.md;
poster.querySelector('[data-poster-sub]').textContent = p.y + ' · ' + p.sub;
var ptext = poster.querySelector('[data-poster-text]');
ptext.textContent = p.brief;
typeOnce(ptext, p.brief);
}
var badge = document.getElementById('heroBadge');
if (badge) badge.textContent = '最新瞬间 · ' + p.y + '.' + p.md.split('.')[0];
var strip = document.getElementById('mstrip');
if (!strip) return;
strip.innerHTML = list.slice(0, 5).map(function (m, i) {
return '<article class="mcard reveal is-in" role="listitem"><span class="lx-snow lx-snow--card" aria-hidden="true"></span>' +
'<div class="mcard__top"><span>' + m.y + '</span><span>' + ('0' + (i + 1)).slice(-2) + ' / ' + ('0' + d.total).slice(-2) + '</span></div>' +
'<div class="mcard__date">' + m.md + '</div>' +
'<div class="mcard__sub">' + m.sub + '</div>' +
'<p class="mcard__text"></p>' +
'<div class="mcard__foot">雪原切片 · 冬季</div>' +
'</article>';
}).join('');
var ps = strip.querySelectorAll('.mcard__text');
list.slice(0, 5).forEach(function (m, i) { if (ps[i]) ps[i].textContent = m.brief; });
})
.catch(function () {});
})();
