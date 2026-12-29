/* BRIXS fitting-tool usability patch. Load AFTER app.js. */
(() => {
  'use strict';
  const tool = window.BRIXSTool;
  if (!tool) { console.error('Load this patch after app.js'); return; }
  const state = tool.state;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // A changed bound clamps the current value automatically.
  document.getElementById('parameters').addEventListener('change', event => {
    const input = event.target;
    const row = input.closest('.row');
    if (!row || !row.querySelector('span') || input.tagName !== 'INPUT') return;
    const inputs = [...row.querySelectorAll('input')];
    const column = inputs.indexOf(input);
    if (column !== 2 && column !== 3) return; // Min or Max only.
    const c = state.components[state.selected];
    const name = row.querySelector('span').textContent;
    const p = c?.p[name];
    if (!p) return;
    const raw = input.value.trim().toLowerCase();
    const v = raw === 'inf' || raw === '+inf' || raw === 'infinity' ? Infinity :
              raw === '-inf' || raw === '-infinity' ? -Infinity : Number(raw);
    if (Number.isNaN(v)) return;
    event.stopImmediatePropagation();
    if (column === 2) {
      p.min = v;
      if (p.min > p.max) p.max = p.min;
    } else {
      p.max = v;
      if (p.max < p.min) p.min = p.max;
    }
    // FWHM must always have a strictly positive lower bound.
    if (name === 'fwhm') {
      p.min = Math.max(p.min, 1e-11);
      p.max = Math.max(p.max, p.min);
    }
    p.value = clamp(p.value, p.min, p.max);
    document.querySelectorAll('#components .component')[state.selected]?.click();
  }, true);

  // Reject invalid FWHM edits before the original input handler runs.
  document.getElementById('parameters').addEventListener('change', event => {
    const input = event.target;
    const row = input.closest('.row');
    if (!row || row.querySelector('span')?.textContent !== 'fwhm') return;
    const inputs = [...row.querySelectorAll('input')];
    if (inputs.indexOf(input) !== 0) return; // Value column only.
    const proposed = Number(input.value);
    if (Number.isFinite(proposed) && proposed > 0) return;
    event.stopImmediatePropagation();
    const current = state.components[state.selected]?.p.fwhm?.value;
    if (current !== undefined) input.value = String(current);
    input.setCustomValidity('FWHM must be greater than zero.');
    input.reportValidity();
    setTimeout(() => input.setCustomValidity(''), 100);
    document.getElementById('status').textContent = 'Error: FWHM must be greater than zero.';
  }, true);

  // Remove the unused click-to-add option, but leave the normal Add button.
  const clickAdd = document.getElementById('click-add');
  if (clickAdd) {
    const style = document.createElement('style');
    style.textContent = '#click-add, label:has(> #click-add) {display:none!important}';
    document.head.append(style);
    clickAdd.checked = false;
    clickAdd.closest('label')?.remove();
  }

  // Protect fitted widths from collapsing to a numerically invisible peak.
  // Use at least two sample spacings (or 0.1% of the full x span).
  function widthFloor() {
    const x = state.x;
    if (x.length < 2) return 1e-6;
    const span = x[x.length - 1] - x[0];
    const spacings = [];
    for (let i = 1; i < x.length; i++) if (x[i] > x[i-1]) spacings.push(x[i]-x[i-1]);
    spacings.sort((a,b) => a-b);
    return Math.max(2*spacings[Math.floor(spacings.length/2)], span/1000, 1e-10);
  }
  document.getElementById('fit').addEventListener('click', () => {
    const floor = widthFloor();
    for (const c of state.components) {
      const p = c.p.fwhm;
      if (!p) continue;
      p.min = Math.max(p.min, floor);
      p.max = Math.max(p.max, p.min);
      p.value = clamp(p.value, p.min, p.max);
    }
  }, true);

  // Remove instructional paragraphs; controls remain self-explanatory.
  document.querySelectorAll('aside .muted').forEach(p => {
    if (p.textContent.includes('Use the Bokeh toolbar') || p.textContent.includes('This browser fit uses bounded')) p.remove();
  });
})();
