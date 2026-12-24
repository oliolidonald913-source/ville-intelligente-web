// Collez ici le contenu de votre fichier reglages.js
// Paramètres locaux : identifiants, Wi-Fi de la carte, Wi-Fi de la maison.
const pause = ms => new Promise(r => setTimeout(r, ms));
const octets = v => new TextEncoder().encode(v).length;

// Formulaire générique dans une fenêtre. « envoyer » lève une erreur pour rester ouvert.
function formulaire(titre, note, champs, envoyer) {
  return new Promise(fin => {
    $('fTitre').textContent = titre; $('fNote').textContent = note; $('fErreur').textContent = '';
    $('fChamps').innerHTML = '';
    for (const c of champs) {
      const l = document.createElement('label'), i = document.createElement('input');
      l.textContent = c.libelle; i.name = c.nom; i.type = c.type || 'password'; i.required = true; i.value = c.valeur || '';
      i.autocomplete = c.auto || 'off';
      l.append(i); $('fChamps').append(l);
    }
    let resultat = null;
    $('fForm').onsubmit = async ev => {
      ev.preventDefault();
      if ($('fValider').disabled) return;
      $('fValider').disabled = true; $('fErreur').textContent = '';
      try {
        const v = Object.fromEntries(new FormData($('fForm')));
        resultat = await envoyer(v) || v;
        $('dlgForm').close();
      } catch (err) { $('fErreur').textContent = err?.message || 'Échec de communication'; }
      finally { $('fValider').disabled = false; }
    };
    $('fAnnuler').onclick = () => $('dlgForm').close();
    $('dlgForm').onclose = () => { $('fChamps').innerHTML = ''; fin(resultat); };
    $('dlgForm').showModal();
  });
}

// Mot de passe administrateur gardé 5 minutes en mémoire (jamais enregistré)
let adminMemo = null;
function oublierAdmin() { adminMemo = null; }
async function avecAdmin(url, corps) {
  const envoyer = async admin => {
    const r = await local.appel(url, { ...corps, admin });
    if (!r.ok) { if (/administrateur/.test(r.message)) oublierAdmin(); throw new Error(r.message || 'Demande refusée'); }
    adminMemo = { admin, fin: Date.now() + 300000 };
    return r;
  };
  if (adminMemo && Date.now() < adminMemo.fin) return envoyer(adminMemo.admin);
  return formulaire('Mot de passe administrateur', 'Demandé pour modifier les règles.',
    [{ nom: 'admin', libelle: 'Mot de passe administrateur' }], v => envoyer(v.admin));
}

const nouveauMdp = (mini, maxi) => v => {
  if (octets(v.nouveau) < mini || octets(v.nouveau) > maxi) throw new Error(`Mot de passe : ${mini} à ${maxi} caractères`);
  if (v.nouveau !== v.confirmation) throw new Error('Les deux saisies du nouveau mot de passe sont différentes');
};
const DEUX_SAISIES = [{ nom: 'nouveau', libelle: 'Nouveau mot de passe', auto: 'new-password' }, { nom: 'confirmation', libelle: 'Répéter le nouveau mot de passe', auto: 'new-password' }];
const CHANGEMENTS = {
  utilisateur: () => ({ mode: 'utilisateur', titre: 'Nom d’utilisateur', note: '3 à 32 caractères. Il faudra se reconnecter.',
    champs: [{ nom: 'actuel', libelle: 'Mot de passe de connexion' }, { nom: 'nouveau', libelle: 'Nouveau nom d’utilisateur', type: 'text' }] }),
  connexion: () => ({ mode: 'connexion', titre: 'Mot de passe de connexion', note: '6 à 64 caractères. Il faudra se reconnecter.',
    champs: [{ nom: 'actuel', libelle: 'Mot de passe actuel' }, ...DEUX_SAISIES], verifier: nouveauMdp(6, 64) }),
  admin: () => ({ mode: 'admin', titre: 'Mot de passe administrateur', note: '6 à 64 caractères. Il faudra se reconnecter.',
    champs: [{ nom: 'actuel', libelle: 'Mot de passe administrateur actuel' }, ...DEUX_SAISIES], verifier: nouveauMdp(6, 64) }),
  apNom: () => ({ mode: 'ap', titre: 'Nom du Wi-Fi de la carte', note: 'La carte va redémarrer : reconnectez votre téléphone au nouveau nom. Le mot de passe ne change pas.',
    champs: [{ nom: 'actuel', libelle: 'Mot de passe administrateur' }, { nom: 'ssid', libelle: 'Nouveau nom', type: 'text', valeur: etat?.wifi?.ap }] }),
  apPass: () => ({ mode: 'ap', titre: 'Mot de passe du Wi-Fi de la carte', note: 'La carte va redémarrer : reconnectez votre téléphone avec le nouveau mot de passe (8 à 63 caractères, sans accent).',
    champs: [{ nom: 'actuel', libelle: 'Mot de passe administrateur' }, ...DEUX_SAISIES], verifier: nouveauMdp(8, 63), fixe: { ssid: etat?.wifi?.ap } }),
};
$('parametres').addEventListener('click', async ev => {
  const b = ev.target.closest('[data-id]');
  if (b && !etat?.wifi) return;   // état de la carte pas encore reçu
  if (!b) return;
  const c = CHANGEMENTS[b.dataset.id]();
  const r = await formulaire(c.titre, c.note, c.champs, async v => {
    c.verifier?.(v);
    const rep = await local.appel('/api/identifiants', { ...c.fixe, ...v, mode: c.mode });
    if (!rep.ok) throw new Error(rep.message || 'Demande refusée');
    return rep;
  });
  if (!r) return;
  deconnecter(c.mode === 'ap' ? r.message : 'Modification enregistrée : reconnectez-vous.');
});

const ETATS_WIFI = { desactive: 'Non configuré (mode local)', recherche: 'Connexion en cours…', introuvable: 'Introuvable', connecte: 'Connecté' };
function afficherReglages(e) {
  if (!e.wifi) return;
  const usine = v => v ? 'valeur d’usine, à changer' : '••••••••';
  $('iUser').textContent = e.compte.utilisateur;
  $('iWeb').textContent = usine(e.compte.usineConnexion); $('iAdmin').textContent = usine(e.compte.usineAdmin);
  $('iAp').textContent = e.wifi.ap; $('iApPass').textContent = usine(e.compte.usineAp); $('iApIp').textContent = 'http://' + e.wifi.apIp;
  $('iWifi').textContent = e.wifi.ssid || 'Aucun';
  $('iWifiEtat').textContent = (ETATS_WIFI[e.wifi.etat] || '--') + (e.wifi.etat === 'connecte' ? ` (${e.reseau.ip})` : '');
  $('oublier').disabled = !e.wifi.ssid;
}

const statutWifi = t => { $('wifiStatus').textContent = t; };
$('chercher').onclick = async () => {
  $('chercher').disabled = true; statutWifi('Recherche des réseaux…');
  try {
    for (let i = 0; i < 20; i++) {
      const r = await local.appel('/api/wifi/reseaux');
      if (!r.ok) throw new Error(r.message);
      if (r.etat === 'scan') { await pause(800); continue; }
      $('reseaux').replaceChildren(new Option('Choisir un réseau', ''), ...r.reseaux.map(n => new Option(`${n.ssid} (${n.rssi} dBm${n.securise ? ', sécurisé' : ''})`, n.ssid)));
      $('reseaux').hidden = false;
      return statutWifi(r.reseaux.length ? '' : 'Aucun réseau détecté : saisissez son nom.');
    }
    throw new Error('Recherche trop longue : saisissez le nom du réseau.');
  } catch (err) { statutWifi(err?.message || 'Recherche impossible'); }
  finally { $('chercher').disabled = false; }
};
$('reseaux').onchange = ev => { if (ev.target.value) $('ssid').value = ev.target.value; };
$('save').onclick = async () => {
  const ssid = $('ssid').value.trim();
  if (!ssid) return statutWifi('Saisissez le nom du réseau.');
  $('save').disabled = true; statutWifi('Envoi…');
  try {
    const r = await local.appel('/api/wifi', { ssid, pass: $('pass').value });
    if (!r.ok) throw new Error(r.message || 'Configuration refusée');
    statutWifi(r.message);
    let muet = 0;
    for (let i = 0; i < 32; i++) {
      await pause(800);
      let s;
      try { s = await local.appel('/api/wifi/statut'); muet = 0; } catch { if (++muet > 3) break; continue; }
      if (s.test === 'reussi') { $('pass').value = ''; return statutWifi('Connexion réussie, réseau enregistré.'); }
      if (s.test === 'echec') return statutWifi('Connexion impossible : ancien réseau conservé. Vérifiez le mot de passe.');
    }
    statutWifi('La carte ne répond plus sur ce réseau : si le test a réussi, rejoignez le nouveau Wi-Fi, sinon celui de la carte.');
  } catch (err) { statutWifi(err?.message || 'Échec de la configuration Wi-Fi'); }
  finally { $('save').disabled = false; }
};
$('oublier').onclick = async () => {
  if (!confirm('Oublier le Wi-Fi de la maison ? L’accès distant s’arrêtera ; la carte restera accessible par son propre Wi-Fi.')) return;
  try { statutWifi((await local.appel('/api/wifi', { ssid: '' })).message); } catch { statutWifi('Échec de communication'); }
};
