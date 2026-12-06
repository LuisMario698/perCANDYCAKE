-- Esquema base de la demo de Candy Cake
CREATE TABLE categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_es TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  note_es TEXT NOT NULL DEFAULT '',
  note_en TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  name_es TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  desc_es TEXT NOT NULL DEFAULT '',
  desc_en TEXT NOT NULL DEFAULT '',
  price INTEGER,
  variants TEXT NOT NULL DEFAULT '[]',
  badge TEXT,
  avail_days TEXT,
  avail_from TEXT,
  avail_to TEXT,
  image TEXT,
  visible INTEGER NOT NULL DEFAULT 1,
  sold_out INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX items_category ON items(category_id, sort);

CREATE TABLE queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  code TEXT NOT NULL,
  token_hash TEXT,
  name TEXT NOT NULL,
  party_size INTEGER NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'es',
  status TEXT NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting','called','seated','cancelled','no_show','expired')),
  source TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web','staff')),
  created_at TEXT NOT NULL,
  called_at TEXT,
  seated_at TEXT,
  closed_at TEXT
);
CREATE INDEX queue_day_status ON queue(day, status);
CREATE INDEX queue_phone_day ON queue(phone, day);
CREATE UNIQUE INDEX queue_token ON queue(token_hash);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  iterations INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL
);

CREATE TABLE login_attempts (
  ip TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start TEXT NOT NULL
);

INSERT INTO settings (key, value) VALUES
  ('queue_open', '1'),
  ('minutes_per_party', '6'),
  ('whatsapp_number', '526381165691'),
  ('delivery_note_es', 'El costo de envío se confirma por WhatsApp.'),
  ('delivery_note_en', 'Delivery fee is confirmed on WhatsApp.'),
  ('hours_text_es', 'Todos los días · Pastelería 7:30 a.m.–9:00 p.m. · Desayunos 8:00 a.m.–1:00 p.m. · Lunch y cena 1:00–9:00 p.m.'),
  ('hours_text_en', 'Every day · Bakery 7:30 a.m.–9:00 p.m. · Breakfast 8:00 a.m.–1:00 p.m. · Lunch & dinner 1:00–9:00 p.m.');
