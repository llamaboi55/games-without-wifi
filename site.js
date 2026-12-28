// The offline light. It only says "Ready" when this device really holds every file.
(function () {
  var light = document.getElementById('light'), text = light && light.querySelector('span'), root = document.documentElement.dataset.root;
  function show(on, t) { if (light) { light.classList.toggle('on', on); text.textContent = t; } }
  // opened from a folder on this computer: folder links need the file name
  if (location.protocol === 'file:') { document.querySelectorAll('a[href]').forEach(function (a) { var h = a.getAttribute('href'); if (h === '' || /\/$/.test(h)) a.setAttribute('href', h + 'index.html'); }); return show(false, 'Preview on this computer'); }
  if (!('serviceWorker' in navigator)) return show(false, 'This browser cannot save games. They need internet here.');
  function ready() { return caches.keys().then(function (k) { return k.some(function (x) { return x.indexOf('pasite-') === 0 && x.indexOf('-done') > 0; }); }); }
  function check(n) { ready().then(function (ok) { if (ok) show(true, 'Ready. You can turn off the wifi.'); else if (n > 60) show(false, 'Not saved yet. Reload the page to try again.'); else setTimeout(function () { check(n + 1); }, 700); }); }
  navigator.serviceWorker.register(root + 'sw.js', { scope: root }).then(function () { check(0); }).catch(function () { show(false, 'The games could not be saved here. They need internet.'); });
})();
