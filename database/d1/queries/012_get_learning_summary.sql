SELECT s.admission_number,s.name,h.assigned,h.submitted,h.submitted_late,h.overdue,h.reviewed FROM v_homework_performance h JOIN students s ON s.id=h.student_id ORDER BY s.id;
