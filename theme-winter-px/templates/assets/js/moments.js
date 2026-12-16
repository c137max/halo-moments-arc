(function () {
'use strict';
var box = document.getElementById('ice');
if (!box) return;
var countEl = document.getElementById('mCount');
var API = '/apis/api.moment.halo.run/v1alpha1/moments?page=1&size=50';

function text(html) {
return String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ')
.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}
function safeHtml(html) {
return String(html || '')
.replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, '')
.replace(/<img[^>]*>/gi, '')
.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
.replace(/javascript:/gi, '');
}
function abs(url) {
if (!url) return '';
if (/^https?:/i.test(url)) return url;
return location.origin + (url.charAt(0) === '/' ? url : '/' + url);
}
function sized(url, w) {
var u = abs(url);
if (!u) return '';
if (/(myqcloud\.com|cos\.)/i.test(u)) {
return u + (u.indexOf('?') >= 0 ? '&' : '?') + 'imageMogr2/thumbnail/' + w + 'x/format/webp/quality/80';
}
if (/\/upload\//.test(u)) {
return u + (u.indexOf('?') >= 0 ? '&' : '?') + 'width=' + w;
}
return u;
}
function pickMedia(m) {
var content = (m.spec && m.spec.content) || {};
var list = Array.isArray(content.medium) ? content.medium : [];
var urls = [];
list.forEach(function (x) {
if (x && x.url && String(x.type || '').toUpperCase() !== 'VIDEO') urls.push(x.url);
});
if (!urls.length) {
var re = /<img[^>]+src=["']([^"']+)["']/gi, hit, html = String(content.html || '');
while ((hit = re.exec(html)) && urls.length < 2) urls.push(hit[1]);
}
return urls.slice(0, 2);
}
function norm(m) {
var spec = m.spec || {};
var d = new Date(spec.releaseTime || m.metadata.creationTimestamp || Date.now());
var rawHtml = (spec.content && spec.content.html) || '';
var html = safeHtml(rawHtml);
var plain = text(html);
return {
y: d.getFullYear(),
md: ('0' + (d.getMonth() + 1)).slice(-2) + '.' + ('0' + d.getDate()).slice(-2),
full: d.getFullYear() + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + ('0' + d.getDate()).slice(-2),
tag: (spec.tags && spec.tags[0]) || '',
html: html,
brief: plain.slice(0, 160),
media: pickMedia(m),
len: plain.length
};
}
function el(tag, cls, html) {
var n = document.createElement(tag);
if (cls) n.className = cls;
if (html != null) n.innerHTML = html;
return n;
}
function esc(str) {
return String(str || '').replace(/[&<>"]/g, function (c) {
return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
});
}
function mount(items) {
var frag = document.createDocumentFragment();
var year = null;
var eagerLeft = 2;
items.forEach(function (m) {
if (m.y !== year) {
year = m.y;
frag.appendChild(el('div', 'm-year', '<span class="m-year__label">' + m.y + '</span><span class="m-year__line"></span>'));
}
var wrap = el('article', 'floe');
var card = el('div', 'floe__card');
var meta = [];
if (m.tag) meta.push('<span class="floe__tag">' + esc(m.tag) + '</span>');
if (m.media.length) meta.push('<span>' + m.media.length + ' 图</span>');
if (m.len > 160) meta.push('<span>' + Math.max(1, Math.round(m.len / 240)) + ' 分钟</span>');

var head = el('button', 'floe__head',
'<time class="floe__date"><b>' + m.md + '</b><span>' + m.y + '</span></time>' +
'<span class="floe__main"><span class="floe__text">' + esc(m.brief) + '</span>' +
'<span class="floe__meta">' + meta.join('') + '</span></span>' +
(m.media.length
? (eagerLeft > 0
? '<span class="floe__thumb"><img alt="" decoding="async" loading="eager" fetchpriority="high" src="' + esc(sized(m.media[0], 480)) + '" width="240" height="240" /></span>'
: '<span class="floe__thumb"><img alt="" decoding="async" width="240" height="240" data-src="' + esc(sized(m.media[0], 480)) + '" /></span>')
: '') +
'<span class="floe__chev" aria-hidden="true"></span>');
if (m.media.length && eagerLeft > 0) eagerLeft--;
head.type = 'button';
head.setAttribute('aria-expanded', 'false');
head.setAttribute('aria-label', m.full + ' 的瞬间，点击展开');

var body = el('div', 'floe__body');
body.appendChild(el('div', 'floe__full', m.html));
card.appendChild(head);
card.appendChild(body);
wrap.appendChild(card);
frag.appendChild(wrap);

var open = false;
head.addEventListener('click', function () {
open = !open;
wrap.classList.toggle('is-open', open);
head.setAttribute('aria-expanded', open ? 'true' : 'false');
if (open && !body.__media && m.media.length) {
var grid = el('div', 'floe__media');
m.media.forEach(function (url, i) {
var img = new Image();
img.loading = 'lazy';
img.decoding = 'async';
img.alt = '';
img.src = sized(url, i ? 480 : 960);
img.srcset = sized(url, 480) + ' 480w, ' + sized(url, 960) + ' 960w, ' + sized(url, 1440) + ' 1440w';
img.sizes = '(max-width: 760px) 92vw, 720px';
grid.appendChild(img);
});
body.appendChild(grid);
body.__media = true;
}
});
});
box.innerHTML = '';
box.appendChild(frag);
var lazy = [].slice.call(box.querySelectorAll('.floe__thumb img[data-src]'));
if (lazy.length) {
if ('IntersectionObserver' in window) {
var io = new IntersectionObserver(function (entries) {
entries.forEach(function (en) {
if (!en.isIntersecting) return;
var img = en.target;
img.src = img.getAttribute('data-src');
img.removeAttribute('data-src');
io.unobserve(img);
});
}, { rootMargin: '300px 0px' });
lazy.forEach(function (img) { io.observe(img); });
} else {
lazy.forEach(function (img) { img.src = img.getAttribute('data-src'); });
}
}
if (countEl) countEl.textContent = items.length + ' 条';
}

fetch(API, { credentials: 'same-origin', headers: { Accept: 'application/json' } })
.then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
.then(function (data) {
var items = (data.items || []).map(norm).filter(function (m) { return m.html || m.brief; });
items.sort(function (a, b) { return a.full < b.full ? 1 : -1; });
if (!items.length) {
box.innerHTML = '<p class="m-empty">还没有瞬间，去后台写一条吧。</p>';
return;
}
mount(items);
})
.catch(function () {
box.innerHTML = '<p class="m-empty">瞬间暂时没加载出来，稍后刷新试试，或回 <a href="/">首页</a>。</p>';
});
})();
