-- ═══════════════════════════════════════════
-- MENTAL WELLNESS SERVICE DATABASE SCHEMA
-- pulse_mental database
-- ═══════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── MOOD LOGS ──────────────────────────────
CREATE TABLE IF NOT EXISTS mood_logs (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL,
    score       SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),  -- 1=awful 5=great
    emotions    TEXT[],     -- ['anxious','calm','happy','tired','stressed']
    notes       TEXT,
    logged_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    date        DATE NOT NULL DEFAULT CURRENT_DATE
);

-- ─── SLEEP LOGS ─────────────────────────────
CREATE TABLE IF NOT EXISTS sleep_logs (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id        UUID NOT NULL,
    bedtime        TIMESTAMPTZ NOT NULL,
    wake_time      TIMESTAMPTZ NOT NULL,
    duration_min   INT GENERATED ALWAYS AS (
                       EXTRACT(EPOCH FROM (wake_time - bedtime))::INT / 60
                   ) STORED,
    quality_score  SMALLINT CHECK (quality_score BETWEEN 1 AND 5),
    deep_sleep_min INT,
    rem_sleep_min  INT,
    awakenings     INT DEFAULT 0,
    notes          TEXT,
    source         VARCHAR(30) DEFAULT 'manual',  -- 'fitbit' | 'apple_watch' | 'manual'
    date           DATE NOT NULL
);

-- ─── STRESS LOGS ────────────────────────────
CREATE TABLE IF NOT EXISTS stress_logs (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL,
    level       SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 10),
    triggers    TEXT[],
    notes       TEXT,
    logged_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    date        DATE NOT NULL DEFAULT CURRENT_DATE
);

-- ─── BREATHING SESSIONS ─────────────────────
CREATE TABLE IF NOT EXISTS breathing_sessions (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id      UUID NOT NULL,
    technique    VARCHAR(50) NOT NULL DEFAULT '4-7-8',  -- '4-7-8' | 'box' | 'belly'
    duration_sec INT NOT NULL,
    completed    BOOLEAN NOT NULL DEFAULT TRUE,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── JOURNAL ENTRIES ────────────────────────
CREATE TABLE IF NOT EXISTS journal_entries (
    id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id    UUID NOT NULL,
    title      VARCHAR(300),
    body       TEXT NOT NULL,
    mood_score SMALLINT,
    tags       TEXT[],
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── BURNOUT ASSESSMENTS ────────────────────
CREATE TABLE IF NOT EXISTS burnout_assessments (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id          UUID NOT NULL,
    exhaustion_score SMALLINT NOT NULL CHECK (exhaustion_score BETWEEN 0 AND 10),
    detachment_score SMALLINT NOT NULL CHECK (detachment_score BETWEEN 0 AND 10),
    efficacy_score   SMALLINT NOT NULL CHECK (efficacy_score BETWEEN 0 AND 10),
    overall_risk     VARCHAR(20),  -- 'low' | 'medium' | 'high' | 'critical'
    ai_insight       TEXT,
    assessed_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── WELLNESS GOALS ─────────────────────────
CREATE TABLE IF NOT EXISTS wellness_goals (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id       UUID NOT NULL,
    type          VARCHAR(50),    -- 'sleep_hrs' | 'meditation_min' | 'journal_streak' | 'mood_target'
    title         VARCHAR(200) NOT NULL,
    target_value  NUMERIC(8,2),
    current_value NUMERIC(8,2) DEFAULT 0,
    unit          VARCHAR(30),
    is_completed  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── DAILY MENTAL SUMMARY ───────────────────
CREATE TABLE IF NOT EXISTS daily_mental_summaries (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id           UUID NOT NULL,
    date              DATE NOT NULL,
    avg_mood          NUMERIC(3,1),
    avg_stress        NUMERIC(3,1),
    sleep_hrs         NUMERIC(4,1),
    sleep_quality     NUMERIC(3,1),
    breathing_min     INT DEFAULT 0,
    journaled         BOOLEAN DEFAULT FALSE,
    burnout_flag      BOOLEAN DEFAULT FALSE,
    ai_insight        TEXT,
    UNIQUE(user_id, date)
);

-- ─── INDEXES ────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_mood_logs_user       ON mood_logs(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_sleep_logs_user      ON sleep_logs(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_stress_logs_user     ON stress_logs(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_breathing_user       ON breathing_sessions(user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_journal_user         ON journal_entries(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_burnout_user         ON burnout_assessments(user_id, assessed_at DESC);
CREATE INDEX IF NOT EXISTS idx_mental_summary_user  ON daily_mental_summaries(user_id, date DESC);

-- ─── TRIGGERS ───────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_journal_updated
    BEFORE UPDATE ON journal_entries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
