from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.config import settings
from app.db.database import get_db
from app.db.models import BrandProfile, StylePreset
from app.schemas.project import BrandProfileOut, StylePresetOut

router = APIRouter(prefix="/api/system", tags=["system"])


@router.get("/status")
def get_system_status():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "max_upload_size_mb": settings.MAX_UPLOAD_SIZE_MB,
        "capabilities": settings.capabilities(),
    }


@router.get("/styles", response_model=list[StylePresetOut])
def list_style_presets(db: Session = Depends(get_db)):
    return db.query(StylePreset).order_by(StylePreset.name.asc()).all()


@router.get("/brands", response_model=list[BrandProfileOut])
def list_brand_profiles(db: Session = Depends(get_db)):
    return db.query(BrandProfile).order_by(BrandProfile.created_at.desc()).all()
