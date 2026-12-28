import io
from fastapi.testclient import TestClient
from app.main import app


def test_health_and_system_status():
    with TestClient(app) as client:
        res = client.get("/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        status_res = client.get("/api/system/status")
        assert status_res.status_code == 200
        data = status_res.json()
        assert "capabilities" in data
        assert "ffmpeg_available" in data["capabilities"]
        assert "openrouter_configured" in data["capabilities"]
        assert "gemini_configured" in data["capabilities"]
        assert "novita_configured" in data["capabilities"]

        styles_res = client.get("/api/system/styles")
        assert styles_res.status_code == 200
        assert len(styles_res.json()) >= 7


def test_project_crud_upload_ai_errors_editor_brand_and_render():
    with TestClient(app) as client:
        # 1. Create project
        create_res = client.post(
            "/api/projects",
            json={"name": "Podcast Ep 42", "aspect_ratio": "9:16", "active_style_slug": "cinematic"},
        )
        assert create_res.status_code == 201
        project_id = create_res.json()["id"]

        # 2. Missing project returns 404
        assert client.get("/api/projects/non-existent-id").status_code == 404

        # 3. Reject unsupported file extension & empty file
        bad_ext = client.post(
            "/api/media/upload",
            data={"project_id": project_id},
            files={"file": ("notes.txt", io.BytesIO(b"hello"), "text/plain")},
        )
        assert bad_ext.status_code == 400

        empty_mp4 = client.post(
            "/api/media/upload",
            data={"project_id": project_id},
            files={"file": ("empty.mp4", io.BytesIO(b""), "video/mp4")},
        )
        assert empty_mp4.status_code == 400

        # 4. External URL requires authorization confirmation
        unauth_ext = client.post(
            "/api/media/external",
            json={
                "project_id": project_id,
                "source_url": "https://example.com/video.mp4",
                "authorized_confirmation": False,
            },
        )
        assert unauth_ext.status_code == 400

        # 5. Accept valid MP4 upload
        good_upload = client.post(
            "/api/media/upload",
            data={"project_id": project_id, "duration_seconds": "124.5"},
            files={"file": ("sample.mp4", io.BytesIO(b"\x00\x00\x00\x18ftypmp42"), "video/mp4")},
        )
        assert good_upload.status_code == 201
        media = good_upload.json()
        assert media["original_filename"] == "sample.mp4"

        # 6. Clip discovery without transcript returns 400 (no fake results)
        disc_res = client.post(f"/api/ai/projects/{project_id}/discover-clips")
        assert disc_res.status_code == 400

        # 7. Editor state init & save
        ed_res = client.get(f"/api/editor/{project_id}")
        assert ed_res.status_code == 200
        ed_data = ed_res.json()
        assert len(ed_data["tracks"]) >= 4

        save_res = client.put(
            f"/api/editor/{project_id}/state",
            json={
                "aspect_ratio": "16:9",
                "style_slug": "motion-graphics",
                "duration_seconds": 124.5,
                "tracks": ed_data["tracks"],
                "captions": [
                    {
                        "start_seconds": 0.0,
                        "end_seconds": 3.0,
                        "text": "Opening hook",
                        "words": [],
                        "animation_preset": "pop",
                        "style_config": {"color": "#ffffff"},
                    }
                ],
            },
        )
        assert save_res.status_code == 200
        assert save_res.json()["aspect_ratio"] == "16:9"
        assert len(save_res.json()["captions"]) == 1

        # 8. Brand CRUD & consistency check
        brand_res = client.post(
            "/api/brands",
            json={
                "name": "BARMO Official",
                "primary_color": "#ffffff",
                "secondary_color": "#111111",
                "accent_color": "#f59e0b",
                "font_family": "Inter",
                "preferred_style_slug": "premium-brand",
            },
        )
        assert brand_res.status_code == 201
        brand_id = brand_res.json()["id"]
        chk_res = client.post(f"/api/brands/{brand_id}/check-consistency/{project_id}")
        assert chk_res.status_code == 200
        assert chk_res.json()["consistent"] is False
        assert client.delete(f"/api/brands/{brand_id}").status_code == 204

        # 9. Render queue, cancel, and missing export 404
        ren_res = client.post(
            "/api/exports/render",
            json={"project_id": project_id, "aspect_ratio": "9:16", "fps": 30},
        )
        assert ren_res.status_code == 202
        job_id = ren_res.json()["id"]
        cancel_res = client.post(f"/api/exports/jobs/{job_id}/cancel")
        assert cancel_res.status_code == 200
        assert client.get("/api/exports/missing-id/download").status_code == 404

        # 10. Delete project
        assert client.delete(f"/api/projects/{project_id}").status_code == 204
