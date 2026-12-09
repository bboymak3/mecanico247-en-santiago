/* MECÁNICO247 — Filtro del índice del blog */
(function () {
  function init() {
    var wrap = document.querySelector('[data-blog-filter]');
    if (!wrap) return;
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-article]'));
    var input = document.querySelector('[data-blog-search]');

    function apply(cat) {
      var q = input ? input.value.trim().toLowerCase() : '';
      cards.forEach(function (card) {
        var okCat = !cat || card.getAttribute('data-categoria') === cat;
        var okQ = !q || (card.getAttribute('data-texto') || '').indexOf(q) !== -1;
        card.style.display = okCat && okQ ? '' : 'none';
      });
      var visible = cards.filter(function (c) { return c.style.display !== 'none'; }).length;
      var empty = document.querySelector('[data-blog-empty]');
      if (empty) empty.style.display = visible ? 'none' : '';
    }

    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-filter]');
      if (!b) return;
      wrap.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      apply(b.getAttribute('data-filter') || '');
    });

    if (input) input.addEventListener('input', function () {
      var on = wrap.querySelector('button.on');
      apply(on ? (on.getAttribute('data-filter') || '') : '');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
