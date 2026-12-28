-- 011 fee management

CREATE TABLE fee_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL,
  academic_year_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  base_paise INTEGER NOT NULL,
  FOREIGN KEY(course_id) REFERENCES courses(id),
  FOREIGN KEY(academic_year_id) REFERENCES academic_years(id),
  CHECK(base_paise>=0),
  UNIQUE(course_id,academic_year_id,name)
);

CREATE INDEX idx_fee_plans_1 ON fee_plans(course_id);

CREATE INDEX idx_fee_plans_2 ON fee_plans(academic_year_id);

CREATE TABLE student_fee_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  enrollment_id INTEGER NOT NULL,
  fee_plan_id INTEGER NOT NULL,
  base_paise INTEGER NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY(enrollment_id) REFERENCES enrollments(id),
  FOREIGN KEY(fee_plan_id) REFERENCES fee_plans(id),
  CHECK(base_paise>=0),
  CHECK(status IN ('active','cancelled')),
  UNIQUE(enrollment_id)
);

CREATE INDEX idx_student_fee_plans_1 ON student_fee_plans(enrollment_id);

CREATE INDEX idx_student_fee_plans_2 ON student_fee_plans(fee_plan_id);

CREATE TABLE fee_concessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_fee_plan_id INTEGER NOT NULL,
  amount_paise INTEGER NOT NULL,
  reason TEXT NOT NULL,
  approved_by INTEGER NOT NULL,
  FOREIGN KEY(student_fee_plan_id) REFERENCES student_fee_plans(id),
  FOREIGN KEY(approved_by) REFERENCES users(id),
  CHECK(amount_paise>0)
);

CREATE INDEX idx_fee_concessions_1 ON fee_concessions(student_fee_plan_id);

CREATE INDEX idx_fee_concessions_2 ON fee_concessions(approved_by);

CREATE TABLE fee_installments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_fee_plan_id INTEGER NOT NULL,
  sequence INTEGER NOT NULL,
  due_date TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  FOREIGN KEY(student_fee_plan_id) REFERENCES student_fee_plans(id),
  CHECK(sequence>0),
  CHECK(amount_paise>0),
  UNIQUE(student_fee_plan_id,sequence)
);

CREATE INDEX idx_fee_installments_1 ON fee_installments(student_fee_plan_id);

CREATE INDEX idx_fee_installments_2 ON fee_installments(due_date);

CREATE TABLE payment_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_fee_plan_id INTEGER NOT NULL,
  external_order_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY(student_fee_plan_id) REFERENCES student_fee_plans(id),
  CHECK(amount_paise>0),
  CHECK(status IN ('created','paid','failed','cancelled')),
  UNIQUE(external_order_id)
);

CREATE INDEX idx_payment_orders_1 ON payment_orders(student_fee_plan_id);

CREATE TABLE payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_fee_plan_id INTEGER NOT NULL,
  order_id INTEGER,
  method TEXT NOT NULL,
  amount_paise INTEGER NOT NULL,
  status TEXT NOT NULL,
  external_payment_id TEXT,
  received_at TEXT NOT NULL,
  FOREIGN KEY(student_fee_plan_id) REFERENCES student_fee_plans(id),
  FOREIGN KEY(order_id) REFERENCES payment_orders(id),
  CHECK(amount_paise>0),
  CHECK(method IN ('cash','upi','bank','cheque','razorpay')),
  CHECK(status IN ('pending','confirmed','failed')),
  UNIQUE(external_payment_id)
);

CREATE INDEX idx_payments_1 ON payments(student_fee_plan_id);

CREATE INDEX idx_payments_2 ON payments(order_id);

CREATE INDEX idx_payments_3 ON payments(status,received_at);

CREATE TABLE payment_allocations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_id INTEGER NOT NULL,
  installment_id INTEGER NOT NULL,
  amount_paise INTEGER NOT NULL,
  FOREIGN KEY(payment_id) REFERENCES payments(id),
  FOREIGN KEY(installment_id) REFERENCES fee_installments(id),
  CHECK(amount_paise>0),
  UNIQUE(payment_id,installment_id)
);

CREATE INDEX idx_payment_allocations_1 ON payment_allocations(payment_id);

CREATE INDEX idx_payment_allocations_2 ON payment_allocations(installment_id);

CREATE TRIGGER allocate_valid_insert BEFORE INSERT ON payment_allocations WHEN NOT EXISTS (SELECT 1 FROM payments p JOIN fee_installments i ON i.id=NEW.installment_id WHERE p.id=NEW.payment_id AND p.student_fee_plan_id=i.student_fee_plan_id AND p.status='confirmed') OR NEW.amount_paise+COALESCE((SELECT SUM(amount_paise) FROM payment_allocations a WHERE a.payment_id=NEW.payment_id AND a.id<>NEW.id),0)>(SELECT amount_paise FROM payments WHERE id=NEW.payment_id) OR NEW.amount_paise+COALESCE((SELECT SUM(a.amount_paise)-COALESCE((SELECT SUM(r.amount_paise) FROM refunds r JOIN payment_allocations ra ON ra.id=r.allocation_id WHERE ra.installment_id=NEW.installment_id AND r.status='confirmed'),0) FROM payment_allocations a WHERE a.installment_id=NEW.installment_id AND a.id<>NEW.id),0)>(SELECT amount_paise FROM fee_installments WHERE id=NEW.installment_id) BEGIN SELECT RAISE(ABORT,'Invalid or excessive payment allocation'); END;

CREATE TRIGGER allocate_valid_update BEFORE UPDATE ON payment_allocations WHEN NOT EXISTS (SELECT 1 FROM payments p JOIN fee_installments i ON i.id=NEW.installment_id WHERE p.id=NEW.payment_id AND p.student_fee_plan_id=i.student_fee_plan_id AND p.status='confirmed') OR NEW.amount_paise+COALESCE((SELECT SUM(amount_paise) FROM payment_allocations a WHERE a.payment_id=NEW.payment_id AND a.id<>NEW.id),0)>(SELECT amount_paise FROM payments WHERE id=NEW.payment_id) OR NEW.amount_paise+COALESCE((SELECT SUM(a.amount_paise)-COALESCE((SELECT SUM(r.amount_paise) FROM refunds r JOIN payment_allocations ra ON ra.id=r.allocation_id WHERE ra.installment_id=NEW.installment_id AND r.status='confirmed'),0) FROM payment_allocations a WHERE a.installment_id=NEW.installment_id AND a.id<>NEW.id),0)>(SELECT amount_paise FROM fee_installments WHERE id=NEW.installment_id) BEGIN SELECT RAISE(ABORT,'Invalid or excessive payment allocation'); END;

CREATE TABLE refunds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  allocation_id INTEGER NOT NULL,
  amount_paise INTEGER NOT NULL,
  status TEXT NOT NULL,
  reason TEXT NOT NULL,
  external_refund_id TEXT,
  refunded_at TEXT NOT NULL,
  FOREIGN KEY(allocation_id) REFERENCES payment_allocations(id),
  CHECK(amount_paise>0),
  CHECK(status IN ('pending','confirmed','failed')),
  UNIQUE(external_refund_id)
);

CREATE INDEX idx_refunds_1 ON refunds(allocation_id);

CREATE TRIGGER refund_valid_insert BEFORE INSERT ON refunds WHEN NEW.status='confirmed' AND NEW.amount_paise+COALESCE((SELECT SUM(amount_paise) FROM refunds WHERE allocation_id=NEW.allocation_id AND status='confirmed' AND id<>NEW.id),0)>(SELECT amount_paise FROM payment_allocations WHERE id=NEW.allocation_id) BEGIN SELECT RAISE(ABORT,'Refund exceeds allocation'); END;

CREATE TRIGGER refund_valid_update BEFORE UPDATE ON refunds WHEN NEW.status='confirmed' AND NEW.amount_paise+COALESCE((SELECT SUM(amount_paise) FROM refunds WHERE allocation_id=NEW.allocation_id AND status='confirmed' AND id<>NEW.id),0)>(SELECT amount_paise FROM payment_allocations WHERE id=NEW.allocation_id) BEGIN SELECT RAISE(ABORT,'Refund exceeds allocation'); END;

CREATE TABLE fee_receipts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_id INTEGER NOT NULL,
  receipt_number TEXT NOT NULL,
  object_key TEXT,
  issued_at TEXT NOT NULL,
  FOREIGN KEY(payment_id) REFERENCES payments(id),
  UNIQUE(receipt_number),
  UNIQUE(payment_id)
);

CREATE INDEX idx_fee_receipts_1 ON fee_receipts(payment_id);

CREATE TRIGGER receipt_confirmed_insert BEFORE INSERT ON fee_receipts WHEN NOT EXISTS (SELECT 1 FROM payments WHERE id=NEW.payment_id AND status='confirmed') BEGIN SELECT RAISE(ABORT,'Receipt requires confirmed payment'); END;

CREATE TRIGGER receipt_confirmed_update BEFORE UPDATE ON fee_receipts WHEN NOT EXISTS (SELECT 1 FROM payments WHERE id=NEW.payment_id AND status='confirmed') BEGIN SELECT RAISE(ABORT,'Receipt requires confirmed payment'); END;

CREATE TABLE fee_followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_fee_plan_id INTEGER NOT NULL,
  owner_id INTEGER NOT NULL,
  promised_date TEXT,
  remarks TEXT,
  status TEXT NOT NULL,
  FOREIGN KEY(student_fee_plan_id) REFERENCES student_fee_plans(id),
  FOREIGN KEY(owner_id) REFERENCES users(id),
  CHECK(status IN ('open','resolved','paused'))
);

CREATE INDEX idx_fee_followups_1 ON fee_followups(student_fee_plan_id);

CREATE INDEX idx_fee_followups_2 ON fee_followups(owner_id);

CREATE TABLE payment_webhook_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  external_event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  received_at TEXT NOT NULL,
  processed_at TEXT,
  status TEXT NOT NULL,
  UNIQUE(external_event_id)
);
