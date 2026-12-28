from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import BrandProfile, Project
from app.schemas.project import BrandProfileOut

router = APIRouter(prefix="/api/brands", tags=["brands"])


class BrandCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    primary_color: str = "#f4f4f5"
    secondary_color: str = "#18181b"
    accent_color: str = "#f59e0b"
    font_family: str = "Inter"
    watermark_text: Optional[str] = None
    preferred_style_slug: Optional[str] = "premium-brand"


@router.get("", response_model=list[BrandProfileOut])
def list_brands(db: Session = Depends(get_db)):
    return db.query(BrandProfile).order_by(BrandProfile.created_at.desc()).all()


@router.post("", response_model=BrandProfileOut, status_code=201)
def create_brand(payload: BrandCreate, db: Session = Depends(get_db)):
    brand = BrandProfile(**payload.model_dump())
    db.add(brand)
    db.commit()
    db.refresh(brand)
    return brand


@router.delete("/{brand_id}", status_code=204)
def delete_brand(brand_id: str, db: Session = Depends(get_db)):
    brand = db.query(BrandProfile).filter(BrandProfile.id == brand_id).first()
    if not brand:
        raise HTTPException(status_code=404, detail="Brand profile not found.")
    db.delete(brand)
    db.commit()
    return None


@router.post("/{brand_id}/check-consistency/{project_id}")
def check_brand_consistency(brand_id: str, project_id: str, db: Session = Depends(get_db)):
    brand = db.query(BrandProfile).filter(BrandProfile.id == brand_id).first()
    project = db.query(Project).filter(Project.id == project_id).first()
    if not brand or not project:
        raise HTTPException(status_code=404, detail="Brand or project not found.")

    issues = []
    if brand.preferred_style_slug and project.active_style_slug != brand.preferred_style_slug:
        issues.append(
            f"Project style '{project.active_style_slug}' differs from brand preferred style '{brand.preferred_style_slug}'."
        )
    if project.brand_profile_id != brand.id:
        issues.append("Brand profile is not yet assigned to this project.")

    return {
        "brand_id": brand.id,
        "project_id": project.id,
        "consistent": len(issues) == 0,
        "issues": issues,
    }
