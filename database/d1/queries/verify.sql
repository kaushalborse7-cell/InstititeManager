-- Use --command in Wrangler to display individual SELECT results.
SELECT COUNT(*) AS students FROM students;
SELECT COUNT(*) AS teachers FROM teachers;
SELECT COUNT(*) AS batches FROM batches;
SELECT COUNT(*) AS attendance_records FROM attendance_records;
SELECT COUNT(*) AS exam_marks FROM exam_marks;
SELECT COUNT(*) AS fee_installments FROM fee_installments;
SELECT SUM(payable_paise)/100.0 AS payable_rupees, SUM(paid_paise)/100.0 AS paid_rupees,
       SUM(outstanding_paise)/100.0 AS outstanding_rupees FROM v_fee_summary;
SELECT * FROM demo_seed_history;
PRAGMA foreign_key_check;
