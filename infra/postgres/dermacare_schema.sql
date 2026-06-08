-- ═══════════════════════════════════════════
-- DERMACARE SERVICE DATABASE SCHEMA
-- pulse_dermacare database
-- ═══════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── SKIN PROFILES ──────────────────────────
CREATE TABLE IF NOT EXISTS skin_profiles (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id          UUID UNIQUE NOT NULL,
    skin_type        VARCHAR(30),    -- 'oily' | 'dry' | 'combination' | 'normal' | 'sensitive'
    concerns         TEXT[],         -- ['acne','dark_spots','wrinkles','dryness','redness']
    fitzpatrick_type SMALLINT,       -- 1–6 skin tone scale
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── SKIN ANALYSES (from photo upload) ──────
CREATE TABLE IF NOT EXISTS skin_analyses (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id          UUID NOT NULL,
    photo_s3_key     TEXT,
    photo_url        TEXT,
    hydration_pct    NUMERIC(5,1),
    oiliness_pct     NUMERIC(5,1),
    pore_score       NUMERIC(5,1),
    texture_score    NUMERIC(5,1),
    dark_spots_score NUMERIC(5,1),
    redness_score    NUMERIC(5,1),
    overall_score    NUMERIC(5,1),
    ai_summary       TEXT,
    concerns_detected TEXT[],
    analyzed_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── SKINCARE PRODUCTS ──────────────────────
CREATE TABLE IF NOT EXISTS products (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id        UUID,              -- NULL = global product library
    name           VARCHAR(300) NOT NULL,
    brand          VARCHAR(200),
    category       VARCHAR(50) NOT NULL,  -- 'cleanser'|'toner'|'serum'|'moisturiser'|'spf'|'treatment'|'eye_cream'|'mask'
    skin_type_fit  TEXT[],
    key_ingredients TEXT[],
    spf_value      INT,
    image_url      TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── SKINCARE ROUTINES ──────────────────────
CREATE TABLE IF NOT EXISTS routines (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL,
    time_of_day VARCHAR(10) NOT NULL,   -- 'am' | 'pm'
    name        VARCHAR(200) NOT NULL DEFAULT 'My Routine',
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── ROUTINE STEPS ──────────────────────────
CREATE TABLE IF NOT EXISTS routine_steps (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    routine_id  UUID NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
    product_id  UUID REFERENCES products(id),
    step_number SMALLINT NOT NULL,
    name        VARCHAR(200) NOT NULL,
    instructions TEXT,
    wait_min    INT DEFAULT 0
);

-- ─── ROUTINE LOGS (completed) ───────────────
CREATE TABLE IF NOT EXISTS routine_logs (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL,
    routine_id  UUID NOT NULL REFERENCES routines(id),
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    date        DATE NOT NULL DEFAULT CURRENT_DATE,
    notes       TEXT
);

-- ─── SKIN PROGRESS WEEKLY ───────────────────
CREATE TABLE IF NOT EXISTS skin_weekly_progress (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id          UUID NOT NULL,
    week_start       DATE NOT NULL,
    hydration_avg    NUMERIC(5,1),
    oiliness_avg     NUMERIC(5,1),
    overall_avg      NUMERIC(5,1),
    improvement_pct  NUMERIC(5,1),
    ai_note          TEXT,
    UNIQUE(user_id, week_start)
);

-- ─── AI RECOMMENDATIONS ─────────────────────
CREATE TABLE IF NOT EXISTS ai_recommendations (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL,
    type        VARCHAR(50),    -- 'product' | 'routine_change' | 'diet_tip' | 'ingredient_avoid'
    title       VARCHAR(300),
    body        TEXT,
    priority    SMALLINT DEFAULT 3,
    is_dismissed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── SEED: GLOBAL PRODUCT LIBRARY ───────────
INSERT INTO products (user_id, name, brand, category, skin_type_fit, key_ingredients, spf_value)
VALUES
    (NULL, 'Gentle Foaming Cleanser',     'CeraVe',    'cleanser',     ARRAY['all','sensitive'],        ARRAY['ceramides','niacinamide'],   NULL),
    (NULL, 'Hydrating Facial Cleanser',   'CeraVe',    'cleanser',     ARRAY['dry','normal'],            ARRAY['ceramides','hyaluronic_acid'],NULL),
    (NULL, 'Niacinamide 10% + Zinc 1%',   'The Ordinary','serum',      ARRAY['oily','combination'],      ARRAY['niacinamide','zinc'],        NULL),
    (NULL, 'Hyaluronic Acid 2% + B5',     'The Ordinary','serum',      ARRAY['dry','normal','all'],      ARRAY['hyaluronic_acid','vitamin_b5'],NULL),
    (NULL, 'Retinol 0.5%',                'The Ordinary','treatment',  ARRAY['normal','combination'],    ARRAY['retinol'],                  NULL),
    (NULL, 'Vitamin C Suspension 23%',    'The Ordinary','serum',      ARRAY['normal','combination'],    ARRAY['vitamin_c'],                NULL),
    (NULL, 'Moisturizing Cream',          'CeraVe',    'moisturiser',  ARRAY['dry','normal','sensitive'],ARRAY['ceramides','petrolatum'],   NULL),
    (NULL, 'Oil-Free Moisturizer SPF 30', 'Neutrogena','spf',          ARRAY['oily','combination'],      ARRAY['octinoxate'],               30),
    (NULL, 'Ultra Light Daily UV Defense','Kiehl''s',  'spf',          ARRAY['all'],                     ARRAY['uva_uvb_filters'],          50),
    (NULL, 'Salicylic Acid 2% Solution',  'The Ordinary','treatment',  ARRAY['oily','acne_prone'],       ARRAY['salicylic_acid'],           NULL),
    (NULL, 'AHA 30% + BHA 2% Peeling',   'The Ordinary','treatment',  ARRAY['normal','combination'],    ARRAY['glycolic_acid','salicylic_acid'],NULL)
ON CONFLICT DO NOTHING;

-- ─── INDEXES ────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_skin_analyses_user    ON skin_analyses(user_id, analyzed_at DESC);
CREATE INDEX IF NOT EXISTS idx_routines_user         ON routines(user_id);
CREATE INDEX IF NOT EXISTS idx_routine_logs_user     ON routine_logs(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_weekly_progress_user  ON skin_weekly_progress(user_id, week_start DESC);
CREATE INDEX IF NOT EXISTS idx_ai_recs_user          ON ai_recommendations(user_id, created_at DESC);

-- ─── TRIGGERS ───────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_skin_profiles_updated
    BEFORE UPDATE ON skin_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_routines_updated
    BEFORE UPDATE ON routines
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
