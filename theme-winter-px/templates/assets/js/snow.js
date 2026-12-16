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

var canParallax = !!window.PointerEvent;
var COEF = [-7, 13, 24];
var tx = [0, 0, 0], ty = [0, 0, 0], ox = [0, 0, 0], oy = [0, 0, 0];
var idleTimer = 0;

function aim(clientX, clientY) {
  var nx = (clientX / (window.innerWidth || 1) - 0.5) * 2;
  var ny = (clientY / (window.innerHeight || 1) - 0.5) * 2;
  if (nx > 1) nx = 1; else if (nx < -1) nx = -1;
  if (ny > 1) ny = 1; else if (ny < -1) ny = -1;
  for (var i = 0; i < 3; i++) {
    tx[i] = nx * COEF[i];
    ty[i] = ny * COEF[i] * 0.55;
  }
}
function recenter() {
  tx[0] = tx[1] = tx[2] = 0;
  ty[0] = ty[1] = ty[2] = 0;
}
if (canParallax) {
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    aim(e.clientX, e.clientY);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(recenter, 2400);
  }, { passive: true });
  document.addEventListener('pointerleave', recenter, { passive: true });
  window.addEventListener('blur', recenter);
  document.addEventListener('mouseleave', recenter);
}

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
ph: Math.random() * Math.PI * 2,
l: layer
});
}
}
function frame(t) {
if (!running) return;
ctx.clearRect(0, 0, W, H);
for (var k = 0; k < 3; k++) {
ox[k] += (tx[k] - ox[k]) * 0.08;
oy[k] += (ty[k] - oy[k]) * 0.08;
}
window.__snowParallax = { x: ox[1], y: oy[1], layers: [ox[0], ox[1], ox[2]] };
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
ctx.arc(f.x + ox[f.l], f.y + oy[f.l], f.r, 0, 6.2832);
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
