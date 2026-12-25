# Séances foot

App web installable (iPhone, Android, ordinateur) pour préparer et mener des entraînements de football 8-12 ans.

- Tester en local : `node tools/serve.mjs`, puis ouvrir http://localhost:4173
- Exercices : modifier `../../Entrainements/exercices-8-12-ans.md`, puis lancer `node tools/build.mjs`
- Thèmes de séance : `tools/themes.mjs`, puis même commande
- Schémas d'origine : `tools/diagrams.mjs`, puis même commande
- Après toute modification d'un fichier de l'app, lancer `node tools/build.mjs` : la version du cache change et les téléphones proposent la mise à jour.
