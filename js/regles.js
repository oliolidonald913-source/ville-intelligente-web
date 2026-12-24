// Collez ici le contenu de votre fichier regles.js
// Règles d'automatisation : liste et éditeur. La carte vérifie tout avant d'enregistrer.
const SOURCES = {
  bac_niveau: { nom: 'Niveau du bac (%)', entites: ['1', '2', '3', '4'], maxi: 100 },
  bac_plein: { nom: 'Bac plein', entites: ['1', '2', '3', '4'] },
  bac_panne: { nom: 'Capteur en panne, bac', entites: ['1', '2', '3', '4'] },
  nuit: { nom: 'Il fait nuit' },
  luminosite: { nom: 'Mesure de lumière (0-4095)', maxi: 4095 },
  passage: { nom: 'Passage de piéton', entites: ['gauche', 'droite'] },
  densite: { nom: 'Véhicules par minute, voie', entites: ['A', 'B'], maxi: 500 },
  ambulance: { nom: 'Priorité ambulance active' },
  alarme: { nom: 'Urgence générale active' },
};
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const GROUPES = ['Tous les lampadaires', 'Lampadaires 1-2', 'Lampadaires 3-4', 'Lampadaires 5-6', 'Lampadaires 7-8'];
const MOTIFS = { alarme: 'Alarme', bip: 'Bip', continu: 'Continu' };
let reglesDef = null, reglesSauvegarde = false, reglesErreur = '', reglesCharge = 0, regleEditee = null;

const heure = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const minutes = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

async function chargerRegles(force = false) {
  if (distant || !jeton || (!force && Date.now() - reglesCharge < 15000)) return;
  reglesCharge = Date.now();
  try {
    const r = await local.appel('/api/regles');
    if (!r.ok) throw new Error(r.message);
    reglesDef = r.regles; reglesSauvegarde = r.sauvegarde; reglesErreur = '';
  } catch (err) { reglesErreur = err?.message || 'Chargement impossible'; }
  if (etat) afficher();
}
function resumer(r) {
  const si = r.type === 'horaire'
    ? `de ${heure(r.debut)} à ${heure(r.fin)} (${r.horloge === 'reelle' ? 'heure réelle, ' + (r.jours === 127 ? 'tous les jours' : JOURS.filter((_, i) => r.jours >> i & 1).join(', ')) : 'heure simulée'})`
    : r.conditions.map((c, i) => {
      const s = SOURCES[c.source], n = s.nom + (c.entite ? ' ' + s.entites[c.entite - 1] : '');
      return (i ? ` <b>${c.lien}</b> ` : '') + echapper(s.maxi ? `${n} ${c.op} ${c.valeur}` : c.valeur ? n : `pas « ${n} »`);
    }).join('');
  const alors = r.actions.map(a => echapper(a.type === 'eclairage' ? `${GROUPES[a.groupe]} à ${a.valeur} %${a.duree ? ` pendant ${a.duree} s` : ''}`
    : a.type === 'buzzer' ? `Buzzer « ${MOTIFS[a.motif]} » ${a.duree} s` : `Alerte « ${a.texte} »`)).join('<br>');
  return `<p><b>Si</b> ${si}</p><p><b>Alors</b> ${alors}</p>`;
}
function vueRegles(e) {
  const vives = Object.fromEntries((e.regles || []).map(r => [r.id, r]));
  const tete = `<div class="carte pleine"><div class="tete"><h3>Automatisation</h3>${icone('eclair')}</div><p class="note">Éclairage, buzzer et alertes. Jamais les feux.</p>`;
  const badge = r => r.enCours ? '<div class="statut ok">Déclenchée</div>' : `<div class="statut">${r.active ? 'En attente' : 'Désactivée'}</div>`;
  if (distant) return tete + '<p class="note">Modification en local uniquement.</p></div>'
    + (e.regles || []).map(r => `<div class="carte"><h3>${echapper(r.nom)}</h3>${badge(r)}</div>`).join('');
  return tete + `<button data-r="ajouter" ${reglesDef && reglesDef.length < 12 ? '' : 'disabled'}>Ajouter une règle</button>${reglesSauvegarde ? ' <button data-r="restaurer">Revenir à la version précédente</button>' : ''}
    ${reglesErreur ? `<p class="perime">${echapper(reglesErreur)}</p>` : reglesDef ? reglesDef.length ? '' : '<p class="note">Aucune règle pour le moment.</p>' : '<p>Chargement…</p>'}</div>`
    + (reglesDef || []).map((r, i) => `<div class="carte"><h3>${echapper(r.nom)}</h3>${badge(vives[r.id] || r)}${resumer(r)}
      <button data-r="modifier" data-i="${i}">Modifier</button> <button data-r="basculer" data-i="${i}">${r.active ? 'Désactiver' : 'Activer'}</button> <button class="texte-rouge" data-r="supprimer" data-i="${i}">Supprimer</button></div>`).join('');
}
async function envoyerRegles(liste) {
  const r = await avecAdmin('/api/regles', { regles: liste });
  if (r) { $('retour').textContent = 'Règles enregistrées'; $('retour').className = 'statut ok'; await chargerRegles(true); }
  return r;
}
$('cartes').addEventListener('click', async ev => {
  const b = ev.target.closest('[data-r]');
  if (!b) return;
  const i = Number(b.dataset.i), quoi = b.dataset.r;
  try {
    if (quoi === 'ajouter') return ouvrirRegle(null);
    if (quoi === 'modifier') return ouvrirRegle(i);
    if (quoi === 'basculer') return await envoyerRegles(reglesDef.map((r, k) => k === i ? { ...r, active: !r.active } : r));
    if (quoi === 'supprimer' && confirm(`Supprimer la règle « ${reglesDef[i].nom} » ?`)) return await envoyerRegles(reglesDef.filter((_, k) => k !== i));
    if (quoi === 'restaurer' && confirm('Remplacer les règles actuelles par la version précédente ?')
      && await avecAdmin('/api/regles/restaurer', {})) await chargerRegles(true);
  } catch (err) { $('retour').textContent = err?.message || 'Échec de communication'; $('retour').className = 'statut ko'; }
});

// ---------- Éditeur ----------
const choix = (nom, options, valeur, titre) => `<select data-c-nom="${nom}" aria-label="${titre}">${options.map(([v, t]) => `<option value="${v}" ${String(v) === String(valeur) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const nombre = (nom, valeur, mini, maxi, titre) => `<input data-c-nom="${nom}" type="number" min="${mini}" max="${maxi}" step="1" required value="${valeur}" aria-label="${titre}">`;
function dessinerCondition(l, c) {
  const s = SOURCES[c.source], premier = !l.previousElementSibling;
  l.innerHTML = (premier ? '' : choix('lien', [['ET', 'ET'], ['OU', 'OU']], c.lien || 'ET', 'Lien'))
    + choix('source', Object.entries(SOURCES).map(([k, v]) => [k, v.nom]), c.source, 'Mesure')
    + (s.entites ? choix('entite', s.entites.map((n, i) => [i + 1, n]), c.entite || 1, 'Élément') : '')
    + (s.maxi ? choix('op', ['>', '>=', '<', '<=', '='].map(o => [o, echapper(o)]), c.op || '>', 'Comparaison') + nombre('valeur', c.valeur ?? 80, 0, s.maxi, 'Valeur')
      : choix('valeur', [[1, 'Oui'], [0, 'Non']], c.valeur ?? 1, 'Oui ou non'))
    + '<button type="button" data-x aria-label="Retirer">✕</button>';
}
function dessinerAction(l, a) {
  l.innerHTML = choix('type', [['eclairage', 'Éclairage'], ['buzzer', 'Buzzer'], ['alerte', 'Alerte']], a.type, 'Action')
    + (a.type === 'eclairage' ? choix('groupe', GROUPES.map((g, i) => [i, g]), a.groupe ?? 0, 'Groupe')
      + `<label>Intensité %${nombre('valeur', a.valeur ?? 100, 0, 100, 'Intensité')}</label><label>Durée s (0 = tant que vrai)${nombre('duree', a.duree ?? 0, 0, 3600, 'Durée')}</label>`
      : a.type === 'buzzer' ? choix('motif', Object.entries(MOTIFS), a.motif || 'bip', 'Motif') + `<label>Durée s${nombre('duree', a.duree || 10, 1, 60, 'Durée')}</label>`
        : `<input data-c-nom="texte" maxlength="60" required placeholder="Message affiché" aria-label="Message" value="${echapper(a.texte || '')}">`)
    + '<button type="button" data-x aria-label="Retirer">✕</button>';
}
const lireLigne = l => Object.fromEntries([...l.querySelectorAll('[data-c-nom]')].map(x => [x.dataset.cNom, ['entite', 'valeur', 'groupe', 'duree'].includes(x.dataset.cNom) ? Number(x.value) : x.value]));
const EDITEURS = [['rListeC', 'rPlusC', dessinerCondition, { source: 'bac_niveau' }, 'source'], ['rListeA', 'rPlusA', dessinerAction, { type: 'alerte' }, 'type']];
function ajouterLigne(liste, dessiner, v) {
  const l = document.createElement('div'); l.className = 'ligne-regle';
  $(liste).append(l); dessiner(l, v); majBoutons();
}
function majBoutons() { for (const [l, p] of EDITEURS) $(p).disabled = $(l).children.length >= 4; }
for (const [liste, plus, dessiner, defaut, pivot] of EDITEURS) {
  $(plus).onclick = () => ajouterLigne(liste, dessiner, defaut);
  $(liste).addEventListener('change', ev => {
    if (ev.target.dataset.cNom !== pivot) return;
    const l = ev.target.closest('.ligne-regle'), v = lireLigne(l);
    dessiner(l, { [pivot]: v[pivot], lien: v.lien });
  });
  $(liste).addEventListener('click', ev => {
    if (!ev.target.closest('[data-x]')) return;
    ev.target.closest('.ligne-regle').remove();
    const p = $(liste).firstElementChild;
    if (p) dessiner(p, lireLigne(p));      // la première condition n'a pas de lien
    majBoutons();
  });
}
$('rJours').innerHTML = JOURS.map((j, i) => `<label><input type="checkbox" value="${i}"> ${j}</label>`).join('');
function majType() {
  const h = $('rType').value === 'horaire';
  $('rConditions').hidden = h; $('rHoraire').hidden = !h; $('rJours').hidden = $('rHorloge').value !== 'reelle';
  $('rListeC').querySelectorAll('input,select').forEach(x => { x.disabled = h; });   // champs masqués : pas de validation
}
$('rType').onchange = $('rHorloge').onchange = majType;
$('rAnnuler').onclick = () => $('dlgRegle').close();
function ouvrirRegle(i) {
  regleEditee = i;
  const r = i === null ? { nom: '', active: true, type: 'conditions', conditions: [{ source: 'bac_niveau' }], actions: [{ type: 'alerte' }] } : reglesDef[i];
  $('rTitre').textContent = i === null ? 'Nouvelle règle' : 'Modifier la règle'; $('rErreur').textContent = '';
  $('rNom').value = r.nom; $('rType').value = r.type; $('rActive').checked = r.active;
  $('rHorloge').value = r.horloge || 'simulee'; $('rDebut').value = heure(r.debut ?? 1320); $('rFin').value = heure(r.fin ?? 360);
  $('rJours').querySelectorAll('input').forEach((x, k) => { x.checked = (r.jours ?? 127) >> k & 1; });
  $('rListeC').innerHTML = $('rListeA').innerHTML = '';
  (r.conditions || [{ source: 'bac_niveau' }]).forEach(c => ajouterLigne('rListeC', dessinerCondition, c));
  r.actions.forEach(a => ajouterLigne('rListeA', dessinerAction, a));
  majType(); $('dlgRegle').showModal();
}
$('rForm').onsubmit = async ev => {
  ev.preventDefault();
  const erreur = t => { $('rErreur').textContent = t; };
  const lignes = l => [...$(l).children].map(lireLigne);
  const r = { id: regleEditee === null ? 'r' + Date.now().toString(36) : reglesDef[regleEditee].id, nom: $('rNom').value.trim(), active: $('rActive').checked, type: $('rType').value };
  if (r.type === 'horaire') {
    if (!$('rDebut').value || !$('rFin').value) return erreur('Indiquez les deux heures.');
    r.horloge = $('rHorloge').value; r.debut = minutes($('rDebut').value); r.fin = minutes($('rFin').value);
    r.jours = [...$('rJours').querySelectorAll('input:checked')].reduce((s, x) => s | 1 << x.value, 0);
  } else {
    r.conditions = lignes('rListeC').map(c => ({ op: '=', ...c }));
    if (!r.conditions.length) return erreur('Ajoutez au moins une condition.');
  }
  r.actions = lignes('rListeA');
  if (!r.nom) return erreur('Donnez un nom à la règle.');
  if (!r.actions.length) return erreur('Ajoutez au moins une action.');
  erreur('');
  try {
    if (await envoyerRegles(regleEditee === null ? [...reglesDef, r] : reglesDef.map((x, k) => k === regleEditee ? r : x))) $('dlgRegle').close();
  } catch (err) { erreur(err?.message || 'Échec de communication'); }
};
