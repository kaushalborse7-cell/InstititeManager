# Database column and relationship catalog

Generated from the validated SQLite schema. SQL migration files are the source of truth for full CHECK/UNIQUE/index/trigger definitions.

## academic_calendar

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| branch_id | INTEGER | Yes | - |
| event_date | TEXT | Yes | - |
| title | TEXT | Yes | - |
| kind | TEXT | Yes | - |

References: branch_id → branches.id.

## academic_years

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| name | TEXT | Yes | - |
| start_date | TEXT | Yes | - |
| end_date | TEXT | Yes | - |
| status | TEXT | Yes | 'upcoming' |
| created_at | TEXT | No | CURRENT_TIMESTAMP |
| updated_at | TEXT | No | CURRENT_TIMESTAMP |

## admissions

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| student_id | INTEGER | Yes | - |
| enrollment_id | INTEGER | Yes | - |
| enquiry_id | INTEGER | No | - |
| approved_by | INTEGER | No | - |
| status | TEXT | Yes | - |
| admitted_at | TEXT | Yes | - |

References: approved_by → users.id, enquiry_id → enquiries.id, enrollment_id → enrollments.id, student_id → students.id.

## attendance_corrections

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| record_id | INTEGER | Yes | - |
| changed_by | INTEGER | Yes | - |
| old_status | TEXT | Yes | - |
| new_status | TEXT | Yes | - |
| reason | TEXT | Yes | - |
| changed_at | TEXT | Yes | - |

References: changed_by → users.id, record_id → attendance_records.id.

## attendance_records

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| session_id | INTEGER | Yes | - |
| enrollment_id | INTEGER | Yes | - |
| status | TEXT | Yes | - |
| arrival_at | TEXT | No | - |
| remarks | TEXT | No | - |
| version | INTEGER | Yes | 1 |

References: enrollment_id → enrollments.id, session_id → attendance_sessions.id.

## attendance_sessions

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| lecture_id | INTEGER | No | - |
| batch_id | INTEGER | No | - |
| attendance_date | TEXT | No | - |
| submitted_by | INTEGER | Yes | - |
| submitted_at | TEXT | Yes | - |
| status | TEXT | Yes | - |
| version | INTEGER | Yes | 1 |

References: submitted_by → users.id, lecture_id → lecture_schedules.id, batch_id → batches.id.

## audit_logs

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| actor_id | INTEGER | No | - |
| entity_type | TEXT | Yes | - |
| entity_id | INTEGER | Yes | - |
| action | TEXT | Yes | - |
| reason | TEXT | No | - |
| created_at | TEXT | Yes | CURRENT_TIMESTAMP |

References: actor_id → users.id.

## batch_subjects

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| batch_id | INTEGER | Yes | - |
| subject_id | INTEGER | Yes | - |

References: subject_id → subjects.id, batch_id → batches.id.

## batches

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| branch_id | INTEGER | Yes | - |
| academic_year_id | INTEGER | Yes | - |
| course_id | INTEGER | Yes | - |
| name | TEXT | Yes | - |
| capacity | INTEGER | Yes | - |
| status | TEXT | Yes | 'active' |

References: course_id → courses.id, academic_year_id → academic_years.id, branch_id → branches.id.

## branches

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| institute_id | INTEGER | Yes | - |
| name | TEXT | Yes | - |
| address | TEXT | No | - |
| city | TEXT | No | - |
| phone | TEXT | No | - |
| created_at | TEXT | No | CURRENT_TIMESTAMP |

References: institute_id → institutes.id.

## course_subjects

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| course_id | INTEGER | Yes | - |
| subject_id | INTEGER | Yes | - |

References: subject_id → subjects.id, course_id → courses.id.

## courses

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| name | TEXT | Yes | - |
| code | TEXT | Yes | - |

## demo_classes

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| enquiry_id | INTEGER | Yes | - |
| batch_id | INTEGER | Yes | - |
| scheduled_at | TEXT | Yes | - |
| status | TEXT | Yes | - |

References: batch_id → batches.id, enquiry_id → enquiries.id.

## demo_seed_history

| Column | Type | Required | Default |
|---|---|---|---|
| version | TEXT | Primary key | - |
| applied_at | TEXT | Yes | CURRENT_TIMESTAMP |

## doubt_replies

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| doubt_id | INTEGER | Yes | - |
| author_id | INTEGER | Yes | - |
| reply | TEXT | Yes | - |
| created_at | TEXT | Yes | - |

References: author_id → users.id, doubt_id → doubts.id.

## doubts

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| enrollment_id | INTEGER | Yes | - |
| batch_subject_id | INTEGER | Yes | - |
| question | TEXT | Yes | - |
| status | TEXT | Yes | - |
| created_at | TEXT | Yes | - |

References: batch_subject_id → batch_subjects.id, enrollment_id → enrollments.id.

## enquiries

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| name | TEXT | Yes | - |
| course_id | INTEGER | Yes | - |
| branch_id | INTEGER | Yes | - |
| source | TEXT | Yes | - |
| status | TEXT | Yes | - |
| created_at | TEXT | Yes | - |

References: branch_id → branches.id, course_id → courses.id.

## enquiry_followups

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| enquiry_id | INTEGER | Yes | - |
| owner_id | INTEGER | Yes | - |
| due_at | TEXT | Yes | - |
| status | TEXT | Yes | - |
| remarks | TEXT | No | - |

References: owner_id → users.id, enquiry_id → enquiries.id.

## enrollments

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| student_id | INTEGER | Yes | - |
| batch_id | INTEGER | Yes | - |
| start_date | TEXT | Yes | - |
| end_date | TEXT | No | - |
| status | TEXT | Yes | - |

References: batch_id → batches.id, student_id → students.id.

## exam_candidates

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| exam_id | INTEGER | Yes | - |
| enrollment_id | INTEGER | Yes | - |

References: enrollment_id → enrollments.id, exam_id → examinations.id.

## exam_marks

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| exam_subject_id | INTEGER | Yes | - |
| candidate_id | INTEGER | Yes | - |
| marks | INTEGER | No | - |
| status | TEXT | Yes | - |
| remarks | TEXT | No | - |
| version | INTEGER | Yes | 1 |

References: candidate_id → exam_candidates.id, exam_subject_id → exam_subjects.id.

## exam_paper_questions

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| paper_id | INTEGER | Yes | - |
| question_id | INTEGER | Yes | - |
| sequence | INTEGER | Yes | - |
| marks | INTEGER | Yes | - |

References: question_id → question_bank.id, paper_id → exam_question_papers.id.

## exam_question_papers

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| exam_subject_id | INTEGER | Yes | - |
| title | TEXT | Yes | - |
| object_key | TEXT | No | - |
| status | TEXT | Yes | - |

References: exam_subject_id → exam_subjects.id.

## exam_subjects

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| exam_id | INTEGER | Yes | - |
| batch_subject_id | INTEGER | Yes | - |
| max_marks | INTEGER | Yes | - |
| pass_marks | INTEGER | Yes | - |
| starts_at | TEXT | Yes | - |

References: batch_subject_id → batch_subjects.id, exam_id → examinations.id.

## exam_types

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| name | TEXT | Yes | - |

## examinations

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| batch_id | INTEGER | Yes | - |
| exam_type_id | INTEGER | Yes | - |
| title | TEXT | Yes | - |
| status | TEXT | Yes | - |

References: exam_type_id → exam_types.id, batch_id → batches.id.

## fee_concessions

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| student_fee_plan_id | INTEGER | Yes | - |
| amount_paise | INTEGER | Yes | - |
| reason | TEXT | Yes | - |
| approved_by | INTEGER | Yes | - |

References: approved_by → users.id, student_fee_plan_id → student_fee_plans.id.

## fee_followups

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| student_fee_plan_id | INTEGER | Yes | - |
| owner_id | INTEGER | Yes | - |
| promised_date | TEXT | No | - |
| remarks | TEXT | No | - |
| status | TEXT | Yes | - |

References: owner_id → users.id, student_fee_plan_id → student_fee_plans.id.

## fee_installments

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| student_fee_plan_id | INTEGER | Yes | - |
| sequence | INTEGER | Yes | - |
| due_date | TEXT | Yes | - |
| amount_paise | INTEGER | Yes | - |

References: student_fee_plan_id → student_fee_plans.id.

## fee_plans

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| course_id | INTEGER | Yes | - |
| academic_year_id | INTEGER | Yes | - |
| name | TEXT | Yes | - |
| base_paise | INTEGER | Yes | - |

References: academic_year_id → academic_years.id, course_id → courses.id.

## fee_receipts

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| payment_id | INTEGER | Yes | - |
| receipt_number | TEXT | Yes | - |
| object_key | TEXT | No | - |
| issued_at | TEXT | Yes | - |

References: payment_id → payments.id.

## grading_rules

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| grade | TEXT | Yes | - |
| min_percent | INTEGER | Yes | - |
| max_percent | INTEGER | Yes | - |

## guardians

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| name | TEXT | Yes | - |
| email | TEXT | No | - |
| phone | TEXT | No | - |
| verified_at | TEXT | No | - |
| whatsapp_opt_in | INTEGER | Yes | 0 |

## homework

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| batch_subject_id | INTEGER | Yes | - |
| teacher_id | INTEGER | Yes | - |
| title | TEXT | Yes | - |
| instructions | TEXT | No | - |
| object_key | TEXT | No | - |
| published_at | TEXT | No | - |
| due_at | TEXT | Yes | - |
| max_marks | INTEGER | Yes | 10 |
| status | TEXT | Yes | - |

References: teacher_id → teachers.id, batch_subject_id → batch_subjects.id.

## homework_submissions

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| homework_id | INTEGER | Yes | - |
| enrollment_id | INTEGER | Yes | - |
| attempt | INTEGER | Yes | - |
| submitted_at | TEXT | Yes | - |
| object_key | TEXT | No | - |
| answer_text | TEXT | No | - |
| status | TEXT | Yes | - |
| marks | INTEGER | No | - |
| feedback | TEXT | No | - |

References: enrollment_id → enrollments.id, homework_id → homework.id.

## in_app_notifications

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| user_id | INTEGER | Yes | - |
| title | TEXT | Yes | - |
| body | TEXT | Yes | - |
| created_at | TEXT | Yes | - |
| read_at | TEXT | No | - |

References: user_id → users.id.

## institute_settings

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| key | TEXT | Yes | - |
| value | TEXT | Yes | - |

## institutes

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| name | TEXT | Yes | - |
| email | TEXT | No | - |
| phone | TEXT | No | - |
| created_at | TEXT | No | CURRENT_TIMESTAMP |

## lecture_schedules

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| batch_subject_id | INTEGER | Yes | - |
| teacher_id | INTEGER | Yes | - |
| room_id | INTEGER | Yes | - |
| starts_at | TEXT | Yes | - |
| ends_at | TEXT | Yes | - |
| status | TEXT | Yes | - |

References: room_id → rooms.id, teacher_id → teachers.id, batch_subject_id → batch_subjects.id.

## lesson_logs

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| lecture_id | INTEGER | Yes | - |
| topic_id | INTEGER | Yes | - |
| notes | TEXT | No | - |
| completed | INTEGER | Yes | 1 |

References: topic_id → syllabus_topics.id, lecture_id → lecture_schedules.id.

## marks_corrections

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| mark_id | INTEGER | Yes | - |
| changed_by | INTEGER | Yes | - |
| old_marks | INTEGER | No | - |
| new_marks | INTEGER | No | - |
| reason | TEXT | Yes | - |
| changed_at | TEXT | Yes | - |

References: changed_by → users.id, mark_id → exam_marks.id.

## material_batches

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| material_id | INTEGER | Yes | - |
| batch_id | INTEGER | Yes | - |

References: batch_id → batches.id, material_id → study_materials.id.

## notice_recipients

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| notice_id | INTEGER | Yes | - |
| batch_id | INTEGER | Yes | - |

References: batch_id → batches.id, notice_id → notices.id.

## notices

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| author_id | INTEGER | Yes | - |
| title | TEXT | Yes | - |
| body | TEXT | Yes | - |
| status | TEXT | Yes | - |
| published_at | TEXT | No | - |

References: author_id → users.id.

## notification_deliveries

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| event_id | INTEGER | Yes | - |
| guardian_id | INTEGER | Yes | - |
| channel | TEXT | Yes | - |
| status | TEXT | Yes | - |
| provider_message_id | TEXT | No | - |
| attempts | INTEGER | Yes | 0 |
| updated_at | TEXT | Yes | - |

References: guardian_id → guardians.id, event_id → notification_events.id.

## notification_events

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| enrollment_id | INTEGER | Yes | - |
| event_type | TEXT | Yes | - |
| source_type | TEXT | Yes | - |
| source_id | INTEGER | Yes | - |
| source_version | INTEGER | Yes | - |
| due_at | TEXT | Yes | - |
| status | TEXT | Yes | - |

References: enrollment_id → enrollments.id.

## notification_templates

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| code | TEXT | Yes | - |
| language | TEXT | Yes | - |
| body | TEXT | Yes | - |
| status | TEXT | Yes | - |

## payment_allocations

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| payment_id | INTEGER | Yes | - |
| installment_id | INTEGER | Yes | - |
| amount_paise | INTEGER | Yes | - |

References: installment_id → fee_installments.id, payment_id → payments.id.

## payment_orders

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| student_fee_plan_id | INTEGER | Yes | - |
| external_order_id | TEXT | Yes | - |
| amount_paise | INTEGER | Yes | - |
| status | TEXT | Yes | - |

References: student_fee_plan_id → student_fee_plans.id.

## payment_webhook_events

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| external_event_id | TEXT | Yes | - |
| event_type | TEXT | Yes | - |
| received_at | TEXT | Yes | - |
| processed_at | TEXT | No | - |
| status | TEXT | Yes | - |

## payments

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| student_fee_plan_id | INTEGER | Yes | - |
| order_id | INTEGER | No | - |
| method | TEXT | Yes | - |
| amount_paise | INTEGER | Yes | - |
| status | TEXT | Yes | - |
| external_payment_id | TEXT | No | - |
| received_at | TEXT | Yes | - |

References: order_id → payment_orders.id, student_fee_plan_id → student_fee_plans.id.

## performance_flags

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| enrollment_id | INTEGER | Yes | - |
| rule_id | INTEGER | Yes | - |
| observed_value | INTEGER | Yes | - |
| status | TEXT | Yes | - |
| created_at | TEXT | Yes | - |

References: rule_id → performance_rules.id, enrollment_id → enrollments.id.

## performance_rules

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| code | TEXT | Yes | - |
| threshold | INTEGER | Yes | - |
| enabled | INTEGER | Yes | 1 |

## permissions

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| code | TEXT | Yes | - |
| module | TEXT | Yes | - |
| description | TEXT | No | - |
| created_at | TEXT | No | CURRENT_TIMESTAMP |

## ptm_bookings

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| slot_id | INTEGER | Yes | - |
| enrollment_id | INTEGER | Yes | - |
| guardian_id | INTEGER | Yes | - |
| status | TEXT | Yes | - |

References: guardian_id → guardians.id, enrollment_id → enrollments.id, slot_id → ptm_slots.id.

## ptm_events

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| batch_id | INTEGER | Yes | - |
| title | TEXT | Yes | - |
| event_date | TEXT | Yes | - |

References: batch_id → batches.id.

## ptm_slots

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| ptm_id | INTEGER | Yes | - |
| teacher_id | INTEGER | Yes | - |
| starts_at | TEXT | Yes | - |
| ends_at | TEXT | Yes | - |

References: teacher_id → teachers.id, ptm_id → ptm_events.id.

## question_bank

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| subject_id | INTEGER | Yes | - |
| teacher_id | INTEGER | Yes | - |
| prompt | TEXT | Yes | - |
| question_type | TEXT | Yes | - |
| marks | INTEGER | Yes | - |
| difficulty | TEXT | Yes | - |

References: teacher_id → teachers.id, subject_id → subjects.id.

## question_options

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| question_id | INTEGER | Yes | - |
| option_text | TEXT | Yes | - |
| is_correct | INTEGER | Yes | 0 |

References: question_id → question_bank.id.

## refunds

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| allocation_id | INTEGER | Yes | - |
| amount_paise | INTEGER | Yes | - |
| status | TEXT | Yes | - |
| reason | TEXT | Yes | - |
| external_refund_id | TEXT | No | - |
| refunded_at | TEXT | Yes | - |

References: allocation_id → payment_allocations.id.

## report_exports

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| owner_id | INTEGER | Yes | - |
| report_key | TEXT | Yes | - |
| format | TEXT | Yes | - |
| status | TEXT | Yes | - |
| object_key | TEXT | No | - |
| created_at | TEXT | Yes | - |

References: owner_id → users.id.

## result_publications

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| exam_subject_id | INTEGER | Yes | - |
| confirmed_by | INTEGER | Yes | - |
| confirmed_at | TEXT | Yes | - |
| release_at | TEXT | Yes | - |
| status | TEXT | Yes | - |
| version | INTEGER | Yes | 1 |

References: confirmed_by → users.id, exam_subject_id → exam_subjects.id.

## role_permissions

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| role_id | INTEGER | Yes | - |
| permission_id | INTEGER | Yes | - |

References: permission_id → permissions.id, role_id → roles.id.

## roles

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| name | TEXT | Yes | - |
| description | TEXT | No | - |
| created_at | TEXT | No | CURRENT_TIMESTAMP |

## rooms

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| branch_id | INTEGER | Yes | - |
| name | TEXT | Yes | - |
| capacity | INTEGER | Yes | - |

References: branch_id → branches.id.

## saved_reports

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| owner_id | INTEGER | Yes | - |
| report_key | TEXT | Yes | - |
| name | TEXT | Yes | - |
| filters_json | TEXT | Yes | - |

References: owner_id → users.id.

## staff_profiles

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| user_id | INTEGER | Yes | - |
| employee_code | TEXT | Yes | - |
| designation | TEXT | Yes | - |
| joined_on | TEXT | No | - |
| status | TEXT | Yes | 'active' |

References: user_id → users.id.

## student_documents

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| student_id | INTEGER | Yes | - |
| document_type | TEXT | Yes | - |
| object_key | TEXT | Yes | - |
| uploaded_at | TEXT | Yes | - |

References: student_id → students.id.

## student_fee_plans

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| enrollment_id | INTEGER | Yes | - |
| fee_plan_id | INTEGER | Yes | - |
| base_paise | INTEGER | Yes | - |
| status | TEXT | Yes | - |

References: fee_plan_id → fee_plans.id, enrollment_id → enrollments.id.

## student_goals

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| enrollment_id | INTEGER | Yes | - |
| subject_id | INTEGER | No | - |
| target | TEXT | Yes | - |
| due_date | TEXT | No | - |
| status | TEXT | Yes | - |

References: subject_id → subjects.id, enrollment_id → enrollments.id.

## student_guardians

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| student_id | INTEGER | Yes | - |
| guardian_id | INTEGER | Yes | - |
| relationship | TEXT | Yes | - |
| is_primary | INTEGER | Yes | 0 |

References: guardian_id → guardians.id, student_id → students.id.

## student_interventions

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| flag_id | INTEGER | Yes | - |
| teacher_id | INTEGER | Yes | - |
| action | TEXT | Yes | - |
| follow_up_date | TEXT | Yes | - |
| status | TEXT | Yes | - |

References: teacher_id → teachers.id, flag_id → performance_flags.id.

## student_leave_requests

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| enrollment_id | INTEGER | Yes | - |
| from_date | TEXT | Yes | - |
| to_date | TEXT | Yes | - |
| reason | TEXT | Yes | - |
| status | TEXT | Yes | - |

References: enrollment_id → enrollments.id.

## student_transfers

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| enrollment_id | INTEGER | Yes | - |
| new_enrollment_id | INTEGER | Yes | - |
| reason | TEXT | Yes | - |
| transferred_at | TEXT | Yes | - |

References: new_enrollment_id → enrollments.id, enrollment_id → enrollments.id.

## students

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| user_id | INTEGER | Yes | - |
| admission_number | TEXT | Yes | - |
| name | TEXT | Yes | - |
| school | TEXT | No | - |
| board | TEXT | No | - |
| status | TEXT | Yes | - |

References: user_id → users.id.

## study_materials

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| subject_id | INTEGER | Yes | - |
| teacher_id | INTEGER | Yes | - |
| title | TEXT | Yes | - |
| object_key | TEXT | No | - |
| external_url | TEXT | No | - |
| status | TEXT | Yes | - |
| published_at | TEXT | No | - |

References: teacher_id → teachers.id, subject_id → subjects.id.

## subjects

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| name | TEXT | Yes | - |
| code | TEXT | Yes | - |

## syllabus_chapters

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| subject_id | INTEGER | Yes | - |
| name | TEXT | Yes | - |
| sequence | INTEGER | Yes | - |

References: subject_id → subjects.id.

## syllabus_topics

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| chapter_id | INTEGER | Yes | - |
| name | TEXT | Yes | - |
| sequence | INTEGER | Yes | - |

References: chapter_id → syllabus_chapters.id.

## teacher_assignments

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| teacher_id | INTEGER | Yes | - |
| batch_subject_id | INTEGER | Yes | - |

References: batch_subject_id → batch_subjects.id, teacher_id → teachers.id.

## teacher_availability

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| teacher_id | INTEGER | Yes | - |
| weekday | INTEGER | Yes | - |
| start_time | TEXT | Yes | - |
| end_time | TEXT | Yes | - |

References: teacher_id → teachers.id.

## teacher_leaves

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| teacher_id | INTEGER | Yes | - |
| start_date | TEXT | Yes | - |
| end_date | TEXT | Yes | - |
| status | TEXT | Yes | - |

References: teacher_id → teachers.id.

## teacher_remarks

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| enrollment_id | INTEGER | Yes | - |
| teacher_id | INTEGER | Yes | - |
| remark | TEXT | Yes | - |
| created_at | TEXT | Yes | - |

References: teacher_id → teachers.id, enrollment_id → enrollments.id.

## teachers

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| user_id | INTEGER | Yes | - |
| employee_code | TEXT | Yes | - |

References: user_id → users.id.

## users

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| firebase_uid | TEXT | No | - |
| role_id | INTEGER | Yes | - |
| full_name | TEXT | Yes | - |
| email | TEXT | No | - |
| phone | TEXT | No | - |
| profile_image_url | TEXT | No | - |
| status | TEXT | Yes | 'pending' |
| last_login_at | TEXT | No | - |
| created_at | TEXT | No | CURRENT_TIMESTAMP |
| updated_at | TEXT | No | CURRENT_TIMESTAMP |

References: role_id → roles.id.

## whatsapp_accounts

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| business_account_id | TEXT | Yes | - |
| phone_number_id | TEXT | Yes | - |
| enabled | INTEGER | Yes | 0 |

## whatsapp_webhook_events

| Column | Type | Required | Default |
|---|---|---|---|
| id | INTEGER | Primary key | - |
| external_event_id | TEXT | Yes | - |
| event_type | TEXT | Yes | - |
| received_at | TEXT | Yes | - |
| processed_at | TEXT | No | - |

# Reporting views

- **v_batch_attendance**: batch_id, recorded_sessions, attended, absent, late, approved_leave, attendance_percent.

- **v_daily_attendance**: attendance_date, batch_id, enrollment_id, student_id, status, arrival_at.

- **v_enrollment_summary**: batch_id, batch_name, academic_year_id, capacity, active_students, available_seats.

- **v_exam_results**: mark_id, enrollment_id, student_id, batch_id, exam_id, subject_id, status, marks, max_marks, pass_marks, percentage, outcome.

- **v_exam_subject_summary**: exam_id, batch_id, subject_id, candidates, scored, absent, passed, failed, average_percentage.

- **v_fee_summary**: enrollment_id, student_id, batch_id, student_fee_plan_id, base_paise, concession_paise, payable_paise, paid_paise, outstanding_paise, overdue_paise.

- **v_homework_performance**: enrollment_id, student_id, batch_id, assigned, submitted, submitted_late, overdue, reviewed.

- **v_installment_balance**: installment_id, student_fee_plan_id, sequence, due_date, amount_paise, paid_paise, outstanding_paise, status.

- **v_monthly_collections**: month, collected_paise, refunded_paise, net_collection_paise.

- **v_notification_summary**: channel, status, delivery_count.

- **v_student_attendance**: enrollment_id, student_id, batch_id, recorded_sessions, attended, absent, late, approved_leave, attendance_percent.

- **v_student_performance**: enrollment_id, student_id, batch_id, attendance_percent, exam_percent, scored_tests, homework_assigned, homework_submitted.

- **v_teacher_schedule**: lecture_id, teacher_id, teacher_name, batch_id, subject_id, room_id, starts_at, ends_at, status.
