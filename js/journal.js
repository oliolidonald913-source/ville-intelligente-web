// Collez ici le contenu de votre fichier journal.js
// Journal permanent : lecture par pages, phrases lisibles, regroupement, filtres.
const TYPES = {
  eclairage: ['Éclairage', 'lampe', '#ffb300'], dechets: ['Déchets', 'bac', '#32b566'], circulation: ['Circulation', 'feu', '#2f8bff'],
  urgence: ['Urgence', 'alarme', '#ff453a'], regle: ['Règles', 'eclair', '#a970ff'], commande: ['Commandes', 'personne', '#8e99a4'],
  systeme: ['Système', 'puce', '#17a2b8'],
};
const DEMARRAGE = 'Demarrage de la carte';
const journal = { evenements: [], suivant: 0, filtre: '', charge: false, occupe: false, dernier: 0, erreur: '', depart: 0 };
const cleEvenement = ev => [ev.epoch, ev.uptimeMs, ev.categorie, ev.message].join('|');

async function chargerJournal(quoi = 'auto') {      // auto (15 s), maintenant, suite
  if (journal.occupe || (quoi === 'auto' && Date.now() - journal.dernier < 15000)) return;
  journal.occupe = true;
  try {
    const r = await adaptateur.lireHistorique(quoi === 'suite' ? journal.suivant : 0);
    const recus = Array.isArray(r.evenements) ? r.evenements : [];
    if (quoi === 'suite') { journal.evenements = [...recus, ...journal.evenements]; journal.suivant = r.suivant || 0; }
    else {
      // Ajoute seulement les nouveautés, pour garder les pages déjà ouvertes
      const derniere = journal.evenements.at(-1), i = derniere ? recus.map(cleEvenement).lastIndexOf(cleEvenement(derniere)) : -1;
      if (i >= 0) journal.evenements.push(...recus.slice(i + 1));
      else { journal.evenements = recus; journal.suivant = r.suivant || 0; }
    }
    journal.erreur = ''; journal.charge = true; journal.dernier = Date.now();
  } catch (err) { journal.erreur = err?.message || 'Journal indisponible'; journal.dernier = Date.now(); }
  finally { journal.occupe = false; if (location.hash === '#historique' && etat) afficher(); }
}

const majuscule = t => t.charAt(0).toUpperCase() + t.slice(1);
const virgule = (v, n = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n });
const PHRASES = [
  [/^Commande eclairage : groupe tous, valeur automatique/, () => 'Éclairage remis en automatique'],
  [/^Commande eclairage : groupe tous, valeur (\d+)/, m => `Tous les lampadaires réglés à ${m[1]} %`],
  [/^Commande eclairage : groupe (\d), valeur automatique/, m => `Lampadaires ${paire(m[1])} remis en automatique`],
  [/^Commande eclairage : groupe (\d), valeur (\d+)/, m => `Lampadaires ${paire(m[1])} réglés à ${m[2]} %`],
  [/^Activation de l'eclairage d'urgence/, () => 'Tout à 100 % activé'], [/^Arret de l'eclairage d'urgence/, () => 'Tout à 100 % arrêté'],
  [/^Commande de priorite circulation : off/, () => 'Priorité ambulance arrêtée'], [/^Commande de priorite circulation : (.)/, m => `Priorité ambulance, voie ${m[1]}`],
  [/^Modification du seuil du bac (\d) : (\d+)/, m => `Bac ${m[1]} : seuil réglé à ${m[2]} %`],
  [/^Mode simulation active/, () => 'Simulation des bacs activée'], [/^Retour au mode reel/, () => 'Retour aux capteurs réels'],
  [/^Trafic voie (.) : (\d+)/, m => `Voie ${m[1]} : ${m[2]} véhicule${m[2] > 1 ? 's' : ''} en 15 min`],
  [/^Fin automatique de la priorite/, () => 'Fin de la priorité ambulance'],
  [/^Niveau du bac (\d) : ([\d.]+)/, m => `Bac ${m[1]} à ${virgule(m[2])} %`],
  [/^Collecte ou vidage/, (m, ev) => `Bac ${ev.entite} vidé`], [/^Seuil de remplissage atteint/, (m, ev) => `Bac ${ev.entite} plein`],
  [/^Alerte de remplissage levee/, (m, ev) => `Bac ${ev.entite} : fin d’alerte`], [/^Capteur du bac a verifier/, (m, ev) => `Bac ${ev.entite} : capteur à vérifier`],
  [/^Passage en mode (nuit|jour)/, m => `Passage en mode ${m[1]}`],
  [/^Urgence generale declenchee/, () => 'Urgence générale déclenchée'], [/^Urgence generale arretee/, () => 'Urgence générale arrêtée'],
  [/^Regle declenchee : (.*)/, m => `« ${m[1]} » déclenchée`], [/^Regle terminee : (.*)/, m => `« ${m[1]} » terminée`],
  [/^Regles modifiees/, () => 'Règles modifiées'], [/^Regles precedentes restaurees/, () => 'Règles précédentes restaurées'],
  [/^Demarrage de la carte/, () => 'Démarrage de la carte'],
];
const paire = g => `${2 * g - 1}-${2 * g}`;
const phrase = ev => { for (const [r, f] of PHRASES) { const m = r.exec(ev.message || ''); if (m) return f(m, ev); } return majuscule(ev.message || 'Événement'); };
const typeDe = ev => TYPES[ev.categorie] ? ev.categorie : 'systeme';
const estManuel = ev => ev.categorie === 'commande' || ev.source === 'bouton' || ev.source === 'tableau de bord';

// Un même changement sur plusieurs groupes de lampadaires devient une seule ligne
function regrouper(liste) {
  const lignes = [];
  for (const ev of liste) {
    const m = /^Groupe lumineux (\d) : (\d+) %/.exec(ev.message || ''), p = lignes.at(-1);
    if (m && p?.groupes && p.niveau === m[2] && !p.groupes.includes(m[1]) && Math.abs(ev.uptimeMs - p.ev.uptimeMs) < 2000) p.groupes.push(m[1]);
    else lignes.push(m ? { ev, groupes: [m[1]], niveau: m[2] } : { ev });
  }
  return lignes.map(l => {
    if (!l.groupes) return { ev: l.ev, texte: phrase(l.ev) };
    const qui = l.groupes.length === 4 ? 'Tous les lampadaires' : 'Lampadaires ' + l.groupes.sort().map(paire).join(', ');
    return { ev: l.ev, texte: qui + (l.niveau === '0' ? ' éteints' : ` à ${l.niveau} %`) };
  });
}
// Sans Internet, l'heure des événements depuis le dernier démarrage est déduite de l'horloge du téléphone
function dater(liste) {
  const demarre = Date.now() - etat.uptimeMs;
  if (Math.abs(demarre - journal.depart) > 5000) journal.depart = demarre;   // évite un affichage qui oscille
  const debut = liste.map(ev => ev.message).lastIndexOf(DEMARRAGE);
  return liste.map((ev, i) => ev.heureValide && ev.epoch ? new Date(ev.epoch * 1000) : i >= debut && !distant ? new Date(journal.depart + ev.uptimeMs) : null);
}
function jourLisible(d) {
  if (!d) return 'Date inconnue';
  const jours = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  return jours === 0 ? 'Aujourd’hui' : jours === 1 ? 'Hier' : majuscule(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
}
function vueJournal() {
  const dates = new Map(dater(journal.evenements).map((d, i) => [journal.evenements[i], d]));
  const lignes = regrouper(journal.evenements).reverse(), presents = new Set(lignes.map(l => typeDe(l.ev)));
  if (journal.filtre && !presents.has(journal.filtre)) journal.filtre = '';
  const filtre = (id, nom) => `<button data-j="filtre" data-f="${id}" aria-pressed="${journal.filtre === id}">${nom}</button>`;
  let jour = null, corps = '';
  for (const { ev, texte } of lignes) {
    const type = typeDe(ev);
    if (journal.filtre && type !== journal.filtre) continue;
    const d = dates.get(ev), j = jourLisible(d), [nom, dessin, couleur] = TYPES[type];
    if (j !== jour) { corps += `<tr class="jour"><th colspan="4" scope="colgroup">${j}</th></tr>`; jour = j; }
    const heure = d ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : `+ ${Math.floor(ev.uptimeMs / 60000)} min`;
    corps += `<tr><td class="heure">${heure}</td><td class="type" style="--c:${couleur}">${icone(dessin)}<span>${nom}</span></td><td class="quoi">${echapper(texte)}</td><td class="origine">${estManuel(ev) ? 'Manuel' : 'Automatique'}</td></tr>`;
  }
  return `<div class="carte pleine journal"><div class="tete"><h3>Journal permanent des événements</h3><button data-j="maintenant">Actualiser</button></div>
    ${lignes.length ? `<div class="filtres">${filtre('', 'Tout')}${Object.entries(TYPES).filter(([id]) => presents.has(id)).map(([id, [nom]]) => filtre(id, nom)).join('')}</div>` : ''}
    ${journal.erreur ? `<p class="perime">${echapper(journal.erreur)}</p>` : ''}
    ${lignes.length ? `<table><thead><tr><th>Heure</th><th>Type</th><th>Événement</th><th class="origine">Origine</th></tr></thead><tbody>${corps}</tbody></table>`
      : journal.erreur ? '' : `<p class="note">${journal.charge ? 'Aucun événement.' : 'Chargement…'}</p>`}
    ${journal.suivant ? '<p class="centre"><button data-j="suite">Voir plus</button></p>' : ''}</div>`;
}
$('cartes').addEventListener('click', ev => {
  const b = ev.target.closest('[data-j]');
  if (!b) return;
  if (b.dataset.j === 'filtre') { journal.filtre = b.dataset.f; afficher(); } else chargerJournal(b.dataset.j);
});
