-- Only needed for a database created before v2 and running with DB_SYNC=false.
ALTER TABLE Admin
  ADD COLUMN failedLoginAttempts INT NOT NULL DEFAULT 0,
  ADD COLUMN lockUntil DATETIME NULL;
