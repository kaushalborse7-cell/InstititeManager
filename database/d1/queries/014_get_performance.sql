SELECT s.admission_number,s.name,p.attendance_percent,p.exam_percent,p.homework_assigned,p.homework_submitted FROM v_student_performance p JOIN students s ON s.id=p.student_id ORDER BY s.id;
