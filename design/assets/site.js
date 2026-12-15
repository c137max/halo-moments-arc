/* 全站原型共用脚本：导航状态、日夜切换、入场、阅读进度、目录高亮。
   只用原生 API，无依赖，约 3KB。 */
(function () {
  'use strict';

  var root = document.documentElement;
  var nav = document.getElementById('nav');

  /* 1. 导航滚动态 + 移动端抽屉 */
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

  /* 2. 日夜切换：只换 data-theme，令牌全部在 CSS 里 */
  var themeBtn = document.getElementById('themeBtn');
  function isDark() {
    var stored = localStorage.getItem('liuguang-theme');
    if (stored) return stored === 'dark';
    return true;   /* 原型默认夜海（生产可改回 follows system） */
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      localStorage.setItem('liuguang-theme', next);
      themeBtn.setAttribute('aria-label', next === 'dark' ? '切换为日间模式' : '切换为夜间模式');
    });
  }

  /* 3. 入场：只对首屏之后的元素生效，避免影响 LCP */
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

  /* 4. 阅读进度（文章页） */
  var bar = document.getElementById('progress');
  if (bar) {
    var ticking = false;
    function paint() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
      bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      ticking = false;
    }
    bar.style.transformOrigin = '0 50%';
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(paint); }
    }, { passive: true });
    paint();
  }

  /* 5. 目录高亮：当前视口内最靠上的 h2/h3 */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
  var headings = tocLinks.map(function (a) {
    return document.getElementById(a.getAttribute('href').slice(1));
  }).filter(Boolean);
  if (tocLinks.length && headings.length && 'IntersectionObserver' in window) {
    var active = null;
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var link = tocLinks[headings.indexOf(en.target)];
        if (!link || link === active) return;
        if (active) active.classList.remove('is-active');
        active = link;
        active.classList.add('is-active');
      });
    }, { rootMargin: '-18% 0px -70% 0px', threshold: 0 });
    headings.forEach(function (h) { spy.observe(h); });
  }
})();
