const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
let current = -1,
  scrolledAt = -1000;
addEventListener('scroll', () => (scrolledAt = performance.now()), { capture: true, passive: true });

function placeholder(src, label) {
  if (src) {
    const i = el('img', 'ph');
    i.src = src;
    i.alt = label;
    return i;
  }
  return el('div', 'ph', 'Image: ' + label);
}
function linkRow(links) {
  const d = el('div', 'links');
  let mail = '';
  links.forEach(([t, u]) => {
    const a = el('a', 'btn', t + ' ↗');
    a.target = '_blank';
    a.rel = 'noopener';
    /* email: open a new message on Gmail's website, and write the address out for everyone else */
    if (u.startsWith('mailto:')) {
      mail = u.slice(7);
      a.href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(mail);
    } else a.href = u;
    d.append(a);
  });
  if (mail) d.append(el('span', 'mail', mail));
  return d;
}
function card(it, secTitle) {
  const a = el('article'),
    name = it.title || secTitle;
  if (it.hasImage) (it.images.length ? it.images : ['']).forEach((s) => a.append(placeholder(s, name)));
  if (it.title) a.append(el('h3', null, it.title));
  if (it.sub) a.append(el('p', 'sub', it.sub));
  if (it.links) a.append(linkRow(it.links));
  if (it.text) a.append(el('p', null, it.text));
  if (it.points) {
    const u = el('ul');
    it.points.forEach((p) => u.append(el('li', null, p)));
    a.append(u);
  }
  if (it.tags) {
    const d = el('div', 'tags');
    it.tags.forEach((t) => d.append(el('span', null, t)));
    a.append(d);
  }
  return a;
}
function fill(box, s) {
  s.items.forEach((it) => box.append(card(it, s.title)));
  if (s.gallery) {
    if (!s.gallery.hasImage) {
      box.append(el('p', null, 'Photos coming soon.'));
      return;
    }
    const g = el('div', 'grid');
    for (let i = 0; i < Math.max(s.gallery.slots, s.gallery.images.length); i++)
      g.append(placeholder(s.gallery.images[i] || '', 'photo ' + (i + 1)));
    box.append(g);
  }
  if (s.contact) box.append(linkRow(CONFIG.links));
}

/* a small marker rides on each section flower; its name shows on hover */
function frame(now) {
  if ($('reader').hidden) {
    Scene.step(now);
    if ($('reader').hidden && now - scrolledAt > 180) Scene.draw(now / 1000);
    document.querySelectorAll('.spot').forEach((d, i) => {
      const a = Scene.anchor(SECTIONS[i].id),
        show = a.visible && (current < 0 || current === i);
      d.style.transform = `translate(${Math.round(a.x)}px,${Math.round(a.y)}px)`;
      d.classList.toggle('off', !show);
    });
  }
  requestAnimationFrame(frame);
}
function setHot(id) {
  Scene.setHot(id);
  document.querySelectorAll('.spot').forEach((d, i) => d.classList.toggle('hot', SECTIONS[i].id === id));
}
function movePill() {
  const b = $('bar').querySelector('[aria-current="true"]');
  if (b) $('pill').style.transform = `translateX(${b.offsetLeft}px)`;
}
const short = (s) => s.short || s.title;
function open(i) {
  current = i;
  const home = i < 0;
  document.body.classList.toggle('focus', !home);
  setHot(null);
  $('panel').hidden = $('board').hidden = home;
  $('bar')
    .querySelectorAll('button')
    .forEach((b, n) => b.setAttribute('aria-current', n === i + 1));
  if (!home) {
    const s = SECTIONS[i],
      n = SECTIONS[(i + 1) % SECTIONS.length];
    $('pTitle').textContent = s.title;
    $('pFlower').textContent = s.flower;
    $('pBody').replaceChildren();
    fill($('pBody'), s);
    $('pBody').scrollTop = 0;
    $('now').textContent = short(s);
    $('next').textContent = short(n);
    $('go').textContent = 'Continue to ' + short(n) + ' →';
  }
  movePill();
  Scene.go(home ? null : SECTIONS[i].id);
}
const step = (d) => open((current + d + SECTIONS.length) % SECTIONS.length);

/* 2-minute read */
function buildReader() {
  const r = $('reader'),
    head = el('div');
  head.append(el('h1', null, CONFIG.name), el('p', null, CONFIG.intro));
  const q = el('ul');
  CONFIG.quick.forEach((t) => q.append(el('li', null, t)));
  q.style.padding = '14px 0 0 18px';
  head.append(q);
  const nav = el('nav');
  nav.setAttribute('aria-label', 'Sections');
  SECTIONS.forEach((s) => {
    const a = el('a', 'chip', short(s));
    a.href = '#r-' + s.id;
    nav.append(a);
  });
  r.append(head, nav); /* outside the header so it can stay stuck to the top */
  SECTIONS.forEach((s) => {
    const sec = el('section');
    sec.id = 'r-' + s.id;
    sec.append(el('h2', null, s.title));
    fill(sec, s);
    r.append(sec);
  });
  const back = el('div');
  back.style.paddingTop = '30px';
  const b = el('button', 'btn solid', 'Back to the garden');
  b.onclick = () => {
    r.hidden = true;
    $('intro').hidden = true;
    open(-1);
  };
  back.append(b);
  r.append(back);
  /* mark the section being read */
  const links = [...nav.children],
    parts = [...r.querySelectorAll('section')];
  r.onscroll = () => {
    const line = nav.getBoundingClientRect().bottom + 40;
    let now = -1;
    parts.forEach((p, i) => {
      if (p.getBoundingClientRect().top <= line) now = i;
    });
    if (r.scrollTop + r.clientHeight >= r.scrollHeight - 4) now = parts.length - 1;
    links.forEach((a, i) =>
      i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'),
    );
  };
}

/* simple line icons */
const ICONS = {
  home: 'M3 11l9-7 9 7M6 10v10h12V10',
  about: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-5 15-5 16 0',
  skills: 'M14 6a4 4 0 005 5l-9 9a2.8 2.8 0 01-4-4l9-9zM14 6l3-3',
  projects: 'M3 6h6l2 2h10v11H3z',
  ml: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  achievements: 'M8 4h8v5a4 4 0 01-8 0zM8 6H4c0 4 2 5 4 5M16 6h4c0 4-2 5-4 5M12 13v5M8 20h8',
  training: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5',
  design: 'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',
  gallery: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01',
  contact: 'M3 6h18v12H3zM3 7l9 7 9-7',
};

function init() {
  if (!Scene) {
    buildReader();
    $('intro').hidden = true;
    $('reader').hidden = false;
    return;
  }
  Scene.size();
  $('bar').append(Object.assign(el('span'), { id: 'pill' }));
  [{ id: 'home', title: 'Orchard view' }, ...SECTIONS].forEach((s, n) => {
    const b = el('button');
    b.setAttribute('aria-label', s.short || s.title);
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${ICONS[s.id]}"/></svg>`;
    b.onclick = () => {
      $('intro').hidden = true;
      open(n - 1);
    };
    $('bar').append(b);
  });
  SECTIONS.forEach((s, i) => {
    const d = el('div', 'spot'),
      b = el('button');
    b.append(el('span', 'name', short(s)), el('i'));
    b.onclick = () => open(i);
    b.onpointerenter = b.onfocus = () => setHot(s.id);
    b.onpointerleave = b.onblur = () => setHot(null);
    d.append(b);
    $('spots').append(d);
  });
  Scene.onHover = setHot;
  Scene.onPick = (id) => open(SECTIONS.findIndex((s) => s.id === id));
  $('reset').onclick = () => open(-1);
  $('iName').textContent = CONFIG.name;
  $('iText').textContent = CONFIG.intro;
  $('iLinks').append(...linkRow(CONFIG.links).children);
  if (CONFIG.profile.hasImage) $('photo').append(placeholder(CONFIG.profile.images[0], 'your photo'));
  else {
    $('photo').remove();
    document.querySelector('.card').style.gridTemplateColumns = '340px';
  }
  $('brandBtn').href = CONFIG.branding;
  if (CONFIG.hasResume) $('resumeBtn').href = CONFIG.resume;
  else
    $('resumeBtn').onclick = (e) => {
      e.preventDefault();
      $('toast').textContent = 'Add assets/resume.pdf, then set RESUME show to true in js/config.js';
      $('toast').hidden = false;
      setTimeout(() => ($('toast').hidden = true), 3500);
    };
  $('explore').onclick = () => {
    $('intro').hidden = true;
    open(-1);
  };
  $('quickBtn').onclick = $('readBtn').onclick = () => {
    $('reader').hidden = false;
    $('reader').scrollTop = 0;
  };
  $('close').onclick = () => open(-1);
  $('go').onclick = $('nextBtn').onclick = () => step(1);
  $('prev').onclick = () => step(-1);
  addEventListener('keydown', (e) => {
    if (!$('intro').hidden || !$('reader').hidden) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'Escape') open(-1);
  });
  addEventListener('resize', () => {
    Scene.size();
    movePill();
  });
  buildReader();
  open(-1);
  requestAnimationFrame(frame);
}
init();

/* pointer trail for the 2-minute read: a chain of dots that catch up with one another */
(() => {
  if (!matchMedia('(pointer:fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const reader = $('reader'),
    box = el('div');
  box.id = 'trail';
  box.setAttribute('aria-hidden', 'true');
  const coords = { x: 0, y: 0 },
    circles = [];
  for (let i = 0; i < 9; i++) {
    const c = el('div', 'circle');
    c.x = c.y = 0;
    box.append(c);
    circles.push(c);
  }
  document.body.append(box);
  let running = false;
  function animate() {
    if (reader.hidden) {
      running = false;
      box.classList.remove('on');
      return;
    }
    let { x, y } = coords;
    circles.forEach((c, i) => {
      c.style.translate = `${x - 9}px ${y - 9}px`;
      c.style.scale = (circles.length - i) / circles.length;
      c.x = x;
      c.y = y;
      const next = circles[i + 1] || circles[0];
      x += (next.x - x) * 0.3;
      y += (next.y - y) * 0.3;
    });
    requestAnimationFrame(animate);
  }
  addEventListener('pointermove', (e) => {
    if (reader.hidden) return;
    coords.x = e.clientX;
    coords.y = e.clientY;
    if (!running) {
      running = true;
      circles.forEach((c) => {
        c.x = coords.x;
        c.y = coords.y;
      });
      animate();
    }
    box.classList.add('on');
    /* over a button or link the dots give way to a thin ring, so nothing is covered */
    box.classList.toggle('over', !!e.target.closest('a,button'));
  });
  document.documentElement.addEventListener('pointerleave', () => box.classList.remove('on'));
})();