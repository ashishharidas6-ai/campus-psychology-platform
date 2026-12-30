-- Neon read-only analytics mirror schema.
--
-- This mirrors the Supabase primary database tables so analytics queries can run
-- against Neon without touching the write database. Apply this DDL to the Neon
-- project referenced by VITE_NEON_DATABASE_URL.
--
-- All columns mirror the Supabase schema (snake_case). Only read-friendly
-- indexes are added here; Supabase owns writes and schema evolution.

-- Users
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  department TEXT,
  firstname TEXT,
  lastname TEXT,
  year INTEGER,
  semester INTEGER,
  batch TEXT,
  registration_completed BOOLEAN DEFAULT false,
  avatar_url TEXT,
  password_hash TEXT,
  salt TEXT,
  must_change_password BOOLEAN DEFAULT false,
  failed_attempts INTEGER DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- Slots
CREATE TABLE IF NOT EXISTS slots (
  id TEXT PRIMARY KEY,
  counselor_id TEXT NOT NULL,
  counselor_name TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'booked', 'closed')),
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_slots_counselor ON slots(counselor_id);
CREATE INDEX IF NOT EXISTS idx_slots_status ON slots(status);
CREATE INDEX IF NOT EXISTS idx_slots_starts_at ON slots(starts_at);

-- Bookings
CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  slot_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  counselor_id TEXT NOT NULL,
  counselor_name TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('requested', 'approved', 'declined', 'cancelled', 'completed')),
  request_note TEXT,
  decline_reason TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  decided_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bookings_student ON bookings(student_id);
CREATE INDEX IF NOT EXISTS idx_bookings_counselor ON bookings(counselor_id);
CREATE INDEX IF NOT EXISTS idx_bookings_slot ON bookings(slot_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_created_at ON bookings(created_at);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  booking_id TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);

-- Conversations
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  counselor_id TEXT NOT NULL,
  counselor_name TEXT NOT NULL,
  participants JSONB,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_conversations_student ON conversations(student_id);
CREATE INDEX IF NOT EXISTS idx_conversations_counselor ON conversations(counselor_id);

-- Messages
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  body TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sent_at ON messages(sent_at);

-- Session records
CREATE TABLE IF NOT EXISTS session_records (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  counselor_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  student_ref TEXT NOT NULL,
  notes TEXT NOT NULL,
  action_plan TEXT NOT NULL,
  follow_up_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_session_records_booking ON session_records(booking_id);
CREATE INDEX IF NOT EXISTS idx_session_records_counselor ON session_records(counselor_id);
CREATE INDEX IF NOT EXISTS idx_session_records_deleted_at ON session_records(deleted_at);

-- Documents
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  uploaded_by_id TEXT NOT NULL,
  student_ref TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  extracted JSONB,
  status TEXT NOT NULL CHECK (status IN ('uploaded', 'verified', 'rejected')),
  reviewer_id TEXT,
  reject_reason TEXT,
  file_ref_id TEXT NOT NULL,
  file_url TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_documents_uploaded_by ON documents(uploaded_by_id);
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(status);
CREATE INDEX IF NOT EXISTS idx_documents_created_at ON documents(created_at);

-- Resources
CREATE TABLE IF NOT EXISTS resources (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  body TEXT NOT NULL,
  last_reviewed_at TIMESTAMPTZ,
  published BOOLEAN DEFAULT false,
  downloads INTEGER DEFAULT 0,
  file_url TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_resources_category ON resources(category);
CREATE INDEX IF NOT EXISTS idx_resources_published ON resources(published);

-- Roster
CREATE TABLE IF NOT EXISTS roster (
  id TEXT PRIMARY KEY,
  counselor_id TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  on_duty BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_roster_counselor ON roster(counselor_id);

-- Audit
CREATE TABLE IF NOT EXISTS audit (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit(at);

-- Message reads (realtime extensions)
CREATE TABLE IF NOT EXISTS message_reads (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  read_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT message_reads_message_id_user_id_key UNIQUE (message_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_message_reads_user ON message_reads(user_id);

-- User presence (realtime extensions)
CREATE TABLE IF NOT EXISTS user_presence (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  last_seen_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);

-- Message queue (offline sync extensions)
CREATE TABLE IF NOT EXISTS message_queue (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  synced BOOLEAN DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_message_queue_sender ON message_queue(sender_id, synced);
