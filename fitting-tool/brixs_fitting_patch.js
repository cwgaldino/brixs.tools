/* BRIXS fitting-tool usability patch. Load AFTER app.js. */
(() => {
  'use strict';
  const tool = window.BRIXSTool;
  if (!tool) { console.error('Load this patch after app.js'); return; }
  const state = tool.state;
  const fmt = x => Number.isFinite(x) ? String(Number(x.toPrecision(9))) : (x < 0 ? '-inf' : 'inf');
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
    p.value = clamp(p.value, p.min, p.max);
    // Widths must remain strictly positive.
    if (name === 'fwhm' && p.value <= 0) {
      p.min = Math.max(p.min, 1e-10);
      p.max = Math.max(p.max, p.min);
      p.value = Math.max(p.value, p.min);
    }
    document.querySelectorAll('#components .component')[state.selected]?.click();
  }, true);

  // Attach fit-region shading to each newly constructed Bokeh plot.
  let lastPlot = null;
  function attach() {
    if (!state.plot || state.plot === lastPlot || !window.Bokeh) return;
    lastPlot = state.plot;
    const B = window.Bokeh;
    const left = new B.BoxAnnotation({left: null, right: state.limits[0], fill_color:'#8093a8', fill_alpha:0.18, line_alpha:0, level:'underlay'});
    const right = new B.BoxAnnotation({left: state.limits[1], right:null, fill_color:'#8093a8', fill_alpha:0.18, line_alpha:0, level:'underlay'});
    state.plot.add_layout(left);
    state.plot.add_layout(right);
    const sources = state.sources;
    let busy = false;
    const update = () => {
      if (busy) return;
      busy = true;
      left.right = state.limits[0];
      right.left = state.limits[1];
      // Keep handles near the middle of the visible data, not at the bottom.
      const ymin = Math.min(...state.y), ymax = Math.max(...state.y);
      sources.limits.data = {x:[...state.limits], y:[(ymin+ymax)/2,(ymin+ymax)/2]};
      busy = false;
    };
    sources.limits.change.connect(() => {
      if (busy) return;
      queueMicrotask(update);
    });
    for (const id of ['xmin','xmax']) document.getElementById(id).addEventListener('change', () => queueMicrotask(update));
    update();
  }
  const observer = new MutationObserver(() => queueMicrotask(attach));
  observer.observe(document.getElementById('plot'), {childList:true});
  document.getElementById('sample').addEventListener('click', () => setTimeout(attach, 100));
  document.getElementById('file').addEventListener('change', () => setTimeout(attach, 200));
  attach();

  // Remove instructional paragraphs; controls remain self-explanatory.
  document.querySelectorAll('aside .muted').forEach(p => {
    if (p.textContent.includes('Use the Bokeh toolbar') || p.textContent.includes('This browser fit uses bounded')) p.remove();
  });
})();
