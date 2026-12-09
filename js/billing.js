/* Arbor · Mon abonnement (Learning Plus, Stripe).
   Rien n'est décidé ici : l'offre, l'état de l'abonnement et les quotas viennent du serveur (fonctions « billing » et
   « tutor »). Le paiement se fait sur la page Stripe Checkout ; carte, factures, changement de formule et résiliation
   se gèrent dans le portail client Stripe. Aucune donnée bancaire ne passe par Arbor. */
(() => {
  const PLANS = {
    month: { label: 'Mensuel', price: '6,99 €', per: 'par mois', note: 'Sans engagement, résiliable à tout moment.' },
    year: { label: 'Annuel', price: '59 €', per: 'par an', note: 'Soit 4,92 € par mois, environ 30 % de moins.' },
  };
  const PERKS = ['Génération de parcours et compagnon avec un quota élevé', 'Analyse avancée des documents', 'Tout Learning, sans publicité ni revente de données'];
  const ERR = {
    paiement_non_configure: 'Le paiement n’est pas encore ouvert sur Arbor. Aucune somme ne peut être débitée pour l’instant.',
    prix_non_configures: 'Le paiement n’est pas encore ouvert sur Arbor. Aucune somme ne peut être débitée pour l’instant.',
    offre_non_configuree: 'Learning Plus n’est pas encore ouvert : ses quotas ne sont pas encore activés sur le serveur, donc rien n’est vendu.',
    live_non_autorise: 'Le paiement réel n’est pas encore autorisé sur Arbor.',
    deja_abonne: 'Tu as déjà un abonnement en cours. Gère-le depuis le portail.',
    offre_deja_accordee: 'Learning Plus t’est déjà accordé : rien à payer.',
    aucun_client: 'Aucun abonnement n’est encore lié à ton compte.',
    stripe_indisponible: 'Stripe ne répond pas pour le moment. Réessaie dans un instant : rien n’a été débité.',
    offline: 'Pas de connexion internet. Réessaie une fois reconnecté.',
    'connexion requise': 'Ta session a expiré : reconnecte-toi.',
  };
  const INTENT = 'arbor:after-auth', SESSION = 'arbor:checkout-session';
  const msg = (r) => ERR[(r && r.data && r.data.error) || ''] || (r && r.status === 0 ? ERR.offline : 'Une erreur est survenue. Rien n’a été débité ; réessaie dans un instant.');
  const date = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

  // Retour de Stripe Checkout : ?checkout=ok&session_id=cs_… avant le #. On garde l'identifiant de session, on nettoie l'adresse.
  function captureReturn() {
    try {
      const q = new URLSearchParams(location.search);
      if (!q.has('checkout')) return;
      const sid = q.get('session_id') || '';
      if (/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)) sessionStorage.setItem(SESSION, sid);
      history.replaceState(null, '', location.pathname + (location.hash || (q.get('checkout') === 'ok' ? '#/abonnement/merci' : '#/abonnement/annule')));
    } catch (e) { /* adresse inchangée */ }
  }
  // Après connexion ou inscription, revenir à l'abonnement si c'est de là qu'on venait (valable une heure)
  const remember = (hash) => { try { localStorage.setItem(INTENT, JSON.stringify({ hash, at: Date.now() })); } catch (e) { /* rien */ } };
  function consumeIntent() {
    try {
      const v = JSON.parse(localStorage.getItem(INTENT) || 'null'); localStorage.removeItem(INTENT);
      return v && Date.now() - v.at < 3600_000 && /^#\/abonnement/.test(v.hash) ? v.hash : '';
    } catch (e) { return ''; }
  }

  const api = (action, extra = {}) => window.Tutor.fn('billing', { action, ...extra });

  function statusChip(st, ic) {
    const s = st.subscription;
    if (st.plan === 'plus' && st.source && st.source !== 'paiement') return `<span class="bill-chip ok">${ic('seal-check', true)}Offert</span>`;
    if (!s) return `<span class="bill-chip">${ic('leaf')}Gratuit</span>`;
    const map = {
      active: s.cancel_at_period_end ? ['warn', 'hourglass', `Se termine le ${date(s.current_period_end)}`] : ['ok', 'check-circle', 'Actif'],
      trialing: ['ok', 'sparkle', `Essai jusqu’au ${date(s.trial_end)}`],
      past_due: ['bad', 'warning-circle', 'Paiement à régulariser'],
      unpaid: ['bad', 'warning-circle', 'Impayé : accès suspendu'],
      incomplete: ['warn', 'hourglass', 'Paiement en attente'],
      incomplete_expired: ['', 'x-circle', 'Paiement non abouti'],
      canceled: ['', 'x-circle', 'Résilié'],
      paused: ['warn', 'hourglass', 'En pause'],
    }[s.status] || ['', 'info', s.status];
    return `<span class="bill-chip ${map[0]}">${ic(map[1], true)}${map[2]}</span>`;
  }

  function currentCard(st, d) {
    const { ic } = d, s = st.subscription, plus = st.plan === 'plus';
    let line = 'Tu utilises Arbor gratuitement. Tes cours, tes révisions et ta progression restent illimités.';
    if (plus && st.source && st.source !== 'paiement') line = `Learning Plus t’est accordé${st.access_until ? ` jusqu’au ${date(st.access_until)}` : ''}. Rien à payer.`;
    else if (s && s.status === 'active' && !s.cancel_at_period_end) line = `Prochain renouvellement le ${date(s.current_period_end)}, formule ${s.interval === 'year' ? 'annuelle' : 'mensuelle'}.`;
    else if (s && s.status === 'active' && s.cancel_at_period_end) line = `Résiliation prise en compte : Learning Plus reste actif jusqu’au ${date(s.current_period_end)}, puis tu repasses à l’offre gratuite. Tu peux reprendre l’abonnement depuis le portail.`;
    else if (s && s.status === 'trialing') line = `Ton essai se termine le ${date(s.trial_end)}. Le premier paiement aura lieu à cette date, sauf si tu résilies avant.`;
    else if (s && s.status === 'past_due') line = `Le dernier paiement a échoué. Stripe va réessayer ; mets à jour ton moyen de paiement pour garder Learning Plus${st.access_until ? ` (accès maintenu jusqu’au ${date(st.access_until)})` : ''}.`;
    else if (s && s.status === 'unpaid') line = 'Les tentatives de paiement ont échoué : Learning Plus est suspendu. Mets à jour ton moyen de paiement dans le portail.';
    else if (s && s.status === 'incomplete') line = 'Le paiement n’est pas encore confirmé (par exemple une validation demandée par ta banque).';
    else if (s && (s.status === 'canceled' || s.status === 'incomplete_expired')) line = `Ton abonnement ${s.status === 'canceled' ? 'est résilié' : 'n’a pas abouti'}. Tu es sur l’offre gratuite.`;
    return `<article class="card bill-now">
      <div class="bill-now-top"><div><p class="bill-kicker">Ton offre</p><h2>${plus ? 'Learning Plus' : 'Learning'}${s && s.interval && plus ? ` <small>${s.interval === 'year' ? 'annuel' : 'mensuel'}</small>` : ''}</h2></div>${statusChip(st, ic)}</div>
      <p class="bill-line">${line}</p>
      ${st.has_customer ? `<div class="row-btns"><button type="button" class="btn ${s && ['past_due', 'unpaid'].includes(s.status) ? '' : 'ghost'}" id="billPortal">${ic('credit-card')}Gérer mon abonnement${ic('arrow-square-out')}</button></div>
      <p class="hint">Sur la page sécurisée de Stripe : moyen de paiement, factures, informations de facturation, changement de formule et résiliation.</p>` : ''}
      <p class="hint bill-msg" id="billMsg" role="status"></p>
    </article>`;
  }

  function offers(st, d, pre) {
    const { ic } = d;
    if (!st.sales_open) return `<article class="card bill-closed">${ic('lock-simple', true)}<div><h2>Learning Plus ouvre bientôt</h2><p>${ERR[st.block] || ERR.paiement_non_configure}</p></div></article>`;
    return `<div class="bill-offers" role="list">${['month', 'year'].map((k) => `
      <article class="card bill-offer${k === pre ? ' is-pre' : ''}${k === 'year' ? ' is-best' : ''}" role="listitem">
        ${k === 'year' ? '<p class="bill-best">Le plus avantageux</p>' : ''}
        <h3>Learning Plus · ${PLANS[k].label}</h3>
        <p class="bill-price"><b>${PLANS[k].price}</b><span>${PLANS[k].per}</span></p>
        <p class="hint">${PLANS[k].note}${st.trial_days ? ` ${st.trial_days} jours d’essai offerts pour un premier abonnement.` : ''}</p>
        <ul class="bill-perks">${PERKS.map((p) => `<li>${ic('check', true)}${p}</li>`).join('')}</ul>
        <button type="button" class="btn${k === 'year' ? '' : ' ghost'}" data-bill-plan="${k}">${ic('crown')}Choisir ${PLANS[k].label.toLowerCase()}</button>
      </article>`).join('')}</div>
      <p class="bill-msg" id="billOfferMsg" role="alert"></p>
      <p class="hint bill-legal">${ic('lock-simple')}Paiement sécurisé par Stripe. Arbor ne voit ni ne garde ta carte. Le montant exact, taxes comprises, est affiché sur la page de paiement avant validation.</p>`;
  }

  function usageBlock(u, d) {
    if (!u) return '';
    const row = (label, x) => {
      const pct = x.limit > 0 ? Math.min(100, Math.round((x.used / x.limit) * 100)) : 0;
      return `<div class="bill-use"><div><span>${label}</span><b>${x.used} / ${x.limit}</b></div><span class="bar"><span style="transform:scaleX(${pct / 100})"></span></span></div>`;
    };
    return `<article class="card bill-usage"><h2>${d.ic('calendar-check')}Ce mois-ci</h2>${row('Échanges avec le compagnon', u.dialogue)}${row('Générations de contenu', u.generation)}<p class="hint">Les quotas reviennent le 1er du mois. Les révisions restent illimitées.</p></article>`;
  }

  async function go(action, extra, btn, out) {
    if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
    if (out) out.textContent = action === 'portal' ? 'Ouverture du portail sécurisé…' : 'Préparation du paiement sécurisé…';
    const r = await api(action, extra);
    if (r.ok && r.data && r.data.url && /^https:\/\/(checkout|billing)\.stripe\.com\//.test(r.data.url)) { location.assign(r.data.url); return; }
    if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); }
    if (out) out.textContent = msg(r);
  }

  function shell(app, d, inner, sub) {
    app.innerHTML = `<section class="bill">
      <header class="method-head"><a class="back-link" href="#/">${d.ic('arrow-left')}Accueil</a><h1>${sub === 'merci' ? 'Merci !' : sub === 'annule' ? 'Paiement annulé' : 'Mon abonnement'}</h1></header>
      <div class="bill-body" aria-live="polite">${inner}</div></section>`;
  }

  async function render(app, view, d) {
    const { ic } = d, sub = view.sub || '';
    const pre = sub === 'plus-annee' ? 'year' : sub === 'plus-mois' ? 'month' : '';
    if (!window.Tutor) { shell(app, d, '<p class="hint">Le compte n’est pas disponible sur cette version.</p>', sub); return; }

    if (sub === 'annule') {
      shell(app, d, `<article class="card bill-done">${ic('x-circle', true)}<h2>Rien n’a été débité</h2><p>Tu as quitté la page de paiement avant la fin. Tu peux reprendre quand tu veux.</p>
        <div class="row-btns"><a class="btn" href="#/abonnement">Revoir les offres</a><a class="btn ghost" href="#/">Retour à Arbor</a></div></article>`, sub);
      return;
    }
    if (!Tutor.signedIn()) {
      shell(app, d, `<article class="card bill-now"><p class="bill-kicker">Learning Plus</p><h2>Connecte-toi pour t’abonner</h2>
        <p class="bill-line">L’abonnement est lié à ton compte Arbor, pour suivre ton offre sur tous tes appareils.</p>
        <div class="row-btns"><button type="button" class="btn" id="billSignup">${ic('user-plus')}Créer un compte</button><button type="button" class="btn ghost" id="billLogin">${ic('sign-in')}Se connecter</button></div></article>
        ${offers({ sales_open: true, trial_days: 0 }, d, pre).replace(/<button type="button" class="btn(?: ghost)?" data-bill-plan="\w+">[\s\S]*?<\/button>/g, '')}`, sub);
      const open = (m) => { remember(location.hash); if (window.Welcome) Welcome.auth(d.welcomeDeps, m); };
      app.querySelector('#billSignup').onclick = () => open('signup');
      app.querySelector('#billLogin').onclick = () => open('login');
      return;
    }

    shell(app, d, `<p class="hint bill-loading">${ic('arrow-clockwise')}Lecture de ton abonnement…</p>`, sub);
    let st;
    if (sub === 'merci') {
      const sid = (() => { try { return sessionStorage.getItem(SESSION) || ''; } catch (e) { return ''; } })();
      const r = sid ? await api('confirm', { session_id: sid }) : await api('status');
      st = r.ok ? r.data : null;
      // Le webhook peut arriver quelques secondes après le retour : on relit l'état jusqu'à 4 fois
      for (let i = 0; st && st.plan !== 'plus' && i < 4; i++) { await new Promise((res) => setTimeout(res, 2000)); const s2 = await api('status'); if (s2.ok) st = s2.data; }
      if (!st) { shell(app, d, `<article class="card bill-done">${ic('warning-circle', true)}<h2>Vérification impossible</h2><p>${msg(r)}</p><div class="row-btns"><a class="btn" href="#/abonnement">Voir mon abonnement</a></div></article>`, sub); return; }
      if (st.plan === 'plus') try { sessionStorage.removeItem(SESSION); } catch (e) { /* rien */ }
      shell(app, d, st.plan === 'plus'
        ? `<article class="card bill-done is-ok">${ic('seal-check', true)}<h2>Bienvenue dans Learning Plus</h2><p>Ton abonnement est actif : tes quotas plus élevés s’appliquent dès maintenant. Un reçu t’est envoyé par e-mail par Stripe.</p>
          <div class="row-btns"><a class="btn" href="#/">Continuer à apprendre</a><a class="btn ghost" href="#/abonnement">Voir mon abonnement</a></div></article>`
        : `<article class="card bill-done">${ic('hourglass', true)}<h2>Paiement reçu, activation en cours</h2><p>${st.subscription && st.subscription.status === 'incomplete' ? 'Ta banque doit encore confirmer le paiement. ' : ''}L’activation peut prendre quelques instants. Cette page se met à jour quand tu y reviens.</p>
          <div class="row-btns"><a class="btn" href="#/abonnement">Voir mon abonnement</a></div></article>`, sub);
      return;
    }

    const [r, u] = await Promise.all([api('status'), Tutor.fn('tutor', { task: 'usage' })]);
    if (!r.ok) { shell(app, d, `<article class="card bill-closed">${ic('warning-circle', true)}<div><h2>Abonnement indisponible</h2><p>${r.status === 404 ? ERR.paiement_non_configure : msg(r)}</p></div></article>`, sub); return; }
    st = r.data;
    const s = st.subscription;
    const canBuy = st.plan !== 'plus' && !(s && ['incomplete', 'trialing', 'active', 'past_due', 'unpaid', 'paused'].includes(s.status));
    shell(app, d, `${st.test_mode ? `<p class="bill-test">${ic('info')}Mode test de Stripe : aucune carte réelle n’est débitée. Carte de test : 4242 4242 4242 4242.</p>` : ''}
      <div class="bill-grid">${currentCard(st, d)}${usageBlock(u.ok ? u.data : null, d)}</div>
      ${canBuy ? `<h2 class="bill-h">Passer à Learning Plus</h2>${offers(st, d, pre)}` : ''}`, sub);
    const out = app.querySelector('#billOfferMsg');
    const portal = app.querySelector('#billPortal');
    if (portal) portal.onclick = () => go('portal', {}, portal, app.querySelector('#billMsg'));
    app.querySelectorAll('[data-bill-plan]').forEach((b) => { b.onclick = () => go('checkout', { plan: 'plus', interval: b.dataset.billPlan }, b, out); });
  }

  captureReturn();
  window.Billing = { render, consumeIntent, captureReturn };
})();
