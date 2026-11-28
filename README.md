# flechettes
App simple pour compter les points à la flechette

Elle fonctionne entièrement dans le navigateur : pas de serveur, pas de base de données, pas de build.
La partie en cours, les noms des joueurs et les 20 dernières parties sont gardés dans le `localStorage`.
Ils restent donc sur l'appareil qui sert à compter.
Sur iPhone, ajoutez l'appli à l'écran d'accueil : Safari peut effacer les données d'un site resté longtemps sans visite.

## Modes de jeu

| Mode | Réglages |
| --- | --- |
| 301 / 501 / 701 | double out, double in |
| Cricket | standard ou cut-throat |
| Tour de l'horloge | avec ou sans sauts sur les doubles et triples |
| Killer | 3, 5 ou 7 vies (2 joueurs minimum) |
| Shanghai | 7, 10 ou 20 manches |
| Count-Up | 5, 8 ou 10 manches |

De 1 à 8 joueurs. Chaque fléchette est saisie une par une, et « Annuler la fléchette » remonte aussi loin que nécessaire.

Les règles du Killer varient d'un bar à l'autre. Ici, il faut 3 marques sur son numéro pour devenir killer
(double = 2, triple = 3). Un killer qui touche son propre numéro ne perd rien.

## En local

```bash
npm start   # http://localhost:5000 (nécessite python3)
npm test    # tests du moteur de jeu et de la sauvegarde
```

## Mise en ligne sur Firebase Hosting

La première fois, reliez le dossier à votre projet Firebase :

```bash
firebase login
firebase use --add
```

Puis, à chaque mise en ligne :

```bash
firebase deploy --only hosting
```

## Structure

- `public/js/engine.js` : règles des jeux, sans DOM. L'état est recalculé à partir de la liste des fléchettes.
- `public/js/storage.js` : lecture et écriture du `localStorage`.
- `public/js/app.js`, `game-view.js` : interface.
