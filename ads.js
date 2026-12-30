/* One labeled ad, only after a real article. Never on sign-in, tools, or empty screens. */
(function () {
  if (window.__guildoraAds) return;
  window.__guildoraAds = true;

  var path = String(location.pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  var allowed = { '/': 1, '/pricing': 1, '/guide': 1, '/about': 1 };
  if (!allowed[path]) return;
  var article = document.querySelector('[data-publisher]');
  if (!article) return;
  var words = (article.textContent || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length < 180) return;

  var css = document.createElement('style');
  css.textContent = [
    '.g-ad-bar{width:min(728px,100%);margin:1.5rem auto 0;clear:both;}',
    '.g-ad-bar .g-ad-label{display:block;font:600 10px/1 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#71717a;margin:0 0 6px;}',
    '.g-ad-bar .g-ad-box{border-radius:12px;overflow:hidden;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);}',
    '.g-ad-bar ins{display:block;width:100%;min-height:90px;max-height:120px;}'
  ].join('');
  document.head.appendChild(css);

  var rail = document.createElement('aside');
  rail.className = 'g-ad-bar';
  rail.setAttribute('aria-label', 'Advertisement');
  rail.innerHTML = '<span class="g-ad-label">Advertisement</span><div class="g-ad-box"><ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-1338018424455362" data-ad-format="auto" data-full-width-responsive="true"></ins></div>';
  article.insertAdjacentElement('afterend', rail);

  function pushUnit() {
    if (pushUnit.done) return;
    pushUnit.done = true;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
  }
  var tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1338018424455362';
  tag.crossOrigin = 'anonymous';
  tag.addEventListener('load', pushUnit);
  document.head.appendChild(tag);
  setTimeout(function () {
    var ins = rail.querySelector('ins');
    if (ins && ins.getAttribute('data-ad-status') === 'unfilled') rail.remove();
  }, 8000);
})();
