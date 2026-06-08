import os
import uuid
import httpx
from datetime import datetime, date, timedelta, timezone
from typing import Optional, List
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import Numeric, Integer, Boolean, Text, String, select, and_, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, ARRAY, JSONB, DATE
from sqlalchemy import TIMESTAMP
from pydantic import BaseModel

# ─── Config ─────────────────────────────────────────────────

JWT_SECRET = os.getenv("JWT_SECRET", "supersecretjwtkey_changeme")
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://pulse:pulsepass@localhost:5439/pulse_health_score")
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)

FITNESS_URL   = os.getenv("FITNESS_SERVICE_URL",   "http://localhost:8003")
NUTRITION_URL = os.getenv("NUTRITION_SERVICE_URL", "http://localhost:8004")
MENTAL_URL    = os.getenv("MENTAL_SERVICE_URL",    "http://localhost:8006")

# ─── Database ────────────────────────────────────────────────

engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

class Base(DeclarativeBase): pass

class HealthScore(Base):
    __tablename__ = "health_scores"
    __table_args__ = (UniqueConstraint("user_id", "date"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    date: Mapped[date] = mapped_column(DATE, nullable=False)
    fitness_score: Mapped[float] = mapped_column(Numeric(5, 1), default=0)
    nutrition_score: Mapped[float] = mapped_column(Numeric(5, 1), default=0)
    mental_score: Mapped[float] = mapped_column(Numeric(5, 1), default=0)
    sleep_score: Mapped[float] = mapped_column(Numeric(5, 1), default=0)
    skin_score: Mapped[float] = mapped_column(Numeric(5, 1), default=0)
    overall_score: Mapped[float] = mapped_column(Numeric(5, 1), default=0)
    fitness_weight: Mapped[float] = mapped_column(Numeric(4, 2), default=0.25)
    nutrition_weight: Mapped[float] = mapped_column(Numeric(4, 2), default=0.25)
    mental_weight: Mapped[float] = mapped_column(Numeric(4, 2), default=0.25)
    sleep_weight: Mapped[float] = mapped_column(Numeric(4, 2), default=0.15)
    skin_weight: Mapped[float] = mapped_column(Numeric(4, 2), default=0.10)
    calories_pct: Mapped[float | None] = mapped_column(Numeric(5, 1))
    workout_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    mood_score: Mapped[float | None] = mapped_column(Numeric(3, 1))
    sleep_hrs: Mapped[float | None] = mapped_column(Numeric(4, 1))
    water_pct: Mapped[float | None] = mapped_column(Numeric(5, 1))
    ai_insight: Mapped[str | None] = mapped_column(Text)
    trend: Mapped[str | None] = mapped_column(String(10))
    calculated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), default=datetime.utcnow)

class WeeklyReport(Base):
    __tablename__ = "weekly_reports"
    __table_args__ = (UniqueConstraint("user_id", "week_start"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    week_start: Mapped[date] = mapped_column(DATE, nullable=False)
    week_end: Mapped[date] = mapped_column(DATE, nullable=False)
    avg_overall: Mapped[float | None] = mapped_column(Numeric(5, 1))
    avg_fitness: Mapped[float | None] = mapped_column(Numeric(5, 1))
    avg_nutrition: Mapped[float | None] = mapped_column(Numeric(5, 1))
    avg_mental: Mapped[float | None] = mapped_column(Numeric(5, 1))
    avg_sleep: Mapped[float | None] = mapped_column(Numeric(5, 1))
    streak_days: Mapped[int] = mapped_column(Integer, default=0)
    top_achievement: Mapped[str | None] = mapped_column(Text)
    focus_area: Mapped[str | None] = mapped_column(Text)
    ai_summary: Mapped[str | None] = mapped_column(Text)
    generated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), default=datetime.utcnow)

class Streak(Base):
    __tablename__ = "streaks"
    __table_args__ = (UniqueConstraint("user_id", "type"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    type: Mapped[str] = mapped_column(String(50), nullable=False)
    current_streak: Mapped[int] = mapped_column(Integer, default=0)
    longest_streak: Mapped[int] = mapped_column(Integer, default=0)
    last_activity: Mapped[date | None] = mapped_column(DATE)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), default=datetime.utcnow)

async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()

# ─── Auth ─────────────────────────────────────────────────

bearer = HTTPBearer()

def get_current_user(creds: HTTPAuthorizationCredentials = Depends(bearer)) -> dict:
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=["HS256"])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(401, "Invalid token")
        return {"user_id": user_id, "token": creds.credentials}
    except JWTError:
        raise HTTPException(401, "Invalid or expired token")

# ─── Score calculation engine ───────────────────────────────

WEIGHTS = {"fitness": 0.25, "nutrition": 0.25, "mental": 0.25, "sleep": 0.15, "skin": 0.10}

async def _fetch_json(client: httpx.AsyncClient, url: str, token: str) -> Optional[dict]:
    try:
        r = await client.get(url, headers={"Authorization": f"Bearer {token}"}, timeout=5.0)
        return r.json() if r.status_code == 200 else None
    except Exception:
        return None

async def compute_score(user_id: str, token: str) -> dict:
    """Fetch data from all services and compute a weighted health score."""
    async with httpx.AsyncClient() as client:
        fitness_stats, nutrition_summary, mental_today, sleep_today = await _gather(
            client, token
        )

    # ── Fitness score (0-100) ────────────────
    fitness_score = 0.0
    workout_completed = False
    if fitness_stats:
        workouts = int(fitness_stats.get("workouts_count", 0))
        # 3+ workouts/week = 100, scale linearly
        fitness_score = min(100.0, (workouts / 3) * 100)
        workout_completed = workouts > 0

    # ── Nutrition score (0-100) ──────────────
    nutrition_score = 0.0
    calories_pct = None
    water_pct = None
    if nutrition_summary:
        target = float(nutrition_summary.get("calorie_target") or 2000)
        actual = float(nutrition_summary.get("total_calories") or 0)
        if target > 0:
            ratio = actual / target
            # Score peaks at 90-110% of target
            calories_pct = round(ratio * 100, 1)
            if 0.8 <= ratio <= 1.1:
                nutrition_score = 100.0
            elif ratio < 0.8:
                nutrition_score = max(0, ratio / 0.8 * 100)
            else:
                nutrition_score = max(0, (1 - (ratio - 1.1)) * 100)

        water_target = float(nutrition_summary.get("water_target_ml") or 2500)
        water_actual = float(nutrition_summary.get("water_ml") or 0)
        if water_target > 0:
            water_pct = round((water_actual / water_target) * 100, 1)
            nutrition_score = (nutrition_score + min(100, water_pct)) / 2

    # ── Mental score (0-100) ─────────────────
    mental_score = 0.0
    mood_score = None
    if mental_today:
        avg_mood = float(mental_today.get("avg_mood") or 0)
        avg_stress = float(mental_today.get("avg_stress") or 5)
        if avg_mood > 0:
            mood_score = avg_mood
            mood_component = (avg_mood / 5) * 100
            stress_component = max(0, (1 - (avg_stress - 1) / 9) * 100)
            mental_score = (mood_component + stress_component) / 2

    # ── Sleep score (0-100) ──────────────────
    sleep_score = 0.0
    sleep_hrs = None
    if sleep_today and (hrs := sleep_today.get("duration_hrs")):
        sleep_hrs = float(hrs)
        # 7-9 hrs optimal
        if 7 <= sleep_hrs <= 9:
            sleep_score = 100.0
        elif sleep_hrs < 7:
            sleep_score = max(0, (sleep_hrs / 7) * 100)
        else:
            sleep_score = max(60, 100 - (sleep_hrs - 9) * 15)
        quality = sleep_today.get("quality_score")
        if quality:
            sleep_score = (sleep_score + float(quality) / 5 * 100) / 2

    # ── Skin score: default 70 (no real-time signal) ─
    skin_score = 70.0

    # ── Overall weighted score ───────────────
    overall = (
        fitness_score   * WEIGHTS["fitness"]   +
        nutrition_score * WEIGHTS["nutrition"] +
        mental_score    * WEIGHTS["mental"]    +
        sleep_score     * WEIGHTS["sleep"]     +
        skin_score      * WEIGHTS["skin"]
    )

    # ── AI insight text ──────────────────────
    insight = _generate_insight(fitness_score, nutrition_score, mental_score, sleep_score, overall)

    return {
        "fitness_score":    round(fitness_score, 1),
        "nutrition_score":  round(nutrition_score, 1),
        "mental_score":     round(mental_score, 1),
        "sleep_score":      round(sleep_score, 1),
        "skin_score":       round(skin_score, 1),
        "overall_score":    round(overall, 1),
        "workout_completed": workout_completed,
        "calories_pct":     calories_pct,
        "water_pct":        water_pct,
        "mood_score":       mood_score,
        "sleep_hrs":        sleep_hrs,
        "ai_insight":       insight,
    }

async def _gather(client, token):
    import asyncio
    results = await asyncio.gather(
        _fetch_json(client, f"{FITNESS_URL}/api/v1/fitness/stats/weekly", token),
        _fetch_json(client, f"{NUTRITION_URL}/api/v1/nutrition/summary/daily", token),
        _fetch_json(client, f"{MENTAL_URL}/api/v1/mental/summary/today", token),
        _fetch_json(client, f"{MENTAL_URL}/api/v1/mental/sleep?days=1", token),
        return_exceptions=True,
    )
    sleep_raw = results[3]
    sleep_today = (sleep_raw[0] if isinstance(sleep_raw, list) and sleep_raw else None)
    return results[0], results[1], results[2], sleep_today

def _generate_insight(fitness, nutrition, mental, sleep, overall) -> str:
    weak = []
    if fitness < 50:   weak.append("fitness activity")
    if nutrition < 60: weak.append("nutrition tracking")
    if mental < 50:    weak.append("mental wellness")
    if sleep < 60:     weak.append("sleep duration")
    if not weak:
        return f"Great work! Your overall health score is {overall:.0f}. Keep maintaining all four pillars."
    return f"Your health score is {overall:.0f}. Focus on improving: {', '.join(weak)} to boost your score this week."

# ─── App ─────────────────────────────────────────────────────

app = FastAPI(title="Pulse Health Score Service", version="1.0.0")


@app.get("/health")
async def health():
    return {"status": "ok", "service": "health-score"}

@app.get("/api/v1/score/today")
async def get_today_score(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    uid = uuid.UUID(user["user_id"])
    today = date.today()

    # Return cached score if already computed today
    result = await db.execute(
        select(HealthScore).where(and_(HealthScore.user_id == uid, HealthScore.date == today))
    )
    cached = result.scalar_one_or_none()
    if cached and (datetime.now(timezone.utc) - cached.calculated_at.replace(tzinfo=timezone.utc)).seconds < 3600:
        return cached

    # Compute fresh score
    scores = await compute_score(user["user_id"], user["token"])

    if cached:
        for k, v in scores.items():
            setattr(cached, k, v)
        cached.calculated_at = datetime.utcnow()
    else:
        cached = HealthScore(user_id=uid, date=today, **scores)
        db.add(cached)

    await db.commit()
    await db.refresh(cached)
    return cached

@app.get("/api/v1/score/history")
async def get_score_history(days: int = 30, db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    uid = uuid.UUID(user["user_id"])
    since = date.today() - timedelta(days=days)
    result = await db.execute(
        select(HealthScore)
        .where(and_(HealthScore.user_id == uid, HealthScore.date >= since))
        .order_by(HealthScore.date.desc())
    )
    return result.scalars().all()

@app.get("/api/v1/score/weekly-report")
async def get_weekly_report(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    uid = uuid.UUID(user["user_id"])
    today = date.today()
    week_start = today - timedelta(days=today.weekday())
    week_end = week_start + timedelta(days=6)

    result = await db.execute(
        select(WeeklyReport).where(
            and_(WeeklyReport.user_id == uid, WeeklyReport.week_start == week_start)
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        return existing

    # Compute from daily scores
    scores_result = await db.execute(
        select(HealthScore)
        .where(and_(HealthScore.user_id == uid, HealthScore.date >= week_start, HealthScore.date <= today))
    )
    week_scores = scores_result.scalars().all()

    if not week_scores:
        return {"message": "No data for this week yet"}

    def avg(attr): return round(sum(getattr(s, attr) for s in week_scores) / len(week_scores), 1)

    overall_avg = avg("overall_score")
    focus = min(
        [("fitness", avg("fitness_score")), ("nutrition", avg("nutrition_score")),
         ("mental", avg("mental_score")), ("sleep", avg("sleep_score"))],
        key=lambda x: x[1]
    )[0]

    report = WeeklyReport(
        user_id=uid,
        week_start=week_start,
        week_end=week_end,
        avg_overall=overall_avg,
        avg_fitness=avg("fitness_score"),
        avg_nutrition=avg("nutrition_score"),
        avg_mental=avg("mental_score"),
        avg_sleep=avg("sleep_score"),
        streak_days=len(week_scores),
        top_achievement="Consistency" if len(week_scores) >= 5 else "Getting started",
        focus_area=focus.replace("_", " ").title(),
        ai_summary=f"This week your average health score was {overall_avg}. {len(week_scores)} active days logged. Focus on {focus} next week."
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)
    return report

@app.get("/api/v1/score/streaks")
async def get_streaks(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    uid = uuid.UUID(user["user_id"])
    result = await db.execute(select(Streak).where(Streak.user_id == uid))
    return result.scalars().all()

@app.post("/api/v1/score/recalculate")
async def force_recalculate(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    """Force-recalculate today's score, bypassing cache."""
    uid = uuid.UUID(user["user_id"])
    today = date.today()
    scores = await compute_score(user["user_id"], user["token"])

    result = await db.execute(
        select(HealthScore).where(and_(HealthScore.user_id == uid, HealthScore.date == today))
    )
    cached = result.scalar_one_or_none()
    if cached:
        for k, v in scores.items():
            setattr(cached, k, v)
        cached.calculated_at = datetime.utcnow()
    else:
        cached = HealthScore(user_id=uid, date=today, **scores)
        db.add(cached)

    await db.commit()
    await db.refresh(cached)
    return cached
