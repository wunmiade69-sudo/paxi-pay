/* PAXI 1.28.0 — keyboard and viewport ergonomics for mobile browsers.
   Presentation only: no payment, validation, or account behavior is changed. */
(() => {
  const root = document.documentElement;
  const getViewport = () => window.visualViewport;
  const syncViewport = () => {
    const viewport = getViewport();
    const height = viewport ? viewport.height : window.innerHeight;
    const top = viewport ? viewport.offsetTop : 0;
    root.style.setProperty('--paxi-visual-viewport-height', Math.max(240, height) + 'px');
    root.style.setProperty('--paxi-visual-viewport-top', Math.max(0, top) + 'px');
    document.querySelectorAll('.bank-picker-backdrop').forEach(backdrop => {
      backdrop.style.height = Math.max(240, height) + 'px';
      backdrop.style.top = Math.max(0, top) + 'px';
    });
    document.querySelectorAll('.bank-picker-panel').forEach(panel => {
      panel.style.maxHeight = Math.max(220, height - 12) + 'px';
    });
  };
  let focusFrame = 0;
  const revealFocusedControl = event => {
    const field = event.target;
    if (!(field instanceof HTMLElement) || !field.matches('input,select,textarea,[contenteditable="true"]')) return;
    cancelAnimationFrame(focusFrame);
    focusFrame = requestAnimationFrame(() => {
      syncViewport();
      const panel = field.closest('.bank-picker-panel');
      if (panel) {
        const results = panel.querySelector('.bank-picker-results');
        if (results) results.scrollTop = 0;
      }
      field.scrollIntoView({block:'nearest', inline:'nearest', behavior:'auto'});
    });
  };
  syncViewport();
  window.addEventListener('resize', syncViewport, {passive:true});
  window.addEventListener('orientationchange', syncViewport, {passive:true});
  if (getViewport()) {
    getViewport().addEventListener('resize', syncViewport, {passive:true});
    getViewport().addEventListener('scroll', syncViewport, {passive:true});
  }
  document.addEventListener('focusin', revealFocusedControl, true);
  document.addEventListener('click', event => {
    if (event.target.closest('.bank-picker-option')) {
      const field = document.activeElement;
      if (field instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(field.tagName)) field.blur();
    }
  }, true);
})();
