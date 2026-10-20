/* the-clarkitect.com · site.js · S185, 2026-10-20
   Two jobs: fade sections in once (a fade only; the drawing is the page's one authored motion),
   and mark the current sheet in the index. Nothing else moves. */
(function () {
  var here = location.pathname.replace(/index\.html$/, '');
  document.querySelectorAll('.idx a').forEach(function (a) {
    var p = a.getAttribute('href').replace(/index\.html$/, '');
    if (p === here || (p !== '/' && here.indexOf(p) === 0)) a.setAttribute('aria-current', 'page');
  });
  var els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    els.forEach(function (e) { e.classList.add('in'); }); return;
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.08 });
  els.forEach(function (e) { io.observe(e); });
})();
