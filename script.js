(function () {
  'use strict';

  const storageKeys = {
    donors: 'awr_donors',
    newsletter: 'awr_newsletter_emails'
  };

  /** UTILITIES **/
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const formatCurrency = (num) => `₹${Number(num).toLocaleString('en-IN')}`;
  const formatDate = (ts) => new Date(ts).toLocaleDateString();

  function readLocalStorage(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  }
  function writeLocalStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  /** NAV TOGGLE **/
  const navToggle = $('.nav-toggle');
  const navLinks = $('.nav-links');
  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });
    navLinks.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') navLinks.classList.remove('open');
    });
  }

  /** YEAR IN FOOTER **/
  const year = new Date().getFullYear();
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(year);

  /** PROGRESS BARS + COUNTERS ON VIEW **/
  const progressObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const target = entry.target;
        const span = target.querySelector('span');
        const percent = Number(target.getAttribute('data-target')) || 0;
        span.style.width = `${percent}%`;
        progressObserver.unobserve(target);
      }
    });
  }, { threshold: 0.4 });
  $$('.progress').forEach(el => progressObserver.observe(el));

  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = Number(el.getAttribute('data-count')) || 0;
      const duration = 1200;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        el.textContent = Math.round(target * ease).toLocaleString('en-IN');
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      counterObserver.unobserve(el);
    });
  }, { threshold: 0.5 });
  $$('.stat .num').forEach(el => counterObserver.observe(el));

  /** DONATION FORM + DONOR WALL **/
  /** donor: { id, name, amount, message, ts } **/
  function getDonors() { return readLocalStorage(storageKeys.donors, []); }
  function setDonors(donors) { writeLocalStorage(storageKeys.donors, donors); }

  function addDonor({ name, amount, message }) {
    const donors = getDonors();
    const donor = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
      name: String(name).trim(),
      amount: Number(amount),
      message: String(message || '').trim(),
      ts: Date.now()
    };
    donors.push(donor);
    donors.sort((a, b) => b.ts - a.ts);
    setDonors(donors);
    return donor;
  }

  function renderLeaderboard() {
    const container = $('#leaderboard');
    if (!container) return;
    const donors = getDonors().slice().sort((a, b) => b.amount - a.amount).slice(0, 5);
    if (donors.length === 0) { container.innerHTML = ''; return; }
    container.innerHTML = donors.map((d, i) => (
      `<div class="lb-item" aria-label="Top donor ${i + 1}">
         <div class="rank">#${i + 1}</div>
         <div class="name">${escapeHtml(d.name)}</div>
         <div class="amount">${formatCurrency(d.amount)}</div>
       </div>`
    )).join('');
  }

  function renderDonorRows() {
    const rowsEl = $('#donorRows');
    if (!rowsEl) return;
    const search = ($('#donorSearch')?.value || '').trim().toLowerCase();
    const timeFilter = $('#donorTimeFilter')?.value || 'all';
    const sort = $('#donorSort')?.value || 'amount-desc';
    const now = Date.now();
    let donors = getDonors();
    if (timeFilter !== 'all') {
      const days = Number(timeFilter);
      const cutoff = now - days * 86400_000;
      donors = donors.filter(d => d.ts >= cutoff);
    }
    if (search) donors = donors.filter(d => d.name.toLowerCase().includes(search) || d.message.toLowerCase().includes(search));
    donors = donors.slice();
    const sorts = {
      'amount-desc': (a, b) => b.amount - a.amount,
      'amount-asc': (a, b) => a.amount - b.amount,
      'date-desc': (a, b) => b.ts - a.ts,
      'date-asc': (a, b) => a.ts - b.ts
    };
    donors.sort(sorts[sort] || sorts['amount-desc']);
    rowsEl.innerHTML = donors.map(d => (
      `<div class="donor-row">
        <div class="name">${escapeHtml(d.name)}</div>
        <div class="amount">${formatCurrency(d.amount)}</div>
        <div class="message">${escapeHtml(d.message || '')}</div>
        <div class="date">${formatDate(d.ts)}</div>
      </div>`
    )).join('');
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"]/g, (ch) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
  }

  const donationForm = $('#donation-form');
  if (donationForm) {
    donationForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#donorName').value;
      const amount = Number($('#donationAmount').value);
      const message = $('#donorMessage').value;
      if (!name || !(amount > 0)) return;
      addDonor({ name, amount, message });
      const toast = $('#donation-toast');
      renderLeaderboard();
      renderDonorRows();
      donationForm.reset();
      if (toast) { toast.hidden = false; setTimeout(() => toast.hidden = true, 2200); }
    });
  }

  const donorControls = ['#donorSearch', '#donorTimeFilter', '#donorSort'];
  donorControls.forEach(sel => {
    const el = $(sel);
    if (el) el.addEventListener('input', renderDonorRows);
    if (el && el.tagName === 'SELECT') el.addEventListener('change', renderDonorRows);
  });

  renderLeaderboard();
  renderDonorRows();

  /** GALLERY LIGHTBOX **/
  const lightbox = $('#lightbox');
  const lightboxImg = $('#lightbox img');
  const lightboxClose = $('.lightbox-close');
  if (lightbox && lightboxImg && lightboxClose) {
    $$('.gallery-item').forEach(a => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        lightboxImg.src = a.href;
        lightbox.classList.add('show');
        lightbox.setAttribute('aria-hidden', 'false');
      });
    });
    const close = () => { lightbox.classList.remove('show'); lightbox.setAttribute('aria-hidden', 'true'); };
    lightboxClose.addEventListener('click', close);
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  }

  /** CAROUSEL **/
  const carousel = $('.carousel');
  if (carousel) {
    const slides = $('.slides', carousel);
    const panels = $$('.slide', carousel);
    const dots = $('.dots', carousel);
    let idx = 0;
    const update = () => {
      slides.style.transform = `translateX(-${idx * 100}%)`;
      if (dots) $$('.dots button', carousel).forEach((b, i) => b.classList.toggle('active', i === idx));
    };
    panels.forEach((_, i) => {
      const b = document.createElement('button');
      if (i === 0) b.classList.add('active');
      b.addEventListener('click', () => { idx = i; update(); });
      dots.appendChild(b);
    });
    const autoplay = carousel.getAttribute('data-autoplay') === 'true';
    if (autoplay) setInterval(() => { idx = (idx + 1) % panels.length; update(); }, 3800);
  }

  /** NEWSLETTER **/
  const newsletterForm = $('#newsletter-form');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = $('#newsletterEmail').value.trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
      const emails = readLocalStorage(storageKeys.newsletter, []);
      if (!emails.includes(email)) emails.push(email);
      writeLocalStorage(storageKeys.newsletter, emails);
      const toast = $('#newsletter-toast');
      newsletterForm.reset();
      if (toast) { toast.hidden = false; setTimeout(() => toast.hidden = true, 2200); }
    });
  }

  /** CONTACT (demo only) **/
  const contactForm = $('#contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      contactForm.reset();
      const toast = $('#contact-toast');
      if (toast) { toast.hidden = false; setTimeout(() => toast.hidden = true, 2200); }
    });
  }

})();

