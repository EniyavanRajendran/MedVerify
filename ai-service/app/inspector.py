"""PatchCore ONNX Runtime Inference & OpenCV Heatmap Generator."""

from pathlib import Path
import base64
import json
import cv2
import numpy as np
import onnxruntime as ort

from scripts.build_patchcore_onnx import extract_patch_features, GRID_SIZE


BASE_DIR = Path(__file__).resolve().parent.parent
ONNX_PATH = BASE_DIR / "models" / "patchcore_medverify.onnx"
META_PATH = BASE_DIR / "models" / "patchcore_meta.json"

DISCLAIMER = (
    "AI anomaly detection provides probabilistic visual inspection alerts only and does NOT "
    "constitute definitive proof of counterfeit medicine. Always rely on cryptographic QR/NFC/PIN "
    "verification and authorised regulatory guidance."
)


class PatchCoreInspector:
    def __init__(self) -> None:
        if not ONNX_PATH.exists():
            raise RuntimeError(f"ONNX model missing at {ONNX_PATH}. Run build_patchcore_onnx.py first.")
        self.session = ort.InferenceSession(str(ONNX_PATH), providers=["CPUExecutionProvider"])
        self.meta = json.loads(META_PATH.read_text()) if META_PATH.exists() else {}
        self.scale = float(self.meta.get("score_scale", 3.5))
        self.threshold = float(self.meta.get("default_threshold", 0.55))

    def inspect_bytes(self, image_bytes: bytes, threshold: float | None = None) -> dict:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Unable to decode uploaded image")

        used_threshold = float(threshold if threshold is not None else self.threshold)
        feats = extract_patch_features(img)
        patch_scores = self.session.run(["patch_scores"], {"patch_features": feats})[0]

        # Image-level anomaly score from top-5% most anomalous spatial patches
        raw_score = float(np.percentile(patch_scores, 96))
        norm_score = float(np.clip(raw_score / self.scale, 0.0, 1.0))
        classification = "ANOMALY_SUSPECTED" if norm_score >= used_threshold else "NORMAL_APPEARANCE"

        # Identify suspected spatial defect zones
        score_grid = patch_scores.reshape((GRID_SIZE, GRID_SIZE))
        suspected_defects = []
        if classification == "ANOMALY_SUSPECTED":
            if score_grid[3:7, 8:12].max() / self.scale >= used_threshold * 0.85:
                suspected_defects.append("Seal tampering / holographic anomaly")
            if score_grid[3:5, 1:11].max() / self.scale >= used_threshold * 0.85:
                suspected_defects.append("Micro-print security band irregularity")
            if score_grid[4:8, 1:8].max() / self.scale >= used_threshold * 0.85:
                suspected_defects.append("Blister / capsule shape or imprint irregularity")
            if not suspected_defects:
                suspected_defects.append("Packaging surface or label irregularity")

        # Generate OpenCV Jet heatmap overlay
        base_img = cv2.resize(img, (384, 384))
        grid_norm = np.clip(score_grid / self.scale, 0.0, 1.0)
        heat_resized = cv2.resize(grid_norm, (384, 384), interpolation=cv2.INTER_CUBIC)
        heat_u8 = np.uint8(np.clip(heat_resized * 255.0, 0, 255))
        heatmap_color = cv2.applyColorMap(heat_u8, cv2.COLORMAP_JET)
        overlay = cv2.addWeighted(base_img, 0.62, heatmap_color, 0.38, 0)

        ok, png_buf = cv2.imencode(".png", overlay)
        if not ok:
            raise RuntimeError("Failed to encode heatmap PNG")
        heatmap_b64 = base64.b64encode(png_buf.tobytes()).decode("ascii")

        return {
            "model_name": self.meta.get("model_name", "PatchCore-ONNX-FewShot-v1"),
            "reference_count": int(self.meta.get("reference_count", 18)),
            "anomaly_score": round(norm_score, 4),
            "threshold": used_threshold,
            "classification": classification,
            "suspected_defects": suspected_defects,
            "heatmap_data_url": f"data:image/png;base64,{heatmap_b64}",
            "advisory_disclaimer": DISCLAIMER,
        }
