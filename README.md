# Alpha Digital

Site d'Alpha Digital : pages en HTML, CSS et JavaScript simples, et un petit serveur Cloudflare Worker pour le formulaire de contact et les comptes clients.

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
| `npm run build` | Assemble les pages (déjà fait par `npm run dev` et `npm test`) |

Pour tester sur ton téléphone : lance `npm run dev:phone`, trouve l'adresse de l'ordinateur avec `hostname -I` (Linux) ou `ipconfig` (Windows, ligne « Adresse IPv4 »), puis ouvre `http://ADRESSE:PORT` sur le téléphone. Le port est affiché dans le terminal. Fais-le seulement sur un Wi-Fi de confiance.

## Essayer l'inscription et la connexion

Il n'y a pas de mot de passe : le client reçoit un code à six chiffres. Sur ton ordinateur, aucun email ne part. Le code s'affiche dans le terminal où tourne `npm run dev` :

```
>>> Code de connexion pour ana@example.com : 123456
```

En ligne, les comptes restent fermés tant que l'envoi d'emails n'est pas configuré.

## Changer les informations du site

Tout est dans `site.json` : adresse du site, année, email, numéro WhatsApp (avec l'indicatif du pays) et liens YouTube, Facebook et X. Exemple : `"youtube": "https://www.youtube.com/@ma-chaine"`. Un logo sans lien reste visible, mais ne mène nulle part.

## Les fichiers

**Important :** ne modifie pas les fichiers `.html` de `public/`. Ils sont fabriqués à partir de `pages/`, `parts/` et `site.json`, et tes changements y seraient effacés.

### Les pages : `pages/` et `parts/`

| Fichier | Rôle | Comment le modifier |
|---|---|---|
| `pages/index.html` | Accueil | Change les textes entre les balises |
| `pages/services.html`, `pricing.html`, `process.html`, `about.html`, `faq.html` | Pages d'information | Change les textes entre les balises |
| `pages/contact.html` | Formulaire de contact | La liste des choix doit rester la même que `NEEDS` dans `src/validation.js` |
| `pages/register.html`, `login.html`, `account.html` | Inscription, connexion, espace client | Change les textes, garde les `id` |
| `pages/privacy.html`, `terms.html` | Pages légales, en brouillon | Remplace chaque texte entre `[CROCHETS]`, puis supprime la ligne `DRAFT` |
| `pages/404.html` | Adresse qui n'existe pas | Change le texte |
| `parts/header.html`, `footer.html` | Menu et bas de page de tout le site | Modifie une fois, toutes les pages suivent |
| `parts/plans.html` | Cartes de prix | Change aussi `structured-data.html`, le tableau de `pricing.html` et les prix de `services.html` |
| `parts/` (autres) | Morceaux utilisés dans plusieurs pages | `{{> nom}}` insère `parts/nom.html` |

Pour ajouter une page : copie `pages/about.html`, change le titre et la description au début, puis ajoute le lien dans `parts/header.html`.

### L'apparence et le navigateur : `public/`

| Fichier | Rôle |
|---|---|
| `css/style.css` | Apparence. Les couleurs et les polices sont au début, dans `:root` |
| `js/menu.js` | Menu sur téléphone, liens Log in ou My account |
| `js/examples.js` | Boutons Restaurant, Hotel, Consultant |
| `js/contact.js`, `js/auth.js`, `js/account.js` | Formulaire de contact, inscription et connexion, espace client. Les messages sont dans `MESSAGES` |
| `js/forms.js`, `js/turnstile.js` | Outils communs : envoi, erreurs, anti-robot |
| `img/`, `fonts/` | Images et polices |
| `_headers` | Règles de sécurité du navigateur |

### Le serveur : `src/`

| Fichier | Rôle | Comment le modifier |
|---|---|---|
| `index.js` | Dirige chaque adresse `/api/...` | Ajoute ici une nouvelle route |
| `contact.js` | Traite une demande, étape par étape | Suis l'ordre des étapes |
| `validation.js` | Règles des champs | Change les longueurs ou la liste `NEEDS` (la même que dans `index.html`) |
| `turnstile.js` | Contrôle anti-robot | Rarement |
| `auth.js` | Inscription, connexion, déconnexion, données du client | Durées au début du fichier |
| `rate-limit.js` | Compte les envois sur une heure | La limite du formulaire est `MAX_PER_HOUR` dans `contact.js` |
| `request.js` | Lit les données reçues en sécurité | Rarement |
| `crypto.js` | Empreintes, jetons et codes au hasard | Ne pas modifier sans avis |
| `email.js` | Email à l'équipe et code de connexion, inactifs sans domaine | Change le texte des messages |
| `json.js` | Format des réponses | Rarement |

### Le reste

| Fichier | Rôle |
|---|---|
| `migrations/` | Structure de la base. Ne modifie pas un fichier déjà appliqué : ajoute `0003_...sql` |
| `tests/` | Vérifications automatiques |
| `scripts/` | Code des commandes `npm run` |
| `cloudflare.config.ts` | Réglages Cloudflare : base, clés publiques, noms des secrets |
| `wrangler.config.ts` | Indique le dossier `public/` à l'outil Cloudflare |
| `package.json` | Commandes, outils et identifiant de la base |
| `.dev.vars.example` | Modèle des clés de test. La copie `.dev.vars` reste sur ton ordinateur |

## Secrets

Les vrais secrets (`TURNSTILE_SECRET`, `IP_HASH_SECRET`, `RESEND_API_KEY`) se rangent dans Cloudflare. Ne les écris jamais dans un fichier du dépôt.
