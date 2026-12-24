# Ville intelligente ESP32

Interface web du projet Ville intelligente ESP32.

## Structure à respecter

```
.
├── index.html
├── sw.js
├── .nojekyll
├── css/
│   └── style.css
└── js/
    ├── app.js
    ├── alertes.js
    ├── journal.js
    ├── reglages.js
    └── regles.js
```

## Ajouter vos codes

Copiez le contenu de chaque fichier correspondant dans GitHub, en conservant exactement les noms et dossiers ci-dessus. Le fichier d'accueil doit être `index.html` à la racine.

Les fichiers JavaScript et CSS doivent être référencés avec des chemins relatifs (par exemple `./css/style.css` et `./js/app.js`) pour fonctionner sur GitHub Pages.

## Publication

Le workflow GitHub Actions dans `.github/workflows/pages.yml` publie automatiquement le contenu de la branche `main` sur GitHub Pages à chaque mise à jour.
