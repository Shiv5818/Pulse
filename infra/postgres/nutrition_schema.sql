-- ═══════════════════════════════════════════
-- NUTRITION SERVICE DATABASE SCHEMA
-- pulse_nutrition database
-- ═══════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── FOOD ITEMS LIBRARY ─────────────────────
CREATE TABLE IF NOT EXISTS food_items (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name              VARCHAR(300) NOT NULL,
    brand             VARCHAR(200),
    barcode           VARCHAR(50) UNIQUE,
    category          VARCHAR(100),
    serving_size_g    NUMERIC(8,2) NOT NULL DEFAULT 100,
    calories          NUMERIC(8,2) NOT NULL DEFAULT 0,
    protein_g         NUMERIC(8,2) DEFAULT 0,
    carbs_g           NUMERIC(8,2) DEFAULT 0,
    fat_g             NUMERIC(8,2) DEFAULT 0,
    fiber_g           NUMERIC(8,2) DEFAULT 0,
    sugar_g           NUMERIC(8,2) DEFAULT 0,
    sodium_mg         NUMERIC(8,2) DEFAULT 0,
    cholesterol_mg    NUMERIC(8,2) DEFAULT 0,
    saturated_fat_g   NUMERIC(8,2) DEFAULT 0,
    vitamin_c_mg      NUMERIC(8,2) DEFAULT 0,
    calcium_mg        NUMERIC(8,2) DEFAULT 0,
    iron_mg           NUMERIC(8,2) DEFAULT 0,
    potassium_mg      NUMERIC(8,2) DEFAULT 0,
    is_verified       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── MEAL LOGS ──────────────────────────────
CREATE TABLE IF NOT EXISTS meal_logs (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL,
    meal_type   VARCHAR(20) NOT NULL,   -- 'breakfast' | 'lunch' | 'dinner' | 'snack'
    logged_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    date        DATE NOT NULL DEFAULT CURRENT_DATE,
    notes       TEXT
);

-- ─── MEAL LOG ITEMS ─────────────────────────
CREATE TABLE IF NOT EXISTS meal_log_items (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    meal_log_id   UUID NOT NULL REFERENCES meal_logs(id) ON DELETE CASCADE,
    food_item_id  UUID NOT NULL REFERENCES food_items(id),
    quantity_g    NUMERIC(8,2) NOT NULL,
    -- computed macros at log time (denormalised for performance)
    calories      NUMERIC(8,2) NOT NULL,
    protein_g     NUMERIC(8,2) NOT NULL,
    carbs_g       NUMERIC(8,2) NOT NULL,
    fat_g         NUMERIC(8,2) NOT NULL,
    fiber_g       NUMERIC(8,2) NOT NULL DEFAULT 0,
    sugar_g       NUMERIC(8,2) NOT NULL DEFAULT 0
);

-- ─── DAILY NUTRITION SUMMARY (materialised cache) ──
CREATE TABLE IF NOT EXISTS daily_nutrition_summaries (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id           UUID NOT NULL,
    date              DATE NOT NULL,
    total_calories    NUMERIC(8,2) NOT NULL DEFAULT 0,
    total_protein_g   NUMERIC(8,2) NOT NULL DEFAULT 0,
    total_carbs_g     NUMERIC(8,2) NOT NULL DEFAULT 0,
    total_fat_g       NUMERIC(8,2) NOT NULL DEFAULT 0,
    total_fiber_g     NUMERIC(8,2) NOT NULL DEFAULT 0,
    total_sugar_g     NUMERIC(8,2) NOT NULL DEFAULT 0,
    total_sodium_mg   NUMERIC(8,2) NOT NULL DEFAULT 0,
    water_ml          INT NOT NULL DEFAULT 0,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, date)
);

-- ─── NUTRITION GOALS ────────────────────────
CREATE TABLE IF NOT EXISTS nutrition_goals (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id           UUID UNIQUE NOT NULL,
    calorie_target    INT NOT NULL DEFAULT 2000,
    protein_target_g  INT NOT NULL DEFAULT 150,
    carbs_target_g    INT NOT NULL DEFAULT 250,
    fat_target_g      INT NOT NULL DEFAULT 65,
    fiber_target_g    INT NOT NULL DEFAULT 30,
    water_target_ml   INT NOT NULL DEFAULT 2500,
    sugar_limit_g     INT NOT NULL DEFAULT 50,
    sodium_limit_mg   INT NOT NULL DEFAULT 2300,
    cholesterol_limit_mg INT NOT NULL DEFAULT 300,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── WATER LOGS ─────────────────────────────
CREATE TABLE IF NOT EXISTS water_logs (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL,
    amount_ml   INT NOT NULL,
    logged_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    date        DATE NOT NULL DEFAULT CURRENT_DATE
);

-- ─── CUSTOM RECIPES ─────────────────────────
CREATE TABLE IF NOT EXISTS recipes (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id      UUID NOT NULL,
    name         VARCHAR(300) NOT NULL,
    description  TEXT,
    servings     INT NOT NULL DEFAULT 1,
    instructions TEXT,
    image_url    TEXT,
    is_public    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recipe_ingredients (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recipe_id    UUID NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    food_item_id UUID NOT NULL REFERENCES food_items(id),
    quantity_g   NUMERIC(8,2) NOT NULL
);

-- ─── SEED: COMMON FOOD ITEMS ─────────────────
INSERT INTO food_items (name, category, serving_size_g, calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg, cholesterol_mg, is_verified)
VALUES
    ('Chicken Breast (cooked)',   'protein',   100, 165, 31.0, 0,    3.6, 0,   0,    74,  85,  TRUE),
    ('Brown Rice (cooked)',       'grains',    100, 111, 2.6,  23.0, 0.9, 1.8, 0.4,  5,   0,   TRUE),
    ('Whole Egg',                 'protein',    50,  72, 6.3,  0.4,  5.0, 0,   0.4,  71,  186, TRUE),
    ('Banana',                    'fruits',    118, 105, 1.3,  27.0, 0.4, 3.1, 14.4, 1,   0,   TRUE),
    ('Greek Yogurt (plain)',      'dairy',     245, 130, 17.0, 9.0,  0.7, 0,   7.0,  68,  7,   TRUE),
    ('Oats (dry)',                'grains',     40, 152, 5.3,  27.4, 2.6, 4.0, 0.5,  2,   0,   TRUE),
    ('Broccoli (cooked)',         'vegetables', 91,  31, 2.6,  6.0,  0.3, 2.6, 1.5,  64,  0,   TRUE),
    ('Almonds',                   'nuts',       28, 164, 6.0,  6.1,  14.2,3.5, 1.2,  1,   0,   TRUE),
    ('Salmon (cooked)',           'protein',   100, 208, 20.5, 0,    13.4,0,   0,    59,  63,  TRUE),
    ('Sweet Potato (cooked)',     'vegetables', 100, 86, 1.6,  20.1, 0.1, 3.0, 4.2,  36,  0,   TRUE),
    ('Whole Wheat Bread',         'grains',     30,  81, 4.0,  15.0, 1.1, 1.9, 1.5,  146, 0,   TRUE),
    ('Milk (whole)',              'dairy',     240, 149, 8.0,  11.7, 8.0, 0,   12.3, 105, 24,  TRUE),
    ('Apple',                     'fruits',    182,  95, 0.5,  25.1, 0.3, 4.4, 18.9, 2,   0,   TRUE),
    ('Lentils (cooked)',          'legumes',   198, 230, 17.9, 39.9, 0.8, 15.6,3.6,  4,   0,   TRUE),
    ('Olive Oil',                 'fats',       14, 124, 0,    0,    14.0,0,   0,    0,   0,   TRUE),
    ('Avocado',                   'fats',       68, 114, 1.3,  6.0,  10.5,4.6, 0.2,  5,   0,   TRUE),
    ('Spinach (raw)',             'vegetables', 30,   7, 0.9,  1.1,  0.1, 0.7, 0.1,  24,  0,   TRUE),
    ('Cottage Cheese',            'dairy',     226, 163, 28.0, 6.2,  2.3, 0,   6.2,  696, 18,  TRUE)
ON CONFLICT DO NOTHING;

-- ─── INDEXES ────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_meal_logs_user_date   ON meal_logs(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_meal_items_log        ON meal_log_items(meal_log_id);
CREATE INDEX IF NOT EXISTS idx_daily_summary_user    ON daily_nutrition_summaries(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_water_logs_user_date  ON water_logs(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_food_items_name       ON food_items USING gin(to_tsvector('english', name));
CREATE INDEX IF NOT EXISTS idx_food_barcode          ON food_items(barcode);
CREATE INDEX IF NOT EXISTS idx_recipes_user          ON recipes(user_id);
