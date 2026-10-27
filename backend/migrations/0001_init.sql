-- Automotriz Lomelí · base de datos D1 (SQLite). Se aplica con: npx wrangler d1 migrations apply lomeli --local

-- Usuarios del panel (contraseña con PBKDF2-SHA256, nunca en texto plano)
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Sesiones del panel (se guarda la huella SHA-256 del token, no el token)
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

-- Inventario: cada auto se guarda con la misma forma que usa el sitio (columna data en JSON)
CREATE TABLE vehicles (
  id TEXT PRIMARY KEY,
  state TEXT NOT NULL DEFAULT 'Disponible',
  sort REAL NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX vehicles_sort ON vehicles(sort);

-- Citas (CITA), venta de autos (VTA), prospectos de crédito (CRE) y solicitudes de crédito (SOL)
CREATE TABLE records (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('citas', 'ventas', 'prospectos', 'solicitudes')),
  folio TEXT NOT NULL,
  status TEXT NOT NULL,
  data TEXT NOT NULL,
  token_hash TEXT,
  ip TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (kind, folio)
);
CREATE INDEX records_kind ON records(kind, created_at);

-- Folios consecutivos por tipo
CREATE TABLE counters (kind TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0);
INSERT INTO counters (kind, n) VALUES ('citas', 0), ('ventas', 0), ('prospectos', 0), ('solicitudes', 0);

-- Límite de envíos por IP (anti-spam) e intentos fallidos de acceso
CREATE TABLE hits (ip TEXT NOT NULL, bucket TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX hits_lookup ON hits(ip, bucket, at);
