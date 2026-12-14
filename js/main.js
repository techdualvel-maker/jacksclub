/* Jack's Club — interactions */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobileNav = () => window.matchMedia('(max-width: 960px)').matches;

  /* ---------- Header state + back-to-top ---------- */
  const header = $('#header');
  const toTop = $('#to-top');
  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    toTop.classList.toggle('is-visible', y > 700);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Mobile nav ---------- */
  const burger = $('#burger');
  const nav = $('#nav');
  const setNav = (open) => {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setNav(!nav.classList.contains('is-open')));

  const dropdownItem = $('.nav__item--dropdown');
  dropdownItem.querySelector('.nav__link').addEventListener('click', (e) => {
    if (!isMobileNav()) return;
    e.preventDefault();
    dropdownItem.classList.toggle('is-open');
  });

  $$('#nav a').forEach((a) => {
    if (a.parentElement === dropdownItem) return;
    a.addEventListener('click', () => isMobileNav() && setNav(false));
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && setNav(false));
  window.addEventListener('resize', () => !isMobileNav() && nav.classList.contains('is-open') && setNav(false));

  /* ---------- Active nav link on scroll ---------- */
  const links = $$('.nav__list > li > .nav__link');
  const sectionIds = links.map((l) => l.getAttribute('href').slice(1));
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === `#${entry.target.id}`));
      });
    },
    { rootMargin: '-45% 0px -50% 0px' }
  );
  sectionIds.forEach((id) => { const s = document.getElementById(id); s && spy.observe(s); });

  /* ---------- Reveal on scroll ---------- */
  const revealer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.style.transitionDelay = `${el.dataset.delay || 0}ms`;
        el.classList.add('is-visible');
        obs.unobserve(el);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );
  $$('.reveal').forEach((el) => revealer.observe(el));

  /* ---------- Count-up stats ---------- */
  const countUp = (el) => {
    const target = +el.dataset.count;
    if (reduceMotion) { el.textContent = target; return; }
    const duration = 1600;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const counter = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        countUp(entry.target);
        obs.unobserve(entry.target);
      });
    },
    { threshold: 0.6 }
  );
  $$('[data-count]').forEach((el) => counter.observe(el));

  /* ---------- Sliders (scroll-snap + buttons + drag) ---------- */
  $$('.slider__track').forEach((track) => {
    const prev = $(`[data-slider-prev="${track.id}"]`);
    const next = $(`[data-slider-next="${track.id}"]`);

    const step = () => {
      const card = track.firstElementChild;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return card ? card.getBoundingClientRect().width + gap : track.clientWidth * 0.8;
    };
    const update = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= max;
    };

    prev?.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
    next?.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();

    // Mouse drag (touch already scrolls natively)
    let down = false, startX = 0, startLeft = 0, moved = false;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5) { moved = true; track.classList.add('is-dragging'); }
      if (moved) track.scrollLeft = startLeft - dx;
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      if (!moved) return;
      track.classList.remove('is-dragging');
      // Snap to nearest card after dragging
      const s = step();
      track.scrollTo({ left: Math.round(track.scrollLeft / s) * s, behavior: 'smooth' });
    });
    track.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    track.addEventListener('dragstart', (e) => e.preventDefault());
  });

  /* ---------- Gallery marquee (duplicate items for seamless loop) ---------- */
  $$('.marquee__track').forEach((track) => {
    const items = [...track.children];
    items.forEach((item) => {
      const clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.tabIndex = -1;
      track.appendChild(clone);
    });
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.style.setProperty('--half-gap', `${gap / 2}px`);
    track.style.setProperty('--duration', `${items.length * 8}s`);
  });

  /* ---------- Lightbox ---------- */
  const lightbox = $('#lightbox');
  const lbImg = $('img', lightbox);
  let lastFocus = null;
  const openLightbox = (img) => {
    lastFocus = document.activeElement;
    lbImg.src = img.currentSrc || img.src;
    lbImg.alt = img.alt;
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    $('.lightbox__close', lightbox).focus();
  };
  const closeLightbox = () => {
    lightbox.hidden = true;
    document.body.style.overflow = '';
    lastFocus?.focus();
  };
  document.addEventListener('click', (e) => {
    const item = e.target.closest('.gallery-item');
    if (item) openLightbox($('img', item));
  });
  lightbox.addEventListener('click', (e) => { if (e.target !== lbImg) closeLightbox(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lightbox.hidden) closeLightbox(); });

  /* ---------- Appointment form ---------- */
  const form = $('#appointment-form');
  const dateInput = $('#f-date');
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  dateInput.min = today.toISOString().split('T')[0];

  const validateField = (input) => {
    const ok = input.checkValidity();
    input.closest('.field').classList.toggle('is-invalid', !ok);
    return ok;
  };
  $$('input, select', form).forEach((input) => {
    input.addEventListener('blur', () => validateField(input));
    input.addEventListener('input', () => input.closest('.field').classList.contains('is-invalid') && validateField(input));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fields = $$('input, select', form);
    const results = fields.map(validateField);
    const firstBad = fields[results.indexOf(false)];
    if (firstBad) { firstBad.focus(); return; }

    // Send the request as an Instagram DM: copy it, then open the salon's Instagram inbox.
    const data = Object.fromEntries(new FormData(form));
    const branchOpt = $('#f-branch', form).selectedOptions[0];
    const handle = branchOpt?.dataset.ig || 'jacksclubtnagar';
    const text = [
      "Hi Jack's Club! I'd like to book an appointment.",
      `Name: ${data.name}`,
      `Phone: ${data.phone}`,
      `Salon: ${data.branch}`,
      `Service: ${data.service}`,
      `Preferred date: ${data.date}`,
    ].join('\n');

    const msg = $('.form__success', form);
    const first = data.name.split(' ')[0];
    const done = (copied) => {
      msg.textContent = copied
        ? `Thanks, ${first}! Your request is copied. Paste it in the Instagram chat with @${handle} and send.`
        : `Thanks, ${first}! Please message @${handle} on Instagram with: ${text.replace(/\n/g, ' · ')}`;
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
    } else {
      done(false);
    }
    window.open(`https://ig.me/m/${handle}`, '_blank', 'noopener');
    form.reset();
  });

  /* ---------- Footer year ---------- */
  $('#year').textContent = new Date().getFullYear();
})();
