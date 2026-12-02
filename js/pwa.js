/* Sal (סל) — installable app: registers the service worker and shows an "Install" button. */
(function () {
  'use strict';
  const t = (...a) => window.I18N.t(...a);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ }));
  }

  const btn = document.getElementById('installBtn');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  const ua = navigator.userAgent;
  const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(ua);
  let deferred = null;
  // Always offer the button (unless already installed); browsers without a native prompt get instructions.
  if (!standalone) btn.hidden = false;

  // Android / desktop Chrome and Edge: the browser offers a native install prompt.
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
  });
  window.addEventListener('appinstalled', () => {
    btn.hidden = true;
    if (window.SAL_TRACK) window.SAL_TRACK('app-installed');
  });

  btn.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice;
      deferred = null;
      btn.hidden = true;
      return;
    }
    const how = isIOS ? 'installIOS' : isAndroid ? 'installAndroid' : 'installDesktop';
    document.getElementById('modalBody').innerHTML = `<h2>${t('installTitle')}</h2><p>${t(how)}</p>`;
    document.getElementById('modal').showModal();
  });
})();
