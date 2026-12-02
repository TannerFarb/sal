/* Sal (סל) — installable app: registers the service worker and shows an "Install" button. */
(function () {
  'use strict';
  const t = (...a) => window.I18N.t(...a);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ }));
  }

  const btn = document.getElementById('installBtn');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  let deferred = null;

  // Android / desktop Chrome and Edge: the browser offers a native install prompt.
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    if (!standalone) btn.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    btn.hidden = true;
    if (window.SAL_TRACK) window.SAL_TRACK('app-installed');
  });
  // iPhone / iPad: no prompt exists, so explain Share → Add to Home Screen.
  if (isIOS && !standalone) btn.hidden = false;

  btn.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice;
      deferred = null;
      btn.hidden = true;
      return;
    }
    document.getElementById('modalBody').innerHTML = `<h2>${t('installTitle')}</h2><p>${t('installIOS')}</p>`;
    document.getElementById('modal').showModal();
  });
})();
