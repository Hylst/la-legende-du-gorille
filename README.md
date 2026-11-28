# La Légende du Gorille

Grimpez, esquivez les barils et défiez le gorille dans un platformer rétro en dix niveaux. Au clavier ou au doigt, sans compte.

Jeu HTML5 autonome, jouable dans le navigateur, sans compte et sans serveur de jeu.

## Commandes

Flèches ou ZQSD pour se déplacer, Espace pour sauter ; commandes tactiles à l'écran.

## Technique

React 19, TypeScript, Vite et Tailwind CSS 4. Le build est mono-fichier grâce à `vite-plugin-singlefile`. Les sons sont synthétisés en Web Audio. Aucune ressource externe n'est chargée au runtime.

## Build

```bash
npm ci
npm run build
```

Le build est produit dans `dist/` et se publie sur https://games.hylst.fr/la-legende-du-gorille/.

## Licence

AGPL-3.0-or-later. Voir `LICENSE`.

## Crédits

Geoffroy Streit (Hylst), avec l'aide d'une IA.
