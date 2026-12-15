(function () {
'use strict';
var body = document.body;
if (!body) return;
if (!document.querySelector('.hero') && !body.classList.contains('m-page')) return;
if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

var cv = document.createElement('canvas');
cv.className = 'snowfall';
cv.setAttribute('aria-hidden', 'true');
body.appendChild(cv);
var ctx = cv.getContext('2d');
var W = 0, H = 0, flakes = [], raf = 0, running = true;

function build() {
var w = window.innerWidth, h = window.innerHeight;
var dpr = Math.min(2, window.devicePixelRatio || 1);
cv.width = Math.round(w * dpr);
cv.height = Math.round(h * dpr);
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
W = w; H = h;
var total = w < 880 ? 36 : 78;
flakes = [];
for (var i = 0; i < total; i++) {
var layer = i % 3;
var r = layer === 0 ? 0.7 + Math.random() * 0.5 : layer === 1 ? 1.2 + Math.random() * 0.7 : 1.8 + Math.random() * 1.2;
flakes.push({
x: Math.random() * W,
y: Math.random() * H,
r: r,
v: layer === 0 ? 9 + Math.random() * 6 : layer === 1 ? 17 + Math.random() * 9 : 28 + Math.random() * 14,
o: layer === 0 ? 0.26 : layer === 1 ? 0.44 : 0.62,
wind: layer === 0 ? 3 : layer === 1 ? 6 : 10,
ph: Math.random() * Math.PI * 2
});
}
}
function frame(t) {
if (!running) return;
ctx.clearRect(0, 0, W, H);
var time = t * 0.001;
for (var i = 0; i < flakes.length; i++) {
var f = flakes[i];
f.y += f.v * 0.016;
f.x += Math.sin(time * 0.5 + f.ph) * 0.25 + f.wind * 0.016;
if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
if (f.x > W + 8) f.x = -8; else if (f.x < -8) f.x = W + 8;
ctx.globalAlpha = f.o;
ctx.fillStyle = '#F6FAF8';
ctx.beginPath();
ctx.arc(f.x, f.y, f.r, 0, 6.2832);
ctx.fill();
}
ctx.globalAlpha = 1;
raf = window.requestAnimationFrame(frame);
}

build();
raf = window.requestAnimationFrame(frame);
var rt = 0;
window.addEventListener('resize', function () {
clearTimeout(rt);
rt = setTimeout(build, 220);
}, { passive: true });
document.addEventListener('visibilitychange', function () {
if (document.hidden) { running = false; window.cancelAnimationFrame(raf); }
else if (!running) { running = true; raf = window.requestAnimationFrame(frame); }
});
})();
