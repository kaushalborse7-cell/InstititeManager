-- Read-only reporting views. Application must authorize requested student/batch.
CREATE VIEW v_installment_balance AS
WITH refunded AS (
 SELECT allocation_id, SUM(amount_paise) AS total FROM refunds WHERE status='confirmed' GROUP BY allocation_id
), allocated AS (
 SELECT a.installment_id, SUM(a.amount_paise-COALESCE(r.total,0)) AS net_paid_paise
 FROM payment_allocations a JOIN payments p ON p.id=a.payment_id AND p.status='confirmed'
 LEFT JOIN refunded r ON r.allocation_id=a.id GROUP BY a.installment_id
)
SELECT i.id AS installment_id,i.student_fee_plan_id,i.sequence,i.due_date,i.amount_paise,
 COALESCE(a.net_paid_paise,0) AS paid_paise,i.amount_paise-COALESCE(a.net_paid_paise,0) AS outstanding_paise,
 CASE WHEN i.amount_paise=COALESCE(a.net_paid_paise,0) THEN 'paid'
 WHEN i.due_date<date('now') THEN 'overdue'
 WHEN COALESCE(a.net_paid_paise,0)>0 THEN 'partial'
 ELSE 'upcoming' END AS status
FROM fee_installments i LEFT JOIN allocated a ON a.installment_id=i.id;

CREATE VIEW v_fee_summary AS
SELECT f.enrollment_id,e.student_id,e.batch_id,f.id AS student_fee_plan_id,
 f.base_paise, COALESCE((SELECT SUM(c.amount_paise) FROM fee_concessions c WHERE c.student_fee_plan_id=f.id),0) AS concession_paise,
 COALESCE(SUM(i.amount_paise),0) AS payable_paise, COALESCE(SUM(i.paid_paise),0) AS paid_paise,
 COALESCE(SUM(i.outstanding_paise),0) AS outstanding_paise,
 COALESCE(SUM(CASE WHEN i.status='overdue' THEN i.outstanding_paise ELSE 0 END),0) AS overdue_paise
FROM student_fee_plans f JOIN enrollments e ON e.id=f.enrollment_id
LEFT JOIN v_installment_balance i ON i.student_fee_plan_id=f.id
WHERE f.status='active' GROUP BY f.id;

CREATE VIEW v_student_attendance AS
SELECT r.enrollment_id,e.student_id,e.batch_id,
 COUNT(*) AS recorded_sessions, SUM(r.status IN ('present','late')) AS attended,
 SUM(r.status='absent') AS absent, SUM(r.status='late') AS late,
 SUM(r.status='leave') AS approved_leave,
 ROUND(100.0*SUM(r.status IN ('present','late'))/NULLIF(SUM(r.status<>'leave'),0),2) AS attendance_percent
FROM attendance_records r JOIN attendance_sessions s ON s.id=r.session_id AND s.status='submitted'
JOIN lecture_schedules l ON l.id=s.lecture_id AND l.status<>'cancelled' JOIN enrollments e ON e.id=r.enrollment_id
GROUP BY r.enrollment_id,e.student_id,e.batch_id;

CREATE VIEW v_batch_attendance AS
SELECT batch_id,SUM(recorded_sessions) AS recorded_sessions,SUM(attended) AS attended,
 SUM(absent) AS absent,SUM(late) AS late,SUM(approved_leave) AS approved_leave,
 ROUND(100.0*SUM(attended)/NULLIF(SUM(recorded_sessions-approved_leave),0),2) AS attendance_percent
FROM v_student_attendance GROUP BY batch_id;

CREATE VIEW v_exam_results AS
SELECT m.id AS mark_id,c.enrollment_id,e.student_id,x.batch_id,es.exam_id,bs.subject_id,m.status,
 m.marks,es.max_marks,es.pass_marks, CASE WHEN m.status='scored' THEN ROUND(100.0*m.marks/es.max_marks,2) END AS percentage,
 CASE WHEN m.status='absent' THEN 'absent' WHEN m.status<>'scored' THEN 'pending'
 WHEN m.marks>=es.pass_marks THEN 'pass' ELSE 'fail' END AS outcome
FROM exam_marks m JOIN exam_subjects es ON es.id=m.exam_subject_id JOIN exam_candidates c ON c.id=m.candidate_id
JOIN enrollments e ON e.id=c.enrollment_id JOIN examinations x ON x.id=es.exam_id JOIN batch_subjects bs ON bs.id=es.batch_subject_id
WHERE EXISTS (SELECT 1 FROM result_publications rp WHERE rp.exam_subject_id=es.id AND rp.status='published'
 AND rp.release_at<=strftime('%Y-%m-%dT%H:%M:%SZ','now')
 AND rp.version=(SELECT MAX(rp2.version) FROM result_publications rp2 WHERE rp2.exam_subject_id=es.id));

CREATE VIEW v_homework_performance AS
WITH latest AS (
 SELECT s.* FROM homework_submissions s WHERE s.attempt=(SELECT MAX(s2.attempt) FROM homework_submissions s2 WHERE s2.homework_id=s.homework_id AND s2.enrollment_id=s.enrollment_id)
)
SELECT e.id AS enrollment_id,e.student_id,e.batch_id,COUNT(h.id) AS assigned,
 SUM(s.id IS NOT NULL) AS submitted,SUM(s.id IS NOT NULL AND s.submitted_at>h.due_at) AS submitted_late,
 SUM(s.id IS NULL AND h.due_at<strftime('%Y-%m-%dT%H:%M:%SZ','now')) AS overdue,
 SUM(s.status='reviewed') AS reviewed
FROM enrollments e JOIN batch_subjects bs ON bs.batch_id=e.batch_id
JOIN homework h ON h.batch_subject_id=bs.id AND h.status IN ('published','closed') AND substr(h.published_at,1,10)>=e.start_date
 AND (e.end_date IS NULL OR substr(h.published_at,1,10)<=e.end_date)
LEFT JOIN latest s ON s.homework_id=h.id AND s.enrollment_id=e.id
GROUP BY e.id,e.student_id,e.batch_id;

CREATE VIEW v_student_performance AS
WITH scores AS (SELECT enrollment_id, SUM(marks) AS marks_scored,SUM(max_marks) AS marks_possible,COUNT(*) AS scored_tests
FROM v_exam_results WHERE status='scored' GROUP BY enrollment_id)
SELECT e.id AS enrollment_id,e.student_id,e.batch_id,a.attendance_percent,
 ROUND(100.0*s.marks_scored/NULLIF(s.marks_possible,0),2) AS exam_percent,
 COALESCE(s.scored_tests,0) AS scored_tests,COALESCE(h.assigned,0) AS homework_assigned,COALESCE(h.submitted,0) AS homework_submitted
FROM enrollments e LEFT JOIN v_student_attendance a ON a.enrollment_id=e.id LEFT JOIN scores s ON s.enrollment_id=e.id LEFT JOIN v_homework_performance h ON h.enrollment_id=e.id;

CREATE VIEW v_monthly_collections AS
WITH movements AS (
 SELECT substr(received_at,1,7) AS month,amount_paise AS collected,0 AS refunded FROM payments WHERE status='confirmed'
 UNION ALL SELECT substr(refunded_at,1,7),0,amount_paise FROM refunds WHERE status='confirmed'
)
SELECT month,SUM(collected) AS collected_paise,SUM(refunded) AS refunded_paise,
 SUM(collected)-SUM(refunded) AS net_collection_paise FROM movements GROUP BY month;

CREATE VIEW v_notification_summary AS
SELECT channel,status,COUNT(*) AS delivery_count
FROM notification_deliveries GROUP BY channel,status;

-- Daily register and lecture register are separate to avoid double-counting.
CREATE VIEW v_daily_attendance AS
SELECT s.attendance_date,s.batch_id,r.enrollment_id,e.student_id,r.status,r.arrival_at
FROM attendance_sessions s JOIN attendance_records r ON r.session_id=s.id
JOIN enrollments e ON e.id=r.enrollment_id WHERE s.lecture_id IS NULL AND s.status='submitted';

CREATE VIEW v_exam_subject_summary AS
SELECT exam_id,batch_id,subject_id,COUNT(*) AS candidates,
 SUM(status='scored') AS scored,SUM(status='absent') AS absent,
 SUM(outcome='pass') AS passed,SUM(outcome='fail') AS failed,
 ROUND(AVG(percentage),2) AS average_percentage
FROM v_exam_results GROUP BY exam_id,batch_id,subject_id;

CREATE VIEW v_enrollment_summary AS
SELECT b.id AS batch_id,b.name AS batch_name,b.academic_year_id,b.capacity,
 COUNT(e.id) AS active_students,b.capacity-COUNT(e.id) AS available_seats
FROM batches b LEFT JOIN enrollments e ON e.batch_id=b.id AND e.status='active'
GROUP BY b.id;

CREATE VIEW v_teacher_schedule AS
SELECT l.id AS lecture_id,l.teacher_id,u.full_name AS teacher_name,bs.batch_id,bs.subject_id,l.room_id,l.starts_at,l.ends_at,l.status
FROM lecture_schedules l JOIN batch_subjects bs ON bs.id=l.batch_subject_id
JOIN teachers t ON t.id=l.teacher_id JOIN users u ON u.id=t.user_id;
