import uuid
from datetime import datetime, date
from sqlalchemy import String, Numeric, Boolean, Integer, Text, ARRAY, Date, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, TIMESTAMPTZ
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.database import Base


class FoodItem(Base):
    __tablename__ = "food_items"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    brand: Mapped[str | None] = mapped_column(String(200))
    barcode: Mapped[str | None] = mapped_column(String(50), unique=True)
    category: Mapped[str | None] = mapped_column(String(100))
    serving_size_g: Mapped[float] = mapped_column(Numeric(8, 2), default=100)
    calories: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    protein_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    carbs_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    fat_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    fiber_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    sugar_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    sodium_mg: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    cholesterol_mg: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, default=datetime.utcnow)


class MealLog(Base):
    __tablename__ = "meal_logs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    meal_type: Mapped[str] = mapped_column(String(20), nullable=False)
    logged_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, default=datetime.utcnow)
    date: Mapped[date] = mapped_column(Date, default=date.today)
    notes: Mapped[str | None] = mapped_column(Text)
    items: Mapped[list["MealLogItem"]] = relationship("MealLogItem", back_populates="meal_log", cascade="all, delete-orphan")


class MealLogItem(Base):
    __tablename__ = "meal_log_items"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    meal_log_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("meal_logs.id", ondelete="CASCADE"))
    food_item_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("food_items.id"))
    quantity_g: Mapped[float] = mapped_column(Numeric(8, 2), nullable=False)
    calories: Mapped[float] = mapped_column(Numeric(8, 2), nullable=False)
    protein_g: Mapped[float] = mapped_column(Numeric(8, 2), nullable=False)
    carbs_g: Mapped[float] = mapped_column(Numeric(8, 2), nullable=False)
    fat_g: Mapped[float] = mapped_column(Numeric(8, 2), nullable=False)
    fiber_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    sugar_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    meal_log: Mapped["MealLog"] = relationship("MealLog", back_populates="items")
    food_item: Mapped["FoodItem"] = relationship("FoodItem")


class DailyNutritionSummary(Base):
    __tablename__ = "daily_nutrition_summaries"
    __table_args__ = (UniqueConstraint("user_id", "date"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    total_calories: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    total_protein_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    total_carbs_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    total_fat_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    total_fiber_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    total_sugar_g: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    total_sodium_mg: Mapped[float] = mapped_column(Numeric(8, 2), default=0)
    water_ml: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, default=datetime.utcnow)


class NutritionGoal(Base):
    __tablename__ = "nutrition_goals"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), unique=True, nullable=False)
    calorie_target: Mapped[int] = mapped_column(Integer, default=2000)
    protein_target_g: Mapped[int] = mapped_column(Integer, default=150)
    carbs_target_g: Mapped[int] = mapped_column(Integer, default=250)
    fat_target_g: Mapped[int] = mapped_column(Integer, default=65)
    fiber_target_g: Mapped[int] = mapped_column(Integer, default=30)
    water_target_ml: Mapped[int] = mapped_column(Integer, default=2500)
    sugar_limit_g: Mapped[int] = mapped_column(Integer, default=50)


class WaterLog(Base):
    __tablename__ = "water_logs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    amount_ml: Mapped[int] = mapped_column(Integer, nullable=False)
    logged_at: Mapped[datetime] = mapped_column(TIMESTAMPTZ, default=datetime.utcnow)
    date: Mapped[date] = mapped_column(Date, default=date.today)
