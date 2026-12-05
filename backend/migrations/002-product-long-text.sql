-- Needed once on a database created before v2 (DB_SYNC never alters existing tables).
ALTER TABLE Product
  MODIFY COLUMN image TEXT NOT NULL,
  MODIFY COLUMN boycottReason TEXT NULL;
