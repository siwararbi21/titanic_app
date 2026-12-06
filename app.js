/* ==========================================================================
   TITANIC ML — interactivité & visuels
   Compatible avec le backend et templates/index.html existants :
   routes /api/overview, /api/models, /api/predict (JSON inchangé).
   Sommaire : 1 Utilitaires · 2 Décor du hero (ciel, navire, vagues)
              3 Navigation & scroll · 4 Animations d'apparition
              5 Graphiques (Chart.js, chargés au scroll) · 6 Données & tables
              7 Formulaire & prédiction
   ========================================================================== */
(() => {
  'use strict';

  /* ---------- 1. Utilitaires ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pct = (x, d = 1) => (x * 100).toFixed(d).replace('.', ',') + ' %';
  const f3 = (x) => x.toFixed(3).replace('.', ',');
  const sg = (x) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2).replace('.', ',');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const C = { blue: '#6aa6dd', teal: '#3cc2b8', gold: '#e3b85c', warn: '#f0a35e',
              ink: '#e8f0f8', muted: '#9db3c8', grid: 'rgba(255,255,255,.08)' };

  async function getJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} : ${r.status}`);
    return r.json();
  }

  /** Compte de 0 à la valeur d'un texte du type « 38,4 % » ou « 891 ». */
  function countUp(el, text, ms = 1400) {
    const m = String(text).match(/^([^\d-]*)(\d+(?:[.,]\d+)?)(.*)$/);
    if (!m || reduce) { el.textContent = text; return; }
    const [, pre, num, post] = m;
    const dec = (num.split(/[.,]/)[1] || '').length, target = parseFloat(num.replace(',', '.'));
    const t0 = performance.now();
    (function tick(t) {
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      el.textContent = pre + (target * e).toFixed(dec).replace('.', ',') + post;
      if (k < 1) requestAnimationFrame(tick); else el.textContent = text;
    })(t0);
  }

  /* ---------- 2. Décor du hero ---------- */
  function shipSVG() {
    const hull = 'M20 116 L840 116 Q880 108 896 90 Q882 176 790 176 L96 176 Q36 172 20 116Z';
    let funnels = '';
    for (const x of [290, 372, 454, 536]) {
      funnels += `<path d="M${x} 58 L${x + 38} 58 L${x + 33} 12 L${x + 5} 12Z" fill="url(#fun)"/>
        <rect x="${x + 5}" y="12" width="28" height="9" fill="#0a0f16"/>
        <rect x="${x + 3}" y="30" width="32" height="3" fill="#8a5d1a" opacity=".55"/>`;
    }
    return `
    <svg class="ship" viewBox="0 0 910 200" role="img" aria-label="Illustration d'un paquebot à quatre cheminées">
      <defs>
        <linearGradient id="hullg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c2b3c"/><stop offset="1" stop-color="#050a11"/></linearGradient>
        <linearGradient id="fun" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c58f2f"/><stop offset=".5" stop-color="#efc366"/><stop offset="1" stop-color="#b17a22"/></linearGradient>
        <linearGradient id="deck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f9fb"/><stop offset="1" stop-color="#cdd7e1"/></linearGradient>
        <pattern id="win" width="13" height="16" patternUnits="userSpaceOnUse"><rect x="4" y="5" width="6" height="6" rx="1.2" fill="#ffd98a"/></pattern>
        <pattern id="port" width="18" height="14" patternUnits="userSpaceOnUse"><circle cx="9" cy="7" r="2.6" fill="#ffd98a"/></pattern>
        <clipPath id="hc"><path d="${hull}"/></clipPath>
      </defs>
      <!-- mâts et haubans -->
      <g stroke="#0a121c" stroke-width="3" fill="none" stroke-linecap="round">
        <path d="M806 118 V24"/><path d="M132 118 V44"/>
        <path d="M806 28 L890 112" stroke-width="1.2" opacity=".7"/><path d="M806 28 L690 76" stroke-width="1.2" opacity=".7"/>
        <path d="M132 48 L50 114" stroke-width="1.2" opacity=".7"/><path d="M132 48 L240 60" stroke-width="1.2" opacity=".7"/>
        <path d="M800 52 h12" /><path d="M126 62 h12"/>
      </g>
      <circle class="lamp" cx="806" cy="22" r="3.5" fill="#fff4c4"/><circle class="lamp" cx="132" cy="42" r="3" fill="#fff4c4" style="animation-delay:.8s"/>
      <!-- cheminées -->
      ${funnels}
      <!-- ponts -->
      <rect x="236" y="54" width="352" height="6" rx="2" fill="url(#deck)"/>
      <rect x="196" y="66" width="440" height="20" rx="3" fill="url(#deck)"/>
      <rect x="196" y="66" width="440" height="20" rx="3" fill="url(#win)" opacity=".85"/>
      <rect x="132" y="86" width="580" height="30" rx="3" fill="url(#deck)"/>
      <rect x="132" y="86" width="580" height="30" rx="3" fill="url(#win)"/>
      <rect x="660" y="72" width="62" height="14" rx="3" fill="#eef2f6"/>
      <rect x="668" y="76" width="46" height="5" fill="#ffd98a" opacity=".9"/>
      <!-- coque -->
      <path d="${hull}" fill="url(#hullg)"/>
      <g clip-path="url(#hc)">
        <rect x="0" y="160" width="920" height="30" fill="#8f1d21"/>
        <rect x="0" y="116" width="920" height="5" fill="#eef2f6"/>
        <rect x="30" y="128" width="850" height="14" fill="url(#port)" opacity=".95"/>
        <rect x="0" y="150" width="920" height="2" fill="#fff" opacity=".07"/>
      </g>
    </svg>`;
  }

  function buildHero() {
    const hero = $('.hero'); if (!hero) return;

    // Ciel + étoiles + lune
    const sky = document.createElement('div'); sky.className = 'hero-sky';
    let stars = '';
    const n = innerWidth < 600 ? 45 : 90;
    for (let i = 0; i < n; i++) {
      const s = Math.random() * 2 + 1;
      stars += `<i class="star" style="left:${Math.random() * 100}%;top:${Math.random() * 55}%;width:${s}px;height:${s}px;--d:${3 + Math.random() * 4}s;--dl:${Math.random() * 4}s"></i>`;
    }
    sky.innerHTML = stars + '<div class="moon"></div><div class="moon-glint"></div>';

    // Photo optionnelle : déposer static/img/titanic.jpg pour l'activer
    const photo = document.createElement('div'); photo.className = 'hero-photo';
    const probe = new Image();
    probe.onload = () => { photo.style.backgroundImage = `url("${probe.src}")`; hero.classList.add('has-photo'); };
    probe.src = '/static/img/titanic.jpg';

    const vignette = document.createElement('div'); vignette.className = 'hero-vignette';

    // Navire + fumée
    let puffs = '';
    [34.2, 43.2, 52.2, 61.2].forEach((x, k) => {
      for (let j = 0; j < 3; j++) puffs += `<i style="left:${x}%;top:2%;animation-delay:${(k * 0.9 + j * 2.3).toFixed(1)}s"></i>`;
    });
    const scene = document.createElement('div'); scene.className = 'hero-scene';
    scene.innerHTML = `
      <div class="wave w3"></div>
      <div class="ship-wrap"><div class="ship-bob">${shipSVG()}<div class="smoke">${puffs}</div></div></div>
      <div class="wave w2"></div><div class="wave w1"></div><div class="hero-foam"></div>`;

    hero.prepend(sky, photo, vignette, scene);

    // Les cartes de statistiques passent juste sous l'image d'accueil (le navire reste visible sans défiler)
    const kpis = $('#kpis');
    if (kpis) { const strip = document.createElement('div'); strip.className = 'wrap kpi-strip'; strip.append(kpis); hero.after(strip); }
  }

  /* ---------- 3. Navigation & scroll ---------- */
  function initNav() {
    const top = $('.top'), nav = $('nav'), inner = $('.top-in');
    if (!top || !nav) return;

    // Barre de progression + bouton menu mobile + retour en haut
    const prog = document.createElement('div'); prog.className = 'progress'; prog.innerHTML = '<i></i>'; top.append(prog);
    const burger = document.createElement('button');
    burger.className = 'burger'; burger.type = 'button'; burger.setAttribute('aria-label', 'Menu');
    burger.setAttribute('aria-expanded', 'false'); burger.innerHTML = '<span></span>';
    inner.append(burger);
    const toTop = document.createElement('button');
    toTop.className = 'to-top'; toTop.type = 'button'; toTop.setAttribute('aria-label', 'Retour en haut'); toTop.textContent = '↑';
    document.body.append(toTop);

    const setMenu = (open) => { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); };
    burger.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
    toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));

    // Lien actif selon la section visible
    const links = $$('nav a[href^="#"]');
    const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.classList.remove('active'));
        const a = map.get(e.target.id); if (a) a.classList.add('active');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });

    // Scroll : header, progression, parallaxe (une seule rAF par frame)
    let ticking = false;
    const onScroll = () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
        top.classList.toggle('scrolled', y > 30);
        $('i', prog).style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
        toTop.classList.toggle('show', y > 600);
        if (!reduce && y < innerHeight * 1.2) document.documentElement.style.setProperty('--sy', y + 'px');
        ticking = false;
      });
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* ---------- 4. Apparition au scroll ---------- */
  function initReveal() {
    const targets = $$('.block > h2, .block > .muted, .block .card, .block .callout');
    targets.forEach((el) => {
      el.classList.add('reveal');
      const sib = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
      el.style.setProperty('--rd', Math.min(sib, 4) * 0.09 + 's');
    });
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { const t = e.target; t.classList.add('in'); io.unobserve(t);
        setTimeout(() => t.classList.remove('reveal', 'in'), 1400); }   // libère transform/transition pour le hover
    }), { threshold: 0.12 });
    targets.forEach((el) => io.observe(el));
  }

  /* ---------- 5. Graphiques (créés quand ils deviennent visibles) ---------- */
  const lazyBuilders = new Map();
  const chartIO = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      chartIO.unobserve(e.target);
      const build = lazyBuilders.get(e.target); if (build) new Chart(e.target, build());
    });
  }, { threshold: 0.2 }) : null;

  function chart(sel, build) {
    const el = $(sel); if (!el) return;
    if (!window.Chart) {   // CDN indisponible (hors ligne)
      el.parentElement.innerHTML = '<div class="nochart">Graphique indisponible :<br>connexion internet requise pour Chart.js.</div>';
      return;
    }
    lazyBuilders.set(el, build);
    chartIO ? chartIO.observe(el) : new Chart(el, build());
  }

  function setupChartDefaults() {
    if (!window.Chart) return;
    Chart.defaults.color = C.muted;
    Chart.defaults.borderColor = C.grid;
    Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
  }

  function opts(extra = {}) {
    const base = {
      responsive: true, maintainAspectRatio: false,
      animation: reduce ? false : { duration: 1100, easing: 'easeOutQuart' },
      plugins: {
        legend: { labels: { boxWidth: 12, usePointStyle: true, color: C.ink } },
        tooltip: { backgroundColor: 'rgba(6,16,29,.95)', borderColor: 'rgba(255,255,255,.15)', borderWidth: 1,
                   padding: 10, titleColor: '#fff', bodyColor: C.ink, cornerRadius: 10 },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: C.muted } },
        y: { grid: { color: C.grid }, beginAtZero: true, ticks: { color: C.muted } },
      },
    };
    return Object.assign(base, extra);
  }

  /** Dégradé vertical pour les barres. */
  const grad = (color) => (ctx) => {
    const { chart: ch } = ctx; const a = ch.chartArea;
    if (!a) return color;
    const g = ch.ctx.createLinearGradient(0, a.top, 0, a.bottom);
    g.addColorStop(0, color); g.addColorStop(1, color + '55');
    return g;
  };

  /* ---------- 6. Données, modèles, réglage ---------- */
  async function loadOverview() {
    const o = await getJSON('/api/overview');

    $('#kpis').innerHTML = [
      [String(o.n_total), 'passagers (15 colonnes)'],
      ['7', 'prédicteurs retenus'],
      [pct(o.dev_survival_rate), `survivants en développement (${o.dev_survivors}/${o.n_dev})`],
      [String(o.n_test), 'passagers en test réservé'],
    ].map(([b, s]) => `<div class="kpi"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
    $$('#kpis .kpi b').forEach((b) => countUp(b, b.textContent));

    chart('#chTarget', () => ({ type: 'doughnut',
      data: { labels: o.target.labels, datasets: [{ data: o.target.values, backgroundColor: [C.blue, C.teal], borderWidth: 0, hoverOffset: 10 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '64%',
        animation: reduce ? false : { animateRotate: true, duration: 1300 },
        plugins: { legend: { position: 'bottom', labels: { color: C.ink, usePointStyle: true } } } } }));

    chart('#chClassSex', () => ({ type: 'bar',
      data: { labels: o.survival_class_sex.labels, datasets: [
        { label: 'Femmes', data: o.survival_class_sex.femmes, backgroundColor: grad(C.teal), borderRadius: 8 },
        { label: 'Hommes', data: o.survival_class_sex.hommes, backgroundColor: grad(C.blue), borderRadius: 8 }] },
      options: opts({ scales: { x: { grid: { display: false } },
        y: { max: 100, grid: { color: C.grid }, ticks: { callback: (v) => v + ' %' } } } }) }));

    chart('#chAge', () => ({ type: 'bar',
      data: { labels: o.age_hist.labels, datasets: [{ label: 'Passagers', data: o.age_hist.values, backgroundColor: grad(C.blue), borderRadius: 6 }] },
      options: opts({ plugins: { legend: { display: false } } }) }));

    chart('#chFare', () => ({ type: 'bar',
      data: { labels: o.fare_hist.labels, datasets: [{ label: 'Passagers', data: o.fare_hist.values, backgroundColor: grad(C.gold), borderRadius: 6 }] },
      options: opts({ plugins: { legend: { display: false } } }) }));

    const m = o.missing;
    $('#missingTable').innerHTML = `
      <tr><th>Champ</th><th class="num">Manquants</th><th>Décision</th></tr>
      <tr><td>age</td><td class="num">${m.age.n} (${m.age.pct} %)</td>
          <td>Imputation par la médiane (${o.median_age} ans) dans le scénario préparé</td></tr>
      <tr><td>embarked</td><td class="num">${m.embarked.n} (${m.embarked.pct} %)</td>
          <td>Imputation par le mode (${esc(o.mode_port)}) ; 2 ports manquants se trouvent au test</td></tr>
      <tr><td>deck</td><td class="num">${m.deck.n} (${m.deck.pct} %)</td>
          <td>Champ écarté dans les deux scénarios</td></tr>
      <tr><td>fare (médiane 1ʳᵉ / 2ᵉ / 3ᵉ)</td><td class="num">—</td>
          <td>${o.fare_median.join(' / ')} · tarifs extrêmes et nuls conservés</td></tr>`;
  }

  let MODELS = null, metric = 'F1';
  const MODEL_ORDER = ['Régression logistique', 'Arbre de décision', 'Forêt aléatoire'];
  const METRICS = ['F1', 'Précision', 'Rappel', 'Accuracy', 'AP'];
  const tag = (d) => `<span class="pill ${d === 'Initial' ? 'init' : d === 'Préparé' ? 'prep' : 'opt'}">${esc(d)}</span>`;

  function renderTestTable() {
    const rows = MODELS.test, top = Math.max(...rows.map((r) => r[metric]));
    $('#testTable').innerHTML = `<tr><th>Modèle</th><th>Données</th>${METRICS.map((k) => `<th class="num">${k}</th>`).join('')}</tr>` +
      rows.map((r) => `<tr class="${r[metric] === top ? 'best' : ''}"><td>${esc(r.modele)}</td><td>${tag(r.donnees)}</td>
        ${METRICS.map((k) => `<td class="num">${f3(r[k])}</td>`).join('')}</tr>`).join('');
  }

  async function loadModels() {
    MODELS = await getJSON('/api/models');

    const cvOf = (cond) => MODEL_ORDER.map((n) => MODELS.cv.find((r) => r.modele === n && r.donnees === cond).F1);
    const lo = Math.min(...cvOf('Initial'), ...cvOf('Préparé'));
    chart('#chCv', () => ({ type: 'bar',
      data: { labels: MODEL_ORDER, datasets: [
        { label: 'Initial', data: cvOf('Initial'), backgroundColor: grad(C.blue), borderRadius: 8 },
        { label: 'Préparé', data: cvOf('Préparé'), backgroundColor: grad(C.teal), borderRadius: 8 }] },
      options: opts({ scales: { x: { grid: { display: false } }, y: { min: Math.floor(lo * 20) / 20 - 0.05, grid: { color: C.grid } } } }) }));

    const tOf = (cond) => MODEL_ORDER.map((n) => { const r = MODELS.test.find((x) => x.modele === n && x.donnees === cond); return r ? r.F1 : null; });
    chart('#chTest', () => ({ type: 'bar',
      data: { labels: MODEL_ORDER, datasets: [
        { label: 'Initial', data: tOf('Initial'), backgroundColor: grad(C.blue), borderRadius: 8 },
        { label: 'Préparé', data: tOf('Préparé'), backgroundColor: grad(C.teal), borderRadius: 8 },
        { label: 'Optimisé', data: tOf('Optimisé'), backgroundColor: grad(C.warn), borderRadius: 8 }] },
      options: opts({ scales: { x: { grid: { display: false } }, y: { min: 0.6, grid: { color: C.grid } } } }) }));

    $('#metricSeg').innerHTML = METRICS.map((k) => `<button type="button" data-k="${k}" class="${k === metric ? 'on' : ''}">${k}</button>`).join('');
    $('#metricSeg').addEventListener('click', (e) => {
      const k = e.target.dataset.k; if (!k) return; metric = k;
      $$('#metricSeg button').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
      renderTestTable();
    });
    renderTestTable();
    $('#majorityNote').textContent = `Le test compte ${MODELS.test_survivors} survivants sur ${MODELS.test_size}. ` +
      `Une règle qui prédit toujours « décès » obtient une accuracy de ${f3(MODELS.majority_accuracy)} et un F1 de 0.`;

    // Réglage
    const t = MODELS.tuning;
    $('#tuneIntro').textContent = `GridSearchCV sur ${t.modele} : ${t.n_configs} configurations × ${t.n_folds} plis. ` +
      `Retenu : max_depth=${t.best_params.max_depth}, min_samples_leaf=${t.best_params.min_samples_leaf}, ` +
      `class_weight=${t.best_params.class_weight}. F1 de validation : ${f3(t.f1_before)} → ${f3(t.f1_after)}.`;
    const lab = (p) => `prof. ${p.max_depth ?? '∞'} · feuille ${p.min_samples_leaf} · ${p.class_weight ?? 'none'}`;
    chart('#chTune', () => ({ type: 'bar',
      data: { labels: t.top.map((r) => lab(r.params)), datasets: [{ label: 'F1 moyen', data: t.top.map((r) => r.mean), borderRadius: 6,
        backgroundColor: t.top.map((_, i) => (i === 0 ? C.warn : C.blue)) }] },
      options: opts({ indexAxis: 'y', plugins: { legend: { display: false } },
        scales: { x: { min: 0.7, grid: { color: C.grid } }, y: { grid: { display: false } } } }) }));

    const cm = (title, c) => `<div class="conf"><h4>${title}</h4><div class="cm">
      <div class="ok">${c.tn}<small>vrais décès</small></div><div class="ko">${c.fp}<small>faux survivants</small></div>
      <div class="ko">${c.fn}<small>survivants ratés</small></div><div class="ok">${c.tp}<small>vrais survivants</small></div></div></div>`;
    $('#confs').innerHTML = cm('Arbre préparé', MODELS.confusion.base) + cm('Arbre optimisé', MODELS.confusion.tuned);

    const b = MODELS.bootstrap, zero = b.low <= 0 && b.high >= 0;
    $('#bootBox').innerHTML = `<b>Δ F1 au test : ${sg(b.delta)} points</b> · IC bootstrap à 95 % [${sg(b.low)} ; ${sg(b.high)}] points.<br>
      ${zero ? 'L’intervalle contient zéro : le gain du réglage reste incertain.' : 'L’intervalle exclut zéro sur cette partition.'}
      <span style="color:var(--muted)"> (${b.n_groups} groupes de profils, ${b.n_draws} tirages.)</span>`;
  }

  /* ---------- 7. Formulaire & prédiction ---------- */
  function initForm() {
    const form = $('#form'); if (!form) return;
    const age = $('#age'), unk = $('#ageUnknown'), err = $('#err');

    const fill = () => age.style.setProperty('--pct', (age.value / age.max * 100) + '%');
    age.addEventListener('input', () => { $('#ageOut').textContent = age.value; fill(); });
    fill();
    unk.addEventListener('change', () => { age.disabled = unk.checked; $('#ageOut').textContent = unk.checked ? '?' : age.value; });

    const fail = (msg) => {
      err.textContent = msg; err.classList.remove('shake'); void err.offsetWidth; err.classList.add('shake');
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('.btn', form); err.textContent = ''; btn.disabled = true; btn.classList.add('loading');
      const body = {
        pclass: $('input[name=pclass]:checked').value,
        sex: $('input[name=sex]:checked').value,
        age: unk.checked ? null : age.value,
        sibsp: $('#sibsp').value, parch: $('#parch').value,
        fare: $('#fare').value, embarked: $('#embarked').value,
      };
      try {
        const [r] = await Promise.all([
          fetch('/api/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
          new Promise((ok) => setTimeout(ok, reduce ? 0 : 450)),   // courte attente : l'animation reste lisible
        ]);
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Erreur');
        showResult(d);
      } catch (ex) { fail(ex.message); }
      btn.disabled = false; btn.classList.remove('loading');
    });
  }

  function showResult(d) {
    const ok = d.verdict === 'Survie', box = $('#result');
    const rows = d.probabilities.map((m) =>
      `<div class="r ${m.main ? 'main' : ''}"><span>${esc(m.name)}</span>
       <div class="bar"><i data-w="${(m.p * 100).toFixed(1)}"></i></div>
       <span class="v">${Math.round(m.p * 100)} %</span></div>`).join('');

    box.className = `card result in ${ok ? 'ok' : 'ko'}`;
    box.innerHTML = `
      <div class="verdict ${ok ? 'ok' : 'ko'}">
        <div class="gauge">
          <svg viewBox="0 0 140 140" aria-hidden="true"><circle class="g-bg" cx="70" cy="70" r="54"/><circle class="g-fg" cx="70" cy="70" r="54"/></svg>
          <div class="g-val"><b>0 %</b><small>survie</small></div>
        </div>
        <div class="lab">Probabilité de survie</div>
        <span class="tag">${ok ? '✓ Prédiction : survie' : '✕ Prédiction : décès'}</span>
      </div>
      <div class="cmp"><h3>Comparaison des modèles</h3>${rows}</div>
      <p class="warn">${d.age_imputed ? `Âge manquant : remplacé par la médiane (${esc(d.median_age)} ans). ` : ''}
        Estimation statistique sur un échantillon historique : elle décrit des associations, pas une cause.</p>`;

    requestAnimationFrame(() => requestAnimationFrame(() => {
      $('.g-fg', box).style.strokeDashoffset = 339.29 * (1 - d.main);
      $$('[data-w]', box).forEach((el) => (el.style.width = el.dataset.w + '%'));
      countUp($('.g-val b', box), Math.round(d.main * 100) + ' %', 1300);
    }));

    // Sur mobile (colonne unique), amener le résultat à l'écran
    if (matchMedia('(max-width: 900px)').matches) box.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  }

  /* ---------- Démarrage ---------- */
  buildHero();
  initNav();
  initForm();
  setupChartDefaults();
  Promise.all([loadOverview(), loadModels()])
    .catch((e) => document.body.insertAdjacentHTML('afterbegin',
      `<p style="position:relative;z-index:99;background:#a82f3b;color:#fff;padding:10px;text-align:center;margin:0">Erreur de chargement : ${esc(e.message)}</p>`))
    .finally(initReveal);   // après l'injection du contenu dynamique
})();
