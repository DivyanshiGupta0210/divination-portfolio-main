/* Loads the garden's scripts one at a time and shows how far it has got. */
(() => {
  const box = document.getElementById('loader'),
    ring = box.querySelector('.ring'),
    pct = document.getElementById('pct');
  const petals = [...box.querySelectorAll('.bloom > g')];
  let shown = 0,
    target = 0,
    last = performance.now(),
    waiting = null,
    failed = false;
  function paint(n) {
    pct.textContent = n + '%';
    box.setAttribute('aria-valuenow', n);
    ring.style.strokeDashoffset = 100 - n;
    petals.forEach((p, i) => p.classList.toggle('open', n >= (i + 1) * 10));
  }
  /* the number climbs steadily, so every petal gets its own moment */
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    shown = Math.min(target, shown + dt * 55);
    paint(Math.floor(shown));
    if (waiting && shown >= target) {
      const w = waiting;
      waiting = null;
      requestAnimationFrame(w);
    }
    if (shown < 100) requestAnimationFrame(tick);
  }
  const upTo = (n) =>
    new Promise((done) => {
      target = n;
      waiting = done;
    });
  const load = (src) =>
    new Promise((done, fail) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = done;
      s.onerror = fail;
      document.body.append(s);
    });
  function broken() {
    failed = true;
    pct.textContent = 'Could not load. Please refresh.';
  }
  addEventListener('error', broken);
  requestAnimationFrame(tick);
  (async () => {
    try {
      for (const [file, mark] of [
        ['config', 10],
        ['vendor/three.min', 30],
        ['flora', 40],
        ['fx', 50],
        ['scene', 60],
        ['app', 90],
      ]) {
        await load('js/' + file + '.js');
        if (failed) return;
        await upTo(mark);
      }
      await document.fonts.ready;
      await upTo(100);
      removeEventListener('error', broken);
      setTimeout(() => {
        box.classList.add('done');
        setTimeout(() => box.remove(), 800);
      }, 450);
    } catch (e) {
      broken();
    }
  })();
})();