/* 晨光雪原 · 画报 2.2.0 — 瞬间页渲染（雪原画报 / 冬季 lookbook）
   数据与图片方案不变：/apis/api.moment.halo.run，medium 优先、正文 img 兜底、COS imageMogr2 / 站内 ?width= */
(function () {
'use strict';
var box = document.getElementById('ice');
if (!box) return;
var countEl = document.getElementById('mCount');
var API = '/apis/api.moment.halo.run/v1alpha1/moments?page=1&size=50';
var SPANS = [7, 5, 5, 7, 6, 6, 4, 4, 4, 8, 4, 6, 6];
var ARS = ['4/3', '3/4', '16/10', '1/1', '4/5', '3/2'];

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
var html = safeHtml((spec.content && spec.content.html) || '');
var plain = text(html);
var mm = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
return {
id: (m.metadata && m.metadata.name) || '',
y: d.getFullYear(),
md: mm + '.' + dd,
full: d.getFullYear() + '.' + mm + '.' + dd,
tag: (spec.tags && spec.tags[0]) || '',
html: html,
brief: plain.slice(0, 150),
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
function meta(m) {
var out = [];
if (m.tag) out.push('<span>' + esc(m.tag) + '</span>');
if (m.media.length) out.push('<span>' + m.media.length + ' 图</span>');
if (m.len > 150) out.push('<span>' + Math.max(1, Math.round(m.len / 240)) + ' 分钟</span>');
return out.join('');
}
function mediaGrid(m, cls) {
var grid = el('div', cls);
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
return grid;
}
function snow(kind) {
return '<span class="lx-snow lx-snow--' + kind + '" aria-hidden="true"></span>';
}

var openItem = null;
function setOpen(item, open) {
if (!item) return;
var plate = item.querySelector('.lb-plate,.lb-hero__open');
var panel = item.querySelector('.lb-panel');
if (!panel) return;
if (open && !panel.__media && item.__m && item.__m.media.length) {
var inner = panel.querySelector('.lb-panel__inner');
inner.appendChild(mediaGrid(item.__m, 'lb-panel__media'));
panel.__media = true;
}
panel.hidden = !open;
item.classList.toggle('is-open', open);
if (plate) plate.setAttribute('aria-expanded', open ? 'true' : 'false');
if (open) {
if (openItem && openItem !== item) setOpen(openItem, false);
openItem = item;
if (item.id) history.replaceState(null, '', '#' + item.id);
} else if (openItem === item) {
openItem = null;
}
}

function buildHero(m) {
var hero = el('section', 'lb-hero');
hero.id = m.id ? 'm-' + m.id : '';
hero.__m = m;
var img = m.media.length
? '<img alt="" decoding="async" fetchpriority="high" src="' + esc(sized(m.media[0], 960)) + '" srcset="' +
esc(sized(m.media[0], 480)) + ' 480w, ' + esc(sized(m.media[0], 960)) + ' 960w, ' + esc(sized(m.media[0], 1440)) + ' 1440w" sizes="(max-width: 880px) 92vw, 640px" />'
: '<span class="lb-hero__glyph">雪</span>';
hero.innerHTML =
snow('poster') +
'<div class="lb-hero__media' + (m.media.length ? '' : ' lb-hero__media--art') + '">' + img + '</div>' +
'<div class="lb-hero__body">' +
'<div class="lb-hero__index">No.01 · 精选瞬间</div>' +
'<time class="lb-hero__date"><b>' + m.md + '</b><span>' + m.y + '</span></time>' +
'<p class="lb-hero__text">' + esc(m.brief) + '</p>' +
'<div class="lb-hero__meta">' + meta(m) + '</div>' +
'<button type="button" class="lb-hero__open" aria-expanded="false" aria-controls="' + (hero.id || 'lb-hero-panel') + '-panel">展开全文</button>' +
'</div>' +
'<div class="lb-panel" id="' + (hero.id || 'lb-hero') + '-panel" hidden><div class="lb-panel__inner"><div class="lb-panel__text">' + m.html + '</div></div></div>';
var btn = hero.querySelector('.lb-hero__open');
btn.addEventListener('click', function () { setOpen(hero, !hero.classList.contains('is-open')); });
return hero;
}

function buildItem(m, i, eager) {
var wrap = el('article', 'lb-item');
wrap.id = m.id ? 'm-' + m.id : '';
wrap.__m = m;
wrap.style.setProperty('--span', SPANS[i % SPANS.length]);
var media = m.media.length
? (eager
? '<img alt="" decoding="async" loading="eager" src="' + esc(sized(m.media[0], 480)) + '" width="480" height="360" />'
: '<img alt="" decoding="async" width="480" height="360" data-src="' + esc(sized(m.media[0], 480)) + '" />')
: '';
var plate = el('button', 'lb-plate',
snow('plate') +
'<span class="lb-plate__media" style="--ar:' + ARS[i % ARS.length] + '">' + media + '</span>' +
'<span class="lb-plate__cap">' +
'<span class="lb-plate__no">No.' + ('0' + (i + 2)).slice(-2) + '</span>' +
'<time class="lb-plate__date">' + m.md + '</time>' +
'<span class="lb-plate__text">' + esc(m.brief) + '</span>' +
'</span>' +
'<span class="lb-plate__chev" aria-hidden="true"></span>');
plate.type = 'button';
plate.setAttribute('aria-expanded', 'false');
plate.setAttribute('aria-controls', wrap.id + '-panel');
plate.setAttribute('aria-label', m.full + ' 的瞬间，点击展开');
var panel = el('div', 'lb-panel', '<div class="lb-panel__inner"><div class="lb-panel__text">' + m.html + '</div></div>');
panel.id = wrap.id + '-panel';
panel.hidden = true;
wrap.appendChild(plate);
wrap.appendChild(panel);
plate.addEventListener('click', function () { setOpen(wrap, !wrap.classList.contains('is-open')); });
return wrap;
}

function mount(items) {
box.innerHTML = '';
box.classList.add('lb');
var frag = document.createDocumentFragment();
var hero = buildHero(items[0]);
frag.appendChild(hero);

var grid = el('div', 'lb-grid');
var year = null, eagerLeft = 2;
for (var i = 1; i < items.length; i++) {
var m = items[i];
if (m.y !== year) {
year = m.y;
var y = el('div', 'lb-year', snow('plaque') + '<span class="lb-year__label">' + m.y + '</span><span class="lb-year__line"></span>');
y.style.gridColumn = '1 / -1';
grid.appendChild(y);
}
var eager = m.media.length && eagerLeft > 0;
if (eager) eagerLeft--;
grid.appendChild(buildItem(m, i - 1, eager));
}
frag.appendChild(grid);
box.appendChild(frag);

var lazy = [].slice.call(box.querySelectorAll('img[data-src]'));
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

document.addEventListener('keydown', function (e) {
if (e.key !== 'Escape' || !openItem) return;
var item = openItem;
setOpen(item, false);
var plate = item.querySelector('.lb-plate,.lb-hero__open');
if (plate) plate.focus();
});

var hash = (location.hash || '').replace(/^#/, '');
if (hash) {
var target = document.getElementById(hash);
if (target && (target.classList.contains('lb-item') || target.classList.contains('lb-hero'))) {
setOpen(target, true);
setTimeout(function () { target.scrollIntoView({ block: 'center' }); }, 120);
}
}
}

fetch(API, { credentials: 'same-origin', headers: { Accept: 'application/json' } })
.then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
.then(function (data) {
var items = (data.items || []).map(norm).filter(function (m) { return m.html || m.brief; });
items.sort(function (a, b) { return a.full < b.full ? 1 : -1; });
if (!items.length) {
box.innerHTML = '<p class="lb-empty">还没有瞬间，去后台写一条吧。</p>';
return;
}
mount(items);
})
.catch(function () {
box.innerHTML = '<p class="lb-empty">瞬间暂时没加载出来，稍后刷新试试，或回 <a href="/">首页</a>。</p>';
});
})();
