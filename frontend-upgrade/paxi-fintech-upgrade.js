/* PAXI UI compatibility layer. Keep core screens and money flows in the app. */
(() => {
  'use strict';
  if (window.__PAXI_UX_LAYER__) return;
  window.__PAXI_UX_LAYER__ = true;

  const errors = Object.freeze({
    P0001: 'Your balance is not available for this payment right now.',
    P0002: 'We could not find that item.',
    '42501': 'This action is not available for your account. Check your account details or contact support.',
    '22023': 'Check the details and try again.',
    '23505': 'This item already exists.',
    '40001': 'This action is already being processed. Please wait.',
    '0A000': 'This feature is not available right now.'
  });
  window.PAXI = window.PAXI || {};
  window.PAXI.getFriendlyError = (code, fallback = 'Something went wrong. Please try again.') => errors[String(code || '')] || fallback;
  window.PAXI.errorMap = errors;

  const route = () => window.location.pathname.replace(/\/$/, '') || '/';
  const timers = new Map();
  let coolingTimer = null;
  let observer = null;

  function currentReceiptReference() {
    try {
      const params = new URLSearchParams(window.location.search);
      for (const key of ['reference', 'ref', 'transaction_reference']) {
        const value = params.get(key);
        if (value) return value;
      }
      const parts = window.location.pathname.split('/').filter(Boolean);
      for (const part of parts.reverse()) {
        let value = part;
        try { value = decodeURIComponent(part); } catch (_) {}
        if (/^PAXI[-_A-Z0-9]+$/i.test(value)) return value;
      }
      const page = document.querySelector('.transaction-details-page');
      return page?.textContent?.match(/PAXI[-_][A-Z0-9-]{6,80}/i)?.[0] || '';
    } catch (_) { return ''; }
  }

  async function downloadReceipt(reference) {
    const sessionKeys = Object.keys(localStorage).filter(key => /^sb-xbhfducgxdzpertcjdpy-auth-token$/.test(key));
    let session = null;
    for (const key of sessionKeys) {
      try {
        const value = JSON.parse(localStorage.getItem(key) || 'null');
        if (value?.access_token) { session = value; break; }
      } catch (_) {}
    }
    if (!session?.access_token || !reference) throw new Error('We could not find this receipt.');
    const response = await fetch('https://xbhfducgxdzpertcjdpy.supabase.co/functions/v1/paxi-receipt-pdf', {
      method: 'POST',
      headers: {
        apikey: 'sb_publishable_Cb_IKLIPWKkWnLOKEqIrdg_PT7NjBof',
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ reference })
    });
    if (!response.ok) {
      let message = 'Your receipt is not available right now.';
      try { const payload = await response.json(); if (payload?.error) message = String(payload.error); } catch (_) {}
      throw new Error(message);
    }
    const blob = await response.blob();
    if (window.PaxiReceipt && location.origin === 'https://localhost') {
      if (blob.size > 5 * 1024 * 1024) throw new Error('This receipt is too large to save.');
      const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); });
      window.PaxiReceipt.postMessage(JSON.stringify({name: `PAXI-Receipt-${reference.replace(/[^A-Za-z0-9_-]/g, '')}.pdf`, data}));
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `PAXI-Receipt-${reference.replace(/[^A-Za-z0-9_-]/g, '')}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function bindReceiptButton() {
    if (!route().startsWith('/history') && !route().startsWith('/transaction')) return;
    const reference = currentReceiptReference();
    if (!reference) return;
    document.querySelectorAll('.receipt-actions .main-btn').forEach(button => {
      if (button.dataset.paxiServerReceiptBound === '1') return;
      const label = String(button.textContent || '').toLowerCase();
      if (!label.includes('receipt') && !label.includes('download')) return;
      button.dataset.paxiServerReceiptBound = '1';
      button.addEventListener('click', async event => {
        event.preventDefault();
        event.stopImmediatePropagation();
        const original = button.innerHTML;
        button.disabled = true;
        button.textContent = 'Preparing receipt…';
        try {
          await downloadReceipt(reference);
          button.textContent = window.PaxiReceipt ? 'Choose where to save' : 'Receipt downloaded';
          setTimeout(() => { button.innerHTML = original; button.disabled = false; }, 1500);
        } catch (error) {
          button.innerHTML = original;
          button.disabled = false;
          window.dispatchEvent(new CustomEvent('paxi-toast', {
            detail: { type: 'error', message: error instanceof Error ? error.message : 'Your receipt is not available right now.' }
          }));
        }
      }, { capture: true });
    });
  }

  function updateCoolingOff() {
    const now = Date.now();
    document.querySelectorAll('[data-cooling-off-until]').forEach(element => {
      const until = Date.parse(element.getAttribute('data-cooling-off-until') || '');
      if (!Number.isFinite(until)) return;
      if (!timers.has(element)) timers.set(element, { until, button: element.matches('button') ? element : element.querySelector('button,[type="submit"]'), wasDisabled: Boolean((element.matches('button') ? element : element.querySelector('button,[type="submit"]'))?.disabled) });
      const state = timers.get(element);
      state.until = until;
      const label = element.querySelector('[data-cooling-off-label]');
      const remaining = Math.max(0, until - now);
      if (remaining === 0) {
        element.classList.remove('paxi-cooling-off');
        if (state.button) state.button.disabled = state.wasDisabled;
        if (label && label.textContent !== 'Available') label.textContent = 'Available';
        timers.delete(element);
        return;
      }
      element.classList.add('paxi-cooling-off');
      if (state.button) state.button.disabled = true;
      const totalSeconds = Math.floor(remaining / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      const nextLabel = `Available in ${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
      if (label && label.textContent !== nextLabel) label.textContent = nextLabel;
      if (!label && element.getAttribute('aria-label') !== 'Available after the security wait') element.setAttribute('aria-label', 'Available after the security wait');
    });
    for (const [element, state] of timers) {
      if (!element.isConnected) timers.delete(element);
      else if (state.until <= now) timers.delete(element);
    }
    if (timers.size && !coolingTimer) coolingTimer = setInterval(updateCoolingOff, 1000);
    if (!timers.size && coolingTimer) { clearInterval(coolingTimer); coolingTimer = null; }
  }

  function sync() {
    if (!document.body) return;
    document.body.classList.add('paxi-fintech-upgrade');
    document.body.classList.toggle('paxi-has-primary-nav', Boolean(document.querySelector('.paxi-primary-nav')));
    const current = route();
    document.body.classList.toggle('paxi-home-route', current === '/wallet' || current === '/dashboard');
    bindReceiptButton();
    updateCoolingOff();
  }

  function boot() {
    if (observer) observer.disconnect();
    sync();
    observer = new MutationObserver(() => sync());
    observer.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('popstate', sync, { passive: true });
    window.addEventListener('hashchange', sync, { passive: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
