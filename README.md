# Alpha Digital

Site public d'Alpha Digital : pages en HTML, CSS et JavaScript simples, et un petit serveur Cloudflare Worker pour le formulaire de contact.

## Lancer le site sur ton ordinateur

Il faut Node.js 22.19 ou plus récent (`node --version`).

```bash
npm ci          # installe les outils (environ 300 Mo)
npm run setup   # crée les clés de test et la base locale
npm run dev     # démarre le site
```

Ouvre ensuite l'adresse affichée dans le terminal. `Ctrl + C` arrête le site.

| Commande | Rôle |
|---|---|
| `npm test` | Lance les tests automatiques |
| `npm run requests` | Affiche les dernières demandes reçues en local |
| `npm run dev:phone` | Ouvre le site aux appareils du même Wi-Fi |
| `npm run check-release` | Liste ce qui manque avant la mise en ligne |
| `npm run set-url -- https://exemple.com` | Change l'adresse du site partout |

Pour tester sur ton téléphone : lance `npm run dev:phone`, trouve l'adresse de l'ordinateur avec `hostname -I` (Linux) ou `ipconfig` (Windows, ligne « Adresse IPv4 »), puis ouvre `http://ADRESSE:PORT` sur le téléphone. Le port est affiché dans le terminal. Fais-le seulement sur un Wi-Fi de confiance.

## Les fichiers

### Ce que le visiteur voit : `public/`

| Fichier | Rôle | Comment le modifier |
|---|---|---|
| `index.html` | Page d'accueil | Change les textes entre les balises. Un prix change à deux endroits : la carte et le bloc `application/ld+json` |
| `privacy.html`, `terms.html` | Pages légales, en brouillon | Remplace chaque texte entre `[CROCHETS]`, puis supprime la ligne `DRAFT` |
| `404.html` | Page affichée si l'adresse n'existe pas | Change le texte |
| `css/style.css` | Apparence | Les couleurs et les polices sont au début, dans `:root` |
| `js/menu.js` | Menu sur téléphone | Rarement |
| `js/examples.js` | Boutons Restaurant, Hotel, Consultant | Rarement |
| `js/contact.js` | Envoi du formulaire et messages au visiteur | Les messages sont dans `MESSAGES` |
| `img/`, `fonts/` | Logos, image de partage, polices | Remplace un fichier en gardant son nom |
| `robots.txt`, `sitemap.xml` | Informations pour les moteurs de recherche | Avec `npm run set-url` |
| `_headers` | Règles de sécurité du navigateur | À modifier si tu ajoutes un service externe |

### Le serveur : `src/`

| Fichier | Rôle | Comment le modifier |
|---|---|---|
| `index.js` | Dirige chaque adresse `/api/...` | Ajoute ici une nouvelle route |
| `contact.js` | Traite une demande, étape par étape | Suis l'ordre des étapes |
| `validation.js` | Règles des champs | Change les longueurs ou la liste `NEEDS` (la même que dans `index.html`) |
| `turnstile.js` | Contrôle anti-robot | Rarement |
| `rate-limit.js` | Limite de 5 demandes par heure | Change `MAX_PER_WINDOW` |
| `email.js` | Email à l'équipe, inactif sans domaine | Change le texte du message |
| `json.js` | Format des réponses | Rarement |

### Le reste

| Fichier | Rôle |
|---|---|
| `migrations/` | Structure de la base. Ne modifie pas un fichier déjà appliqué : ajoute `0002_...sql` |
| `tests/` | Vérifications automatiques |
| `scripts/` | Code des commandes `npm run` |
| `cloudflare.config.ts` | Réglages Cloudflare : base, clés publiques, noms des secrets |
| `wrangler.config.ts` | Indique le dossier `public/` à l'outil Cloudflare |
| `package.json` | Commandes, outils et identifiant de la base |
| `.dev.vars.example` | Modèle des clés de test. La copie `.dev.vars` reste sur ton ordinateur |

## Secrets

Les vrais secrets (`TURNSTILE_SECRET`, `IP_HASH_SECRET`) se rangent dans Cloudflare. Ne les écris jamais dans un fichier du dépôt.
