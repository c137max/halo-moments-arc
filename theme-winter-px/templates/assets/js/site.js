(function () {
'use strict';
var root = document.documentElement;
var nav = document.getElementById('nav');
function onScroll() {
if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 12);
}
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });
var menuBtn = document.getElementById('menuBtn');
if (menuBtn && nav) {
menuBtn.addEventListener('click', function () {
var open = nav.classList.toggle('is-open');
menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
});
nav.addEventListener('click', function (e) {
if (e.target.tagName === 'A') {
nav.classList.remove('is-open');
menuBtn.setAttribute('aria-expanded', 'false');
}
});
}
var themeBtn = document.getElementById('themeBtn');
if (themeBtn) {
themeBtn.addEventListener('click', function () {
var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
root.setAttribute('data-theme', next);
try { localStorage.setItem('nightsea-theme', next); } catch (e) {}
themeBtn.setAttribute('aria-label', next === 'dark' ? '切换为日间模式' : '切换为夜间模式');
});
}
(function () {
var path = location.pathname.replace(/\/+$/, '') || '/';
var key = 'home';
if (path === '/archives') key = 'posts';
else if (path.indexOf('/categories') === 0) key = 'cats';
else if (path.indexOf('/tags') === 0) key = 'tags';
else if (path.indexOf('/moments') === 0) key = 'moments';
var links = document.querySelectorAll('.nav__links a[data-nav]');
for (var i = 0; i < links.length; i++) {
if (links[i].getAttribute('data-nav') === key) {
links[i].classList.add('is-active');
links[i].setAttribute('aria-current', 'page');
}
}
})();
var reveals = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && reveals.length) {
var io = new IntersectionObserver(function (entries) {
entries.forEach(function (en) {
if (en.isIntersecting) {
en.target.classList.add('is-in');
io.unobserve(en.target);
}
});
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
reveals.forEach(function (el) { io.observe(el); });
} else {
reveals.forEach(function (el) { el.classList.add('is-in'); });
}
})();
