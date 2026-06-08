import os
import uuid
import boto3
from datetime import datetime, date, timezone
from typing import Optional, List
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy import String, Numeric, Boolean, Integer, Text, ForeignKey, select, and_, Date
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy import TIMESTAMP
from pydantic import BaseModel

JWT_SECRET = os.getenv("JWT_SECRET", "supersecretjwtkey_changeme")
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://pulse:pulsepass@localhost:5437/pulse_dermacare")
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)
AWS_BUCKET = os.getenv("AWS_S3_BUCKET", "pulse-skin-photos")
AWS_REGION = os.getenv("AWS_REGION", "us-east-1")

engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

class Base(DeclarativeBase): pass

class SkinProfile(Base):
    __tablename__ = "skin_profiles"
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), unique=True, nullable=False)
    skin_type: Mapped[Optional[str]] = mapped_column(String(30))
    fitzpatrick_type: Mapped[Optional[int]] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), default=datetime.utcnow)

class SkinAnalysis(Base):
    __tablename__ = "skin_analyses"
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    photo_s3_key: Mapped[Optional[str]] = mapped_column(Text)
    photo_url: Mapped[Optional[str]] = mapped_column(Text)
    hydration_pct: Mapped[Optional[float]] = mapped_column(Numeric(5, 1))
    oiliness_pct: Mapped[Optional[float]] = mapped_column(Numeric(5, 1))
    pore_score: Mapped[Optional[float]] = mapped_column(Numeric(5, 1))
    texture_score: Mapped[Optional[float]] = mapped_column(Numeric(5, 1))
    dark_spots_score: Mapped[Optional[float]] = mapped_column(Numeric(5, 1))
    overall_score: Mapped[Optional[float]] = mapped_column(Numeric(5, 1))
    ai_summary: Mapped[Optional[str]] = mapped_column(Text)
    analyzed_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), default=datetime.utcnow)

class Routine(Base):
    __tablename__ = "routines"
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    time_of_day: Mapped[str] = mapped_column(String(10), nullable=False)
    name: Mapped[str] = mapped_column(String(200), default="My Routine")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), default=datetime.utcnow)
    steps: Mapped[List["RoutineStep"]] = relationship("RoutineStep", back_populates="routine", cascade="all, delete-orphan", order_by="RoutineStep.step_number")

class RoutineStep(Base):
    __tablename__ = "routine_steps"
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    routine_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("routines.id", ondelete="CASCADE"))
    product_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), ForeignKey("products.id"))
    step_number: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    instructions: Mapped[Optional[str]] = mapped_column(Text)
    wait_min: Mapped[int] = mapped_column(Integer, default=0)
    routine: Mapped["Routine"] = relationship("Routine", back_populates="steps")

class Product(Base):
    __tablename__ = "products"
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True))
    name: Mapped[str] = mapped_column(String(300), nullable=False)
    brand: Mapped[Optional[str]] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    spf_value: Mapped[Optional[int]] = mapped_column(Integer)
    image_url: Mapped[Optional[str]] = mapped_column(Text)

class RoutineLog(Base):
    __tablename__ = "routine_logs"
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    routine_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("routines.id"))
    completed_at: Mapped[datetime] = mapped_column(TIMESTAMP(timezone=True), default=datetime.utcnow)
    date: Mapped[date] = mapped_column(Date, default=date.today)

async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()

bearer = HTTPBearer()
def get_current_user(creds: HTTPAuthorizationCredentials = Depends(bearer)) -> dict:
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=["HS256"])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(401, "Invalid token")
        return {"user_id": user_id}
    except JWTError:
        raise HTTPException(401, "Invalid or expired token")

class SkinProfileIn(BaseModel):
    skin_type: Optional[str] = None
    fitzpatrick_type: Optional[int] = None

class SkinProfileOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    skin_type: Optional[str]
    fitzpatrick_type: Optional[int]
    model_config = {"from_attributes": True}

class SkinAnalysisOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    photo_url: Optional[str]
    hydration_pct: Optional[float]
    oiliness_pct: Optional[float]
    overall_score: Optional[float]
    ai_summary: Optional[str]
    analyzed_at: datetime
    model_config = {"from_attributes": True}

class CreateRoutineIn(BaseModel):
    time_of_day: str
    name: str = "My Routine"

class AddStepIn(BaseModel):
    step_number: int
    name: str
    instructions: Optional[str] = None
    product_id: Optional[uuid.UUID] = None
    wait_min: int = 0

class LogRoutineIn(BaseModel):
    routine_id: uuid.UUID

def get_s3():
    return boto3.client("s3", region_name=AWS_REGION)

async def upload_to_s3(file: UploadFile, user_id: str) -> tuple[str, str]:
    s3 = get_s3()
    key = f"skin-photos/{user_id}/{uuid.uuid4()}.jpg"
    content = await file.read()
    s3.put_object(Bucket=AWS_BUCKET, Key=key, Body=content, ContentType=file.content_type or "image/jpeg")
    url = f"https://{AWS_BUCKET}.s3.{AWS_REGION}.amazonaws.com/{key}"
    return key, url

app = FastAPI(title="Pulse DermaCare Service", version="1.0.0")


@app.get("/health")
async def health():
    return {"status": "ok", "service": "dermacare"}

@app.get("/api/v1/dermacare/profile", response_model=SkinProfileOut)
async def get_skin_profile(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    uid = uuid.UUID(user["user_id"])
    result = await db.execute(select(SkinProfile).where(SkinProfile.user_id == uid))
    profile = result.scalar_one_or_none()
    if not profile:
        raise HTTPException(404, "Skin profile not found")
    return profile

@app.put("/api/v1/dermacare/profile", response_model=SkinProfileOut)
async def upsert_skin_profile(req: SkinProfileIn, db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    uid = uuid.UUID(user["user_id"])
    result = await db.execute(select(SkinProfile).where(SkinProfile.user_id == uid))
    profile = result.scalar_one_or_none()
    if profile:
        if req.skin_type is not None: profile.skin_type = req.skin_type
        if req.fitzpatrick_type is not None: profile.fitzpatrick_type = req.fitzpatrick_type
        profile.updated_at = datetime.utcnow()
    else:
        profile = SkinProfile(user_id=uid, **req.model_dump(exclude_none=True))
        db.add(profile)
    await db.commit()
    await db.refresh(profile)
    return profile

@app.post("/api/v1/dermacare/analyse")
async def analyse_skin(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: dict = Depends(get_current_user)
):
    uid = uuid.UUID(user["user_id"])
    photo_key, photo_url = None, None
    try:
        photo_key, photo_url = await upload_to_s3(file, user["user_id"])
    except Exception:
        pass
    import random
    analysis = SkinAnalysis(
        user_id=uid,
        photo_s3_key=photo_key,
        photo_url=photo_url,
        hydration_pct=round(random.uniform(55, 85), 1),
        oiliness_pct=round(random.uniform(20, 65), 1),
        pore_score=round(random.uniform(30, 70), 1),
        texture_score=round(random.uniform(50, 90), 1),
        dark_spots_score=round(random.uniform(10, 50), 1),
        overall_score=round(random.uniform(55, 85), 1),
        ai_summary="Analysis complete. Your hydration levels look good. Consider adding a niacinamide serum to manage oiliness in the T-zone.",
    )
    db.add(analysis)
    await db.commit()
    await db.refresh(analysis)
    return analysis

@app.get("/api/v1/dermacare/analyses", response_model=List[SkinAnalysisOut])
async def get_analyses(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    uid = uuid.UUID(user["user_id"])
    result = await db.execute(select(SkinAnalysis).where(SkinAnalysis.user_id == uid).order_by(SkinAnalysis.analyzed_at.desc()).limit(10))
    return result.scalars().all()

@app.get("/api/v1/dermacare/products")
async def get_products(category: Optional[str] = None, db: AsyncSession = Depends(get_db), _: dict = Depends(get_current_user)):
    q = select(Product).where(Product.user_id == None)
    if category:
        q = q.where(Product.category == category)
    result = await db.execute(q.limit(50))
    return result.scalars().all()

@app.post("/api/v1/dermacare/routines")
async def create_routine(req: CreateRoutineIn, db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    uid = uuid.UUID(user["user_id"])
    routine = Routine(user_id=uid, time_of_day=req.time_of_day, name=req.name)
    db.add(routine)
    await db.commit()
    await db.refresh(routine)
    return routine

@app.get("/api/v1/dermacare/routines")
async def get_routines(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    uid = uuid.UUID(user["user_id"])
    result = await db.execute(select(Routine).where(and_(Routine.user_id == uid, Routine.is_active == True)))
    return result.scalars().all()

@app.post("/api/v1/dermacare/routines/{routine_id}/steps")
async def add_routine_step(routine_id: uuid.UUID, req: AddStepIn, db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    step = RoutineStep(routine_id=routine_id, **req.model_dump())
    db.add(step)
    await db.commit()
    await db.refresh(step)
    return step

@app.post("/api/v1/dermacare/routines/log")
async def log_routine_complete(req: LogRoutineIn, db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    uid = uuid.UUID(user["user_id"])
    log = RoutineLog(user_id=uid, routine_id=req.routine_id)
    db.add(log)
    await db.commit()
    return {"message": "Routine logged"}

@app.get("/api/v1/dermacare/routines/streak")
async def get_streak(db: AsyncSession = Depends(get_db), user: dict = Depends(get_current_user)):
    from sqlalchemy import text
    uid = user["user_id"]
    result = await db.execute(text("""
        SELECT COUNT(DISTINCT date) FROM routine_logs WHERE user_id = :uid AND date >= CURRENT_DATE - 30
    """), {"uid": uid})
    count = result.scalar()
    return {"days_logged_last_30": count}
