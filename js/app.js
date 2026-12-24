// Collez ici le contenu de votre fichier app.js
const $ = id => document.getElementById(id);
let jeton = sessionStorage.getItem('jeton');

const distant = !/^(192\.168\.|10\.|172\.|localhost)|\.local$/.test(location.hostname);

// Adaptateur local (REST)
const local = {
  async appel(url, corps) {
    const options = { signal: AbortSignal.timeout(corps ? 10000 : 5000), headers: { 'X-Token': jeton || '' } };
    if (corps) Object.assign(options, { method: 'POST', body: JSON.stringify(corps) });
    const r = await fetch(url, options);
    if (r.status === 401) deconnecter('Session expirée : reconnectez-vous.');
    return r.json();
  },
  async connecter(user, pass) {
    const r = await this.appel('/api/login', { user, pass });
    if (r.ok) { jeton = r.jeton; sessionStorage.setItem('jeton', jeton); }
    return r;
  },
  lireEtat() { return this.appel('/api/etat'); },
  fermer() { return this.appel('/api/logout', {}).catch(() => {}); },
  lireHistorique(avant = 0) { return this.appel(`/api/historique?limit=30&avant=${avant}`); },
  commander(c) { return this.appel('/api/commande', c); },
};

// Adaptateur distant (MQTT over WSS). Les identifiants restent en mémoire.
const mqttDistant = {
  client: null, etat: null, recu: 0, enLigne: false, brokerConnecte: false,
  statutConnexion: 'déconnecté', attentes: {}, attentesHistorique: {}, base: '',
  estFrais() {
    return !!(this.client?.connected && this.enLigne && this.etat && this.recu && Date.now() - this.recu <= 8000);
  },
  statutLisible() {
    if (!this.brokerConnecte) return 'Broker MQTT déconnecté';
    if (!this.enLigne) return 'ESP32 hors ligne';
    if (!this.recu || Date.now() - this.recu > 8000) return 'Données périmées — aucune mise à jour récente';
    return 'Connexion distante active — données à jour';
  },
  async connecter(user, pass) {
    if (!window.mqtt) await new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js';
      s.onload = ok; s.onerror = () => ko(new Error('Bibliothèque MQTT indisponible')); document.head.append(s);
    });
    const url = $('broker').value.trim(), base = $('base').value.trim() || 'ville/demo';
    if (!url.startsWith('wss://')) return { ok: false, message: 'Adresse wss:// obligatoire' };
    if (!user || !pass) return { ok: false, message: 'Identifiant et mot de passe requis' };

    // Fermer proprement une éventuelle ancienne session avant d'en ouvrir une nouvelle.
    if (this.client) { try { this.client.end(true); } catch {} }
    this.base = base.replace(/\/+$/, '');
    this.etat = null; this.recu = 0; this.enLigne = false; this.brokerConnecte = false;
    this.statutConnexion = 'connexion';
    this.client = mqtt.connect(url, {
      username: user, password: pass, reconnectPeriod: 5000,
      connectTimeout: 10000, keepalive: 30, clean: true,
      resubscribe: true, queueQoSZero: false
    });

    this.client.on('connect', () => {
      this.brokerConnecte = true;
      this.statutConnexion = 'connecté au broker — attente ESP32';
      this.client.subscribe([`${this.base}/etat`, `${this.base}/reponse`, `${this.base}/statut`, `${this.base}/historique/reponse`], { qos: 1 }, err => {
        if (err) this.statutConnexion = 'abonnement MQTT impossible';
      });
    });
    this.client.on('reconnect', () => {
      this.brokerConnecte = false;
      this.statutConnexion = 'reconnexion au broker…';
    });
    this.client.on('offline', () => {
      this.brokerConnecte = false; this.enLigne = false;
      this.statutConnexion = 'broker hors ligne';
    });
    this.client.on('close', () => {
      this.brokerConnecte = false; this.enLigne = false;
      this.statutConnexion = 'connexion interrompue';
    });
    this.client.on('error', err => {
      this.statutConnexion = 'erreur MQTT : ' + (err?.message || 'erreur inconnue');
    });
    this.client.on('message', (t, m, p) => {
      const contenu = m.toString();
      if (t === `${this.base}/statut`) {
        this.enLigne = contenu.trim() === 'online';
        if (!this.enLigne) this.statutConnexion = 'ESP32 hors ligne';
        return;
      }
      if (t === `${this.base}/etat`) {
        try {
          const valeur = JSON.parse(contenu);
          if (!valeur || typeof valeur !== 'object' || !valeur.reseau) throw new Error('Structure d’état invalide');
          this.etat = valeur;
          // Un message retained décrit le dernier état connu, pas une donnée fraîche.
          if (!p?.retain) this.recu = Date.now();
          this.statutConnexion = p?.retain ? 'dernier état mémorisé — attente de données fraîches' : 'données reçues';
        } catch (err) {
          this.statutConnexion = 'message d’état invalide';
          console.warn('MQTT : état JSON ignoré', err);
        }
        return;
      }
      if (t === `${this.base}/historique/reponse`) {
        try {
          const reponse = JSON.parse(contenu);
          if (reponse && reponse.id && this.attentesHistorique[reponse.id]) this.attentesHistorique[reponse.id](reponse);
        } catch (err) { console.warn('MQTT : historique JSON invalide', err); }
        return;
      }
      if (t === `${this.base}/reponse`) {
        try {
          const reponse = JSON.parse(contenu);
          if (reponse && reponse.id && this.attentes[reponse.id]) this.attentes[reponse.id](reponse);
        } catch (err) { console.warn('MQTT : réponse JSON invalide', err); }
      }
    });

    return new Promise(ok => {
      let termine = false;
      const finir = resultat => {
        if (termine) return;
        termine = true; clearTimeout(delai);
        if (!resultat.ok) { this.client.end(true); this.client = null; }
        else { jeton = 'mqtt'; }
        ok(resultat);
      };
      const delai = setTimeout(() => finir({ ok: false, message: 'Délai dépassé : broker injoignable ou identifiants refusés' }), 12000);
      this.client.once('connect', () => finir({ ok: true }));
      this.client.once('error', err => {
        // Certains brokers émettent une erreur transitoire avant l'événement close.
        if (!this.client?.connected) finir({ ok: false, message: err?.message || 'Connexion refusée' });
      });
    });
  },
  async lireEtat() {
    if (!this.client?.connected) throw new Error('Broker MQTT déconnecté');
    if (!this.enLigne) throw new Error('ESP32 hors ligne');
    if (!this.etat || !this.recu || Date.now() - this.recu > 8000) throw new Error('Données périmées');
    return this.etat;
  },
  lireHistorique(avant = 0) {
    if (!this.client?.connected || !this.enLigne) return Promise.reject(new Error('Historique distant indisponible : ESP32 hors ligne'));
    const id = `hist-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
    return new Promise((ok, ko) => {
      const delai = setTimeout(() => { delete this.attentesHistorique[id]; ko(new Error('Délai dépassé pendant la récupération de l’historique')); }, 12000);
      this.attentesHistorique[id] = r => { clearTimeout(delai); delete this.attentesHistorique[id]; ok(r); };
      this.client.publish(`${this.base}/historique/demande`, JSON.stringify({ id, limite: 15, avant }), { qos: 1 }, err => {
        if (err) { clearTimeout(delai); delete this.attentesHistorique[id]; ko(new Error('Demande d’historique non transmise')); }
      });
    });
  },
  commander(c) {
    if (!this.estFrais()) return Promise.reject(new Error('Commande bloquée : connexion ou données non à jour'));
    return new Promise((ok, ko) => {
      const delai = setTimeout(() => { delete this.attentes[c.id]; ko(new Error('Aucune réponse de l’ESP32 (délai dépassé)')); }, 6000);
      this.attentes[c.id] = r => { clearTimeout(delai); delete this.attentes[c.id]; ok(r); };
      this.client.publish(`${this.base}/commande/${c.type === 'lampe' || c.type === 'urgenceEclairage' ? 'eclairage' : c.type === 'urgence' || c.type === 'alarme' ? 'urgence' : c.type === 'ping' ? 'systeme' : 'dechets'}`,
        JSON.stringify(c), { qos: 1 }, err => {
          if (err) { clearTimeout(delai); delete this.attentes[c.id]; ko(new Error('Échec de publication MQTT')); }
        });
    });
  }
};
const adaptateur = distant ? mqttDistant : local;

const PAGES = { accueil: ['maison', 'Accueil'], eclairage: ['lampe', 'Éclairage'], dechets: ['bac', 'Déchets'],
  circulation: ['feu', 'Circulation'], regles: ['eclair', 'Règles'], historique: ['courbe', 'Historique'], parametres: ['reglages', 'Paramètres'] };
let etat = null;
const bouton = (texte, c, classe = '') => `<button class="${classe}" data-c='${JSON.stringify(c)}'>${texte}</button>`;
const echapper = v => String(v).replace(/[&<>\"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));
// Graphique en barres : valeur maximale en haut, repères en bas
const barres = (t, max, { unite = '', reperes = [], vide = 'Aucune mesure' } = {}) => {
  const haut = Math.max(0, ...t);
  return t.every(v => v < 0) || (!haut && vide !== 'Aucune mesure') ? `<div class="barres vide">${vide}</div>` : `<div class="maxi">max ${haut}${unite}</div><div class="barres">${t.map((v, i) => `<i style="height:${Math.max(0, Math.min(100, v * 100 / max))}%" class="${v < 0 ? 'absente' : ''}" title="${reperes.length === 5 ? i + ' h : ' : ''}${v < 0 ? 'aucune mesure' : v + unite}"></i>`).join('')}</div><div class="reperes">${reperes.map(x => `<span>${x}</span>`).join('')}</div>`;
};
const lignes = l => `<dl>${l.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const section = (nom, html) => `<section><h2>${nom}</h2><div class="g4">${html}</div></section>`;
const ICONES = {
  soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  lampe: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v1h6v-1a6 6 0 0 0-3-11z"/>',
  bac: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  feu: '<rect x="8" y="2" width="8" height="20" rx="3"/><circle cx="12" cy="7" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="17" r="1.5"/>',
  maison: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  eclair: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
  reglages: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',
  alarme: '<path d="M6 18v-5a6 6 0 0 1 12 0v5M4 21h16v-3H4zM12 2v2M3 6l2 1M21 6l-2 1"/>',
  ambulance: '<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8M8 8.5v5M5.5 11h5"/><circle cx="6.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
  personne: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  cle: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r=".7"/>',
  antenne: '<path d="M12 11v10M8 21h8M7 14a6 6 0 0 1 0-8M17 14a6 6 0 0 0 0-8M4 17A10 10 0 0 1 4 3M20 17a10 10 0 0 0 0-14"/><circle cx="12" cy="10" r="1.5"/>',
  cloche: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>',
  puce: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  courbe: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
};
const icone = n => `<svg class="icone" viewBox="0 0 24 24">${ICONES[n]}</svg>`;
const inter = (actif, c) => `<label class="inter"><input type="checkbox" role="switch" aria-label="Allumer ou éteindre" ${actif ? 'checked' : ''} data-c='${JSON.stringify(c)}'> <b>${actif ? 'ON' : 'OFF'}</b></label>`;
// Seuls les bacs ont un état « En ligne » : la carte ne peut pas vérifier les autres éléments
const carte = (titre, valeur, detail, { nom = 'courbe', ok = null, classe = '' } = {}) => `<div class="carte ${classe}"><div class="tete"><h3>${titre}</h3>${icone(nom)}</div>
  ${ok === null ? '' : `<div class="statut ${ok ? 'ok' : 'ko'}">${ok ? 'En ligne' : 'Capteur à vérifier'}</div>`}${valeur === '' ? '' : `<div class="valeur">${valeur}</div>`}<div class="detail">${detail}</div></div>`;
// Dessins de l'état réel des sorties de la carte : feux (octet envoyé au 74HC595) et lampadaires (PWM)
const dessinFeu = (feux, n) => `<svg class="dessin-feu" viewBox="0 0 48 124" role="img" aria-label="Feu ${nomFeu(feux, n)}"><rect x="4" y="2" width="40" height="120" rx="14"/>${
  ['rouge', 'jaune', 'vert'].map((c, i) => `<circle class="${c}${feux >> (n + i) & 1 ? ' allume' : ''}" cx="24" cy="${24 + i * 38}" r="14"/>`).join('')}</svg>`;
const nomFeu = (feux, n) => ['ROUGE', 'JAUNE', 'VERT'].filter((_, i) => feux >> (n + i) & 1).join(' + ') || 'ÉTEINT';
const dessinLampes = (i, groupe) => `<div class="lampes" role="img" aria-label="Lampadaires ${i ? `allumés à ${i} %` : 'éteints'}">${[1, 2].map(k =>
  `<svg viewBox="0 0 60 84"><path class="halo" style="opacity:${i ? 0.15 + i / 180 : 0}" d="M34 20L14 70h42z"/><path class="mat" d="M14 80V18Q14 8 24 8h14M6 80h16"/><ellipse class="ampoule${i ? ' allume' : ''}" style="${i ? `fill-opacity:${0.45 + i / 182}` : ''}" cx="40" cy="13" rx="10" ry="6"/><text x="46" y="82">${2 * groupe + k}</text></svg>`).join('')}</div>`;

const HEURES = ['0 h', '6 h', '12 h', '18 h', '23 h'];
const dixieme = v => v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const vues = {
  eclairage: e => {
    const l = e.eclairage;
    return carte('Urgence générale', '', `<div class="urgence-etat ${e.alarme ? 'active' : ''}">${e.alarme ? 'ACTIVE' : 'Inactive'}</div><p class="note">Éclairage à 100 % et buzzer.</p>${
        bouton(e.alarme ? 'Arrêter l’urgence générale' : 'Déclencher l’urgence générale', { type: 'alarme', actif: !e.alarme }, e.alarme ? '' : 'rouge')}`, { nom: 'alarme', classe: 'double' + (e.alarme ? ' urgence-active' : '') })
      + carte('Luminosité', l.nuit ? 'NUIT' : 'JOUR', `<p class="note">Mesure ${l.ldr} · ${e.heure} h (simulé)</p>${bouton(l.urgence ? 'Arrêter le 100 %' : 'Tout à 100 %', { type: 'urgenceEclairage', actif: !l.urgence })} ${bouton('Tout auto', { type: 'lampe', groupe: -1, valeur: -1 })}`, { nom: 'soleil', classe: 'double' })
      + l.lampes.map((x, i) => carte(`Lampadaires ${2 * i + 1}-${2 * i + 2}`, `${x.i} %<small>${!x.auto ? 'Manuel' : x.regle ? 'Règle' : 'Automatique'}${x.passage ? ' · passage' : ''}</small>`,
        `${dessinLampes(x.i, i)}<div class="pied">${inter(x.i > 0, { type: 'lampe', groupe: i, valeur: x.i > 0 ? 0 : 100 })}${bouton('Auto', { type: 'lampe', groupe: i, valeur: -1 })}</div>`, { nom: 'lampe' })).join('');
  },
  dechets: e => e.dechets.map((b, i) => carte('Bac ' + (i + 1), b.erreur ? '--' : `${b.niveau} %${b.alerte ? '<small class="perime">Plein</small>' : ''}`,
    `<progress class="${b.alerte ? 'plein' : ''}" max="100" value="${b.erreur ? 0 : b.niveau}"></progress>${lignes([
      ['Seuil', `${bouton('−', { type: 'seuil', bac: i, valeur: b.seuil - 5 })} ${b.seuil} % ${bouton('+', { type: 'seuil', bac: i, valeur: b.seuil + 5 })}`],
      ['Vitesse', b.erreur || b.vitesse < 0 ? '--' : dixieme(b.vitesse) + ' %/h'],
      ['Plein dans', b.erreur || b.vitesse < 0 ? '--' : b.restant < 0 ? 'stable' : dixieme(b.restant) + ' h'],
      ['Score', b.erreur ? '--' : b.score],
      ['Collecte', b.erreur ? '--' : b.rang ? 'n° ' + b.rang : 'non prioritaire']])}`, { nom: 'bac', ok: !b.erreur })).join('')
    + carte('Démonstration', e.simulation ? 'SIMULATION' : 'RÉEL', `<p class="note">Remplit les bacs sans les capteurs.</p>${bouton(e.simulation ? 'Revenir au réel' : 'Simuler le remplissage', { type: 'simulation', actif: !e.simulation })}`, { nom: 'bac', classe: 'pleine rangee' }),
  circulation: e => {
    const c = e.circulation, bleue = c.feux >> 6 & 1;
    const priorite = c.urgence
      ? `<div class="urgence-etat active" role="status" aria-live="polite">ACTIVE — voie ${c.urgence}</div>${bouton('Arrêter la priorité', { type: 'urgence', voie: 'off' })}`
      : `<div class="urgence-etat" role="status" aria-live="polite">Inactive</div><p class="note">La voie choisie passe au vert.</p>
        <div class="pied">${['A', 'B'].map(v => bouton(`Voie ${v}`, { type: 'urgence', voie: v }, 'rouge')).join('')}</div>`;
    return ['A', 'B'].map((v, i) => carte('Voie ' + v, nomFeu(c.feux, i * 3), `<div class="feu-et-mesures">${lignes([
      ['Véhicules / min', c.densite[i]], ['Total', c.vehicules[i]], ['Vert calculé', `${c.vert[i]} s`]])}${dessinFeu(c.feux, i * 3)}</div>`, { nom: 'feu' })).join('')
      + carte('Priorité ambulance', '', `${priorite}<p class="note"><i class="led ${bleue ? 'allume' : ''}"></i>LED bleue ${bleue ? 'allumée' : 'éteinte'}</p>`, { nom: 'ambulance', classe: c.urgence ? 'urgence-active' : '' })
      + carte('Attente moyenne estimée', dixieme(c.attenteAdapt) + ' s', `<p class="note">Temps moyen au feu, calculé.</p>${lignes([['Cycle fixe', dixieme(c.attenteFixe) + ' s']])}`);
  },
  regles: e => vueRegles(e),
  historique: e => carte('Passages par heure (0 à 23)', '', barres(e.eclairage.passages, Math.max(1, ...e.eclairage.passages), { reperes: HEURES, vide: 'Aucun passage' }), { nom: 'personne', classe: 'double' })
    + carte('Veille apprise (%)', '', `<p class="note">Lumière la nuit, sans passage.</p>${barres(e.eclairage.veille, Math.max(1, ...e.eclairage.veille), { unite: ' %', reperes: HEURES })}`, { nom: 'lampe', classe: 'double' })
    + e.dechets.map((b, i) => carte('Bac ' + (i + 1), '', barres(b.histo, 100, { unite: ' %', reperes: ['Avant', 'Maintenant'] }), { nom: 'bac' })).join('')
    + vueJournal(),
};

function afficher() {
  const page = PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'accueil';
  $('titre').textContent = page === 'accueil' ? 'Tableau de bord' : PAGES[page][1];
  $('parametres').hidden = page !== 'parametres';
  const html = !etat || page === 'parametres' ? '' : page === 'accueil'
    ? ['eclairage', 'dechets', 'circulation'].map(p => section(PAGES[p][1], vues[p](etat))).join('') : `<div class="g4 ${page}">${vues[page](etat)}</div>`;
  if ($('cartes').dataset.h !== html) $('cartes').innerHTML = $('cartes').dataset.h = html;
  $('nav').innerHTML = Object.entries(PAGES).map(([id, [dessin, nom]]) =>
    `<a href="#${id}" class="${id === page ? 'actif' : ''}">${icone(dessin)}${nom}</a>`).join('');
}
function commandeDepuis(ev) {
  const b = ev.target.closest('[data-c]');
  if (!b) return;
  ev.preventDefault();
  const commande = JSON.parse(b.dataset.c);
  if (commande.type === 'alarme' && commande.actif && !confirm('Déclencher l’urgence générale : éclairage à 100 % et buzzer ?')) return;
  if (commande.type === 'urgence' && commande.voie !== 'off'
    && !confirm(`Confirmer le déclenchement manuel de la priorité ambulance pour la voie ${commande.voie} ?`)) return;
  action(adaptateur.commander({ ...commande, id: String(Date.now()) }));
}
$('cartes').addEventListener('pointerdown', commandeDepuis);
$('bandeaux').addEventListener('pointerdown', commandeDepuis);

function montrer(connecte) { $('login').hidden = connecte; $('app').hidden = !connecte; }
function deconnecter(message = '') { jeton = null; etat = null; sessionStorage.removeItem('jeton'); oublierAdmin(); $('erreur').textContent = message; montrer(false); }

let derniere = null;
async function rafraichir() {
  if (jeton) try {
    const e = await adaptateur.lireEtat();
    if (e.reseau) {
      $('cartes').classList.remove('fige');
      etat = e; afficher(); afficherBandeaux(e); traiterAlertes(e); afficherReglages(e);
      if (location.hash === '#regles') chargerRegles();
      if (location.hash === '#historique') chargerJournal();
      derniere = new Date(distant ? mqttDistant.recu : Date.now());
      $('fraicheur').textContent = distant
        ? mqttDistant.statutLisible() + ' · ' + derniere.toLocaleTimeString('fr-FR')
        : 'Local · ' + derniere.toLocaleTimeString('fr-FR');
      $('fraicheur').className = 'statut ok';
      $('systeme').innerHTML = [['Mémoire libre', Math.round(e.memoireLibre / 1024) + ' Ko'],
        ['Mémoire totale', Math.round(e.memoireTotale / 1024) + ' Ko'],
        ['Température puce (indicative)', Math.round(e.temperature) + ' °C'],
        ['En marche depuis', Math.floor(e.uptimeMs / 60000) + ' min'],
        ['Clients du point d’accès', e.reseau.clients],
        ['Wi-Fi domestique', e.reseau.wifi ? e.reseau.ip : 'non connecté'],
        ['MQTT (EMQX)', e.reseau.mqtt ? 'connecté' : 'non connecté'], ['Modèle de puce', e.puce]].map(([k, v]) => `<div class="ligne"><span>${k}</span><b>${v}</b></div>`).join('');
    }
  } catch (err) {
    if (location.hash === '#historique') chargerJournal();
    $('cartes').classList.add('fige');   // feux et lampes affichés ne sont plus en direct
    const detail = distant ? mqttDistant.statutLisible() : 'Connexion locale interrompue';
    const derniereTexte = derniere ? ' — dernière donnée reçue à ' + derniere.toLocaleTimeString('fr-FR') : ' — aucune donnée reçue';
    $('fraicheur').textContent = detail + derniereTexte;
    $('fraicheur').className = 'statut ko perime';
    if (!jeton) $('bandeaux').innerHTML = '';
    // Les dernières valeurs restent visibles, mais sont explicitement signalées comme anciennes.
  }
  // Pages avec feux ou lampadaires : suivi plus rapide
  setTimeout(rafraichir, ['', '#accueil', '#eclairage', '#circulation'].includes(location.hash) ? 500 : 1000);
}
async function action(promesse) {
  $('retour').textContent = 'Envoi…';
  $('retour').className = '';
  try {
    const r = await promesse;
    if (r?.ok === false) throw new Error(r.message || 'Commande refusée');
    $('retour').textContent = r?.message || 'Commande transmise';
    $('retour').className = 'statut ok';
  } catch (err) {
    $('retour').textContent = err?.message || 'Échec de communication';
    $('retour').className = 'statut ko';
  }
}

async function entrer() {
  try {
    const r = await adaptateur.connecter($('user').value.trim(), $('mdp').value);
    if (!r.ok) return $('erreur').textContent = r.message;
    $('mdp').value = $('erreur').textContent = ''; montrer(true);
  } catch { $('erreur').textContent = 'Connexion impossible'; }
}
$('entrer').onclick = entrer;
$('mdp').onkeydown = e => { if (e.key === 'Enter') entrer(); };
$('compte').onclick = () => $('profilModal').showModal();
$('sortir').onclick = () => { if (distant) return location.reload(); $('profilModal').close(); local.fermer(); deconnecter(); };
if (distant) {
  $('broker').readOnly = $('base').readOnly = false;
  $('broker').placeholder = 'wss://adresse-emqx:8084/mqtt';
  $('base').placeholder = 'Base des topics (ville/demo)';
  $('wifiNote').hidden = false;
  document.querySelectorAll('#parametres .local').forEach(c => { c.hidden = true; });
} else {
  $('broker').hidden = $('base').hidden = true;
}
if (distant) jeton = null;
$('ping').onclick = () => action(adaptateur.commander({ type: 'ping', id: String(Date.now()) }));
const clair = localStorage.getItem('theme') === 'clair';
document.documentElement.classList.toggle('clair', clair);
$('theme').checked = !clair;
$('theme').onchange = e => {
  document.documentElement.classList.toggle('clair', !e.target.checked);
  localStorage.setItem('theme', e.target.checked ? 'sombre' : 'clair');
};
document.querySelectorAll('[data-icone]').forEach(x => x.insertAdjacentHTML('afterbegin', icone(x.dataset.icone)));
onhashchange = () => { $('retour').textContent = $('retour').className = ''; afficher(); scrollTo(0, 0); if (etat) afficherBandeaux(etat); if (location.hash === '#regles') chargerRegles(true); };
// Les autres scripts (alertes, reglages, regles) doivent être chargés avant le démarrage
addEventListener('DOMContentLoaded', () => { afficher(); montrer(!!jeton); rafraichir(); });
