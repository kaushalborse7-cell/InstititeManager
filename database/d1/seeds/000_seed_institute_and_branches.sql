-- Preserve the tutorial's existing institute/branches. Seed one branch only for a fresh database.
INSERT INTO institutes(name,email,phone)
SELECT 'Bright Future Coaching Academy','academy@example.com','DEMO-001'
WHERE NOT EXISTS (SELECT 1 FROM institutes);
INSERT INTO branches(institute_id,name,city)
SELECT id,'Nagpur Branch','Nagpur' FROM institutes WHERE id=(SELECT MIN(id) FROM institutes)
AND NOT EXISTS (SELECT 1 FROM branches);
