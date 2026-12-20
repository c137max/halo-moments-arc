(function () {
  'use strict';
  var toggle = document.querySelector('[data-nav-toggle]');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  var links = document.querySelectorAll('.nav__link');
  var path = location.pathname.replace(/\/+$/, '') || '/';
  for (var i = 0; i < links.length; i++) {
    var href = links[i].getAttribute('href') || '';
    var p = href.split('?')[0].replace(location.origin, '').replace(/\/+$/, '') || '/';
    if (p === path || (p !== '/' && path.indexOf(p) === 0)) links[i].classList.add('is-active');
  }


  var prose = document.querySelectorAll('.prose img');
  for (var q = 0; q < prose.length; q++) {
    if (q > 0 && !prose[q].getAttribute('loading')) prose[q].setAttribute('loading', 'lazy');
    if (!prose[q].getAttribute('decoding')) prose[q].setAttribute('decoding', 'async');
  }

  var items = document.querySelectorAll('.reveal');
  if (!items.length) return;
  if (!('IntersectionObserver' in window) || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    for (var j = 0; j < items.length; j++) items[j].classList.add('is-in');
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  for (var k = 0; k < items.length; k++) io.observe(items[k]);
})();
