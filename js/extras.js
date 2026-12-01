/*
 * Sal (סל) — feedback form, usage statistics and privacy note.
 * Everything here is switched on only when js/config.js has the matching IDs.
 */
(function () {
  'use strict';
  const CFG = window.SAL_CONFIG || {};
  const t = (...a) => window.I18N.t(...a);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const fb = CFG.feedback || {};
  const feedbackOn = !!(fb.formId && fb.fields && fb.fields.message);
  const statsOn = !!CFG.goatcounter;

  // ---------- Usage statistics (GoatCounter: no cookies, no personal data) ----------
  if (statsOn) {
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://gc.zgo.at/count.js';
    s.dataset.goatcounter = `https://${CFG.goatcounter}.goatcounter.com/count`;
    document.head.appendChild(s);
  }
  const queue = [];
  // track('plan-built', 'Jerusalem') -> an event named "plan-built/Jerusalem" in GoatCounter.
  function track(name, detail) {
    if (!statsOn) return;
    const path = detail ? `${name}/${detail}` : name;
    const send = () => window.goatcounter.count({ path, title: name, event: true });
    if (window.goatcounter && window.goatcounter.count) send(); else queue.push(send);
  }
  if (statsOn) {
    const timer = setInterval(() => {
      if (window.goatcounter && window.goatcounter.count) { clearInterval(timer); queue.splice(0).forEach(f => f()); }
    }, 500);
    setTimeout(() => clearInterval(timer), 15000);
  }

  // ---------- Feedback (Google Form) ----------
  function openFeedback() {
    const labels = t('ratingLabels');
    const body = document.getElementById('modalBody');
    body.innerHTML = `
      <h2>${esc(t('feedbackTitle'))}</h2>
      <form id="feedbackForm" class="feedback">
        <fieldset class="rating"><legend>${esc(t('ratingQ'))}</legend>
          ${labels.map((l, i) => `<label class="chip"><input type="radio" name="rating" value="${i + 1}"><span>${i + 1} · ${esc(l)}</span></label>`).join('')}
        </fieldset>
        <label>${esc(t('feedbackMessage'))}<textarea name="message" rows="5" maxlength="3000"></textarea></label>
        <label>${esc(t('feedbackContact'))}<input type="text" name="contact" maxlength="200" autocomplete="email"></label>
        <label class="check"><input type="checkbox" name="context" checked> ${esc(t('includeSettings'))}</label>
        <p class="fb-status" role="status"></p>
        <button type="submit" class="primary">${esc(t('send'))}</button>
      </form>`;
    const form = body.querySelector('#feedbackForm');
    const status = form.querySelector('.fb-status');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const rating = (form.querySelector('[name=rating]:checked') || {}).value || '';
      const message = form.message.value.trim();
      if (!rating && !message) { status.textContent = t('feedbackEmpty'); return; }
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = t('sending');
      const data = new FormData();
      if (fb.fields.rating) data.append(fb.fields.rating, rating);
      data.append(fb.fields.message, message);
      if (fb.fields.contact) data.append(fb.fields.contact, form.contact.value.trim());
      if (fb.fields.context) {
        const ctx = form.context.checked && window.SAL_APP ? window.SAL_APP.context() : `lang=${window.I18N.lang}`;
        data.append(fb.fields.context, ctx);
      }
      try {
        // Google Forms doesn't allow reading the response cross-origin, so "no-cors" is the
        // standard way to post to it: the request is sent, but we can't confirm it was stored.
        await fetch(`https://docs.google.com/forms/d/e/${encodeURIComponent(fb.formId)}/formResponse`, { method: 'POST', mode: 'no-cors', body: data });
        body.innerHTML = `<h2>${esc(t('thanks'))}</h2>`;
        track('feedback-sent', rating || 'no-rating');
      } catch (err) {
        status.textContent = t('feedbackError');
        btn.disabled = false; btn.textContent = t('send');
      }
    });
    document.getElementById('modal').showModal();
  }

  // ---------- Privacy note ----------
  function openPrivacy() {
    const items = [t('privacyLocal')];
    if (statsOn) items.push(t('privacyStats'));
    if (feedbackOn) items.push(t('privacyFeedback'));
    items.push(t('privacyPrices'));
    document.getElementById('modalBody').innerHTML = `
      <h2>${esc(t('privacy'))}</h2>
      <p>${esc(t('privacyIntro'))}</p>
      <ul class="privacy">${items.map(x => `<li>${x}</li>`).join('')}</ul>`;
    document.getElementById('modal').showModal();
  }

  // ---------- Wire up ----------
  const fbBtn = document.getElementById('feedbackBtn');
  if (feedbackOn) fbBtn.hidden = false;
  fbBtn.addEventListener('click', () => { openFeedback(); track('feedback-opened'); });
  document.getElementById('privacyLink').addEventListener('click', e => { e.preventDefault(); openPrivacy(); });

  window.SAL_TRACK = track;
})();
