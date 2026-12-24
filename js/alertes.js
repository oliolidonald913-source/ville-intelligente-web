// Collez ici le contenu de votre fichier alertes.js
// Bandeaux et alertes : chaque nouvelle alerte prévient une seule fois (son, vibration, notification).
const prefAlerte = nom => localStorage.getItem('alerte_' + nom) !== 'non';
let alertesVues = null, dernierUptime = 0, audio = null, enregistrementSW = null;
const NOTIF_POSSIBLE = isSecureContext && 'Notification' in window;

// Les navigateurs n'autorisent le son qu'après un premier geste
addEventListener('pointerdown', () => {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!audio && C) audio = new C();
  if (audio?.state === 'suspended') audio.resume();
});
function sonner() {
  if (!audio || audio.state !== 'running') return;
  [800, 600, 800].forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.22;
    o.frequency.value = f; g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.01, t + 0.18);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.2);
  });
}
function toast(texte, niveau = 'attention') {
  const d = document.createElement('div');
  d.className = 'toast ' + niveau; d.textContent = texte;
  $('toasts').append(d);
  setTimeout(() => d.remove(), 6000);
}
async function prevenir(texte, niveau) {
  toast(texte, niveau);
  if (prefAlerte('son')) sonner();
  if (prefAlerte('vib') && navigator.vibrate) navigator.vibrate([200, 100, 200]);
  if (!NOTIF_POSSIBLE || localStorage.getItem('alerte_notif') !== 'oui' || Notification.permission !== 'granted') return;
  try {
    // Android refuse « new Notification » : il faut passer par le service worker
    if (enregistrementSW) await enregistrementSW.showNotification('Ville intelligente', { body: texte, tag: texte });
    else new Notification('Ville intelligente', { body: texte });
  } catch (err) { console.warn('Notification impossible', err); }
}
function traiterAlertes(e) {
  const liste = e.alertes || [];
  if (alertesVues && e.uptimeMs < dernierUptime) alertesVues = new Map();   // la carte a redémarré
  dernierUptime = e.uptimeMs;
  // À l'ouverture, les alertes déjà en cours sont affichées dans les bandeaux, sans sonner
  const nouvelles = alertesVues ? liste.filter(a => alertesVues.get(a.cle) !== a.n) : [];
  alertesVues = new Map(liste.map(a => [a.cle, a.n]));
  nouvelles.forEach(a => prevenir(a.texte, a.niveau));
}
function afficherBandeaux(e) {
  const b = [], w = e.wifi, c = e.compte;
  (e.alertes || []).forEach(a => b.push(`<div class="bandeau ${a.niveau === 'danger' ? 'danger' : 'attention'}"><span>${echapper(a.texte)}</span>${
    a.cle === 'alarme' ? bouton('Arrêter', { type: 'alarme', actif: false }) : ''}</div>`));
  if (w?.etat === 'recherche') b.push(`<div class="bandeau">Recherche du Wi-Fi « ${echapper(w.ssid)} »… (${Math.min(w.secondes, w.delai)} s / ${w.delai} s)</div>`);
  if (w?.etat === 'introuvable') b.push(`<div class="bandeau attention"><span>Wi-Fi « ${echapper(w.ssid)} » introuvable.</span><a href="#parametres">Configurer un autre Wi-Fi</a></div>`);
  if (['', '#accueil', '#parametres'].includes(location.hash) && c && (c.usineConnexion || c.usineAdmin || c.usineAp)) b.push(`<div class="bandeau"><span>Valeurs d’usine à changer : ${
    [c.usineConnexion && 'mot de passe de connexion', c.usineAdmin && 'mot de passe administrateur', c.usineAp && 'Wi-Fi de la carte'].filter(Boolean).join(', ')}.</span>${location.hash === '#parametres' ? '' : '<a href="#parametres">Paramètres</a>'}</div>`);
  const h = b.join('');
  if ($('bandeaux').dataset.h !== h) $('bandeaux').innerHTML = $('bandeaux').dataset.h = h;
}

for (const [id, nom] of [['aSon', 'son'], ['aVib', 'vib']]) {
  $(id).checked = prefAlerte(nom);
  $(id).onchange = ev => localStorage.setItem('alerte_' + nom, ev.target.checked ? 'oui' : 'non');
}
if (NOTIF_POSSIBLE) {
  $('aNotif').checked = localStorage.getItem('alerte_notif') === 'oui' && Notification.permission === 'granted';
  navigator.serviceWorker?.register('sw.js').then(r => { enregistrementSW = r; }).catch(() => {});
  $('aNotif').onchange = async ev => {
    const ok = ev.target.checked && await Notification.requestPermission() === 'granted';
    if (ev.target.checked && !ok) $('notifNote').textContent = 'Notifications refusées par le navigateur.';
    ev.target.checked = ok;
    localStorage.setItem('alerte_notif', ok ? 'oui' : 'non');
  };
} else {
  $('aNotif').disabled = true;
  $('notifNote').textContent = 'Notifications bloquées en local. Gardez la page ouverte.';
}
$('aTest').onclick = () => prevenir('Test : les alertes fonctionnent', 'attention');
