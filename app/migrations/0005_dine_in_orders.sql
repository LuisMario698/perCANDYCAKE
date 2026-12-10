-- Habilita modalidad "Comer aquí" (con reservación y sin reservación) en pedidos/comandas.
CREATE TABLE orders_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  code TEXT NOT NULL,
  token_hash TEXT UNIQUE,
  mode TEXT NOT NULL CHECK (mode IN ('dine_in','pickup','delivery')),
  dine_in_type TEXT CHECK (dine_in_type IS NULL OR dine_in_type IN ('with_reservation','without_reservation')),
  reservation_ref TEXT,
  table_note TEXT,
  party_size INTEGER,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'es',
  items TEXT NOT NULL DEFAULT '[]',
  total INTEGER NOT NULL DEFAULT 0,
  pickup_time TEXT,
  cake_date TEXT,
  address TEXT,
  references_text TEXT,
  maps_url TEXT,
  pay_with INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new','preparing','ready','completed','cancelled')),
  created_at TEXT NOT NULL,
  preparing_at TEXT,
  ready_at TEXT,
  closed_at TEXT
);

INSERT INTO orders_new (
  id, day, code, token_hash, mode, name, phone, lang, items, total,
  pickup_time, cake_date, address, references_text, maps_url, pay_with, notes,
  status, created_at, preparing_at, ready_at, closed_at
)
SELECT
  id, day, code, token_hash, mode, name, phone, lang, items, total,
  pickup_time, cake_date, address, references_text, maps_url, pay_with, notes,
  status, created_at, preparing_at, ready_at, closed_at
FROM orders;

DROP TABLE orders;
ALTER TABLE orders_new RENAME TO orders;

CREATE INDEX orders_day_status ON orders(day, status);
CREATE INDEX orders_status_created ON orders(status, created_at);
