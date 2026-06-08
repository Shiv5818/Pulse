-- ═══════════════════════════════════════════
-- FITNESS SERVICE DATABASE SCHEMA
-- pulse_fitness database
-- ═══════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── WORKOUT PLANS ──────────────────────────
CREATE TABLE IF NOT EXISTS workout_plans (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id        UUID NOT NULL,
    name           VARCHAR(200) NOT NULL,
    description    TEXT,
    goal           VARCHAR(50),    -- 'weight_loss' | 'muscle_gain' | 'endurance' | 'flexibility'
    duration_weeks INT NOT NULL DEFAULT 4,
    difficulty     VARCHAR(20),    -- 'beginner' | 'intermediate' | 'advanced'
    is_active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── EXERCISES LIBRARY ──────────────────────
CREATE TABLE IF NOT EXISTS exercises (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name             VARCHAR(200) NOT NULL,
    category         VARCHAR(50) NOT NULL,   -- 'cardio' | 'strength' | 'flexibility' | 'balance'
    muscle_groups    TEXT[],                  -- ['chest','triceps','shoulders']
    equipment        TEXT[],
    difficulty       VARCHAR(20),
    instructions     TEXT,
    youtube_video_id VARCHAR(50),
    calories_per_min NUMERIC(5,2),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── PLAN WORKOUT DAYS ──────────────────────
CREATE TABLE IF NOT EXISTS plan_workouts (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    plan_id     UUID NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
    day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    name        VARCHAR(200),
    week_number INT NOT NULL DEFAULT 1
);

-- ─── PLAN WORKOUT EXERCISES ─────────────────
CREATE TABLE IF NOT EXISTS plan_exercises (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workout_id   UUID NOT NULL REFERENCES plan_workouts(id) ON DELETE CASCADE,
    exercise_id  UUID NOT NULL REFERENCES exercises(id),
    sets         INT,
    reps         INT,
    duration_sec INT,
    rest_sec     INT DEFAULT 60,
    order_index  SMALLINT NOT NULL DEFAULT 0
);

-- ─── WORKOUT SESSIONS (logged by user) ──────
CREATE TABLE IF NOT EXISTS workout_sessions (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id        UUID NOT NULL,
    plan_id        UUID REFERENCES workout_plans(id),
    plan_workout_id UUID REFERENCES plan_workouts(id),
    name           VARCHAR(200),
    status         VARCHAR(20) NOT NULL DEFAULT 'in_progress',  -- 'in_progress' | 'completed' | 'skipped'
    started_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at   TIMESTAMPTZ,
    duration_min   INT,
    calories_burned INT,
    notes          TEXT,
    heart_rate_avg INT,
    heart_rate_max INT
);

-- ─── SESSION EXERCISE LOGS ──────────────────
CREATE TABLE IF NOT EXISTS session_exercise_logs (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id   UUID NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    exercise_id  UUID NOT NULL REFERENCES exercises(id),
    sets_done    INT,
    reps_done    INT,
    weight_kg    NUMERIC(6,2),
    duration_sec INT,
    notes        TEXT
);

-- ─── WEIGHT LOG ─────────────────────────────
CREATE TABLE IF NOT EXISTS weight_logs (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL,
    weight_kg   NUMERIC(5,2) NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── FITNESS GOALS ──────────────────────────
CREATE TABLE IF NOT EXISTS fitness_goals (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id       UUID NOT NULL,
    type          VARCHAR(50) NOT NULL,   -- 'run_5k' | 'lose_weight' | 'steps_daily' | 'custom'
    title         VARCHAR(200) NOT NULL,
    target_value  NUMERIC(10,2),
    current_value NUMERIC(10,2) DEFAULT 0,
    unit          VARCHAR(30),
    target_date   DATE,
    is_completed  BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at  TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── STEP COUNT (wearable sync) ─────────────
CREATE TABLE IF NOT EXISTS step_logs (
    id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id    UUID NOT NULL,
    steps      INT NOT NULL,
    date       DATE NOT NULL,
    source     VARCHAR(30) DEFAULT 'manual',  -- 'fitbit' | 'apple_watch' | 'manual'
    UNIQUE(user_id, date)
);

-- ─── SEED: EXERCISE LIBRARY ─────────────────
INSERT INTO exercises (name, category, muscle_groups, equipment, difficulty, instructions, youtube_video_id, calories_per_min)
VALUES
    ('Push-up',         'strength',    ARRAY['chest','triceps','shoulders'], ARRAY[]::TEXT[], 'beginner',      'Start in plank position...', 'IODxDxEs7iI', 7),
    ('Pull-up',         'strength',    ARRAY['back','biceps'],               ARRAY['bar'],    'intermediate',  'Hang from bar with overhand grip...', '_eRec74lb1I', 8),
    ('Squat',           'strength',    ARRAY['quads','glutes','hamstrings'], ARRAY[]::TEXT[], 'beginner',      'Stand with feet shoulder-width apart...', 'aclHkVaku9U', 8),
    ('Deadlift',        'strength',    ARRAY['back','glutes','hamstrings'],  ARRAY['barbell'],'intermediate',  'Stand behind barbell with feet hip-width...', 'op9kVnSso6Q', 9),
    ('Plank',           'strength',    ARRAY['core','shoulders'],            ARRAY[]::TEXT[], 'beginner',      'Hold body in straight line from head to heels...', 'pvIjrsm_Ql0', 5),
    ('Burpee',          'cardio',      ARRAY['full_body'],                   ARRAY[]::TEXT[], 'intermediate',  'From standing, drop to squat...', 'dZgVxmf6jkA', 12),
    ('Jump Rope',       'cardio',      ARRAY['calves','shoulders','core'],   ARRAY['rope'],   'beginner',      'Jump as rope passes under feet...', '1BZM2ueV4mQ', 12),
    ('Mountain Climber','cardio',      ARRAY['core','shoulders','quads'],    ARRAY[]::TEXT[], 'beginner',      'Start in push-up position...', 'nmwgirgXLYM', 10),
    ('Lunges',          'strength',    ARRAY['quads','glutes','hamstrings'], ARRAY[]::TEXT[], 'beginner',      'Step forward with one leg...', 'L8fvypPrzzs', 7),
    ('Bench Press',     'strength',    ARRAY['chest','triceps','shoulders'], ARRAY['barbell','bench'],'intermediate','Lie on bench, grip barbell...', 'gRVjAtPip0Y', 8),
    ('Running',         'cardio',      ARRAY['legs','core'],                 ARRAY[]::TEXT[], 'beginner',      'Maintain steady pace...', NULL, 10),
    ('Yoga — Sun Salutation','flexibility',ARRAY['full_body'],               ARRAY['mat'],    'beginner',      'Flow through 12 poses...', 'YeW8xGJA5fQ', 4)
ON CONFLICT DO NOTHING;

-- ─── INDEXES ────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_sessions_user       ON workout_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_date       ON workout_sessions(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_weight_logs_user    ON weight_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_weight_logs_date    ON weight_logs(recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_goals_user          ON fitness_goals(user_id);
CREATE INDEX IF NOT EXISTS idx_step_logs_user_date ON step_logs(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_plans_user          ON workout_plans(user_id);

-- ─── TRIGGERS ───────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_plans_updated
    BEFORE UPDATE ON workout_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_goals_updated
    BEFORE UPDATE ON fitness_goals
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
