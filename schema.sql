CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  branch_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  items_json TEXT NOT NULL,
  item_count INTEGER NOT NULL,
  total INTEGER NOT NULL,
  name TEXT, phone TEXT, address TEXT,
  lat REAL, lng REAL,
  payment TEXT, notes TEXT,
  source TEXT DEFAULT 'web'
);
CREATE INDEX IF NOT EXISTS orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS orders_branch ON orders(branch_id);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  name TEXT NOT NULL,
  branch_id TEXT,
  session TEXT
);
CREATE INDEX IF NOT EXISTS events_created ON events(created_at);

CREATE TABLE IF NOT EXISTS chats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  question TEXT
);
