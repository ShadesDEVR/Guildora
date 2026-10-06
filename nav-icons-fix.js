/* Fix Ranking + Appeals sidebar icons */
(function () {
  function fix() {
    var rank = document.querySelector('.side-nav a[href="org-ranks.html"]');
    if (rank) {
      rank.innerHTML = '<span class="nav-icon"><svg viewBox="0 0 24 24"><path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z"/></svg></span><span>Ranking</span>';
    }
    var appeals = document.querySelector('.side-nav a[href="org-appeals.html"]');
    if (appeals) {
      appeals.innerHTML = '<span class="nav-icon"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15l2 2 4-4"/></svg></span><span>Appeals</span>';
    }
  }
  fix();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fix);
  setTimeout(fix, 50);
  setTimeout(fix, 300);
  setTimeout(fix, 800);
})();
