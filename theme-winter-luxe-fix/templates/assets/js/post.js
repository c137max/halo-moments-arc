(function () {
'use strict';
var bar = document.getElementById('progress');
if (bar) {
var ticking = false;
var paint = function () {
var h = document.documentElement.scrollHeight - window.innerHeight;
var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
ticking = false;
};
window.addEventListener('scroll', function () {
if (!ticking) { ticking = true; requestAnimationFrame(paint); }
}, { passive: true });
paint();
}
var prose = document.querySelector('.prose');
var rt = document.querySelector('[data-readtime]');
if (rt && prose) {
var text = prose.textContent || '';
rt.textContent = '约 ' + Math.max(1, Math.round(text.length / 600)) + ' 分钟';
}
var heads = prose ? Array.prototype.slice.call(prose.querySelectorAll('h2, h3')) : [];
if (heads.length > 1) {
var items = heads.map(function (h, i) {
if (!h.id) h.id = 'h-' + (i + 1);
var lv = h.tagName === 'H3' ? ' class="lv3"' : '';
var label = (h.textContent || '').trim().replace(/"/g, '&quot;');
return { id: h.id, html: '<a href="#' + h.id + '"' + lv + '>' + label + '</a>', el: h };
});
var html = items.map(function (it) { return it.html; }).join('');
var aside = document.querySelector('.toc');
if (aside) {
var asideNav = document.createElement('nav');
asideNav.innerHTML = html;
aside.appendChild(asideNav);
}
var mob = document.querySelector('.toc-mobile');
if (mob) {
mob.style.display = '';
var mobNav = mob.querySelector('nav');
if (mobNav) mobNav.innerHTML = html;
var sum = mob.querySelector('summary');
if (sum) sum.textContent = '目录 · 本文 ' + items.length + ' 节';
}
if ('IntersectionObserver' in window) {
var links = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
var active = null;
var spy = new IntersectionObserver(function (entries) {
entries.forEach(function (en) {
if (!en.isIntersecting) return;
var idx = items.map(function (it) { return it.el; }).indexOf(en.target);
var link = idx >= 0 ? links[idx] : null;
if (!link || link === active) return;
if (active) active.classList.remove('is-active');
active = link;
active.classList.add('is-active');
});
}, { rootMargin: '-18% 0px -70% 0px', threshold: 0 });
items.forEach(function (it) { spy.observe(it.el); });
}
}
var box = document.querySelector('[data-comments]');
if (box) {
var btn = box.querySelector('.comments__load');
if (btn) {
btn.addEventListener('click', function () {
var g = box.getAttribute('data-group');
var k = box.getAttribute('data-kind');
var n = box.getAttribute('data-name');
if (!g || !k || !n) return;
btn.disabled = true;
btn.textContent = '评论加载中…';
var css = document.createElement('link');
css.rel = 'stylesheet';
css.href = '/plugins/PluginCommentWidget/assets/static/index.css';
document.head.appendChild(css);
var mount = document.createElement('div');
mount.className = 'comments__mount';
mount.id = 'comment-mount';
box.appendChild(mount);
var s = document.createElement('script');
s.type = 'module';
s.textContent = 'import { init } from "/plugins/PluginCommentWidget/assets/static/comment-widget.js";' +
'init("#' + mount.id + '",{group:"' + g + '",kind:"' + k + '",name:"' + n + '"});';
document.head.appendChild(s);
box.classList.add('is-loaded');
btn.remove();
});
}
}
})();
