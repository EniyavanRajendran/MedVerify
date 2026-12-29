from pathlib import Path
from fastapi.testclient import TestClient
from app.main import app


BASE_DIR = Path(__file__).resolve().parent.parent
SAMPLE_DIR = BASE_DIR / "datasets" / "samples"


def test_health_and_patchcore_onnx_inference():
    with TestClient(app) as client:
        h = client.get("/health")
        assert h.status_code == 200
        assert h.json()["model_loaded"] is True

        # 1. Genuine packaging sample -> NORMAL_APPEARANCE
        with open(SAMPLE_DIR / "sample_genuine.png", "rb") as fh:
            r1 = client.post("/api/ai/inspect", files={"file": ("sample_genuine.png", fh, "image/png")})
        assert r1.status_code == 200
        d1 = r1.json()
        assert d1["classification"] == "NORMAL_APPEARANCE"
        assert d1["anomaly_score"] < d1["threshold"]
        assert d1["heatmap_data_url"].startswith("data:image/png;base64,")
        assert "does NOT constitute definitive proof" in d1["advisory_disclaimer"]

        # 2. Tampered seal sample -> ANOMALY_SUSPECTED
        with open(SAMPLE_DIR / "sample_tampered_seal.png", "rb") as fh:
            r2 = client.post("/api/ai/inspect", files={"file": ("sample_tampered_seal.png", fh, "image/png")})
        assert r2.status_code == 200
        d2 = r2.json()
        assert d2["classification"] == "ANOMALY_SUSPECTED"
        assert d2["anomaly_score"] >= d2["threshold"]
        assert len(d2["suspected_defects"]) > 0

        # 3. Label defect sample -> ANOMALY_SUSPECTED
        with open(SAMPLE_DIR / "sample_label_defect.png", "rb") as fh:
            r3 = client.post("/api/ai/inspect", files={"file": ("sample_label_defect.png", fh, "image/png")})
        assert r3.status_code == 200
        d3 = r3.json()
        assert d3["classification"] == "ANOMALY_SUSPECTED"
        assert d3["anomaly_score"] >= d3["threshold"]
