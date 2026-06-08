# Pulse — AI Health Ecosystem

A full-stack, polyglot microservices platform for AI-powered personal health management.

---

## Architecture

```
pulse/
├── frontend/                  Next.js 14 + TypeScript + Tailwind
├── gateway/                   Nginx reverse proxy + rate limiting
├── services/
│   ├── auth-service/          Go — JWT auth, OAuth2, refresh tokens
│   ├── user-service/          Go — profiles, measurements, onboarding
│   ├── fitness-service/       Go — workouts, weight, goals, steps
│   ├── nutrition-service/     Python (FastAPI) — meals, macros, water
│   ├── dermacare-service/     Python (FastAPI) — skin analysis, routines
│   ├── mental-service/        Node.js (Express) — mood, sleep, breathing
│   ├── ai-coach-service/      Node.js — Claude API proxy, SSE streaming
│   └── health-score-service/  Python (FastAPI) — aggregated scoring
├── infra/
│   └── postgres/              7 schema SQL files (one per service)
└── scripts/
    └── start.sh               Quick start script
```

## Service Map

| Service           | Language      | Port | DB Port |
|-------------------|---------------|------|---------|
| auth-service      | Go / Gin      | 8001 | 5433    |
| user-service      | Go / Gin      | 8002 | 5434    |
| fitness-service   | Go / Gin      | 8003 | 5435    |
| nutrition-service | Python FastAPI | 8004 | 5436    |
| dermacare-service | Python FastAPI | 8005 | 5437    |
| mental-service    | Node.js/Express | 8006 | 5438   |
| ai-coach-service  | Node.js       | 8007 | —       |
| health-score-service | Python FastAPI | 8008 | 5439 |
| gateway           | Nginx         | 80   | —       |
| frontend          | Next.js       | 3000 | —       |

## Quick Start

### 1. Configure environment
```bash
cp .env .env.local
# Edit .env and fill in:
#   ANTHROPIC_API_KEY — required for AI chat
#   AWS_* keys — optional (skin photos)
#   GOOGLE_* keys — optional (OAuth)
```

### 2. Start the platform
```bash
./scripts/start.sh up
```

### 3. Access
- **Frontend**: http://localhost:3000
- **API Gateway**: http://localhost:80
- **RabbitMQ UI**: http://localhost:15672 (pulse / pulsepass)

---

## Database Design

Each service has its own dedicated PostgreSQL database (DB-per-service pattern):

| Database           | Key Tables |
|--------------------|-----------|
| pulse_auth         | users, oauth_accounts, refresh_tokens |
| pulse_user         | profiles, body_measurements, onboarding |
| pulse_fitness      | workout_plans, exercises, workout_sessions, weight_logs, fitness_goals, step_logs |
| pulse_nutrition    | food_items (18 seeded), meal_logs, daily_nutrition_summaries, nutrition_goals, water_logs |
| pulse_dermacare    | skin_profiles, skin_analyses, products (11 seeded), routines, routine_logs |
| pulse_mental       | mood_logs, sleep_logs, stress_logs, breathing_sessions, journal_entries, burnout_assessments |
| pulse_health_score | health_scores, weekly_reports, streaks |

Schemas are auto-applied by Docker Compose on first boot via `docker-entrypoint-initdb.d`.

---

## API Overview

All routes go through the Nginx gateway on port 80.

### Auth
```
POST /api/v1/auth/register    — Register new user
POST /api/v1/auth/login       — Login
POST /api/v1/auth/refresh     — Refresh access token
POST /api/v1/auth/logout      — Logout
GET  /api/v1/auth/validate    — Validate token (internal)
```

### Fitness
```
GET  /api/v1/fitness/exercises        — Exercise library
POST /api/v1/fitness/sessions         — Log workout
GET  /api/v1/fitness/sessions         — Workout history
POST /api/v1/fitness/weight           — Log weight
GET  /api/v1/fitness/weight           — Weight history
GET  /api/v1/fitness/stats/weekly     — Weekly stats
```

### Nutrition
```
GET  /api/v1/nutrition/foods/search?q=  — Food search (full-text)
POST /api/v1/nutrition/meals            — Log meal
GET  /api/v1/nutrition/meals            — Today's meals
GET  /api/v1/nutrition/summary/daily    — Daily macro summary
POST /api/v1/nutrition/water            — Log water
PUT  /api/v1/nutrition/goals            — Set nutrition goals
```

### Mental
```
POST /api/v1/mental/mood        — Log mood (1-5)
POST /api/v1/mental/sleep       — Log sleep
POST /api/v1/mental/breathing   — Log breathing session
POST /api/v1/mental/journal     — Add journal entry
POST /api/v1/mental/burnout     — Burnout assessment
GET  /api/v1/mental/summary/today — Daily mental summary
```

### DermaCare
```
PUT  /api/v1/dermacare/profile         — Update skin profile
POST /api/v1/dermacare/analyse         — Upload photo for analysis
GET  /api/v1/dermacare/analyses        — Analysis history
GET  /api/v1/dermacare/products        — Product library
POST /api/v1/dermacare/routines        — Create routine
POST /api/v1/dermacare/routines/log    — Log routine completion
```

### AI Coach
```
POST /api/v1/ai/chat            — Chat (non-streaming)
POST /api/v1/ai/chat/stream     — Chat (SSE streaming)
DELETE /api/v1/ai/chat/:module  — Clear history
```
Modules: `nutrition`, `fitness`, `dermacare`, `mental`

### Health Score
```
GET  /api/v1/score/today         — Today's aggregated score
GET  /api/v1/score/history       — Score history
GET  /api/v1/score/weekly-report — Weekly report
POST /api/v1/score/recalculate   — Force recalculate
```

---

## Shared Infrastructure

| Service    | Purpose |
|------------|---------|
| Redis      | Session cache, AI chat history (sliding 20-msg window) |
| RabbitMQ   | Event bus: `user.profile.created`, `user.onboarding.completed` |

---

## Frontend Pages

| Route          | Page |
|----------------|------|
| `/`            | Landing (marketing) |
| `/auth`        | Sign in / Sign up |
| `/onboarding`  | 5-step onboarding wizard |
| `/dashboard`   | Main app shell with all inner pages |

The dashboard page contains all inner views (Dashboard, Fitness, Nutrition, DermaCare, Mental Wellness, Profile) in a single-page-app pattern with sidebar navigation.

---

## Key Design Decisions

- **JWT**: HS256, 15-min access tokens, 7-day refresh tokens stored hashed in DB
- **DB-per-service**: Complete data isolation, independent scaling
- **AI Coach**: `claude-sonnet-4-20250514`, per-module system prompts enriched with real user health context, Redis sliding history (20 msgs, 1hr TTL)
- **Health Score weights**: Fitness 25% · Nutrition 25% · Mental 25% · Sleep 15% · Skin 10%
- **DermaCare photos**: AWS S3 with simulated CV analysis (placeholder for real dermatology model)

---

## Individual Service Development

Each service can be run locally without Docker:

```bash
# Go services
cd services/auth-service
go mod tidy && go run ./cmd/main.go

# Python services
cd services/nutrition-service
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8004

# Node.js services
cd services/mental-service
npm install && npm run dev
```

---

## License
MIT
