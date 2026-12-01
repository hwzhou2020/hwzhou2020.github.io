(function () {
  'use strict';

  var link = document.querySelector('.portfolio-back-to-top');
  if (!link) return;

  function updateVisibility() {
    link.hidden = window.scrollY <= 400;
  }

  window.addEventListener('scroll', updateVisibility, { passive: true });
  window.addEventListener('pageshow', updateVisibility);
  updateVisibility();
})();
