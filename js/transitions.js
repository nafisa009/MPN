// Lightweight page-to-page transition for a plain multi-page site (no SPA framework).
// Fades the body in on load, and fades it out for a beat before following any
// same-origin link click, so navigating between pages feels like one continuous app.
(function () {
  function markReady() {
    document.body.classList.add('page-ready');
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', markReady);
  } else {
    markReady();
  }

  document.addEventListener('click', function (e) {
    const link = e.target.closest('a');
    if (!link) return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('http') && link.hostname !== window.location.hostname) return;
    if (link.target === '_blank' || link.hasAttribute('download') || e.metaKey || e.ctrlKey) return;
    if (href.startsWith('javascript:')) return;

    e.preventDefault();
    document.body.classList.remove('page-ready');
    document.body.classList.add('page-leaving');
    setTimeout(() => { window.location.href = href; }, 220);
  });
})();
