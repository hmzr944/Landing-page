/* =========================================================
   PULS App : moteurs opérationnels (Concierge Desk, Thermal Guard, Proof Studio, Carrier Autopsy)
   Fabrique appelée par shell.js une fois la session et les données chargées :
     DATA    : { PRODUCTS, STOCK, CASES, SHIPMENTS, CARRIERS, empty }
     RULES   : corps des politiques actives, par type (authorization, resolution, criticality, tone)
     SESSION : { mode, user, role, roleKey, workspace }
   Aucune règle métier d'entreprise n'est codée ici : tout vient de RULES.
   ========================================================= */
window.PULS_APP = (DATA, RULES, SESSION) => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nowDate = new Date();
  const NOW = {
    label: nowDate.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }) + ", " + nowDate.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
    hour: nowDate.getHours() + nowDate.getMinutes() / 60,
  };
  // Règles de l'entreprise (politiques actives). Absentes : la fonction concernée est indisponible, jamais devinée.
  const COURIER = RULES.resolution?.courier || null;
  const GOODWILL = RULES.resolution?.goodwill || {};
  const LIMIT = RULES.authorization?.limits?.[SESSION.roleKey] ?? 0;
  const CRIT = RULES.criticality || null;
  const HOT = CRIT?.priority_threshold ?? Infinity;
  const TONE = RULES.tone || {};
  // Garde-fou méthodologique de PULS (pas une règle d'entreprise) : pas de conclusion sous 30 incidents vérifiés.
  const MIN_VERIFIED = 30;

  const { PRODUCTS, STOCK, CASES, SHIPMENTS, CARRIERS } = DATA;

  /* ---------------- État ---------------- */
  const state = {
    view: "desk",
    selected: CASES[0]?.id ?? null,
    filter: "all",
    query: "",
    resolved: new Set(),
    work: {},    // par dossier : { gesture, opt, read, text, edited, tone }
    proof: {},   // par dossier : { slots, analyzed, conclusion }
    proofCase: CASES[0]?.id ?? null,
    carrier: "Hexa Livraison",
    created: new Set(),
    decisions: {}, // par dossier : { label, amount, pending, at } (session, actions simulées)
  };

  /* ---------------- Utilitaires ---------------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const euro = (n) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const pct = (n, d = 1) => (n * 100).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }) + " %";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const initials = (c) => (c.first[0] + c.last[0]).toUpperCase();
  const caseById = (id) => CASES.find((c) => c.id === id);
  const fullName = (c) => `${c.first} ${c.last}`;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  function toast(title, sub = "", icon = "ph-check-circle") {
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = `<i class="ph ${icon}"></i><div><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
    $("#toasts").appendChild(t);
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 400); }, 4200);
  }

  function countUp(root = document) {
    $$("[data-count]", root).forEach((el) => {
      const target = parseFloat(el.dataset.count);
      if (reduceMotion) { el.textContent = target; return; }
      const start = performance.now(), dur = 500;
      const step = (now) => {
        const p = Math.min(1, (now - start) / dur);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------------- Score de criticité ---------------- */
  function score(c) {
    const p = PRODUCTS[c.product];
    if (!CRIT) return { total: 0, factors: [] };
    const M = CRIT.max;
    const factors = [
      ["Sensibilité produit", CRIT.sensitivity_points[p.level] ?? CRIT.sensitivity_points.unknown ?? 0, M.product],
      ["Occasion et échéance", Math.min(c.occasionPts, M.occasion), M.occasion],
      ["Gravité de l'incident", Math.min(c.incidentPts, M.incident), M.incident],
      ["Relation client", CRIT.relationship_points[c.tier] ?? 0, M.relationship],
      ["Émotion exprimée", CRIT.emotion_points[c.emotion] ?? 0, M.emotion],
    ];
    return { total: factors.reduce((s, f) => s + f[1], 0), factors };
  }

  /* ---------------- Indice thermique estimé ---------------- */
  const SENS_BASE = { "Critique": 42, "Élevée": 36, "Moyenne": 22, "Faible": 8 };
  function thermalIndex(s) {
    const p = PRODUCTS[s.product];
    const parts = [["Sensibilité", SENS_BASE[p.sens]]];
    const over = Math.max(0, s.transit - s.planned);
    if (over) parts.push(["Retard", Math.min(30, Math.round(over * 1.1))]);
    if (p.heat && s.hubTemp > 12) parts.push(["Météo hub", Math.min(20, Math.round((s.hubTemp - 12) * 2.2))]);
    if (p.frozen && s.coldIncident) parts.push(["Incident froid", 40]);
    const v = clamp(parts.reduce((a, b) => a + b[1], 0), 0, 100);
    return { v, parts, level: v >= 70 ? "Élevé" : v >= 45 ? "Modéré" : "Faible" };
  }

  /* ---------------- Règles des gestes ---------------- */
  function gestureRules(c, w) {
    const p = PRODUCTS[c.product];
    const st = STOCK[c.product];
    const total = (st.Paris || 0) + (st.Lyon || 0);
    const local = st[c.city] ?? 0;
    const value = p.price * c.qty;

    const reship = {
      ok: total >= c.qty,
      why: total >= c.qty ? `${total} en stock (Paris ${st.Paris}, Lyon ${st.Lyon})` : `Rupture de stock${st.restock ? `, réassort prévu le ${st.restock}` : ""}`,
    };
    const inZone = !!COURIER && COURIER.zones.includes(c.city);
    const beforeCut = !!COURIER && NOW.hour < COURIER.order_before_hour;
    const courier = {
      ok: inZone && beforeCut && local >= c.qty,
      why: !COURIER ? "Aucune règle coursier configurée" : !inZone ? `Hors zone coursier (${COURIER.zones.join(", ")})` : !beforeCut ? `Après l'heure limite de ${COURIER.order_before_hour} h` : local < c.qty ? `Pas de stock à l'entrepôt de ${c.city}` : `Stock ${c.city} : ${local}, remise avant ${COURIER.delivered_before}`,
    };
    const rate = GOODWILL[w.opt || "avoir"];
    const amount = rate == null ? 0 : Math.round(value * rate);
    const gesture = {
      ok: rate != null, amount,
      needsValidation: amount > LIMIT,
      why: `Valeur de la commande : ${euro(value)}`,
    };
    return { reship, courier, gesture, value };
  }

  /* ---------------- Rédaction de la réponse (brouillon) ---------------- */
  function draftReply(c, w) {
    const p = PRODUCTS[c.product];
    const warm = (w.tone || "warm") === "warm";
    const r = gestureRules(c, w);
    const hello = `${c.civ} ${c.last},`;
    let open;
    if (c.source === "detection") {
      open = warm
        ? `Nous préférons vous prévenir avant même que vous ne vous inquiétiez : votre commande « ${p.name} » rencontre un incident chez notre transporteur.`
        : `Nous vous informons qu'un incident affecte actuellement l'acheminement de votre commande « ${p.name} ».`;
    } else {
      open = warm
        ? `Merci de nous avoir écrit. Nous mesurons combien cette livraison comptait pour vous${c.occasionPts >= 15 ? ", attendue pour une occasion importante" : ""}, et nous en sommes sincèrement désolés.`
        : `Nous avons bien reçu votre message concernant votre commande « ${p.name} » et vous présentons nos excuses.`;
    }
    const carrierFacts = c.events.filter((e) => e.k === "fait" && e.s === c.carrier);
    const lastFact = (carrierFacts.slice(-1)[0] || c.events[0]).x;
    const facts = `D'après le suivi du transporteur : ${lastFact.charAt(0).toLowerCase() + lastFact.slice(1)}.`;
    let caution = "";
    if (p.heat || p.frozen) {
      // La seconde phrase est un garde-fou PULS : ne jamais recommander la consommation.
      caution = `${TONE.caution_sensitive || "Nous ne pouvons pas garantir à distance l'état des produits."} Par précaution, nous vous recommandons de ne pas les consommer s'ils vous semblent altérés.`;
    }
    let action = "";
    if (w.gesture === "courier") {
      action = `Un coursier vous apportera aujourd'hui, avant ${COURIER?.delivered_before || ""}, une nouvelle commande « ${p.name} » préparée spécialement pour vous. Nous vous appellerons pour confirmer le créneau qui vous convient.`;
    } else if (w.gesture === "reship") {
      action = `Nous vous réexpédions ${c.qty > 1 ? "votre commande" : "un nouvel exemplaire"} ${w.opt === "express" ? "en express, pour une livraison demain" : "sous 48 h"}, sans frais. Vous n'avez rien à nous retourner.`;
    } else if (w.gesture === "gesture") {
      const label = { avoir: `un avoir de ${euro(r.gesture.amount)}`, half: `un remboursement de ${euro(r.gesture.amount)}`, full: `le remboursement intégral de ${euro(r.gesture.amount)}` }[w.opt || "avoir"];
      action = r.gesture.needsValidation
        ? `Nous vous proposons ${label}. Ce geste est en cours de validation et vous sera confirmé dans la journée.`
        : `Nous vous proposons ${label}, utilisable dès aujourd'hui.`;
    } else if (w.gesture === "carrier") {
      action = `Nous avons demandé au transporteur des précisions sur votre colis et revenons vers vous dès sa réponse.`;
    } else if (w.gesture === "wait") {
      action = `Nous suivons votre colis de près et revenons vers vous au prochain événement de livraison.`;
    } else {
      action = `Nous revenons vers vous très rapidement avec une solution.`;
    }
    if ((w.gesture === "courier" || w.gesture === "reship") && approvalFor(c, w).needs) {
      action += ` Cette solution est en cours de validation et vous sera confirmée dans la journée.`;
    }
    const close = warm ? `Avec toute notre attention,` : `Bien cordialement,`;
    return [hello, "", open, "", facts + (caution ? " " + caution : ""), "", action, "", close, [SESSION.user, TONE.signature].filter(Boolean).join(", ")].join("\n");
  }

  function work(id) {
    if (!state.work[id]) {
      const c = caseById(id);
      const w = { gesture: null, opt: null, read: false, tone: "warm", edited: false, text: "" };
      // la recommandation n'est pas appliquée : le conseiller garde la main
      w.text = draftReply(c, w);
      state.work[id] = w;
    }
    return state.work[id];
  }

  /* =========================================================
     RENDU
     ========================================================= */
  const VIEWS = {
    desk:    ["Concierge Desk", "Décider et résoudre, dossier par dossier."],
    thermal: ["Thermal Guard", "Estimer le risque de détérioration avant la réclamation."],
    proof:   ["Proof Studio", "Collecter les preuves sans effort pour le client."],
    carrier: ["Carrier Autopsy", "Identifier les défaillances logistiques sur des incidents vérifiés."],
    intel:   ["Intelligence", "Analyse des rattrapages : ce qui est mesuré, simulé ou non mesuré."],
    config:  ["Configuration", "Entreprise, catalogue, établissements, transporteurs, politiques et équipe."],
  };

  function openCases() { return CASES.filter((c) => !state.resolved.has(c.id)); }

  function updateRail() {
    $$(".rail-link").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.view === state.view);
      b.setAttribute("aria-current", b.dataset.view === state.view ? "page" : "false");
    });
    const deskBtn = $('.rail-link[data-view="desk"]');
    let badge = $(".count", deskBtn);
    const n = openCases().length;
    if (!badge) { badge = document.createElement("span"); badge.className = "count"; deskBtn.insertBefore(badge, $("kbd", deskBtn)); }
    badge.textContent = n;
    badge.hidden = n === 0;
    const hot = SHIPMENTS.filter((s) => thermalIndex(s).v >= 60 && !s.caseId && !state.created.has(s.ref)).length;
    const thBtn = $('.rail-link[data-view="thermal"]');
    let tb = $(".count", thBtn);
    if (!tb) { tb = document.createElement("span"); tb.className = "count"; thBtn.insertBefore(tb, $("kbd", thBtn)); }
    tb.textContent = hot; tb.hidden = hot === 0;
    updateNotifications();
  }

  function go(view) {
    if (!VIEWS[view]) return;
    const el = $("#view");
    const swap = () => {
      state.view = view;
      $("#view-title").textContent = VIEWS[view][0];
      $("#view-sub").textContent = VIEWS[view][1];
      document.title = `${VIEWS[view][0]} · PULS`;
      el.classList.remove("leaving");
      render();
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    };
    if (reduceMotion || state.view === view) return swap();
    el.classList.add("leaving");
    setTimeout(swap, 150);
  }

  function render() {
    updateRail();
    const el = $("#view");
    if (state.view === "config") {
      const mod = window.PULS?.configView;
      if (mod) mod.mount(el, { session: SESSION, rules: RULES, data: DATA, client: window.PULS?.client || null });
      else el.innerHTML = `<div class="tile"><div class="empty" style="border:0"><i class="ph ph-warning"></i><strong>Module indisponible</strong>Le module Configuration n'a pas pu être chargé. Rechargez la page.</div></div>`;
      return;
    }
    if (DATA.empty) { el.innerHTML = renderNoData(); afterRender(); return; }
    if (state.view === "desk") el.innerHTML = renderDesk();
    if (state.view === "thermal") el.innerHTML = renderThermal();
    if (state.view === "proof") el.innerHTML = renderProof();
    if (state.view === "carrier") el.innerHTML = renderCarrier();
    if (state.view === "intel") el.innerHTML = renderIntel();
    afterRender();
  }

  // Compte réel sans données opérationnelles : on le dit, sans inventer de dossiers.
  function renderNoData() {
    const what = { desk: "dossier", thermal: "expédition suivie", proof: "dossier ouvert", carrier: "incident transporteur", intel: "indicateur mesurable" }[state.view];
    return `<div class="tile tile-cream" style="--i:0"><div class="empty" style="border:0">
      <i class="ph ph-tray"></i><strong>Aucun ${what} dans cet espace</strong>
      Les dossiers, commandes et expéditions arriveront avec la création manuelle, l'import CSV puis les connexions (phases suivantes).
      Commencez par configurer votre entreprise.
      <div style="margin-top:16px"><button class="btn btn-ink" data-go="config"><i class="ph ph-sliders-horizontal"></i>Ouvrir la configuration</button></div>
    </div></div>`;
  }

  function afterRender() {
    countUp($("#view"));
    const ta = $("textarea.reply");
    if (ta) {
      const w = work(state.selected);
      ta.value = w.text;
      updateCharCount();
    }
  }

  /* ---------------- Concierge Desk ---------------- */
  function filteredQueue() {
    const q = state.query.trim().toLowerCase();
    return openCases()
      .filter((c) => state.filter === "all" || (state.filter === "hot" && score(c).total >= HOT) || (state.filter === "detect" && c.source === "detection")
        || (state.filter === "pending" && state.decisions[c.id]?.pending))
      .filter((c) => !q || [fullName(c), c.id, c.city, PRODUCTS[c.product].name, c.carrier].join(" ").toLowerCase().includes(q))
      .sort((a, b) => score(b).total - score(a).total);
  }

  // Groupes de la file : la priorité se lit avant le détail (motif « liste groupée »).
  function groupOf(s) { return s >= HOT ? "hot" : s >= 50 ? "today" : "watch"; }
  const GROUP_LABEL = { hot: "Prioritaires", today: "À traiter aujourd'hui", watch: "Surveillance" };

  function renderQueueItems(list) {
    if (!list.length) {
      const allDone = openCases().length === 0;
      return `<li class="empty"><i class="ph ${allDone ? "ph-check-circle" : "ph-funnel-simple"}"></i><strong>${allDone ? "File vide" : "Aucun dossier"}</strong>${allDone ? "Tous les dossiers sont traités. Thermal Guard signalera les prochains risques." : "Aucun dossier ne correspond à ce filtre ou à cette recherche."}</li>`;
    }
    let lastGroup = null, i = 0;
    return list.map((c) => {
      const s = score(c).total;
      const g = groupOf(s);
      const head = g !== lastGroup ? `<li class="q-group" role="presentation"><span>${GROUP_LABEL[g]}</span><span>${list.filter((x) => groupOf(score(x).total) === g).length}</span></li>` : "";
      lastGroup = g;
      const p = PRODUCTS[c.product];
      const reco = recoOption(c);
      const dec = state.decisions[c.id];
      return `${head}<li><button class="q-item ${c.id === state.selected ? "is-sel" : ""} ${state.created.has(c.id) ? "is-new" : ""}" data-case="${c.id}" style="--i:${i++}">
        <span class="q-score ${s >= HOT ? "hot" : ""}" aria-label="Criticité ${s} sur 100">${s}</span>
        <span class="q-main">
          <span class="q-top"><span class="q-name">${fullName(c)}</span><span class="q-time mono">${c.received}</span></span>
          <span class="q-prod">${p.name}</span>
          <span class="q-tags">
            ${c.source === "detection" ? `<span class="tag tag-info"><i class="ph ph-broadcast"></i>Détecté</span>` : `<span class="tag">${c.channel}</span>`}
            ${dec?.pending ? `<span class="tag tag-attn"><i class="ph ph-hourglass-medium"></i>En validation</span>` : reco ? `<span class="tag tag-line">${reco.short}</span>` : ""}
          </span>
        </span>
        <span class="q-exposure mono" title="Valeur de la commande">${euro(p.price * c.qty)}</span>
      </button></li>`;
    }).join("");
  }

  function renderDesk() {
    const list = filteredQueue();
    if (list.length && !list.some((c) => c.id === state.selected)) state.selected = list[0].id;
    const c = list.find((x) => x.id === state.selected);
    const pendingN = Object.values(state.decisions).filter((d) => d.pending).length;
    const chip = (k, label, n) => `<button class="chip ${state.filter === k ? "is-on" : ""}" data-filter="${k}" aria-pressed="${state.filter === k}">${label}${n != null ? ` <span class="chip-n">${n}</span>` : ""}</button>`;
    return `<div class="desk">
      <section class="queue" aria-label="File d'urgence">
        <div class="queue-head"><h2>File d'urgence</h2><span class="muted">${list.length} ouvert${list.length > 1 ? "s" : ""}</span></div>
        <label class="q-filter"><i class="ph ph-magnifying-glass"></i><span class="sr-only">Filtrer la file</span>
          <input id="search" type="search" placeholder="Client, commande, ville" autocomplete="off" value="${state.query.replace(/"/g, "&quot;")}"><kbd>/</kbd></label>
        <div class="filters">${chip("all", "Tous")}${chip("hot", "Critiques")}${chip("detect", "Détectés")}${chip("pending", "En validation", pendingN)}</div>
        <ul class="queue-list" id="queue">${renderQueueItems(list)}</ul>
      </section>
      <div id="case">${c ? renderCase(c) : renderNoCase()}</div>
    </div>`;
  }

  function renderNoCase() {
    return `<div class="tile"><div class="empty" style="border:0">
      <i class="ph ph-tray"></i><strong>Aucun dossier sélectionné</strong>
      Choisissez un dossier dans la file, ou ouvrez Thermal Guard pour anticiper les prochains incidents.
      <div style="margin-top:16px"><button class="btn btn-ink" data-go="thermal"><i class="ph ph-thermometer-simple"></i>Ouvrir Thermal Guard</button></div>
    </div></div>`;
  }

  /* ---------- Couche de confiance : source, fraîcheur, informations manquantes ---------- */
  function confidence(c) {
    const missing = [];
    if (!c.message) missing.push("parole du client (aucun message reçu)");
    if (/inconnue|Aucune date/i.test(c.occasionWhen) && c.occasionPts >= 8) missing.push("date de l'occasion");
    const carrierFacts = c.events.filter((e) => e.k === "fait" && e.s === c.carrier);
    if (!carrierFacts.length) missing.push("événement transporteur");
    const level = missing.length === 0 ? "Élevée" : missing.length === 1 ? "Moyenne" : "Faible";
    const last = carrierFacts.slice(-1)[0];
    return {
      level,
      sources: ["Événements transporteur", c.message ? "message du client" : null, "politique de criticité active", "catalogue produit"].filter(Boolean).join(", "),
      freshness: last ? `${last.t} (${last.s})` : "aucun événement daté",
      missing,
    };
  }
  function confidenceBlock(k) {
    return `<div class="conf">
      <span class="conf-level conf-${k.level === "Élevée" ? "high" : k.level === "Moyenne" ? "mid" : "low"}">Confiance ${k.level.toLowerCase()}</span>
      <span><b>Sources</b> ${k.sources}</span>
      <span><b>Fraîcheur</b> ${k.freshness}</span>
      <span><b>Manque</b> ${k.missing.length ? k.missing.join(", ") : "rien de bloquant"}</span>
    </div>`;
  }

  /* ---------- Moteur de décision : comparer avant d'agir ---------- */
  const COSTS = DATA.COSTS || null; // tarifs logistiques ; absents : « non renseigné », jamais devinés
  function approvalFor(c, w) {
    const r = gestureRules(c, w);
    if (w.gesture === "gesture") return { amount: r.gesture.amount, needs: r.gesture.needsValidation };
    if (w.gesture === "courier") { const a = COSTS?.courier ?? null; return { amount: a, needs: a != null && a > LIMIT }; }
    if (w.gesture === "reship") { const a = COSTS?.[w.opt === "express" ? "reship_express" : "reship_standard"] ?? null; return { amount: a, needs: a != null && a > LIMIT }; }
    return { amount: 0, needs: false };
  }
  function recoOption(c) {
    const text = (c.events.find((e) => e.k === "action") || { x: "" }).x;
    if (c.reco === "courier") return { g: "courier", opt: null, short: "Coursier", reason: text };
    if (c.reco === "reship") return { g: "reship", opt: /express/i.test(text) ? "express" : "standard", short: /express/i.test(text) ? "Réexpédition express" : "Réexpédition", reason: text };
    if (c.reco === "gesture") return { g: "gesture", opt: /rembours/i.test(text) ? "full" : "avoir", short: /rembours/i.test(text) ? "Remboursement" : "Geste commercial", reason: text };
    return null;
  }
  function decisionOptions(c, w) {
    const p = PRODUCTS[c.product];
    const value = p.price * c.qty;
    const rs = RULES.resolution?.reship || {};
    const mk = (g, opt) => ({ ...w, gesture: g, opt });
    const base = gestureRules(c, w);
    const productNote = "+ produit, coût de revient non renseigné";
    const logi = (k) => (COSTS?.[k] != null ? euro(COSTS[k]) : "Tarif non renseigné");
    const rate = (k) => GOODWILL[k];
    const opts = [
      { g: "reship", opt: "standard", key: "1", icon: "ph-package", label: "Réexpédier, standard", impact: "Remplace le produit", delay: rs.standard_hours ? `${rs.standard_hours} h` : "Non renseigné", ok: base.reship.ok, why: base.reship.why, cost: logi("reship_standard"), costNote: productNote },
      { g: "reship", opt: "express", key: null, icon: "ph-package", label: "Réexpédier, express", impact: "Remplace le produit plus vite", delay: rs.express_hours ? `${rs.express_hours} h` : "Non renseigné", ok: base.reship.ok, why: base.reship.why, cost: logi("reship_express"), costNote: productNote },
      { g: "courier", opt: null, key: "3", icon: "ph-person-simple-bike", label: "Coursier dédié", impact: "Remplace le jour même", delay: COURIER ? `Avant ${COURIER.delivered_before}` : "Non configuré", ok: base.courier.ok, why: base.courier.why, cost: logi("courier"), costNote: productNote },
      { g: "gesture", opt: "avoir", key: "2", icon: "ph-ticket", label: rate("avoir") != null ? `Avoir de ${Math.round(rate("avoir") * 100)} %` : "Avoir", impact: "Compense, le client garde le produit", delay: "Immédiat", ok: rate("avoir") != null, why: rate("avoir") != null ? `Valeur de la commande : ${euro(value)}` : "Aucun taux configuré", cost: rate("avoir") != null ? euro(Math.round(value * rate("avoir"))) : "Non configuré" },
      { g: "gesture", opt: "half", key: null, icon: "ph-hand-coins", label: rate("half") != null ? `Remboursement de ${Math.round(rate("half") * 100)} %` : "Remboursement partiel", impact: "Compense sans remplacer", delay: "Immédiat", ok: rate("half") != null, why: rate("half") != null ? "Taux fixé par la politique" : "Aucun taux configuré", cost: rate("half") != null ? euro(Math.round(value * rate("half"))) : "Non configuré" },
      { g: "gesture", opt: "full", key: null, icon: "ph-arrow-counter-clockwise", label: "Remboursement total", impact: "Rembourse, ne sauve pas l'expérience", delay: "Immédiat", ok: rate("full") != null, why: rate("full") != null ? "Taux fixé par la politique" : "Aucun taux configuré", cost: rate("full") != null ? euro(Math.round(value * rate("full"))) : "Non configuré" },
      { g: "carrier", opt: null, key: "5", icon: "ph-phone-call", label: "Relancer le transporteur", impact: "Établit les faits, ne répare rien", delay: "Selon le transporteur", ok: true, why: "Prépare une éventuelle réclamation", cost: euro(0) },
      { g: "wait", opt: null, key: "4", icon: "ph-eye", label: "Surveiller sans intervenir", impact: "Aucun effet pour le client", delay: "Point au prochain événement", ok: true, why: c.occasionPts >= 15 ? "Risqué : l'échéance du client est proche ou passée" : "Acceptable si le colis reprend sa route", cost: euro(0) },
    ];
    return opts.map((o) => ({ ...o, approval: o.ok ? approvalFor(c, mk(o.g, o.opt)) : null }));
  }
  const sameOpt = (w, o) => w.gesture === o.g && (o.opt == null || (w.opt || (o.g === "gesture" ? "avoir" : o.g === "reship" ? "standard" : null)) === o.opt);

  function renderDecision(c, w) {
    const reco = recoOption(c);
    const opts = decisionOptions(c, w);
    const sel = opts.find((o) => sameOpt(w, o));
    const ap = w.gesture ? approvalFor(c, w) : null;
    let banner = `<div class="banner banner-info"><i class="ph ph-info"></i><span>Choisissez une intervention. Plafond de votre rôle (${esc(SESSION.role)}) : <b>${euro(LIMIT)}</b> engagés sans validation.</span></div>`;
    if (sel && ap?.needs) banner = `<div class="banner banner-attn" role="status"><i class="ph ph-seal-warning"></i><span><b>Validation requise.</b> ${esc(sel.label)} engage ${euro(ap.amount)}, au-delà de votre délégation (${euro(LIMIT)}). Le dossier partira en validation.</span></div>`;
    else if (sel) banner = `<div class="banner banner-ok" role="status"><i class="ph ph-check-circle"></i><span><b>${esc(sel.label)}</b> : dans votre délégation${ap?.amount != null ? ` (${euro(ap.amount)} sur ${euro(LIMIT)})` : ", tarif non renseigné"}.</span></div>`;
    return `<div class="block-head"><h3>Décision</h3><span class="hint">touches 1 à 5</span></div>
      ${banner}
      <div class="dec" role="list">
        <div class="dec-head" aria-hidden="true"><span>Intervention</span><span>Coût estimé et validation</span></div>
        ${opts.map((o) => {
          const isReco = reco && reco.g === o.g && (reco.opt == null || reco.opt === o.opt);
          const on = sameOpt(w, o);
          const appr = !o.ok ? `<span class="tag tag-line">Indisponible</span>` : o.approval?.needs ? `<span class="tag tag-attn">Responsable</span>` : `<span class="tag tag-ok">Délégation</span>`;
          return `<button class="dec-opt ${on ? "is-on" : ""} ${isReco ? "is-reco" : ""}" role="listitem" data-gesture="${o.g}" ${o.opt ? `data-opt="${o.opt}"` : ""} ${o.ok ? "" : "disabled"} aria-pressed="${on}">
            <i class="ph ${o.icon}" aria-hidden="true"></i>
            <span class="dec-main"><span class="dec-label">${esc(o.label)}${isReco ? `<span class="tag tag-reco"><i class="ph ph-diamond"></i>Recommandée</span>` : ""}</span>
              <span class="dec-sub">${esc(o.impact)}. ${esc(o.delay)}. ${o.ok ? esc(o.why) : `Indisponible : ${esc(o.why.charAt(0).toLowerCase() + o.why.slice(1))}`}</span></span>
            <span class="dec-side"><span class="dec-cost mono">${o.cost}${o.costNote ? `<small>${o.costNote}</small>` : ""}</span>
            <span class="dec-appr">${appr}${o.key ? `<kbd>${o.key}</kbd>` : ""}</span></span>
          </button>`;
        }).join("")}
      </div>
      ${reco ? `<p class="dec-why"><span class="lvl lvl-action">Pourquoi cette recommandation</span> ${esc(reco.reason)}. Elle n'est pas choisie parce qu'elle coûte le moins : surveiller ne coûte rien, mais ne change rien pour le client.</p>` : ""}`;
  }

  function sendLabel(c, w) {
    if (w.gesture && approvalFor(c, w).needs) return ["Envoyer en validation", "ph-seal-check"];
    return ["Résoudre et envoyer", "ph-paper-plane-tilt"];
  }

  const OPTION_LABEL = (w) => ({ reship: w.opt === "express" ? "Réexpédition express" : "Réexpédition standard", courier: "Coursier dédié", carrier: "Relance du transporteur", wait: "Surveillance",
    gesture: { avoir: "Avoir", half: "Remboursement partiel", full: "Remboursement total" }[w.opt || "avoir"] }[w.gesture] || "Aucune");

  function renderReply(c, w) {
    const [label, icon] = sendLabel(c, w);
    const ap = w.gesture ? approvalFor(c, w) : null;
    return `<div class="reply-wrap">
      <div>
        <div class="reply-tools">
          <h3>Réponse au client</h3>
          <div class="seg" role="group" aria-label="Ton">
            <button data-tone="warm" class="${w.tone === "warm" ? "is-on" : ""}" aria-pressed="${w.tone === "warm"}">Chaleureux</button>
            <button data-tone="sober" class="${w.tone === "sober" ? "is-on" : ""}" aria-pressed="${w.tone === "sober"}">Sobre</button>
          </div>
          <button class="btn btn-line btn-sm" data-regen><i class="ph ph-arrow-clockwise"></i>Régénérer</button>
        </div>
        <label class="field-label" for="reply-text">Brouillon issu d'un modèle de texte, sans IA dans cette version, modifiable</label>
        <textarea id="reply-text" class="reply" spellcheck="true"></textarea>
        <div class="reply-help"><span>${w.edited ? "Modifié par le conseiller" : "Rédigé à partir des faits vérifiés uniquement"}</span><span id="charcount" class="mono"></span></div>
      </div>
      <aside class="reply-side">
        <dl class="summary">
          <div><dt>Intervention</dt><dd>${OPTION_LABEL(w)}</dd></div>
          ${ap?.amount ? `<div><dt>Montant engagé</dt><dd class="mono">${euro(ap.amount)}</dd></div>` : ""}
          <div><dt>Destinataire</dt><dd>${c.civ} ${c.last}</dd></div>
          <div><dt>Canal</dt><dd>${c.channel === "Aucun contact" ? "E-mail" : c.channel}</dd></div>
        </dl>
        <label class="check"><input type="checkbox" id="read-ok" ${w.read ? "checked" : ""}><span>J'ai relu la réponse et je l'assume au nom de la maison.</span></label>
        <button class="btn btn-ink btn-block" data-send ${w.read && w.gesture ? "" : "disabled"}><i class="ph ${icon}"></i>${label}</button>
        <span class="muted small">${!w.gesture ? "Choisissez d'abord une intervention." : !w.read ? "La relecture est obligatoire avant l'envoi." : "Simulation : rien ne sera réellement envoyé."}</span>
      </aside>
    </div>`;
  }

  /* ---------- Chronologie des preuves : de l'événement au résultat ---------- */
  function renderTimeline(c, w) {
    const pr = state.proof[c.id];
    const dec = state.decisions[c.id];
    const firstFact = c.events.find((e) => e.k === "fait");
    const risk = c.events.find((e) => e.k === "risque");
    const photos = pr ? pr.slots.filter(Boolean).length : 0;
    const stages = [
      ["Événement d'origine", firstFact ? `${firstFact.x} (${firstFact.t}, ${firstFact.s})` : "Aucun événement transporteur", firstFact ? "done" : "todo"],
      ["Détection", c.source === "detection" ? `Détecté par PULS avant toute réclamation${risk ? ` : ${risk.x.toLowerCase()}` : ""}` : `Réclamation reçue par ${c.channel.toLowerCase()} à ${c.received}`, "done"],
      ["Preuves", photos ? `${photos} photo${photos > 1 ? "s" : ""} reçue${photos > 1 ? "s" : ""}${pr.attached ? ", jointes au dossier" : ", non jointes"}` : "Aucune preuve collectée", photos ? (pr.attached ? "done" : "wait") : "todo"],
      ["Recommandation", (c.events.find((e) => e.k === "action") || { x: "Aucune" }).x, "done"],
      ["Décision", w.gesture ? `${OPTION_LABEL(w)}${approvalFor(c, w).needs ? ", validation requise" : ""}` : "Aucune intervention choisie", w.gesture ? "done" : "todo"],
      ["Approbation", dec ? (dec.pending ? "En attente du responsable" : "Dans la délégation du conseiller") : "Pas encore demandée", dec ? (dec.pending ? "wait" : "done") : "todo"],
      ["Intervention", dec ? "Simulée : aucune opération réelle dans la démonstration" : "Non déclenchée", dec ? "done" : "todo"],
      ["Résultat", "Non mesuré : aucun retour client enregistré", "todo"],
    ];
    const icon = { done: "ph-check-circle", wait: "ph-hourglass-medium", todo: "ph-circle-dashed" };
    return `<div class="block-head"><h3>Chronologie du dossier</h3><span class="hint">de l'événement au résultat</span></div>
      <ol class="stages">${stages.map(([t, x, st]) => `<li class="st-${st}"><i class="ph ${icon[st]}" aria-hidden="true"></i><span><b>${t}</b><span>${esc(x)}</span></span><span class="sr-only">${st === "done" ? "fait" : st === "wait" ? "en attente" : "à venir"}</span></li>`).join("")}</ol>`;
  }

  function renderCase(c) {
    const p = PRODUCTS[c.product];
    const sc = score(c);
    const w = work(c.id);
    const conf = confidence(c);
    const reco = recoOption(c);
    const recoOpt = reco ? decisionOptions(c, w).find((o) => o.g === reco.g && (reco.opt == null || reco.opt === o.opt)) : null;
    const axes = [
      ["Risque produit", sc.factors.filter((f) => f[0] === "Sensibilité produit")],
      ["Urgence logistique", sc.factors.filter((f) => f[0] === "Gravité de l'incident")],
      ["Urgence commerciale", sc.factors.filter((f) => f[0] === "Occasion et échéance" || f[0] === "Émotion exprimée")],
      ["Relation client", sc.factors.filter((f) => f[0] === "Relation client")],
    ];
    const status = state.decisions[c.id]?.pending ? `<span class="tag tag-attn">En validation</span>` : `<span class="tag">Ouvert</span>`;
    return `<article class="cd" data-id="${c.id}">
      <header class="cd-head">
        <div>
          <div class="cd-meta"><span class="mono">${c.id}</span>${status}
            ${c.source === "detection" ? `<span class="tag tag-info"><i class="ph ph-broadcast"></i>Détecté avant réclamation</span>` : `<span class="tag tag-line">Réclamation, ${c.channel.toLowerCase()}</span>`}
            <span class="muted">${c.carrier}</span></div>
          <h2>${c.title}</h2>
        </div>
        <div class="cd-actions"><button class="btn btn-line btn-sm" data-ask-proof="${c.id}"><i class="ph ph-camera"></i>Demander une preuve</button></div>
      </header>

      <div class="cd-body">
        <div class="cd-main">
          <section class="cd-block">
            ${c.message
              ? `<blockquote class="quote">“${c.message}”<cite>${fullName(c)}, reçu à ${c.received}. Émotion perçue : ${c.emotion.toLowerCase()}</cite></blockquote>`
              : `<div class="banner banner-info"><i class="ph ph-bell-ringing"></i><span><b>Le client ne sait encore rien.</b> L'incident a été remonté par le transporteur : le prévenir maintenant transforme une réclamation probable en attention reçue.</span></div>`}
            <ol class="timeline facts">
              ${c.events.map((e, i) => `<li class="ev ${e.k}" style="--i:${i}"><div class="ev-meta"><span class="mono">${e.t}</span><span>${e.s}</span><span>${{ fait: "Fait vérifié", risque: "Risque estimé", action: "Action recommandée" }[e.k]}</span></div><div class="ev-text">${e.x}</div></li>`).join("")}
            </ol>
          </section>

          <section class="cd-block">
            <div class="block-head"><h3>Pourquoi ce dossier est prioritaire</h3><span class="hint">criticité explicable</span></div>
            <div class="crit">
              <div class="crit-score ${sc.total >= HOT ? "hot" : ""}"><b class="mono" data-count="${sc.total}">0</b><span>sur 100</span><em>${sc.total >= HOT ? "Prioritaire" : sc.total >= 50 ? "À traiter aujourd'hui" : "Surveillance"}</em></div>
              <div class="crit-axes">${axes.map(([name, fs]) => {
                const got = fs.reduce((a, f) => a + f[1], 0), max = fs.reduce((a, f) => a + f[2], 0);
                return `<div class="axis-row"><span class="axis-name">${name}</span><span class="axis-bar" aria-hidden="true"><span style="width:${max ? (got / max) * 100 : 0}%"></span></span><span class="axis-val mono">${got} / ${max}</span><span class="axis-detail">${fs.map((f) => `${f[0]} ${f[1]}`).join(", ")}</span></div>`;
              }).join("")}</div>
            </div>
            ${confidenceBlock(conf)}
          </section>

          <section class="cd-block" id="gestures">${renderDecision(c, w)}</section>
          <section class="cd-block" id="reply">${renderReply(c, w)}</section>
          <section class="cd-block" id="timeline">${renderTimeline(c, w)}</section>
        </div>

        <aside class="cd-props" aria-label="Propriétés du dossier">
          <div class="prop-group"><h4>Client</h4><dl class="kv">
            <dt>Nom</dt><dd>${fullName(c)}</dd><dt>Statut</dt><dd>${c.tier}</dd><dt>Client depuis</dt><dd class="mono">${c.since}</dd>
            <dt>Commandes</dt><dd class="mono">${c.orders}</dd><dt>Valeur cumulée</dt><dd class="mono">${euro(c.ltv)}</dd><dt>Contact</dt><dd>${c.channel}</dd></dl></div>
          <div class="prop-group"><h4>Commande</h4><dl class="kv">
            <dt>Produit</dt><dd>${p.name}</dd><dt>Quantité</dt><dd class="mono">${c.qty} × ${euro(p.price)}</dd>
            <dt>Occasion</dt><dd>${c.occasion}</dd><dt>Échéance</dt><dd>${c.occasionWhen}</dd></dl></div>
          <div class="prop-group"><h4>Livraison</h4><dl class="kv">
            <dt>Transporteur</dt><dd>${c.carrier}</dd><dt>Destination</dt><dd>${c.district}</dd><dt>Incident</dt><dd>${c.incident}</dd></dl></div>
          <div class="prop-group"><h4>Intégrité produit</h4><dl class="kv">
            <dt>Sensibilité</dt><dd>${p.sens}</dd>
            <dt>Risque estimé</dt><dd><span class="lvl lvl-risque">${c.thermal.index} / 100</span></dd>
            <dt>Mesure du colis</dt><dd>Aucune : pas de capteur</dd></dl>
            <p class="prop-note">${c.thermal.why}. Indice calculé, jamais mesuré.</p></div>
          <div class="prop-group"><h4>Exposition</h4><dl class="kv">
            <dt>Valeur commande</dt><dd class="mono">${euro(p.price * c.qty)}</dd>
            <dt>Recommandée</dt><dd>${recoOpt ? `${esc(recoOpt.label)}<br><span class="mono">${recoOpt.cost}</span>` : "Aucune"}</dd>
            <dt>Votre plafond</dt><dd class="mono">${euro(LIMIT)}</dd></dl></div>
        </aside>
      </div>
    </article>`;
  }

  /* ---------------- Intelligence : analyse des rattrapages ----------------
     Calculée uniquement sur les dossiers chargés et sur les décisions prises dans cette session.
     Ce qui n'est pas mesurable est dit « non mesuré », jamais estimé en douce. */
  function renderIntel() {
    const all = CASES;
    const open = openCases();
    const detected = all.filter((c) => c.source === "detection");
    const decisions = Object.entries(state.decisions);
    const pending = decisions.filter(([, d]) => d.pending);
    const engaged = decisions.reduce((a, [, d]) => a + (d.amount || 0), 0);
    const exposure = open.reduce((a, c) => a + PRODUCTS[c.product].price * c.qty, 0);
    const byReco = {};
    open.forEach((c) => { const r = recoOption(c); const k = r ? r.short : "Aucune"; byReco[k] = (byReco[k] || 0) + 1; });
    const byCarrier = {};
    all.forEach((c) => { byCarrier[c.carrier] = (byCarrier[c.carrier] || 0) + 1; });
    const maxR = Math.max(1, ...Object.values(byReco)), maxC = Math.max(1, ...Object.values(byCarrier));
    const N = { m: ["Mesuré", "tag-ok"], s: ["Simulé", "tag-info"], n: ["Non mesuré", "tag-line"] };
    const rows = [
      ["Incidents suivis", `${all.length}`, "m", "Dossiers chargés dans cet espace"],
      ["Détectés avant réclamation", `${detected.length} sur ${all.length}`, "m", "Source « détection » des dossiers"],
      ["Dossiers ouverts", `${open.length}`, "m", "File d'urgence"],
      ["Décisions prises", `${decisions.length}`, "s", "Cette session, actions simulées"],
      ["En attente de validation", `${pending.length}`, "s", "Décisions au-delà de la délégation"],
      ["Exposition des dossiers ouverts", euro(exposure), "m", "Valeur des commandes concernées"],
      ["Coût engagé des interventions", decisions.length ? euro(engaged) : euro(0), "s", "Montants des décisions de la session ; tarifs non renseignés exclus"],
      ["Temps moyen de résolution", "Non mesuré", "n", "Aucun horodatage de clôture réel"],
      ["Taux de succès des interventions", "Non mesuré", "n", "Aucun retour client enregistré"],
      ["Pertes évitées", "Non mesurable", "n", "Exigerait le résultat réel de chaque dossier"],
    ];
    return `<div class="intel">
      <div class="banner banner-info"><i class="ph ph-info"></i><span>Calculé sur les données de démonstration et sur les décisions de cette session. Aucun chiffre n'est extrapolé ; ce qui n'est pas mesurable est indiqué comme tel.</span></div>
      <section class="tile">
        <div class="block-head"><h3>Registre des indicateurs</h3><span class="hint">valeur, nature, source</span></div>
        <div class="cfg-scroll"><table class="cfg-table ledger"><thead><tr><th>Indicateur</th><th class="num">Valeur</th><th>Nature</th><th>Source</th></tr></thead>
          <tbody>${rows.map(([k, v, n, src]) => `<tr><td>${k}</td><td class="num mono">${v}</td><td><span class="tag ${N[n][1]}">${N[n][0]}</span></td><td class="muted">${src}</td></tr>`).join("")}</tbody></table></div>
      </section>
      <div class="intel-grid">
        <section class="tile">
          <div class="block-head"><h3>Interventions recommandées</h3><span class="hint">dossiers ouverts</span></div>
          <div class="bars">${Object.entries(byReco).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar-row"><span>${k}</span><span class="bar-line" aria-hidden="true"><span style="width:${(v / maxR) * 100}%"></span></span><b class="mono">${v}</b></div>`).join("") || `<p class="muted">Aucun dossier ouvert.</p>`}</div>
        </section>
        <section class="tile">
          <div class="block-head"><h3>Dossiers par transporteur</h3><button class="btn btn-line btn-sm" data-go="carrier">Analyse complète</button></div>
          <div class="bars">${Object.entries(byCarrier).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar-row"><span>${k}</span><span class="bar-line" aria-hidden="true"><span style="width:${(v / maxC) * 100}%"></span></span><b class="mono">${v}</b></div>`).join("")}</div>
          <p class="muted small" style="margin:10px 0 0">Un nombre de dossiers ne suffit pas à juger un transporteur : Carrier Autopsy rapporte les incidents au volume expédié.</p>
        </section>
      </div>
      <section class="tile tile-quiet">
        <div class="block-head"><h3>Apprentissage sur les résultats</h3><span class="tag tag-line">En préparation</span></div>
        <p class="muted" style="margin:0">Aucun modèle n'est entraîné et aucune amélioration n'est revendiquée. Quand les résultats réels des dossiers seront enregistrés (client satisfait, réclamation rouverte, indemnisation obtenue), PULS pourra comparer les interventions sur des faits.</p>
      </section>
    </div>`;
  }

  /* ---------------- Centre de notifications : dérivé des données, jamais inventé ---------------- */
  function notifications() {
    const items = [];
    Object.entries(state.decisions).filter(([, d]) => d.pending).forEach(([id, d]) => items.push({ icon: "ph-hourglass-medium", tone: "attn", title: `Validation requise : ${id}`, sub: `${d.label}, ${euro(d.amount || 0)}`, act: `case:${id}` }));
    openCases().filter((c) => c.source === "detection").forEach((c) => items.push({ icon: "ph-broadcast", tone: "info", title: `Détecté avant réclamation : ${fullName(c)}`, sub: `${c.id}, ${c.incident.toLowerCase()}`, act: `case:${c.id}` }));
    SHIPMENTS.filter((s) => thermalIndex(s).v >= 60 && !s.caseId && !state.created.has(s.ref)).forEach((s) => items.push({ icon: "ph-thermometer-simple", tone: "crit", title: `Expédition à risque : ${s.ref}`, sub: `Indice estimé ${thermalIndex(s).v} / 100, vers ${s.city}`, act: "view:thermal" }));
    return items;
  }
  function updateNotifications() {
    const items = notifications();
    const cnt = $("#notif-count"), panel = $("#notif-panel");
    if (cnt) { cnt.textContent = items.length; cnt.hidden = items.length === 0; }
    if (panel) panel.innerHTML = `<div class="pop-head"><b>Notifications</b><span class="muted small">${items.length ? `${items.length} à traiter` : "Rien à signaler"}</span></div>
      ${items.length ? `<ul class="notif-list">${items.map((n) => `<li><button class="notif-item" data-notif="${n.act}"><i class="ph ${n.icon} tone-${n.tone}" aria-hidden="true"></i><span><b>${esc(n.title)}</b><small>${esc(n.sub)}</small></span></button></li>`).join("")}</ul>`
        : `<p class="muted small pop-empty">Aucune validation en attente, aucun incident détecté non traité.</p>`}`;
  }

  /* ---------------- Palette de commandes (Ctrl K) ---------------- */
  let cmdkSel = 0, cmdkItems = [];
  function cmdkSource() {
    const nav = Object.entries(VIEWS).map(([k, v]) => ({ group: "Aller à", label: v[0], hint: v[1], icon: { desk: "ph-tray", thermal: "ph-thermometer-simple", proof: "ph-images-square", carrier: "ph-truck", intel: "ph-chart-line", config: "ph-sliders-horizontal" }[k], run: () => go(k) }));
    const cases = DATA.empty ? [] : openCases().map((c) => ({ group: "Dossiers", label: `${fullName(c)}`, hint: `${c.id}, ${PRODUCTS[c.product].name}`, icon: "ph-file-text", run: () => { state.selected = c.id; state.filter = "all"; state.query = ""; go("desk"); } }));
    const acts = [
      { group: "Actions", label: "Raccourcis clavier", hint: "Afficher l'aide", icon: "ph-keyboard", run: () => $("#help").showModal() },
      { group: "Actions", label: "Déconnexion", hint: "Fermer la session de cet onglet", icon: "ph-sign-out", run: () => $("#logout-btn")?.click() },
    ];
    return [...nav, ...cases, ...acts];
  }
  function renderCmdk() {
    const q = ($("#cmdk-input")?.value || "").trim().toLowerCase();
    cmdkItems = cmdkSource().filter((i) => !q || `${i.label} ${i.hint} ${i.group}`.toLowerCase().includes(q)).slice(0, 14);
    cmdkSel = clamp(cmdkSel, 0, Math.max(0, cmdkItems.length - 1));
    let last = null;
    $("#cmdk-list").innerHTML = cmdkItems.length ? cmdkItems.map((i, n) => {
      const head = i.group !== last ? `<li class="cmdk-group" role="presentation">${i.group}</li>` : "";
      last = i.group;
      return `${head}<li role="option" id="cmdk-o${n}" aria-selected="${n === cmdkSel}" class="cmdk-item" data-cmdk="${n}"><i class="ph ${i.icon}" aria-hidden="true"></i><span>${esc(i.label)}<small>${esc(i.hint)}</small></span></li>`;
    }).join("") : `<li class="cmdk-empty">Aucun résultat pour « ${esc(q)} ».</li>`;
    $("#cmdk-input").setAttribute("aria-activedescendant", cmdkItems.length ? `cmdk-o${cmdkSel}` : "");
    $(`#cmdk-o${cmdkSel}`)?.scrollIntoView({ block: "nearest" });
  }
  let cmdkReturn = null;
  function openCmdk() {
    cmdkReturn = document.activeElement;
    $("#cmdk").hidden = false; $("#cmdk-input").value = ""; cmdkSel = 0; renderCmdk(); $("#cmdk-input").focus();
  }
  function closeCmdk() { $("#cmdk").hidden = true; cmdkReturn?.focus?.(); }
  function runCmdk(n) { const i = cmdkItems[n]; if (!i) return; closeCmdk(); i.run(); }

  function closePopovers(except) {
    [["#notif-btn", "#notif-panel"], ["#user-btn", "#user-menu"]].forEach(([b, p]) => {
      if (p === except) return;
      const pe = $(p), be = $(b);
      if (pe && !pe.hidden) { pe.hidden = true; be?.setAttribute("aria-expanded", "false"); }
    });
  }
  function togglePopover(btnSel, panelSel) {
    const p = $(panelSel), b = $(btnSel);
    closePopovers(panelSel);
    p.hidden = !p.hidden;
    b.setAttribute("aria-expanded", String(!p.hidden));
    if (!p.hidden) p.querySelector("button, a")?.focus();
  }

  function updateCharCount() {
    const ta = $("textarea.reply"), cc = $("#charcount");
    if (ta && cc) cc.textContent = `${ta.value.length} caractères`;
  }

  function refreshCasePart(part) {
    const c = caseById(state.selected), w = work(c.id);
    if (part === "gestures") { $("#gestures").innerHTML = renderDecision(c, w); $("#timeline").innerHTML = renderTimeline(c, w); }
    if (part === "reply") {
      const ta = $("textarea.reply");
      const caret = ta && document.activeElement === ta;
      $("#reply").innerHTML = renderReply(c, w);
      $("textarea.reply").value = w.text;
      updateCharCount();
      if (caret) $("textarea.reply").focus();
    }
  }

  let typingTimer = null;
  function typeInto(text) {
    const ta = $("textarea.reply");
    if (!ta) return;
    cancelAnimationFrame(typingTimer);
    if (reduceMotion) { ta.value = text; updateCharCount(); return; }
    ta.classList.add("typing");
    let i = 0;
    const step = () => {
      i = Math.min(text.length, i + 7);
      ta.value = text.slice(0, i);
      updateCharCount();
      if (i < text.length) typingTimer = requestAnimationFrame(step);
      else ta.classList.remove("typing");
    };
    step();
  }

  // recalcule le brouillon, réaffiche le bloc réponse, puis écrit le texte (animé ou non)
  function redraft(animate) {
    const c = caseById(state.selected), w = work(c.id);
    w.text = draftReply(c, w);
    w.edited = false;
    refreshCasePart("reply");
    if (animate) typeInto(w.text);
  }

  function selectGesture(k, opt) {
    const c = caseById(state.selected), w = work(c.id);
    const r = gestureRules(c, w);
    if ((k === "reship" && !r.reship.ok) || (k === "courier" && !r.courier.ok)) {
      toast("Intervention indisponible", k === "reship" ? r.reship.why : r.courier.why, "ph-prohibit");
      return;
    }
    const want = opt || (k === "gesture" ? "avoir" : k === "reship" ? "standard" : null);
    const same = w.gesture === k && (w.opt || null) === want;
    const kindChanged = w.gesture !== (same ? null : k);
    w.gesture = same ? null : k;
    w.opt = same ? null : want;
    refreshCasePart("gestures");
    // Frappe animée seulement quand la nature de l'intervention change ; une variante réécrit sans délai.
    if (!w.edited) redraft(kindChanged && !reduceMotion);
    else { refreshCasePart("reply"); toast("Réponse conservée", "Vous l'avez modifiée : utilisez Régénérer pour l'adapter au nouveau geste.", "ph-pencil-simple"); }
  }

  function resolveCase() {
    const c = caseById(state.selected), w = work(c.id);
    if (!w.gesture || !w.read) return;
    const ap = approvalFor(c, w);
    const pending = ap.needs;
    const list = filteredQueue();
    const idx = list.findIndex((x) => x.id === c.id);
    const next = list[idx + 1] || list[idx - 1];
    const item = $(`.q-item[data-case="${c.id}"]`);
    state.decisions[c.id] = { label: OPTION_LABEL(w), amount: ap.amount || 0, pending, at: NOW.label };
    // En validation : le dossier reste dans la file, marqué. Dans la délégation : il quitte la file.
    const finish = () => {
      if (!pending) { state.resolved.add(c.id); state.selected = next ? next.id : null; }
      render();
    };
    toast(pending ? "Envoyé en validation" : "Dossier résolu", pending
      ? `${OPTION_LABEL(w)} de ${euro(ap.amount)} transmis au responsable. Simulation : aucun paiement déclenché.`
      : `Simulation : aucun message ni commande réels pour ${fullName(c)}.`, pending ? "ph-seal-check" : "ph-check-circle");
    if (reduceMotion || pending) return finish();
    item?.classList.add("leaving");
    setTimeout(finish, 220);
  }

  function selectCase(id) {
    if (!id || id === state.selected) return;
    state.selected = id;
    $$(".q-item").forEach((b) => b.classList.toggle("is-sel", b.dataset.case === id));
    const c = caseById(id);
    $("#case").innerHTML = renderCase(c);
    afterRender();
    if (window.innerWidth <= 1024) $("#case").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  function moveSelection(d) {
    const list = filteredQueue();
    if (!list.length) return;
    const i = list.findIndex((c) => c.id === state.selected);
    const n = list[clamp(i + d, 0, list.length - 1)];
    selectCase(n.id);
    $(`.q-item[data-case="${n.id}"]`)?.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
  }

  /* ---------------- Thermal Guard ---------------- */
  function renderThermal() {
    const rows = SHIPMENTS.map((s) => ({ s, t: thermalIndex(s) })).sort((a, b) => b.t.v - a.t.v);
    const high = rows.filter((r) => r.t.v >= 60).length;
    const mod = rows.filter((r) => r.t.v >= 45 && r.t.v < 60).length;
    return `<div class="bento">
      <section class="tile tile-ink span-2 stat" style="--i:0">
        <span class="hint">À surveiller maintenant</span>
        <b data-count="${high}">0</b>
        <p class="muted">expéditions avec un indice estimé de 60 ou plus, sur ${rows.length} en transit.</p>
      </section>
      <section class="tile tile-attn span-2 stat" style="--i:1">
        <span class="label">Vigilance</span>
        <b data-count="${mod}">0</b>
        <p>expéditions entre 45 et 59. Un message préventif suffit souvent.</p>
      </section>
      <section class="tile span-2" style="--i:2">
        <div class="tile-head"><h3>Les trois niveaux</h3></div>
        <div class="legend" style="border:0;padding:0;background:none">
          <span class="lvl lvl-fait">Fait vérifié : remonté par le transporteur</span>
          <span class="lvl lvl-risque">Risque estimé : calculé, jamais mesuré</span>
          <span class="lvl lvl-action">Action recommandée : le conseiller décide</span>
        </div>
      </section>
      <section class="tile tile-cream span-6" style="--i:3">
        <div class="tile-head"><h3>Comment l'indice est estimé</h3><span class="lvl lvl-risque">Risque estimé</span></div>
        <div class="formula">
          <span class="term">Sensibilité du produit</span><span class="op">+</span>
          <span class="term">Retard sur le délai prévu</span><span class="op">+</span>
          <span class="term">Météo extérieure du hub</span><span class="op">+</span>
          <span class="term">Incident froid déclaré</span><span class="op">=</span>
          <span class="term" style="background:var(--ink);color:var(--ivory)">Indice de 0 à 100</span>
        </div>
        <div class="caveat" style="margin-top:14px"><i class="ph ph-info"></i>La température météo d'un hub ne prouve pas la température réelle du colis. L'indice sert à prioriser, jamais à conclure qu'un produit est impropre.</div>
        <dl class="kv src-kv"><dt>Observé</dt><dd>Durée de transit, incident froid déclaré (événements transporteur)</dd><dt>Saisi</dt><dd>Météo extérieure des hubs (démonstration : valeurs saisies, pas de flux météo branché)</dd><dt>Absent</dt><dd>Température réelle des colis : aucun capteur connecté</dd></dl>
      </section>
      <section class="tile span-6" style="--i:4">
        <div class="tile-head"><h3>Expéditions en transit</h3><span class="hint">triées par indice estimé</span></div>
        <div class="ship-list">
          ${rows.map(({ s, t }, i) => {
            const p = PRODUCTS[s.product];
            const linked = s.caseId || (state.created.has(s.ref) ? s.ref : null);
            return `<div class="ship ${t.v >= 60 ? "flagged" : ""}" style="--i:${i}">
              <div class="idx">${t.v}<small>${t.level.toUpperCase()}</small></div>
              <div class="cell"><b>${p.name}</b><span class="label">${s.ref}, vers ${s.city}</span></div>
              <div class="cell cell-hide"><span class="label">Transit</span><b>${s.transit} h / ${s.planned} h prévues</b></div>
              <div class="cell cell-hide cell-hub"><span class="label">Hub ${s.hub}</span><b>${s.hubTemp} °C météo${s.coldIncident ? ", incident froid" : ""}</b></div>
              <div class="cell cell-hide cell-src"><span class="label">Fiabilité</span><b>Estimation sans capteur</b><span class="label">Mesure du colis : aucune</span></div>
              <div>${linked
                ? `<button class="btn btn-line" data-open-case="${s.caseId || "PLS-" + s.ref.slice(4)}"><i class="ph ph-arrow-up-right"></i>Voir le dossier</button>`
                : t.v >= 45
                  ? `<button class="btn ${t.v >= 60 ? "btn-bx" : "btn-ink"}" data-preventive="${s.ref}"><i class="ph ph-bell-ringing"></i>Prévenir</button>`
                  : `<span class="muted" style="font-size:12px">Aucune action</span>`}</div>
            </div>`;
          }).join("")}
        </div>
      </section>
    </div>`;
  }

  function createPreventive(ref) {
    const s = SHIPMENTS.find((x) => x.ref === ref);
    if (!s || state.created.has(ref)) return;
    const t = thermalIndex(s);
    const p = PRODUCTS[s.product];
    const id = "PLS-" + ref.slice(4);
    const names = { "EXP-88412": ["Madame", "Margaux", "Le Bihan-Sarr"], "EXP-88386": ["Monsieur", "Rafael", "Montagnier"], "EXP-88399": ["Madame", "Odile", "Castagnet"] };
    const [civ, first, last] = names[ref] || ["Madame", "Nadia", "Vasseur"];
    CASES.push({
      id, civ, first, last, tier: "Client fidèle", since: 2023, orders: 4, ltv: 380,
      city: s.city, district: s.city, product: s.product, qty: 1, carrier: s.carrier, source: "detection", channel: "Aucun contact",
      received: NOW.label.split(", ")[1], emotion: "Non exprimée", incident: `${s.transit} h de transit pour ${s.planned} h prévues`, incidentPts: s.transit > s.planned ? 12 : 6,
      occasion: "Cadeau", occasionWhen: "Date inconnue", occasionPts: 8,
      title: `Une expédition sensible <em>exposée</em> à un transit trop long`,
      message: null,
      thermal: { index: t.v, why: t.parts.map((x) => `${x[0].toLowerCase()} +${x[1]}`).join(", ") },
      events: [
        { t: "13 nov.", k: "fait", s: s.carrier, x: `En transit depuis ${s.transit} h, hub ${s.hub}` },
        { t: "Estimation", k: "risque", s: "Thermal Guard", x: `Indice thermique estimé ${t.v} / 100` },
        { t: "Suggestion", k: "action", s: "PULS", x: "Prévenir le client et proposer une réexpédition si le colis arrive altéré" },
      ],
      reco: "reship",
    });
    state.created.add(ref);
    state.created.add(id);
    toast("Dossier préventif ouvert", `${id} ajouté à la file du Concierge Desk.`, "ph-broadcast");
    render();
  }

  /* ---------------- Proof Studio ---------------- */
  const SLOT_DEF = [
    { icon: "ph-package", t: "Emballage extérieur", h: "Carton, angles, scellés" },
    { icon: "ph-cookie", t: "Produit", h: "Vue d'ensemble, lumière du jour" },
    { icon: "ph-barcode", t: "Étiquette transporteur", h: "Numéro de suivi lisible" },
  ];
  function proof(id) {
    if (!state.proof[id]) state.proof[id] = { slots: [null, null, null], analyzed: false, analyzing: false, conclusion: null, attached: false };
    return state.proof[id];
  }
  function observations(c) {
    const p = PRODUCTS[c.product];
    const base = [["Étiquette lisible, numéro de suivi conforme à la commande", "Lisible"]];
    if (p.frozen) return [["Emballage isotherme déformé sur une face", "Probable"], ["Présence de condensation visible", "À confirmer"], ...base];
    if (p.heat) return [["Carton intact, pas d'enfoncement visible", "Probable"], ["Aspect blanchi en surface, compatible avec un écart thermique comme avec un blanchiment gras", "À confirmer"], ...base];
    return [["Coin du carton enfoncé", "Probable"], ["Contenu déplacé dans la boîte", "Probable"], ...base];
  }

  function renderProof() {
    const open = openCases();
    if (!open.some((c) => c.id === state.proofCase)) state.proofCase = open[0]?.id || null;
    if (!state.proofCase) return `<div class="tile"><div class="empty" style="border:0"><i class="ph ph-camera"></i><strong>Aucun dossier ouvert</strong>Proof Studio s'active dès qu'un dossier est en cours.</div></div>`;
    const c = caseById(state.proofCase);
    const pr = proof(c.id);
    const filled = pr.slots.filter(Boolean).length;
    const link = `puls.link/p/${c.id.slice(4)}K`;
    return `<div class="bento">
      <section class="tile span-4" style="--i:0">
        <div class="tile-head"><h3>Photos du client</h3><span class="hint">${filled} sur 3</span></div>
        <div class="slots">
          ${SLOT_DEF.map((d, i) => {
            const v = pr.slots[i];
            return `<label class="slot ${v ? "filled" : ""}" data-slot="${i}">
              ${v ? (v === "sim" ? `<span class="placeholder-img"></span>` : `<img src="${v}" alt="${d.t}">`) + `<span class="done"><i class="ph ph-check"></i></span>` : ""}
              <span style="position:relative;${v ? "color:var(--ivory)" : ""}"><i class="ph ${d.icon}"></i><b>${d.t}</b><small style="${v ? "color:inherit;opacity:.75" : ""}">${v ? "Reçue" : d.h}</small></span>
              <input type="file" accept="image/*" data-file="${i}" aria-label="Ajouter : ${d.t}">
            </label>`;
          }).join("")}
        </div>
        <div class="steps" aria-hidden="true">${[0, 1, 2].map((i) => `<span class="${pr.slots[i] ? "on" : ""}"></span>`).join("")}</div>
        <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">
          <button class="btn btn-line" data-sim-photos ${filled === 3 ? "disabled" : ""}><i class="ph ph-images"></i>Simuler l'envoi du client</button>
          <button class="btn btn-ink" data-analyze ${filled === 3 && !pr.analyzed && !pr.analyzing ? "" : "disabled"}><i class="ph ph-scan"></i>Afficher l'exemple</button>
        </div>
      </section>

      <section class="tile tile-cream span-2" style="--i:1">
        <div class="tile-head"><h3>Dossier</h3></div>
        <label class="field-label" for="proof-case">Dossier concerné</label>
        <select id="proof-case" class="select">${open.map((x) => `<option value="${x.id}" ${x.id === c.id ? "selected" : ""}>${x.id}, ${fullName(x)}</option>`).join("")}</select>
        <p class="muted" style="font-size:12.5px;margin:14px 0 8px">Lien envoyé au client : trois photos guidées depuis son téléphone, sans compte ni application.</p>
        <div class="link-box"><i class="ph ph-link"></i><span>${link}</span><button class="ghost-btn" data-copy="${link}" aria-label="Copier le lien"><i class="ph ph-copy"></i></button></div>
      </section>

      <section class="tile span-3" style="--i:2">
        <div class="tile-head"><h3>Observations</h3><span class="lvl lvl-risque">Exemple simulé</span></div>
        ${pr.analyzing ? `<div class="skel"><span></span><span></span><span></span><span></span></div>`
          : pr.analyzed ? `<ul class="obs">${observations(c).map((o, i) => `<li style="--i:${i}"><span>${o[0]}</span><span class="tag ${o[1] === "À confirmer" ? "tag-bx" : ""}">${o[1]}</span></li>`).join("")}</ul>`
          : `<div class="empty" style="padding:24px"><i class="ph ph-scan"></i>Les observations apparaîtront ici une fois les trois photos reçues.</div>`}
        <div class="caveat" style="margin-top:14px"><i class="ph ph-warning"></i>Aucune analyse d'image n'est effectuée dans cette version : ces observations sont des exemples fixes. Une analyse future décrira ce qui est visible, sans jamais pouvoir certifier qu'un produit est impropre ni qu'une chaîne du froid a été rompue.</div>
      </section>

      <section class="tile tile-bx span-3" style="--i:3">
        <div class="tile-head"><h3>Conclusion du conseiller</h3><span class="lvl lvl-action">Votre décision</span></div>
        <div class="radio-list">
          ${[["ok", "Preuves suffisantes pour résoudre"], ["more", "Demander une photo complémentaire"], ["qc", "Transmettre au contrôle qualité"]].map(([k, l]) => `<label><input type="radio" name="concl" value="${k}" ${pr.conclusion === k ? "checked" : ""}>${l}</label>`).join("")}
        </div>
        <button class="btn btn-bx" style="margin-top:14px;width:100%" data-attach ${pr.conclusion && filled === 3 && !pr.attached ? "" : "disabled"}><i class="ph ph-paperclip"></i>${pr.attached ? "Joint au dossier" : "Joindre au dossier"}</button>
      </section>
    </div>`;
  }

  function setSlot(i, val) {
    const pr = proof(state.proofCase);
    pr.slots[i] = val;
    pr.analyzed = false; pr.attached = false;
    render();
  }

  /* ---------------- Carrier Autopsy ---------------- */
  function wilson(k, n, z = 1.96) {
    const p = k / n, d = 1 + (z * z) / n;
    const centre = (p + (z * z) / (2 * n)) / d;
    const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
    return [Math.max(0, centre - half), centre + half];
  }

  function renderCarrier() {
    const totK = CARRIERS.reduce((a, c) => a + c.verified, 0);
    const totN = CARRIERS.reduce((a, c) => a + c.shipments, 0);
    const avg = totK / totN;
    const MAX = 0.06;
    const pos = (v) => `${clamp(v / MAX, 0, 1) * 100}%`;
    const rows = CARRIERS.map((c) => ({ c, rate: c.verified / c.shipments, ci: wilson(c.verified, c.shipments), enough: c.verified >= MIN_VERIFIED }))
      .sort((a, b) => (b.enough - a.enough) || (b.rate - a.rate));
    const worst = rows.filter((r) => r.enough && r.ci[0] > avg);
    const sel = rows.find((r) => r.c.name === state.carrier) || rows[0];
    const unverified = CARRIERS.reduce((a, c) => a + c.unverified, 0);
    const maxType = Math.max(...sel.c.types.map((t) => t[1]));

    let verdict;
    if (!sel.enough) verdict = `<b>Conclusion impossible.</b> ${sel.c.verified} incidents vérifiés seulement, il en faut au moins ${MIN_VERIFIED} pour comparer ${sel.c.name} au réseau.`;
    else if (sel.ci[0] > avg) verdict = `<b>Écart significatif.</b> ${sel.c.name} présente ${pct(sel.rate)} d'incidents vérifiés, au-dessus de la moyenne du réseau (${pct(avg)}) même dans le bas de son intervalle de confiance.`;
    else if (sel.ci[1] < avg) verdict = `<b>Meilleur que le réseau.</b> ${sel.c.name} reste sous la moyenne (${pct(avg)}) sur l'ensemble de son intervalle.`;
    else verdict = `<b>Pas d'écart démontré.</b> L'intervalle de ${sel.c.name} recouvre la moyenne du réseau (${pct(avg)}).`;

    return `<div class="bento">
      <section class="tile tile-ink span-2 stat" style="--i:0">
        <span class="hint">Incidents vérifiés, 90 jours</span>
        <b data-count="${totK}">0</b>
        <p class="muted">sur ${totN.toLocaleString("fr-FR")} expéditions, soit ${pct(avg)} pour l'ensemble du réseau.</p>
      </section>
      <section class="tile tile-bx span-2 stat" style="--i:1">
        <span class="label">Écart significatif</span>
        <b data-count="${worst.length}">0</b>
        <p>${worst.length ? worst.map((w) => w.c.name).join(", ") : "Aucun transporteur"} au-dessus du réseau, intervalle de confiance compris.</p>
      </section>
      <section class="tile tile-cream span-2" style="--i:2">
        <div class="tile-head"><h3>Règle de lecture</h3></div>
        <p style="margin:0 0 8px;font-size:13px">Seuls les incidents confirmés par le transporteur ou par une preuve Proof Studio sont comptés.</p>
        <p class="muted" style="margin:0;font-size:12.5px">${unverified} signalements non confirmés sont exclus. Sous ${MIN_VERIFIED} incidents vérifiés, aucune conclusion n'est affichée.</p>
      </section>

      <section class="tile span-6" style="--i:3">
        <div class="tile-head"><h3>Taux d'incidents vérifiés</h3><span class="hint">point : taux observé, trait : intervalle de confiance à 95 %, pointillé : moyenne réseau</span></div>
        <div class="carrier-head"><span>Transporteur</span><span>Expéditions</span><span>Incidents</span><span>0 % à 6 %</span><span style="text-align:right">Taux</span></div>
        <div class="carriers">
          ${rows.map((r, i) => `<button class="carrier ${r.c.name === sel.c.name ? "is-sel" : ""} ${r.enough ? "" : "low-n"} ${worst.includes(r) ? "worst" : ""}" data-carrier="${r.c.name}" style="--i:${i}">
            <b>${r.c.name}</b>
            <span class="c-n">${r.c.shipments.toLocaleString("fr-FR")}</span>
            <span class="c-n">${r.c.verified}</span>
            <span class="ci"><span class="axis"></span><span class="ref-line" style="left:${pos(avg)}"></span>
              <span class="range" style="left:${pos(r.ci[0])};width:calc(${pos(r.ci[1])} - ${pos(r.ci[0])})"></span>
              <span class="dot" style="left:${pos(r.rate)}"></span></span>
            <span style="text-align:right">${r.enough ? `<b>${pct(r.rate)}</b>` : `<span class="tag tag-line">Échantillon insuffisant</span>`}</span>
          </button>`).join("")}
        </div>
      </section>

      <section class="tile span-3" style="--i:4">
        <div class="tile-head"><h3>${sel.c.name}</h3><span class="hint">nature des incidents vérifiés</span></div>
        <div class="breakdown">
          ${sel.c.types.map((t, i) => `<div class="bd-row" style="--i:${i}"><span>${t[0]}</span><b>${t[1]}</b><span class="bar" style="width:${(t[1] / maxType) * 100}%;${sel.enough ? "" : "background:var(--ink-50)"}"></span></div>`).join("")}
        </div>
      </section>
      <section class="tile ${sel.enough && sel.ci[0] > avg ? "tile-bx" : "tile-cream"} span-3" style="--i:5">
        <div class="tile-head"><h3>Lecture</h3><span class="lvl ${sel.enough ? "lvl-fait" : "lvl-risque"}">${sel.enough ? "Fondée sur des faits vérifiés" : "Données insuffisantes"}</span></div>
        <p style="margin:0 0 14px;font-size:13.5px">${verdict}</p>
        <div class="hubs">${sel.c.hubs.map((h) => `<div class="hub"><span class="label">${h[0]}</span><b>${h[1]}</b><span class="muted" style="font-size:12px">incidents vérifiés</span></div>`).join("")}</div>
      </section>
    </div>`;
  }

  /* =========================================================
     ÉVÉNEMENTS
     ========================================================= */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, [data-slot]");
    if (!t) return;
    if (t.matches(".rail-link")) return go(t.dataset.view);
    if (t.matches("[data-open-help]")) return $("#help").showModal();
    if (t.matches("[data-go]")) return go(t.dataset.go);
    if (t.matches("[data-filter]")) { state.filter = t.dataset.filter; return render(); }
    if (t.matches("[data-case]")) return selectCase(t.dataset.case);
    if (t.matches("[data-gesture]")) return selectGesture(t.dataset.gesture, t.dataset.opt);
    if (t.matches("[data-ask-proof]")) { state.proofCase = t.dataset.askProof; return go("proof"); }
    if (t.matches("#notif-btn")) return togglePopover("#notif-btn", "#notif-panel");
    if (t.matches("#user-btn")) return togglePopover("#user-btn", "#user-menu");
    if (t.matches("#cmdk-btn")) return openCmdk();
    if (t.matches("[data-notif]")) {
      closePopovers();
      const [kind, ref] = t.dataset.notif.split(":");
      if (kind === "view") return go(ref);
      state.selected = ref; state.filter = "all"; state.query = "";
      return go("desk");
    }
    if (t.matches("[data-tone]")) {
      work(state.selected).tone = t.dataset.tone;
      redraft(true); return;
    }
    if (t.matches("[data-regen]")) return redraft(true);
    if (t.matches("[data-send]")) return resolveCase();
    if (t.matches("[data-preventive]")) return createPreventive(t.dataset.preventive);
    if (t.matches("[data-open-case]")) {
      const id = t.dataset.openCase;
      if (state.resolved.has(id)) return toast("Dossier déjà résolu", id, "ph-check-circle");
      state.selected = id; state.filter = "all"; state.query = "";
      return go("desk");
    }
    if (t.matches("[data-carrier]")) { state.carrier = t.dataset.carrier; return render(); }
    if (t.matches("[data-sim-photos]")) {
      const pr = proof(state.proofCase);
      pr.slots = pr.slots.map((s) => s || "sim"); pr.analyzed = false;
      toast("Photos reçues", "Simulation de l'envoi depuis le téléphone du client.", "ph-images");
      return render();
    }
    if (t.matches("[data-analyze]")) {
      const pr = proof(state.proofCase);
      pr.analyzing = true; render();
      setTimeout(() => { pr.analyzing = false; pr.analyzed = true; if (state.view === "proof") render(); }, reduceMotion ? 0 : 1300);
      return;
    }
    if (t.matches("[data-attach]")) {
      const pr = proof(state.proofCase), c = caseById(state.proofCase);
      pr.attached = true;
      const label = { ok: "Preuves jugées suffisantes", more: "Photo complémentaire demandée", qc: "Transmis au contrôle qualité" }[pr.conclusion];
      const at = c.events.findIndex((x) => x.k !== "fait");
      c.events.splice(at < 0 ? c.events.length : at, 0, { t: NOW.label, k: "fait", s: "Proof Studio", x: `3 photos reçues du client. ${label}` });
      toast("Preuves jointes", `${c.id} : ${label.toLowerCase()}.`, "ph-paperclip");
      return render();
    }
    if (t.matches("[data-copy]")) {
      navigator.clipboard?.writeText("https://" + t.dataset.copy).catch(() => {});
      return toast("Lien copié", "Lien de démonstration, il ne mène nulle part.", "ph-copy");
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".pop-wrap")) closePopovers();
    const item = e.target.closest("[data-cmdk]");
    if (item) runCmdk(+item.dataset.cmdk);
    if (e.target.closest("[data-cmdk-close]")) closeCmdk();
  });
  document.addEventListener("input", (e) => { if (e.target.id === "cmdk-input") { cmdkSel = 0; renderCmdk(); } });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "read-ok") { work(state.selected).read = t.checked; return refreshCasePart("reply"); }
    if (t.id === "proof-case") { state.proofCase = t.value; return render(); }
    if (t.name === "concl") { proof(state.proofCase).conclusion = t.value; return render(); }
    if (t.matches("[data-file]") && t.files[0]) {
      setSlot(+t.dataset.file, URL.createObjectURL(t.files[0]));
    }
  });

  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "search") {
      state.query = t.value;
      if (state.view !== "desk") return go("desk");
      const list = filteredQueue();
      $("#queue").innerHTML = renderQueueItems(list);
      if (list.length && !list.some((c) => c.id === state.selected)) selectCase(list[0].id);
      return;
    }
    if (t.matches("textarea.reply")) {
      cancelAnimationFrame(typingTimer);
      const w = work(state.selected);
      w.text = t.value;
      if (!w.edited) { w.edited = true; const h = $(".reply-help span"); if (h) h.textContent = "Modifié par le conseiller"; }
      updateCharCount();
    }
  });

  // glisser-déposer sur les emplacements de preuve
  ["dragenter", "dragover"].forEach((ev) => document.addEventListener(ev, (e) => {
    const s = e.target.closest?.(".slot"); if (!s) return; e.preventDefault(); s.classList.add("drag");
  }));
  ["dragleave", "drop"].forEach((ev) => document.addEventListener(ev, (e) => {
    const s = e.target.closest?.(".slot"); if (!s) return; e.preventDefault(); s.classList.remove("drag");
    if (ev === "drop" && e.dataTransfer.files[0]?.type.startsWith("image/")) setSlot(+s.dataset.slot, URL.createObjectURL(e.dataTransfer.files[0]));
  }));

  // clavier
  let gPending = false, gTimer;
  document.addEventListener("keydown", (e) => {
    const typing = e.target.matches("input, textarea, select");
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); return $("#cmdk").hidden ? openCmdk() : closeCmdk(); }
    if (!$("#cmdk").hidden) {
      if (e.key === "Escape") { e.preventDefault(); return closeCmdk(); }
      if (e.key === "ArrowDown") { e.preventDefault(); cmdkSel = Math.min(cmdkItems.length - 1, cmdkSel + 1); return renderCmdk(); }
      if (e.key === "ArrowUp") { e.preventDefault(); cmdkSel = Math.max(0, cmdkSel - 1); return renderCmdk(); }
      if (e.key === "Enter") { e.preventDefault(); return runCmdk(cmdkSel); }
      return;
    }
    if (e.key === "Escape") { closePopovers(); if (typing) e.target.blur(); return; }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (gPending) {
      gPending = false; clearTimeout(gTimer);
      const map = { d: "desk", t: "thermal", p: "proof", c: "carrier", i: "intel", f: "config" };
      if (map[k]) { e.preventDefault(); go(map[k]); }
      return;
    }
    if (k === "g") { gPending = true; gTimer = setTimeout(() => (gPending = false), 900); return; }
    if (k === "/") { e.preventDefault(); const f = $("#search"); return f ? f.focus() : openCmdk(); }
    if (k === "?") { $("#help").showModal(); return; }
    if (state.view !== "desk" || !state.selected || DATA.empty) return;
    if (k === "j") moveSelection(1);
    if (k === "k") moveSelection(-1);
    if (k === "1") selectGesture("reship");
    if (k === "2") selectGesture("gesture");
    if (k === "3") selectGesture("courier");
    if (k === "4") selectGesture("wait");
    if (k === "5") selectGesture("carrier");
    if (k === "r") { e.preventDefault(); const ta = $("textarea.reply"); ta?.focus(); ta?.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" }); }
  });

  go(SESSION.startView || "desk");
};
