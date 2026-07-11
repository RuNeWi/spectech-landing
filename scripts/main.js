/* SpecTech Landing — interactions & animations */

(() => {
  'use strict';

  const EKB_CENTER = [56.8389, 60.6057];

  const EXECUTORS = [
    { lat: 56.8422, lng: 60.5988, title: 'Экскаватор', sub: 'Экскаватор · ~1.2 км · свободен', type: 'excavator' },
    { lat: 56.8351, lng: 60.6142, title: 'Автокран', sub: 'Автокран · ~2.1 км · свободен', type: 'crane' },
    { lat: 56.8310, lng: 60.5920, title: 'Манипулятор', sub: 'Манипулятор · ~1.8 км · занят', type: 'manipulator' },
  ];

  const MACHINE_DATA = {
    excavator: { tag: 'Экскаватор', desc: 'Найдите ближайший экскаватор на карте, укажите адрес работ — исполнитель увидит заказ сразу.', sheetTitle: 'Экскаватор рядом', sheetSub: 'Экскаватор · ~1.2 км · свободен', mapIndex: 0 },
    crane: { tag: 'Автокран', desc: 'Монтаж и подъём грузов — выберите кран по грузоподъёмности в каталоге.', sheetTitle: 'Автокран рядом', sheetSub: 'Автокран · ~2.1 км · свободен', mapIndex: 1 },
    manipulator: { tag: 'Манипулятор', desc: 'Доставка и разгрузка на объекте. Укажите точку на карте.', sheetTitle: 'Манипулятор рядом', sheetSub: 'Манипулятор · ~1.8 км · занят', mapIndex: 2 },
    bulldozer: { tag: 'Бульдозер', desc: 'Планировка участка и срезка грунта — бульдозеристы на связи.', sheetTitle: 'Бульдозер рядом', sheetSub: 'Бульдозер · ~3.0 км · свободен', mapIndex: 0 },
    loader: { tag: 'Погрузчик', desc: 'Погрузка щебня, песка и снега — быстрый заказ через приложение.', sheetTitle: 'Погрузчик рядом', sheetSub: 'Погрузчик · ~2.5 км · свободен', mapIndex: 1 },
    dump: { tag: 'Самосвал', desc: 'Вывоз грунта и строительного мусора. Укажите объём и адрес.', sheetTitle: 'Самосвал рядом', sheetSub: 'Самосвал · ~4.0 км · свободен', mapIndex: 2 },
  };

  const HERO_PHRASES = ['на карте за минуту', 'без звонков', 'в реальном времени', 'по всей области'];

  let miniMap = null;
  let bentoMap = null;
  let autoSlideTimer = null;
  let toastTimer = null;
  let currentIndex = 0;

  const cards = [...document.querySelectorAll('.machine-card')];
  const dotsContainer = document.getElementById('machine-dots');
  const machineTag = document.getElementById('machine-tag');
  const machineDesc = document.getElementById('machine-desc');

  function refreshIcons() {
    if (window.lucide) lucide.createIcons();
  }

  refreshIcons();

  // ── Pin icon for Leaflet ──
  function createPinIcon(accent) {
    return L.divIcon({
      className: '',
      html: `<div class="map-marker-pin" style="background:${accent ? '#ff7a45' : '#4361ee'}">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>
      </div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
    });
  }

  function initMap(el, interactive = true) {
    if (!el || !window.L) return null;

    const map = L.map(el, {
      center: EKB_CENTER,
      zoom: interactive ? 13 : 12,
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: false,
      dragging: interactive,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OSM',
    }).addTo(map);

    EXECUTORS.forEach((ex, i) => {
      const marker = L.marker([ex.lat, ex.lng], { icon: createPinIcon(i === 1) }).addTo(map);
      if (interactive) {
        marker.on('click', () => {
          const idx = cards.findIndex((c) => c.dataset.machine === ex.type);
          if (idx >= 0) goToMachine(idx);
          else selectMapExecutor(i);
        });
      }
    });

    requestAnimationFrame(() => map.invalidateSize());
    if (window.ResizeObserver) {
      new ResizeObserver(() => map.invalidateSize()).observe(el);
    }
    return map;
  }

  function initMiniMap() {
    miniMap = initMap(document.getElementById('mini-map'), true);
    document.getElementById('map-locate')?.addEventListener('click', () => {
      miniMap?.flyTo(EKB_CENTER, 13, { duration: 0.8 });
    });
  }

  function initBentoMap() {
    const el = document.getElementById('bento-map');
    if (!el) return;

    const obs = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !bentoMap) {
        bentoMap = initMap(el, false);
        obs.disconnect();
      }
    }, { threshold: 0.2 });
    obs.observe(el);
  }

  function selectMapExecutor(index, updateSheet = true) {
    const ex = EXECUTORS[index];
    if (!ex) return;

    if (updateSheet) {
      document.getElementById('sheet-title').textContent = ex.title;
      document.getElementById('sheet-sub').textContent = ex.sub;
      const sheet = document.getElementById('app-sheet');
      sheet?.classList.add('highlight');
      setTimeout(() => sheet?.classList.remove('highlight'), 600);
    }
    miniMap?.flyTo([ex.lat, ex.lng], 14, { duration: 0.6 });
  }

  // ── Machine slider ──
  function buildDots() {
    if (!dotsContainer) return;
    dotsContainer.innerHTML = '';
    cards.forEach((_, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-label', `Категория ${i + 1}`);
      btn.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      if (i === 0) btn.classList.add('active');
      btn.addEventListener('click', () => goToMachine(i));
      dotsContainer.appendChild(btn);
    });
  }

  function goToMachine(index) {
    if (!cards.length) return;
    const next = ((index % cards.length) + cards.length) % cards.length;
    const prev = currentIndex;

    cards[prev]?.classList.remove('active');
    cards[prev]?.classList.add('exit-left');
    currentIndex = next;

    cards.forEach((c, i) => {
      c.classList.toggle('active', i === next);
      if (i !== prev) c.classList.remove('exit-left');
    });
    setTimeout(() => cards[prev]?.classList.remove('exit-left'), 500);

    dotsContainer?.querySelectorAll('button').forEach((d, i) => {
      d.classList.toggle('active', i === next);
      d.setAttribute('aria-selected', i === next ? 'true' : 'false');
    });

    const data = MACHINE_DATA[cards[next].dataset.machine];
    if (data) {
      if (machineTag) machineTag.textContent = data.tag;
      if (machineDesc) machineDesc.textContent = data.desc;
      document.getElementById('sheet-title').textContent = data.sheetTitle;
      document.getElementById('sheet-sub').textContent = data.sheetSub;
      document.getElementById('app-sheet')?.classList.add('highlight');
      setTimeout(() => document.getElementById('app-sheet')?.classList.remove('highlight'), 600);
      selectMapExecutor(data.mapIndex, false);
    }
    resetAutoSlide();
  }

  function resetAutoSlide() {
    clearInterval(autoSlideTimer);
    autoSlideTimer = setInterval(() => goToMachine(currentIndex + 1), 6000);
  }

  buildDots();
  document.getElementById('slider-prev')?.addEventListener('click', () => goToMachine(currentIndex - 1));
  document.getElementById('slider-next')?.addEventListener('click', () => goToMachine(currentIndex + 1));

  const stage = document.getElementById('machine-stage');
  let touchX = 0;
  stage?.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; clearInterval(autoSlideTimer); }, { passive: true });
  stage?.addEventListener('touchend', (e) => {
    const diff = touchX - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) goToMachine(diff > 0 ? currentIndex + 1 : currentIndex - 1);
    else resetAutoSlide();
  }, { passive: true });
  stage?.addEventListener('mouseenter', () => clearInterval(autoSlideTimer));
  stage?.addEventListener('mouseleave', resetAutoSlide);
  resetAutoSlide();

  // ── Random category ──
  document.getElementById('random-machine-btn')?.addEventListener('click', () => {
    const keys = Object.keys(MACHINE_DATA);
    const pick = keys[Math.floor(Math.random() * keys.length)];
    const idx = cards.findIndex((c) => c.dataset.machine === pick);
    if (idx >= 0) goToMachine(idx);
    showToast(`Категория: ${MACHINE_DATA[pick].tag}`);
    document.getElementById('machines')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  // ── Hero typed phrases ──
  const heroTyped = document.getElementById('hero-typed');
  let phraseIdx = 0;

  if (heroTyped) {
    setInterval(() => {
      phraseIdx = (phraseIdx + 1) % HERO_PHRASES.length;
      heroTyped.style.opacity = '0';
      heroTyped.style.transform = 'translateY(8px)';
      setTimeout(() => {
        heroTyped.textContent = HERO_PHRASES[phraseIdx];
        heroTyped.style.opacity = '1';
        heroTyped.style.transform = 'translateY(0)';
      }, 350);
    }, 3200);
    heroTyped.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
  }

  // ── Showcase tabs ──
  const tabs = [...document.querySelectorAll('.showcase-tab')];
  const panels = [...document.querySelectorAll('.showcase-panel')];

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const id = tab.dataset.tab;
      tabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      });
      panels.forEach((p) => {
        const active = p.dataset.panel === id;
        p.classList.toggle('active', active);
        p.hidden = !active;
      });
      refreshIcons();
    });
  });

  // ── Toast ──
  function showToast(text) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = text;
    toast.hidden = false;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => { toast.hidden = true; }, 400);
    }, 2800);
  }

  // ── Scroll progress ──
  const scrollProgress = document.getElementById('scroll-progress');

  // ── Staggered reveal ──
  function initReveals() {
    const all = document.querySelectorAll('.reveal, .reveal-scale');
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const delay = parseInt(e.target.dataset.delay || '0', 10) * 100;
        setTimeout(() => e.target.classList.add('visible'), delay);
        obs.unobserve(e.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    all.forEach((el) => obs.observe(el));

    // Hero immediate stagger
    document.querySelectorAll('.hero .reveal, .hero .reveal-scale').forEach((el) => {
      const delay = parseInt(el.dataset.delay || '0', 10) * 120;
      setTimeout(() => el.classList.add('visible'), 200 + delay);
    });
  }

  // ── Counters ──
  function initCounters() {
    document.querySelectorAll('[data-count]').forEach((el) => {
      const obs = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        const target = parseInt(el.dataset.count, 10);
        let n = 0;
        const step = Math.max(1, Math.ceil(target / 30));
        const t = setInterval(() => {
          n += step;
          if (n >= target) { el.textContent = String(target); clearInterval(t); }
          else el.textContent = String(n);
        }, 30);
        obs.disconnect();
      }, { threshold: 0.4 });
      obs.observe(el);
    });
  }

  // ── Timeline fill ──
  function initTimeline() {
    const fill = document.getElementById('timeline-fill');
    const section = document.querySelector('.steps-section');
    if (!fill || !section) return;

    const obs = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) fill.style.width = '100%';
    }, { threshold: 0.3 });
    obs.observe(section);
  }

  // ── Magnetic & tilt ──
  function initMagnetic() {
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.15;
        const y = (e.clientY - r.top - r.height / 2) * 0.15;
        el.style.transform = `translate(${x}px, ${y}px)`;
      });
      el.addEventListener('mouseleave', () => { el.style.transform = ''; });
    });
  }

  function initTilt() {
    const phone = document.getElementById('phone-tilt');
    if (phone && matchMedia('(pointer: fine)').matches) {
      phone.addEventListener('mousemove', (e) => {
        const r = phone.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        phone.style.animation = 'none';
        phone.style.transform = `rotateY(${x * 18}deg) rotateX(${-y * 18}deg) translateY(-8px)`;
      });
      phone.addEventListener('mouseleave', () => {
        phone.style.animation = '';
        phone.style.transform = '';
      });
    }

    document.querySelectorAll('[data-tilt]').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(800px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateY(-4px)`;
      });
      card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    });
  }

  // ── Parallax ──
  function initParallax() {
    const items = [...document.querySelectorAll('[data-parallax]')];
    if (!items.length) return;

    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      items.forEach((el) => {
        const speed = parseFloat(el.dataset.parallax) || 0.05;
        el.style.transform = `translateY(${y * speed}px)`;
      });
    }, { passive: true });
  }

  // ── Header scroll ──
  const header = document.getElementById('header');
  let lastY = 0;

  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollProgress) scrollProgress.style.width = `${docH > 0 ? (y / docH) * 100 : 0}%`;
    header?.classList.toggle('scrolled', y > 20);
    if (y > lastY && y > 120) header?.classList.add('hidden');
    else header?.classList.remove('hidden');
    lastY = y;
  }, { passive: true });

  // ── Mobile menu ──
  const burger = document.getElementById('burger');
  const mobileMenu = document.getElementById('mobile-menu');

  burger?.addEventListener('click', () => {
    const open = mobileMenu?.hasAttribute('hidden');
    if (open) {
      mobileMenu.removeAttribute('hidden');
      burger.classList.add('active');
      burger.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
    } else {
      mobileMenu.setAttribute('hidden', '');
      burger.classList.remove('active');
      burger.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    }
  });

  mobileMenu?.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      mobileMenu.setAttribute('hidden', '');
      burger?.classList.remove('active');
      burger?.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    });
  });

  // ── Smooth scroll ──
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (!href || href === '#') return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
    });
  });

  // ── Forms ──
  document.getElementById('notify-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const msg = document.getElementById('notify-msg');
    if (msg) msg.hidden = false;
    e.target.reset();
    showToast('Email сохранён — сообщим о запуске');
    setTimeout(() => { if (msg) msg.hidden = true; }, 5000);
  });

  document.querySelector('.app-sheet-action')?.addEventListener('click', () => {
    document.getElementById('apps')?.scrollIntoView({ behavior: 'smooth' });
  });

  // ── Init ──
  function boot() {
    initMiniMap();
    initBentoMap();
    initReveals();
    initCounters();
    initTimeline();
    initMagnetic();
    initTilt();
    initParallax();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.addEventListener('load', () => {
    refreshIcons();
    miniMap?.invalidateSize();
    bentoMap?.invalidateSize();
  });
})();
