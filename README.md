# Concoursier

Appli de suivi des jeux concours (un seul fichier `index.html`), publiée sur GitHub Pages.

## Comment ça marche

- `index.html` : l'appli. À l'ouverture, elle charge `concours.json` et y ajoute les nouveaux concours.
- `.github/workflows/concours.yml` : la GitHub Action. Elle tourne 3 fois par jour (et à la demande) : elle exécute `update.mjs`, enregistre `concours.json` puis republie le site.
- `update.mjs` + `scraper.mjs` : lisent les sources, ouvrent chaque fiche pour trouver la date de fin, le type de jeu (quotidien, instant gagnant, tirage) et l'obligation d'achat, puis gardent les concours non terminés.
- `sources.json` : tes sources en plus (flux RSS ou pages web). Format : `[{"name":"Mon site","url":"https://…/feed","type":"rss"}]`. Pour une page web : `"type":"html","match":"/concours/"`. Le motif sert à repérer les liens vers les concours.
- `netlify/` + `netlify.toml` : facultatif, pour déployer la même appli sur Netlify avec une récupération en direct.

## Mise en ligne

1. Crée un dépôt public `concoursier` sur GitHub.
2. Téléverse tout le contenu du dossier (Add file → Upload files). Si le dossier `.github` n'apparaît pas : Add file → Create new file, nomme-le `.github/workflows/concours.yml` et colles-y le contenu du fichier.
3. Settings → Pages → Source : **GitHub Actions**.
4. Actions → « Concours — mise à jour et publication » → **Run workflow**.
5. L'appli est en ligne sur `https://<ton-compte>.github.io/concoursier/`.

Le journal de l'Action indique combien de concours ont été lus et quelles sources ont échoué.
