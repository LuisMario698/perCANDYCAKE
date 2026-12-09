-- Tabla de pedidos (comandas) y reservaciones directas en el sistema.
CREATE TABLE orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  code TEXT NOT NULL,
  token_hash TEXT UNIQUE,
  mode TEXT NOT NULL CHECK (mode IN ('pickup','delivery')),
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
CREATE INDEX orders_day_status ON orders(day, status);
CREATE INDEX orders_status_created ON orders(status, created_at);

CREATE TABLE reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL,
  token_hash TEXT UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'es',
  res_date TEXT NOT NULL,
  res_time TEXT NOT NULL,
  party TEXT NOT NULL,
  occasion TEXT NOT NULL DEFAULT 'none',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','confirmed','seated','cancelled')),
  created_at TEXT NOT NULL,
  closed_at TEXT
);
CREATE INDEX reservations_date_status ON reservations(res_date, status);
