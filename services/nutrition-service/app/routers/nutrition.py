import uuid
import httpx
from datetime import date, datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, text
from app.db.database import get_db
from app.models.models import FoodItem, MealLog, MealLogItem, DailyNutritionSummary, NutritionGoal, WaterLog
from app.schemas.schemas import (
    FoodItemOut, LogMealRequest, MealLogOut, DailySummaryOut,
    NutritionGoalRequest, WaterLogRequest, WaterLogOut
)
from app.services.auth import get_current_user
from pydantic import BaseModel

router = APIRouter(prefix="/api/v1/nutrition", tags=["nutrition"])


# ─── Food search (Open Food Facts + local DB) ──────────────

@router.get("/foods/search", response_model=List[FoodItemOut])
async def search_foods(
    q: str = Query(min_length=2),
    db: AsyncSession = Depends(get_db),
    _: dict = Depends(get_current_user)
):
    # First search local DB
    result = await db.execute(
        select(FoodItem).where(FoodItem.name.ilike(f"%{q}%")).limit(10)
    )
    local = result.scalars().all()
    if len(local) >= 5:
        return local

    # Fetch from Open Food Facts
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(
                "https://world.openfoodfacts.org/cgi/search.pl",
                params={
                    "search_terms": q,
                    "search_simple": 1,
                    "action": "process",
                    "json": 1,
                    "page_size": 15,
                    "fields": "product_name,nutriments,serving_size,brands"
                }
            )
            data = resp.json()
    except Exception:
        return local

    new_items = []
    for p in data.get("products", []):
        name = p.get("product_name", "").strip()
        if not name or len(name) > 200:
            continue
        nut = p.get("nutriments", {})
        calories = nut.get("energy-kcal_100g") or nut.get("energy-kcal", 0)
        protein = nut.get("proteins_100g", 0)
        carbs = nut.get("carbohydrates_100g", 0)
        fat = nut.get("fat_100g", 0)
        fiber = nut.get("fiber_100g", 0)
        sugar = nut.get("sugars_100g", 0)

        if not calories:
            continue

        # Check if already exists
        existing = await db.execute(select(FoodItem).where(FoodItem.name == name).limit(1))
        if existing.scalar_one_or_none():
            continue

        item = FoodItem(
            name=name,
            brand=p.get("brands", "")[:100] if p.get("brands") else None,
            calories=round(float(calories), 1),
            protein_g=round(float(protein or 0), 1),
            carbs_g=round(float(carbs or 0), 1),
            fat_g=round(float(fat or 0), 1),
            fiber_g=round(float(fiber or 0), 1),
            sugar_g=round(float(sugar or 0), 1),
            serving_size_g=100,
            category="general",
        )
        db.add(item)
        new_items.append(item)

    if new_items:
        await db.commit()
        for item in new_items:
            await db.refresh(item)

    return list(local) + new_items[:10]


# ─── Custom food log (direct macros, no food_item_id needed) ─

class CustomMealItem(BaseModel):
    food_name: str
    calories: float
    protein_g: float = 0
    carbs_g: float = 0
    fat_g: float = 0
    fiber_g: float = 0
    quantity_g: float = 100

class LogCustomMealRequest(BaseModel):
    meal_type: str
    items: List[CustomMealItem]
    notes: Optional[str] = None
    date: Optional[date] = None

@router.post("/meals/custom")
async def log_custom_meal(
    req: LogCustomMealRequest,
    db: AsyncSession = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    user_id = uuid.UUID(user["user_id"])
    log_date = req.date or date.today()

    meal_log = MealLog(user_id=user_id, meal_type=req.meal_type, date=log_date, notes=req.notes)
    db.add(meal_log)
    await db.flush()

    for item in req.items:
        # Create or find food item
        existing = await db.execute(
            select(FoodItem).where(FoodItem.name == item.food_name).limit(1)
        )
        food = existing.scalar_one_or_none()
        if not food:
            food = FoodItem(
                name=item.food_name,
                calories=item.calories,
                protein_g=item.protein_g,
                carbs_g=item.carbs_g,
                fat_g=item.fat_g,
                fiber_g=item.fiber_g,
                serving_size_g=100,
                category="custom",
            )
            db.add(food)
            await db.flush()

        ratio = item.quantity_g / 100
        log_item = MealLogItem(
            meal_log_id=meal_log.id,
            food_item_id=food.id,
            quantity_g=item.quantity_g,
            calories=round(item.calories * ratio, 2),
            protein_g=round(item.protein_g * ratio, 2),
            carbs_g=round(item.carbs_g * ratio, 2),
            fat_g=round(item.fat_g * ratio, 2),
            fiber_g=round(item.fiber_g * ratio, 2),
            sugar_g=0,
        )
        db.add(log_item)

    await db.commit()
    await db.refresh(meal_log)
    await _update_daily_summary(db, user_id, log_date)
    return meal_log


@router.get("/foods/{food_id}", response_model=FoodItemOut)
async def get_food(food_id: uuid.UUID, db: AsyncSession = Depends(get_db), _: dict = Depends(get_current_user)):
    food = await db.get(FoodItem, food_id)
    if not food:
        raise HTTPException(404, "Food item not found")
    return food


# ─── Meal logging (existing, using food_item_id) ─────────────

@router.post("/meals", response_model=MealLogOut)
async def log_meal(
    req: LogMealRequest,
    db: AsyncSession = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    user_id = uuid.UUID(user["user_id"])
    log_date = req.date or date.today()

    meal_log = MealLog(user_id=user_id, meal_type=req.meal_type, date=log_date, notes=req.notes)
    db.add(meal_log)
    await db.flush()

    for item_req in req.items:
        food = await db.get(FoodItem, item_req.food_item_id)
        if not food:
            raise HTTPException(404, f"Food {item_req.food_item_id} not found")

        ratio = item_req.quantity_g / food.serving_size_g
        log_item = MealLogItem(
            meal_log_id=meal_log.id,
            food_item_id=food.id,
            quantity_g=item_req.quantity_g,
            calories=round(float(food.calories) * ratio, 2),
            protein_g=round(float(food.protein_g) * ratio, 2),
            carbs_g=round(float(food.carbs_g) * ratio, 2),
            fat_g=round(float(food.fat_g) * ratio, 2),
            fiber_g=round(float(food.fiber_g) * ratio, 2),
            sugar_g=round(float(food.sugar_g) * ratio, 2),
        )
        db.add(log_item)

    await db.commit()
    await db.refresh(meal_log)
    await _update_daily_summary(db, user_id, log_date)
    return meal_log


@router.get("/meals", response_model=List[MealLogOut])
async def get_meals(
    target_date: Optional[date] = Query(None),
    db: AsyncSession = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    user_id = uuid.UUID(user["user_id"])
    q_date = target_date or date.today()
    result = await db.execute(
        select(MealLog)
        .where(and_(MealLog.user_id == user_id, MealLog.date == q_date))
        .order_by(MealLog.logged_at)
    )
    return result.scalars().all()


@router.delete("/meals/{meal_id}")
async def delete_meal(meal_id: uuid.UUID, db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    meal = await db.get(MealLog, meal_id)
    if not meal or str(meal.user_id) != user["user_id"]:
        raise HTTPException(404, "Meal not found")
    await db.delete(meal)
    await db.commit()
    await _update_daily_summary(db, uuid.UUID(user["user_id"]), meal.date)
    return {"message": "Meal deleted"}


# ─── Daily summary ─────────────────────────────────────────

@router.get("/summary/daily", response_model=DailySummaryOut)
async def daily_summary(
    target_date: Optional[date] = Query(None),
    db: AsyncSession = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    user_id = uuid.UUID(user["user_id"])
    q_date = target_date or date.today()

    result = await db.execute(
        select(DailyNutritionSummary)
        .where(and_(DailyNutritionSummary.user_id == user_id, DailyNutritionSummary.date == q_date))
    )
    summary = result.scalar_one_or_none()

    goal_result = await db.execute(select(NutritionGoal).where(NutritionGoal.user_id == user_id))
    goal = goal_result.scalar_one_or_none()

    if not summary:
        return DailySummaryOut(
            date=q_date, total_calories=0, total_protein_g=0, total_carbs_g=0,
            total_fat_g=0, total_fiber_g=0, total_sugar_g=0, total_sodium_mg=0, water_ml=0,
            calorie_target=goal.calorie_target if goal else 2000,
            protein_target_g=goal.protein_target_g if goal else 150,
            carbs_target_g=goal.carbs_target_g if goal else 250,
            fat_target_g=goal.fat_target_g if goal else 65,
        )

    out = DailySummaryOut.model_validate(summary)
    if goal:
        out.calorie_target = goal.calorie_target
        out.protein_target_g = goal.protein_target_g
        out.carbs_target_g = goal.carbs_target_g
        out.fat_target_g = goal.fat_target_g
    return out


@router.get("/summary/weekly")
async def weekly_summary(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    user_id = uuid.UUID(user["user_id"])
    result = await db.execute(
        select(DailyNutritionSummary)
        .where(DailyNutritionSummary.user_id == user_id)
        .order_by(DailyNutritionSummary.date.desc())
        .limit(7)
    )
    return result.scalars().all()


# ─── Goals ────────────────────────────────────────────────

@router.get("/goals")
async def get_goals(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    user_id = uuid.UUID(user["user_id"])
    result = await db.execute(select(NutritionGoal).where(NutritionGoal.user_id == user_id))
    goal = result.scalar_one_or_none()
    if not goal:
        return NutritionGoalRequest()
    return goal


@router.put("/goals")
async def set_goals(req: NutritionGoalRequest, db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    user_id = uuid.UUID(user["user_id"])
    result = await db.execute(select(NutritionGoal).where(NutritionGoal.user_id == user_id))
    goal = result.scalar_one_or_none()
    if goal:
        for k, v in req.model_dump().items():
            setattr(goal, k, v)
    else:
        goal = NutritionGoal(user_id=user_id, **req.model_dump())
        db.add(goal)
    await db.commit()
    return {"message": "Goals updated"}


# ─── Water logging ────────────────────────────────────────

@router.post("/water", response_model=WaterLogOut)
async def log_water(req: WaterLogRequest, db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    user_id = uuid.UUID(user["user_id"])
    log = WaterLog(user_id=user_id, amount_ml=req.amount_ml)
    db.add(log)
    await db.commit()
    await db.refresh(log)

    await db.execute(text("""
        INSERT INTO daily_nutrition_summaries (user_id, date, water_ml)
        VALUES (:uid, CURRENT_DATE, :ml)
        ON CONFLICT (user_id, date) DO UPDATE
        SET water_ml = daily_nutrition_summaries.water_ml + EXCLUDED.water_ml
    """), {"uid": user_id, "ml": req.amount_ml})
    await db.commit()
    return log


@router.get("/water/today")
async def water_today(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    user_id = uuid.UUID(user["user_id"])
    result = await db.execute(
        select(func.sum(WaterLog.amount_ml))
        .where(and_(WaterLog.user_id == user_id, WaterLog.date == date.today()))
    )
    total = result.scalar() or 0
    return {"water_ml": total, "date": date.today()}


# ─── Helper ──────────────────────────────────────────────

async def _update_daily_summary(db: AsyncSession, user_id: uuid.UUID, log_date: date):
    result = await db.execute(text("""
        SELECT
            COALESCE(SUM(i.calories), 0),
            COALESCE(SUM(i.protein_g), 0),
            COALESCE(SUM(i.carbs_g), 0),
            COALESCE(SUM(i.fat_g), 0),
            COALESCE(SUM(i.fiber_g), 0),
            COALESCE(SUM(i.sugar_g), 0)
        FROM meal_log_items i
        JOIN meal_logs m ON m.id = i.meal_log_id
        WHERE m.user_id = :uid AND m.date = :dt
    """), {"uid": user_id, "dt": log_date})
    row = result.fetchone()
    cals, prot, carbs, fat, fiber, sugar = row

    await db.execute(text("""
        INSERT INTO daily_nutrition_summaries (user_id, date, total_calories, total_protein_g, total_carbs_g, total_fat_g, total_fiber_g, total_sugar_g)
        VALUES (:uid, :dt, :cal, :prot, :carbs, :fat, :fiber, :sugar)
        ON CONFLICT (user_id, date) DO UPDATE SET
            total_calories  = EXCLUDED.total_calories,
            total_protein_g = EXCLUDED.total_protein_g,
            total_carbs_g   = EXCLUDED.total_carbs_g,
            total_fat_g     = EXCLUDED.total_fat_g,
            total_fiber_g   = EXCLUDED.total_fiber_g,
            total_sugar_g   = EXCLUDED.total_sugar_g,
            updated_at      = NOW()
    """), {"uid": user_id, "dt": log_date, "cal": cals, "prot": prot, "carbs": carbs, "fat": fat, "fiber": fiber, "sugar": sugar})
    await db.commit()
