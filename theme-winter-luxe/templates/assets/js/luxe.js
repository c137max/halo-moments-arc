/* 晨光雪原 · 华彩 — 入场与指针倾斜；无第三方依赖、无 Canvas */
(function () {
'use strict';
var root = document.documentElement;
if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

var SEL = '.card,.mcard,.post-row,.cat-card,.search-hit,.section__head,.page-head,.floe,.m-year,.hero__stats,.tag-cloud a';

function tag(scope) {
var els = (scope || document).querySelectorAll(SEL);
for (var i = 0; i < els.length; i++) {
if (!els[i].hasAttribute('data-lx')) els[i].setAttribute('data-lx', '');
}
}

function stagger(el) {
var sibs = el.parentNode ? el.parentNode.children : [];
var idx = Array.prototype.indexOf.call(sibs, el);
if (idx > 0 && idx < 6) el.style.transitionDelay = (idx * 70) + 'ms';
}

var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
for (var i = 0; i < entries.length; i++) {
if (entries[i].isIntersecting) {
entries[i].target.classList.add('lx-in');
io.unobserve(entries[i].target);
}
}
}, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }) : null;

function watch() {
var els = document.querySelectorAll('[data-lx]:not(.lx-in)');
for (var i = 0; i < els.length; i++) {
stagger(els[i]);
if (io) io.observe(els[i]); else els[i].classList.add('lx-in');
}
}

var tocs = document.querySelectorAll('.toc,.toc-mobile');
for (var t = 0; t < tocs.length; t++) {
if (!tocs[t].querySelector('a')) tocs[t].classList.add('is-empty');
}

tag();
root.classList.add('lx-ready');
watch();

var ice = document.getElementById('ice');
if (ice && window.MutationObserver) {
new MutationObserver(function () { tag(ice); watch(); }).observe(ice, { childList: true, subtree: true });
}

/* hero 海报指针倾斜：仅鼠标/笔，触摸不启用 */
var vis = document.querySelector('.hero__visual');
if (vis && window.PointerEvent) {
var idle = 0;
window.addEventListener('pointermove', function (e) {
if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
var r = vis.getBoundingClientRect();
if (r.bottom < 0 || r.top > window.innerHeight) return;
var nx = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
var ny = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
vis.style.setProperty('--lx-ry', (nx * 5).toFixed(2) + 'deg');
vis.style.setProperty('--lx-rx', (-ny * 4).toFixed(2) + 'deg');
clearTimeout(idle);
idle = setTimeout(function () {
vis.style.setProperty('--lx-ry', '0deg');
vis.style.setProperty('--lx-rx', '0deg');
}, 1800);
}, { passive: true });
document.addEventListener('pointerleave', function () {
vis.style.setProperty('--lx-ry', '0deg');
vis.style.setProperty('--lx-rx', '0deg');
}, { passive: true });
}
})();
