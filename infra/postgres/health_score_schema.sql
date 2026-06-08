-- ═══════════════════════════════════════════
-- HEALTH SCORE SERVICE DATABASE SCHEMA
-- pulse_health_score database
-- ═══════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── DAILY HEALTH SCORES ────────────────────
CREATE TABLE IF NOT EXISTS health_scores (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             UUID NOT NULL,
    date                DATE NOT NULL,

    -- component scores (0–100)
    fitness_score       NUMERIC(5,1) NOT NULL DEFAULT 0,
    nutrition_score     NUMERIC(5,1) NOT NULL DEFAULT 0,
    mental_score        NUMERIC(5,1) NOT NULL DEFAULT 0,
    sleep_score         NUMERIC(5,1) NOT NULL DEFAULT 0,
    skin_score          NUMERIC(5,1) NOT NULL DEFAULT 0,

    -- weighted overall
    overall_score       NUMERIC(5,1) NOT NULL DEFAULT 0,

    -- component weights used
    fitness_weight      NUMERIC(4,2) NOT NULL DEFAULT 0.25,
    nutrition_weight    NUMERIC(4,2) NOT NULL DEFAULT 0.25,
    mental_weight       NUMERIC(4,2) NOT NULL DEFAULT 0.25,
    sleep_weight        NUMERIC(4,2) NOT NULL DEFAULT 0.15,
    skin_weight         NUMERIC(4,2) NOT NULL DEFAULT 0.10,

    -- raw inputs snapshot
    calories_pct        NUMERIC(5,1),    -- actual/target * 100
    workout_completed   BOOLEAN DEFAULT FALSE,
    mood_score          NUMERIC(3,1),
    sleep_hrs           NUMERIC(4,1),
    water_pct           NUMERIC(5,1),

    ai_insight          TEXT,
    trend               VARCHAR(10),    -- 'up' | 'down' | 'stable'
    calculated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(user_id, date)
);

-- ─── LIFE QUALITY PREDICTIONS ───────────────
CREATE TABLE IF NOT EXISTS life_quality_predictions (
    id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id              UUID NOT NULL,
    predicted_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    score                NUMERIC(5,1) NOT NULL,
    risk_factors         TEXT[],
    positive_factors     TEXT[],
    recommendations      JSONB,
    predicted_for_date   DATE NOT NULL
);

-- ─── WEEKLY HEALTH REPORTS ──────────────────
CREATE TABLE IF NOT EXISTS weekly_reports (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             UUID NOT NULL,
    week_start          DATE NOT NULL,
    week_end            DATE NOT NULL,
    avg_overall         NUMERIC(5,1),
    avg_fitness         NUMERIC(5,1),
    avg_nutrition       NUMERIC(5,1),
    avg_mental          NUMERIC(5,1),
    avg_sleep           NUMERIC(5,1),
    streak_days         INT DEFAULT 0,
    top_achievement     TEXT,
    focus_area          TEXT,
    ai_summary          TEXT,
    generated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, week_start)
);

-- ─── HEALTH TRENDS ──────────────────────────
CREATE TABLE IF NOT EXISTS health_trends (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL,
    metric      VARCHAR(50) NOT NULL,   -- 'overall_score' | 'weight' | 'sleep_hrs' | 'mood' ...
    period      VARCHAR(20) NOT NULL,   -- '7d' | '30d' | '90d'
    direction   VARCHAR(10) NOT NULL,   -- 'improving' | 'declining' | 'stable'
    change_pct  NUMERIC(6,2),
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, metric, period)
);

-- ─── STREAK TRACKING ────────────────────────
CREATE TABLE IF NOT EXISTS streaks (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id          UUID NOT NULL,
    type             VARCHAR(50) NOT NULL,   -- 'workout' | 'nutrition_log' | 'sleep_log' | 'meditation'
    current_streak   INT NOT NULL DEFAULT 0,
    longest_streak   INT NOT NULL DEFAULT 0,
    last_activity    DATE,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, type)
);

-- ─── INDEXES ────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_scores_user_date     ON health_scores(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_predictions_user     ON life_quality_predictions(user_id, predicted_at DESC);
CREATE INDEX IF NOT EXISTS idx_weekly_reports_user  ON weekly_reports(user_id, week_start DESC);
CREATE INDEX IF NOT EXISTS idx_streaks_user         ON streaks(user_id);
