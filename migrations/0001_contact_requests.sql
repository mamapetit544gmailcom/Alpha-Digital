-- Demandes envoyées par le formulaire de contact.
CREATE TABLE contact_requests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  need        TEXT NOT NULL,
  message     TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  notified_at TEXT -- date d'envoi de l'email à l'équipe ; vide si aucun email n'est parti
);

-- Envois récents, pour limiter les répétitions.
-- sender_hash est une empreinte : l'adresse IP n'est jamais enregistrée en clair.
CREATE TABLE contact_attempts (
  sender_hash TEXT NOT NULL,
  created_at  INTEGER NOT NULL -- secondes depuis 1970
);
CREATE INDEX idx_contact_attempts ON contact_attempts (sender_hash, created_at);
