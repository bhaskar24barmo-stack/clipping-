from sqlalchemy.orm import Session
from app.db.models import StylePreset

SYSTEM_STYLE_PRESETS = [
    {
        "slug": "cinematic",
        "name": "Cinematic",
        "category": "Storytelling",
        "description": "Cinematic color treatment, controlled transitions, subtle camera zooms, and refined typography.",
        "config": {
            "color_grade": "warm_filmic",
            "zoom_intensity": 0.04,
            "transition": "cross_dissolve",
            "caption_animation": "fade",
            "font_family": "Inter",
        },
    },
    {
        "slug": "motion-graphics",
        "name": "Motion Graphics",
        "category": "Dynamic",
        "description": "Kinetic typography, animated words, moving graphic elements, and dynamic transitions.",
        "config": {
            "color_grade": "high_contrast",
            "zoom_intensity": 0.08,
            "transition": "slide_cut",
            "caption_animation": "pop",
            "font_family": "Space Grotesk",
        },
    },
    {
        "slug": "minimal-professional",
        "name": "Minimal Professional",
        "category": "Corporate",
        "description": "Clean subtitles, neutral colors, simple transitions, and consistent spacing.",
        "config": {
            "color_grade": "neutral_clean",
            "zoom_intensity": 0.0,
            "transition": "cut",
            "caption_animation": "fade",
            "font_family": "Inter",
        },
    },
    {
        "slug": "social-creator",
        "name": "Social Creator",
        "category": "Short-Form",
        "description": "Dynamic captions, fast-paced editing, animated highlights, and carefully timed zooms.",
        "config": {
            "color_grade": "vibrant",
            "zoom_intensity": 0.1,
            "transition": "whip_cut",
            "caption_animation": "bounce",
            "font_family": "Plus Jakarta Sans",
        },
    },
    {
        "slug": "premium-brand",
        "name": "Premium Brand",
        "category": "Brand",
        "description": "Custom brand colors, logo placement, consistent typography, and brand-specific captions.",
        "config": {
            "color_grade": "brand_lut",
            "zoom_intensity": 0.03,
            "transition": "smooth_wipe",
            "caption_animation": "slide",
            "font_family": "Inter",
        },
    },
    {
        "slug": "documentary",
        "name": "Documentary",
        "category": "Editorial",
        "description": "Story-focused pacing, supporting visuals, clean typography, and contextual overlays.",
        "config": {
            "color_grade": "desaturated_film",
            "zoom_intensity": 0.02,
            "transition": "cross_dissolve",
            "caption_animation": "typewriter",
            "font_family": "IBM Plex Sans",
        },
    },
    {
        "slug": "educational",
        "name": "Educational",
        "category": "Knowledge",
        "description": "Highlighted keywords, structured captions, diagrams, callouts, and clear hierarchy.",
        "config": {
            "color_grade": "bright_clear",
            "zoom_intensity": 0.03,
            "transition": "cut",
            "caption_animation": "highlight",
            "font_family": "Inter",
        },
    },
]


def seed_system_presets(db: Session) -> None:
    existing_slugs = {row[0] for row in db.query(StylePreset.slug).all()}
    added = False
    for preset in SYSTEM_STYLE_PRESETS:
        if preset["slug"] not in existing_slugs:
            db.add(StylePreset(**preset, is_system=True))
            added = True
    if added:
        db.commit()
