# Typo modulaire

Projet de creative coding : un site pour créer facilement une typographie.

On dessine sept formes de base sur une grille de 32 × 32 — **œil, panse, hampe, jambage inférieur, jambage supérieur, diagonale, empattement** — et chaque lettre de l'alphabet est assemblée à partir de ces formes. Modifier une forme modifie toutes les lettres qui l'utilisent (dessiner un œil change le « e » et le « a », dessiner une panse change b, d, o, p, q…).

## Parcours

1. **Accueil** : les typographies déjà créées + « créer une nouvelle typographie ».
2. **Point de départ** : partir d'une typographie existante (4 bases fournies ou une de ses typos) ou de zéro.
3. **Construction** en 7 étapes, avec des outils de dessin (crayon, gomme, ligne, rectangle, ellipse, remplissage, symétries, annuler…) et l'aperçu en direct des lettres concernées.
4. **Spécimen** généré automatiquement, puis **export** en police `.otf` installable, en affiche `.png` ou en sources `.json`.

## Lancer le projet

```bash
npm install
npm run dev
```

Puis ouvrir http://localhost:3000.

## Organisation du code

- `src/lib/glyphs.ts` : le moteur — étapes, recettes des lettres (assemblage des composants), rendu, typographies de base.
- `src/lib/export.ts` : génération de la police OpenType (via opentype.js), du PNG et du JSON.
- `src/lib/storage.ts` : sauvegarde des typographies dans le navigateur (localStorage).
- `src/components/` : écrans (accueil, éditeur, spécimen), grille de dessin et rendu du texte.

Stack : Next.js 16, React 19, TypeScript.

## Déploiement

Le site est publié sur GitHub Pages : https://kiliannnchv.github.io/creationdetypo/

Le workflow `.github/workflows/deploy.yml` compile le site en export statique (`next build` → dossier `out`) et le publie à chaque push sur `main`. Dans les paramètres du dépôt, *Settings → Pages → Source* doit être réglé sur **GitHub Actions**.
