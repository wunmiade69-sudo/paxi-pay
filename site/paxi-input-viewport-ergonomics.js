/* PAXI 1.29.0 — keyboard-aware bank sheet positioning.
   Keep the active sheet above Android's IME without scrolling the transfer page.
   Bank choice and all account/transfer operations remain owned by React. */
(() => {
  const root = document.documentElement;
  const viewport = window.visualViewport;
  let syncFrame = 0;

  const syncViewport = () => {
    const backdrops = document.querySelectorAll('.bank-picker-backdrop');
    if (!backdrops.length) {
      root.style.removeProperty('--paxi-visual-viewport-height');
      root.style.removeProperty('--paxi-visual-viewport-top');
      return;
    }

    const height = Math.max(160, viewport ? viewport.height : window.innerHeight);
    const top = Math.max(0, viewport ? viewport.offsetTop : 0);
    root.style.setProperty('--paxi-visual-viewport-height', height + 'px');
    root.style.setProperty('--paxi-visual-viewport-top', top + 'px');

    backdrops.forEach(backdrop => {
      backdrop.style.height = height + 'px';
      backdrop.style.top = top + 'px';
    });
    document.querySelectorAll('.bank-picker-panel').forEach(panel => {
      panel.style.maxHeight = Math.max(144, height - 16) + 'px';
    });
  };

  const scheduleSync = () => {
    if (syncFrame) cancelAnimationFrame(syncFrame);
    syncFrame = requestAnimationFrame(() => {
      syncFrame = 0;
      syncViewport();
    });
  };

  syncViewport();
  window.addEventListener('resize', scheduleSync, {passive:true});
  window.addEventListener('orientationchange', scheduleSync, {passive:true});
  if (viewport) {
    viewport.addEventListener('resize', scheduleSync, {passive:true});
    viewport.addEventListener('scroll', scheduleSync, {passive:true});
  }

  /* Opening/closing the native keyboard changes visualViewport, not layout viewport.
     No scrollIntoView or capture-phase blur is used: both can move the page before
     React handles a bank-option tap on Android. */
  document.addEventListener('focusin', event => {
    const field = event.target;
    if (field instanceof HTMLElement && field.closest('.bank-picker-panel') &&
        field.matches('input,select,textarea,[contenteditable="true"]')) {
      scheduleSync();
    }
  }, true);

  document.addEventListener('transitionend', event => {
    if (event.target instanceof Element &&
        (event.target.matches('.bank-picker-backdrop') ||
         event.target.matches('.bank-picker-panel'))) {
      scheduleSync();
    }
  }, true);
})();
