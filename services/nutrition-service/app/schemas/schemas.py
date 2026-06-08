import uuid
from datetime import datetime, date
from typing import Optional, List
from pydantic import BaseModel, Field


class FoodItemOut(BaseModel):
    id: uuid.UUID
    name: str
    brand: Optional[str]
    category: Optional[str]
    serving_size_g: float
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    sugar_g: float
    sodium_mg: float
    is_verified: bool

    model_config = {"from_attributes": True}


class LogMealItemRequest(BaseModel):
    food_item_id: uuid.UUID
    quantity_g: float = Field(gt=0)


class LogMealRequest(BaseModel):
    meal_type: str = Field(pattern="^(breakfast|lunch|dinner|snack)$")
    date: Optional[date] = None
    notes: Optional[str] = None
    items: List[LogMealItemRequest]


class MealLogItemOut(BaseModel):
    id: uuid.UUID
    food_item_id: uuid.UUID
    quantity_g: float
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float

    model_config = {"from_attributes": True}


class MealLogOut(BaseModel):
    id: uuid.UUID
    meal_type: str
    date: date
    logged_at: datetime
    notes: Optional[str]
    items: List[MealLogItemOut]

    model_config = {"from_attributes": True}


class DailySummaryOut(BaseModel):
    date: date
    total_calories: float
    total_protein_g: float
    total_carbs_g: float
    total_fat_g: float
    total_fiber_g: float
    total_sugar_g: float
    total_sodium_mg: float
    water_ml: int
    calorie_target: Optional[int] = 2000
    protein_target_g: Optional[int] = 150
    carbs_target_g: Optional[int] = 250
    fat_target_g: Optional[int] = 65

    model_config = {"from_attributes": True}


class NutritionGoalRequest(BaseModel):
    calorie_target: int = 2000
    protein_target_g: int = 150
    carbs_target_g: int = 250
    fat_target_g: int = 65
    fiber_target_g: int = 30
    water_target_ml: int = 2500
    sugar_limit_g: int = 50


class WaterLogRequest(BaseModel):
    amount_ml: int = Field(gt=0)


class WaterLogOut(BaseModel):
    id: uuid.UUID
    amount_ml: int
    logged_at: datetime

    model_config = {"from_attributes": True}
