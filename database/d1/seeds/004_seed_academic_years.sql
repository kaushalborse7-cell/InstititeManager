INSERT INTO academic_years(name,start_date,end_date,status)
VALUES ('2025-2026','2025-06-01','2026-05-31','closed')
ON CONFLICT(name) DO NOTHING;
INSERT INTO academic_years(name,start_date,end_date,status)
SELECT '2027-2028','2027-06-01','2028-05-31','upcoming'
WHERE NOT EXISTS (SELECT 1 FROM academic_years WHERE name='2027-2028');
INSERT INTO academic_years(name,start_date,end_date,status)
SELECT '2026-2027','2026-06-01','2027-05-31','active'
WHERE NOT EXISTS (SELECT 1 FROM academic_years WHERE name='2026-2027');
-- Activate the fixture year only if none is already active.
UPDATE academic_years SET status='active'
WHERE name='2026-2027' AND status='upcoming' AND NOT EXISTS (SELECT 1 FROM academic_years WHERE status='active');
