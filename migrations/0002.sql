ALTER TABLE spaces ADD COLUMN head TEXT;
ALTER TABLE spaces ADD COLUMN digest TEXT;
ALTER TABLE spaces ADD COLUMN changed TEXT;
ALTER TABLE history ADD COLUMN prev TEXT;
ALTER TABLE history ADD COLUMN digest TEXT;
ALTER TABLE history ADD COLUMN hash TEXT;
DROP TRIGGER record_change;
CREATE TRIGGER record_start AFTER INSERT ON spaces WHEN NEW.head IS NOT NULL BEGIN
 INSERT INTO history(space,version,event,created,prev,digest,hash)
 VALUES(NEW.id, NEW.version, NEW.event, NEW.changed,
  '0000000000000000000000000000000000000000000000000000000000000000', NEW.digest, NEW.head);
END;
CREATE TRIGGER record_change AFTER UPDATE ON spaces BEGIN
 INSERT INTO history(space,version,event,created,prev,digest,hash)
 VALUES(NEW.id, NEW.version, NEW.event, coalesce(NEW.changed, CURRENT_TIMESTAMP),
  coalesce(OLD.head, '0000000000000000000000000000000000000000000000000000000000000000'), NEW.digest, NEW.head);
END;
