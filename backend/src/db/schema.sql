-- ============================================================
-- AgentIQ v2 — Production PostgreSQL Schema
-- Run with: psql -U postgres -d agentiq -f schema.sql
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- for fast text search

-- ── COMPANIES (multi-tenant) ─────────────────────────────────
CREATE TABLE IF NOT EXISTS companies (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name             VARCHAR(255) NOT NULL,
  slug             VARCHAR(100) UNIQUE NOT NULL,
  industry         VARCHAR(100),
  country          VARCHAR(10) DEFAULT 'TN',
  language_primary VARCHAR(10) DEFAULT 'fr',
  plan             VARCHAR(50) DEFAULT 'starter',  -- starter|growth|scale
  is_active        BOOLEAN DEFAULT true,
  settings         JSONB DEFAULT '{}',
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ── USERS (admin + agent roles only, no supervisor) ──────────
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id    UUID REFERENCES companies(id) ON DELETE CASCADE,
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name     VARCHAR(255) NOT NULL,
  role          VARCHAR(20) NOT NULL CHECK (role IN ('admin','agent')),
  is_active     BOOLEAN DEFAULT true,
  last_login    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── TICKETS (new pipeline statuses) ─────────────────────────
CREATE TABLE IF NOT EXISTS tickets (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id           UUID REFERENCES companies(id) ON DELETE CASCADE,
  ticket_number        SERIAL,
  subject              VARCHAR(500) NOT NULL,
  customer_name        VARCHAR(255),
  customer_email       VARCHAR(255),
  customer_phone       VARCHAR(50),
  channel              VARCHAR(50) DEFAULT 'email',
  status               VARCHAR(50) DEFAULT 'new_email' CHECK (status IN (
                         'new_email','ai_processing','pending_admin_approval',
                         'assigned','accepted','in_progress',
                         'pending_admin_review','waiting_for_info',
                         'escalated','resolved','closed'
                       )),
  priority             VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low','medium','high','critical')),
  category             VARCHAR(100),
  language             VARCHAR(10) DEFAULT 'fr',
  sentiment            VARCHAR(20),
  assigned_to          UUID REFERENCES users(id),
  accepted_at          TIMESTAMPTZ,
  resolved_at          TIMESTAMPTZ,
  first_response_at    TIMESTAMPTZ,
  tags                 TEXT[] DEFAULT '{}',
  -- AI intake fields
  ai_summary           TEXT,
  ai_confidence        FLOAT,
  ai_suggested_agent   UUID REFERENCES users(id),
  ai_suggested_priority VARCHAR(20),
  metadata             JSONB DEFAULT '{}',
  created_at           TIMESTAMPTZ DEFAULT NOW(),
  updated_at           TIMESTAMPTZ DEFAULT NOW()
);

-- ── TICKET MESSAGES ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ticket_messages (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id    UUID REFERENCES tickets(id) ON DELETE CASCADE,
  sender_type  VARCHAR(20) NOT NULL CHECK (sender_type IN ('customer','agent','system')),
  sender_id    UUID REFERENCES users(id),
  sender_name  VARCHAR(255),
  content      TEXT NOT NULL,
  is_internal  BOOLEAN DEFAULT false,
  ai_generated BOOLEAN DEFAULT false,
  ai_edited    BOOLEAN DEFAULT false,
  metadata     JSONB DEFAULT '{}',
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── AI SUGGESTIONS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ai_suggestions (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id        UUID REFERENCES tickets(id) ON DELETE CASCADE,
  company_id       UUID REFERENCES companies(id),
  agent_id         UUID REFERENCES users(id),
  suggestion_text  TEXT NOT NULL,
  action           VARCHAR(30) DEFAULT 'pending' CHECK (action IN ('sent_as_is','edited_then_sent','discarded','pending')),
  response_time_ms INTEGER,
  model_used       VARCHAR(100),
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  acted_at         TIMESTAMPTZ
);

-- ── KNOWLEDGE BASE ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS knowledge_base (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  title      VARCHAR(255) NOT NULL,
  content    TEXT NOT NULL,
  category   VARCHAR(100),
  language   VARCHAR(10) DEFAULT 'fr',
  is_active  BOOLEAN DEFAULT true,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── EMAIL QUEUE ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS email_queue (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id  UUID REFERENCES companies(id),
  from_email  VARCHAR(255) NOT NULL,
  from_name   VARCHAR(255),
  subject     VARCHAR(500),
  body        TEXT,
  received_at TIMESTAMPTZ DEFAULT NOW(),
  processed   BOOLEAN DEFAULT false,
  ticket_id   UUID REFERENCES tickets(id),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── AUDIT LOGS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id),
  user_id    UUID REFERENCES users(id),
  action     VARCHAR(100) NOT NULL,
  entity_id  UUID,
  details    TEXT,
  ip_address INET,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── INDEXES ───────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_tickets_company      ON tickets(company_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status       ON tickets(company_id, status);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned     ON tickets(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tickets_created      ON tickets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_priority     ON tickets(company_id, priority) WHERE status NOT IN ('resolved','closed');
CREATE INDEX IF NOT EXISTS idx_messages_ticket      ON ticket_messages(ticket_id);
CREATE INDEX IF NOT EXISTS idx_users_company        ON users(company_id);
CREATE INDEX IF NOT EXISTS idx_users_email          ON users(email);
CREATE INDEX IF NOT EXISTS idx_ai_suggestions_agent ON ai_suggestions(agent_id);
CREATE INDEX IF NOT EXISTS idx_kb_company           ON knowledge_base(company_id);
CREATE INDEX IF NOT EXISTS idx_audit_company        ON audit_logs(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_queue_company  ON email_queue(company_id, processed);

-- Full-text search on tickets
CREATE INDEX IF NOT EXISTS idx_tickets_search ON tickets USING gin(to_tsvector('french', coalesce(subject,'') || ' ' || coalesce(customer_name,'')));

-- ── UPDATED_AT TRIGGER ────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_tickets_updated') THEN
    CREATE TRIGGER trg_tickets_updated BEFORE UPDATE ON tickets FOR EACH ROW EXECUTE FUNCTION update_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_users_updated') THEN
    CREATE TRIGGER trg_users_updated BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at();
  END IF;
END $$;
