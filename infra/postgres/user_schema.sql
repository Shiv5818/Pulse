-- ═══════════════════════════════════════════
-- USER / PROFILE SERVICE DATABASE SCHEMA
-- pulse_user database
-- ═══════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── USER PROFILES ──────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_user_id      UUID UNIQUE NOT NULL,          -- FK to auth service (cross-service ref)
    first_name        VARCHAR(100) NOT NULL,
    last_name         VARCHAR(100) NOT NULL,
    avatar_url        TEXT,
    date_of_birth     DATE,
    age               INT GENERATED ALWAYS AS (
                          EXTRACT(YEAR FROM AGE(date_of_birth))::INT
                      ) STORED,
    biological_sex    VARCHAR(20),                   -- 'male' | 'female' | 'prefer_not_to_say'
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── BODY MEASUREMENTS ──────────────────────
CREATE TABLE IF NOT EXISTS body_measurements (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id       UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    height_cm     NUMERIC(5,1),
    weight_kg     NUMERIC(5,2),
    bmi           NUMERIC(4,1) GENERATED ALWAYS AS (
                      ROUND((weight_kg / ((height_cm/100) * (height_cm/100)))::NUMERIC, 1)
                  ) STORED,
    body_fat_pct  NUMERIC(4,1),
    muscle_mass_kg NUMERIC(5,2),
    waist_cm      NUMERIC(5,1),
    hip_cm        NUMERIC(5,1),
    recorded_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- latest measurement view
CREATE OR REPLACE VIEW latest_measurements AS
SELECT DISTINCT ON (user_id) *
FROM body_measurements
ORDER BY user_id, recorded_at DESC;

-- ─── ONBOARDING DATA ────────────────────────
CREATE TABLE IF NOT EXISTS onboarding (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    body_type       VARCHAR(30),        -- 'ectomorph' | 'mesomorph' | 'endomorph' | 'unsure'
    activity_level  VARCHAR(30),        -- 'sedentary' | 'moderate' | 'active'
    conditions      TEXT[],             -- ['hypertension','diabetes',...]
    medications     TEXT[],
    sleep_goal_hrs  NUMERIC(3,1) DEFAULT 8,
    water_goal_ml   INT DEFAULT 2500,
    goals           TEXT[],             -- ['lose_weight','run_5k','improve_skin',...]
    completed       BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── DAILY REMINDERS ────────────────────────
CREATE TABLE IF NOT EXISTS reminders (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    type        VARCHAR(50) NOT NULL,   -- 'water' | 'medication' | 'workout' | 'skincare' | 'sleep'
    title       VARCHAR(200) NOT NULL,
    scheduled_at TIME NOT NULL,
    enabled     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── NOTIFICATION PREFERENCES ───────────────
CREATE TABLE IF NOT EXISTS notification_prefs (
    user_id             UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    email_reminders     BOOLEAN NOT NULL DEFAULT TRUE,
    push_reminders      BOOLEAN NOT NULL DEFAULT TRUE,
    weekly_report       BOOLEAN NOT NULL DEFAULT TRUE,
    health_alerts       BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── INDEXES ────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_profiles_auth_user    ON profiles(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_measurements_user     ON body_measurements(user_id);
CREATE INDEX IF NOT EXISTS idx_measurements_date     ON body_measurements(recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_onboarding_user       ON onboarding(user_id);
CREATE INDEX IF NOT EXISTS idx_reminders_user        ON reminders(user_id);

-- ─── TRIGGERS ───────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated
    BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_onboarding_updated
    BEFORE UPDATE ON onboarding
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
