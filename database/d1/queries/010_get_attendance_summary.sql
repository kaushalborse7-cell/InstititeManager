SELECT s.admission_number,s.name,a.attended,a.absent,a.late,a.approved_leave,a.attendance_percent FROM v_student_attendance a JOIN students s ON s.id=a.student_id ORDER BY s.id;
