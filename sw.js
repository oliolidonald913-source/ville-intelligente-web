:root{--fond:#1b1b1b;--carte:#333;--bord:#454545;--texte:#fff;--gris:#999;--bleu:#007bff}
:root.clair{--fond:#f2f4f7;--carte:#fff;--bord:#dde1e6;--texte:#17202a;--gris:#666}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;font-family:"Segoe UI",system-ui,sans-serif;background:var(--fond);color:var(--texte)}
input,button{font:inherit;color:inherit;background:var(--fond);border:1px solid var(--bord);border-radius:12px;padding:14px 18px}
input:disabled,button:disabled{opacity:.55;cursor:not-allowed}
button{cursor:pointer;font-weight:600}.bleu{background:var(--bleu);border-color:var(--bleu);color:#fff}
#login{min-height:100vh;display:grid;place-items:center;padding:16px}
.boite{width:100%;max-width:500px;background:var(--carte);border-radius:24px;padding:40px;text-align:center}
.boite input,.boite button,#parametres input:not([role]),#save{width:100%;margin-bottom:24px}
.logo{color:var(--bleu);font-size:56px;font-weight:900;letter-spacing:-4px}.petit{font-size:28px;margin-right:12px}
.logo.petit{letter-spacing:-1px}
header{position:sticky;top:0;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:20px max(16px,calc(50% - 720px));background:var(--carte)}
main{max-width:1472px;margin:auto;padding:16px 16px 120px}
.grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:30px}
.carte{background:var(--carte);border:1px solid var(--bord);border-radius:24px;padding:30px}
.urgence-active{border-color:#ff453a;box-shadow:0 0 0 2px #ff453a33}
.urgence-etat{margin:18px 0;font-weight:700;color:var(--gris)}
.urgence-etat.active{color:#ff453a}
.carte.urgence-active button{width:100%}
.carte h3{margin-top:0}.valeur{font-size:30px;font-weight:700;margin:18px 0}.note,#fraicheur{color:var(--gris)}
.statut::before{content:"●";margin-right:8px;color:var(--gris)}.ok::before{color:#32d74b}.ko::before{color:#ff453a}
.perime{color:#ff453a!important;font-weight:700}
.ligne{display:flex;justify-content:space-between;align-items:center;padding:16px 0;border-bottom:1px solid var(--bord)}
[role=switch]{appearance:none;width:64px;height:36px;border-radius:18px;padding:0;position:relative;cursor:pointer}
[role=switch]::after{content:"";position:absolute;width:28px;height:28px;border-radius:50%;background:#fff;top:3px;left:3px;box-shadow:0 0 3px #0006;transition:.2s}
[role=switch]:checked{background:var(--bleu)}[role=switch]:checked::after{left:31px}[role=switch]:disabled{opacity:.5;cursor:default}
nav{position:fixed;bottom:0;left:0;right:0;display:flex;justify-content:space-around;overflow-x:auto;background:var(--carte);border-top:1px solid var(--bord);padding:12px}
nav a{color:var(--gris);text-decoration:none;text-align:center;font-size:14px;padding:0 8px}nav a.actif{color:var(--bleu)}
.carte button{padding:8px 12px;margin:2px}progress{width:100%}
.barres{display:flex;gap:3px;align-items:flex-end;height:120px}.barres i{flex:1;background:var(--bleu);min-height:2px}
.icone{float:right;width:48px;height:48px;padding:12px;border-radius:12px;background:var(--fond);fill:none;stroke:var(--bleu);stroke-width:2}
.centre{text-align:center}
dialog{background:var(--carte);color:var(--texte);border:0;border-radius:24px;padding:40px 60px;text-align:center}
dialog::backdrop{background:#000a;backdrop-filter:blur(6px)}

/* Bandeaux, alertes, réglages et règles */
select{font:inherit;color:inherit;background:var(--fond);border:1px solid var(--bord);border-radius:12px;padding:12px;max-width:100%}
.bandeau{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;background:var(--carte);border:1px solid var(--bord);border-left:5px solid var(--bleu);border-radius:12px;padding:12px 16px;margin-bottom:10px}
.bandeau.attention{border-left-color:#ff9f0a}.bandeau.danger{border-left-color:#ff453a;font-weight:700}
.bandeau a{color:var(--bleu);font-weight:600}.bandeau button{padding:8px 14px}
#toasts{position:fixed;top:16px;right:16px;left:16px;display:grid;gap:8px;justify-items:end;pointer-events:none;z-index:9}
.toast{background:var(--carte);border:1px solid var(--bord);border-left:5px solid #ff9f0a;border-radius:12px;padding:14px 18px;box-shadow:0 6px 24px #0006;font-weight:600;max-width:420px}
.toast.danger{border-left-color:#ff453a}
#parametres .carte>input:not([role]),#parametres select{width:100%;margin:12px 0 0}#parametres #save{width:auto;margin:12px 0 0}
#parametres .ligne span{min-width:0;overflow-wrap:anywhere}#parametres .ligne input{flex:none}
.formulaire{padding:28px;text-align:left;width:min(94vw,440px);max-height:92vh;overflow:auto}.formulaire.large{width:min(94vw,680px)}
.formulaire h3{margin-top:0}.formulaire label:not(.ligne){display:block;margin:12px 0;color:var(--gris)}
.formulaire label>input:not([type=checkbox]),.formulaire label>select{width:100%;margin-top:6px;color:var(--texte)}
.ligne-regle{display:flex;flex-wrap:wrap;align-items:end;gap:8px;border:1px solid var(--bord);border-radius:12px;padding:12px;margin-bottom:8px}
.ligne-regle select,.ligne-regle>input{flex:1 1 130px;min-width:0}.ligne-regle label{flex:1 1 130px;margin:0!important;font-size:14px}
.cote{display:flex;gap:12px}.cote label{flex:1}.jours{display:flex;flex-wrap:wrap;gap:12px}
.ligne-regle>input[data-c-nom=texte]{flex-basis:100%}.cote label,.cote input{min-width:0}

/* Navigation et en-tête */
nav .icone{float:none;display:block;margin:0 auto 4px;width:26px;height:26px;padding:0;background:none;stroke:currentColor}
.actions{display:flex;gap:8px}.actions button{display:grid;place-items:center;width:48px;height:48px;padding:0;border:1px solid var(--bord);border-radius:12px;background:var(--fond)}
.actions .icone,.avatar .icone{float:none;padding:0;width:24px;height:24px;background:none;stroke:var(--texte)}
.avatar .icone{width:56px;height:56px}
@media(max-width:520px){nav{padding:10px 4px;justify-content:space-between}nav a{font-size:min(11px,2.9vw);letter-spacing:-.2px;padding:0}}
/* Boutons sensibles */
button.rouge{background:#d70015;border-color:#d70015;color:#fff}button.texte-rouge{color:#ff453a}
/* Feux, LED et lampadaires : état réel des sorties */
.dessin-feu{float:right;clear:right;width:52px;margin:-8px 0 0 12px}.dessin-feu rect{fill:#15171a;stroke:var(--bord);stroke-width:2}
.dessin-feu circle{fill:#33373c}.dessin-feu .rouge.allume{fill:#ff3b30;filter:drop-shadow(0 0 7px #ff3b30)}
.dessin-feu .jaune.allume{fill:#ffcc00;filter:drop-shadow(0 0 7px #ffcc00)}.dessin-feu .vert.allume{fill:#32d74b;filter:drop-shadow(0 0 7px #32d74b)}
.led{display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:8px;vertical-align:-2px;background:var(--bord)}.led.allume{background:#2f8bff;box-shadow:0 0 10px 2px #2f8bff}
.lampes{display:flex;justify-content:center;gap:28px;margin:0 0 12px}.lampes svg{width:84px}
.lampes .mat{fill:none;stroke:var(--gris);stroke-width:3;stroke-linecap:round}.lampes .ampoule{fill:var(--bord);stroke:var(--gris);stroke-width:1.5}
.lampes .ampoule.allume{fill:#ffc400;stroke:#ffb300}.lampes .halo{fill:#ffc933}.lampes text{fill:var(--gris);font-size:11px;font-weight:700;text-anchor:middle}
#cartes.fige{opacity:.45;filter:grayscale(1)}
.centre [role=switch]{vertical-align:middle}
progress{appearance:none;height:10px;border:0;border-radius:5px;overflow:hidden;background:var(--bord)}progress::-webkit-progress-bar{background:var(--bord)}
progress::-webkit-progress-value{background:var(--bleu)}progress::-moz-progress-bar{background:var(--bleu)}
progress.plein::-webkit-progress-value{background:#ff453a}progress.plein::-moz-progress-bar{background:#ff453a}
/* Éditeur de règles : croix toujours en haut à droite, mesure sur toute la largeur */
.ligne-regle{position:relative;padding-right:64px}.ligne-regle [data-x]{position:absolute;top:12px;right:12px;width:40px;height:40px;padding:0}
.ligne-regle [data-c-nom=source],.ligne-regle [data-c-nom=type],.ligne-regle [data-c-nom=groupe]{flex-basis:100%}.ligne-regle [data-c-nom=lien]{flex:0 0 90px;margin-right:50%}
.barres,.carte>.ligne{clear:both}
.ligne-regle [data-c-nom=entite],.ligne-regle [data-c-nom=op],.ligne-regle [data-c-nom=valeur]{flex-basis:60px;padding-left:10px;padding-right:6px}

/* Mise en page : sections, 4 colonnes sur ordinateur, 2 sur tablette, 1 sur téléphone */
.g4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px}.double{grid-column:span 2}.pleine{grid-column:1/-1}
.g4.regles .carte:not(.pleine){grid-column:span 2}
section+section{margin-top:36px}section>h2{margin:0 0 16px;font-size:20px}
@media(max-width:1100px){.g4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.g4{grid-template-columns:minmax(0,1fr);gap:14px}.g4 .carte{grid-column:1/-1!important}section>h2{margin-bottom:12px}}
.carte{padding:24px;border-radius:20px}.grille{gap:20px}
#cartes .carte{display:flex;flex-direction:column}#cartes .detail{flex:1;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between}
#cartes .double .detail,#cartes .rangee .detail{justify-content:flex-start;display:block}
.tete{display:flex;justify-content:space-between;align-items:center;gap:12px}.tete h2,.carte .tete h3{margin:0;font-size:18px}.tete .icone{float:none;flex:none;width:42px;height:42px;padding:10px}
.tete.page{margin:8px 0 20px}.tete.page h2{font-size:24px}.tete.page p{margin:0;font-size:14px}
.carte>.statut{margin-top:4px}.valeur{margin:12px 0}.valeur small{margin-left:10px;font-size:14px;font-weight:600;color:var(--gris)}.carte .note{margin:8px 0 12px}
#cartes .detail>dl,#cartes .detail>progress,#cartes .detail>.pied,#cartes .detail>.lampes,#cartes .feu-et-mesures{width:100%}
dl{margin:0}dl>div{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:36px;border-bottom:1px solid var(--bord)}dl>div:last-child{border:0}dt{color:var(--gris)}dd{margin:0;font-weight:600;text-align:right}
dd button{padding:3px 10px!important}#cartes progress{margin-bottom:8px}
.pied{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px}.inter{display:flex;align-items:center;gap:10px}.pied button.rouge{flex:1}
.feu-et-mesures{display:flex;gap:18px;align-items:center}.feu-et-mesures dl{flex:1}.dessin-feu{float:none;margin:0;width:46px;flex:none}.lampes{margin:0}
.barres{height:110px}.barres i{border-radius:3px 3px 0 0}.barres.vide{display:grid;place-items:center;color:var(--gris);width:100%;height:150px}
#cartes .barres,.reperes,.maxi{width:100%}.maxi{color:var(--gris);font-size:13px;text-align:right;margin-bottom:6px}.reperes{display:flex;justify-content:space-between;color:var(--gris);font-size:13px;border-top:1px solid var(--bord);padding-top:6px}
/* Journal permanent */
.filtres{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0}.filtres button{margin:0;padding:7px 14px;border-radius:20px;font-size:14px}.filtres [aria-pressed=true]{background:var(--bleu);border-color:var(--bleu);color:#fff}
.journal table{width:100%;border-collapse:collapse}.journal th{text-align:left;color:var(--gris);font-size:13px;font-weight:600;padding:8px 12px}.journal td{padding:11px 12px;border-top:1px solid var(--bord)}
.journal .jour th{padding-top:20px;color:var(--texte);font-size:15px}.journal .heure{width:90px;color:var(--gris);font-variant-numeric:tabular-nums;white-space:nowrap}
.journal .type{width:190px;white-space:nowrap}.journal .type .icone{float:none;vertical-align:middle;width:32px;height:32px;padding:7px;margin-right:12px;border-radius:9px;stroke:var(--c);background:color-mix(in srgb,var(--c) 16%,transparent)}
.journal .quoi{font-weight:600;overflow-wrap:anywhere}.journal .origine{width:130px;color:var(--gris);text-align:right}
@media(max-width:640px){.journal .type span,.journal .origine,.journal thead{display:none}.journal td{padding:10px 4px}.journal .heure{width:58px}.journal .type{width:44px}.journal .type .icone{margin:0}.journal .jour th{padding-left:4px}}
/* Finitions */
#cartes .regles .carte{display:block}#systeme{clear:both}.maxi{margin-top:10px}.journal .type span{vertical-align:middle}
@media(min-width:1101px){#parametres{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:641px){#cartes .rangee{display:grid;grid-template-columns:auto auto 1fr;align-items:center;column-gap:24px}#cartes .rangee .tete .icone{order:-1}#cartes .rangee .valeur{margin:0;font-size:20px}
#cartes .rangee .detail{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:16px}#cartes .rangee .note{margin:0}}
.barres .absente{min-height:0;background:none}
