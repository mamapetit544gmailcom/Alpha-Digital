-- La limite d'envois sert maintenant aussi à la connexion : la table prend un nom plus général.
ALTER TABLE contact_attempts RENAME TO recent_attempts;

-- Comptes clients. L'adresse email est toujours enregistrée en minuscules.
CREATE TABLE users (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Codes envoyés par email. Seules des empreintes sont gardées, jamais le code lui-même.
CREATE TABLE login_codes (
  challenge_hash TEXT PRIMARY KEY, -- lie le code au navigateur qui l'a demandé
  code_hash      TEXT NOT NULL,
  email          TEXT NOT NULL,
  name           TEXT, -- rempli seulement pour une inscription
  attempts       INTEGER NOT NULL DEFAULT 0,
  expires_at     INTEGER NOT NULL
);

-- Sessions ouvertes. Le vrai jeton reste dans le cookie du visiteur.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE INDEX idx_contact_requests_email ON contact_requests (lower(email));
