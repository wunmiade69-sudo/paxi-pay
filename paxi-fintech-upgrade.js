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
