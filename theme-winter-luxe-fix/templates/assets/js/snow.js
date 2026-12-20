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
var W = 0, H = 0, flakes = [], raf = 0, running = true, dpr = 1, spr = null, col = '#F6FAF8';

var canParallax = !!window.PointerEvent;
var COEF = [-10.5, 19.5, 36];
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

/* 六角雪花 sprite：离屏预渲染一次，按旋转/缩放 drawImage，避免每帧画路径 */
function makeSprite() {
var size = 28;
var c = document.createElement('canvas');
c.width = c.height = Math.round(size * dpr);
var g = c.getContext('2d');
g.scale(dpr, dpr);
g.translate(size / 2, size / 2);
g.strokeStyle = col;
g.lineCap = 'round';
var R = size / 2 - 2, i, k, p, len;
for (i = 0; i < 6; i++) {
g.save();
g.rotate(i * Math.PI / 3);
g.lineWidth = 2;
g.beginPath();
g.moveTo(0, 0);
g.lineTo(0, -R);
g.stroke();
g.lineWidth = 1.25;
for (k = 0; k < 3; k++) {
p = R * (0.44 + k * 0.18);
len = R * 0.24;
g.beginPath();
g.moveTo(0, -p);
g.lineTo(len, -(p + len));
g.moveTo(0, -p);
g.lineTo(-len, -(p + len));
g.stroke();
}
g.restore();
}
return c;
}

function build() {
col = document.documentElement.getAttribute('data-theme') === 'light' ? 'rgba(96,134,160,.72)' : '#F6FAF8';
var w = window.innerWidth, h = window.innerHeight;
dpr = Math.min(2, window.devicePixelRatio || 1);
cv.width = Math.round(w * dpr);
cv.height = Math.round(h * dpr);
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
spr = makeSprite();
W = w; H = h;
var total = w < 880 ? 50 : 110;
flakes = [];
for (var i = 0; i < total; i++) {
var layer = i % 3;
var r = layer === 0 ? 0.7 + Math.random() * 0.5 : layer === 1 ? 1.1 + Math.random() * 0.7 : 1.7 + Math.random() * 1.1;
var sh = layer > 0 && Math.random() < 0.34 ? 1 : 0;
flakes.push({
x: Math.random() * W,
y: Math.random() * H,
r: r,
v: layer === 0 ? 9 + Math.random() * 6 : layer === 1 ? 17 + Math.random() * 9 : 28 + Math.random() * 14,
o: layer === 0 ? 0.26 : layer === 1 ? 0.46 : 0.66,
wind: layer === 0 ? 3 : layer === 1 ? 6 : 10,
ph: Math.random() * Math.PI * 2,
l: layer,
sh: sh,
s: sh ? Math.max(12, r * 7.2) : 0,
rot: Math.random() * 6.2832,
rv: (Math.random() - 0.5) * 0.9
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
var time = t * 0.001;
for (var i = 0; i < flakes.length; i++) {
var f = flakes[i];
f.y += f.v * 0.016;
f.x += Math.sin(time * 0.5 + f.ph) * 0.25 + f.wind * 0.016;
if (f.y > H + 8) { f.y = -8; f.x = Math.random() * W; }
if (f.x > W + 10) f.x = -10; else if (f.x < -10) f.x = W + 10;
ctx.globalAlpha = f.sh ? Math.min(0.9, f.o + 0.12) : f.o;
if (f.sh) {
f.rot += f.rv * 0.016;
ctx.save();
ctx.translate(f.x + ox[f.l], f.y + oy[f.l]);
ctx.rotate(f.rot);
ctx.drawImage(spr, -f.s / 2, -f.s / 2, f.s, f.s);
ctx.restore();
} else {
ctx.fillStyle = col;
ctx.beginPath();
ctx.arc(f.x + ox[f.l], f.y + oy[f.l], f.r, 0, 6.2832);
ctx.fill();
}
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
if (window.MutationObserver) {
new MutationObserver(function () { build(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
document.addEventListener('visibilitychange', function () {
if (document.hidden) { running = false; window.cancelAnimationFrame(raf); }
else if (!running) { running = true; raf = window.requestAnimationFrame(frame); }
});
})();
