CREATE TABLE spaces (
 id TEXT PRIMARY KEY, client TEXT UNIQUE, version INTEGER NOT NULL DEFAULT 0,
 data TEXT NOT NULL, event TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE history (
 space TEXT NOT NULL, version INTEGER NOT NULL, event TEXT NOT NULL,
 created TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(space,version)
);
CREATE TRIGGER record_change AFTER UPDATE ON spaces BEGIN
 INSERT INTO history(space,version,event) VALUES(NEW.id, NEW.version, NEW.event);
END;
