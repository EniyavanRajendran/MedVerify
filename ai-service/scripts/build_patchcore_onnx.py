"""Builds and exports a PatchCore coreset k-NN anomaly scoring model to ONNX."""

from pathlib import Path
import json
import cv2
import numpy as np
import onnx
from onnx import helper, TensorProto


BASE_DIR = Path(__file__).resolve().parent.parent
REF_DIR = BASE_DIR / "datasets" / "genuine_reference"
MODEL_DIR = BASE_DIR / "models"
ONNX_PATH = MODEL_DIR / "patchcore_medverify.onnx"
META_PATH = MODEL_DIR / "patchcore_meta.json"

GRID_SIZE = 12  # 12x12 = 144 spatial patches per 384x384 image
PATCH_PX = 32
FEAT_DIM = 14


def extract_patch_features(img_bgr: np.ndarray) -> np.ndarray:
    """Extracts 14-D multi-scale color, gradient, edge, and Laplacian texture features per 32x32 patch."""
    resized = cv2.resize(img_bgr, (GRID_SIZE * PATCH_PX, GRID_SIZE * PATCH_PX))
    hsv = cv2.cvtColor(resized, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0

    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    grad_mag = np.sqrt(gx * gx + gy * gy)
    lap = np.abs(cv2.Laplacian(gray, cv2.CV_32F, ksize=3))

    patches = []
    for r in range(GRID_SIZE):
        for c in range(GRID_SIZE):
            y0, y1 = r * PATCH_PX, (r + 1) * PATCH_PX
            x0, x1 = c * PATCH_PX, (c + 1) * PATCH_PX
            bgr_p = resized[y0:y1, x0:x1].astype(np.float32) / 255.0
            hsv_p = hsv[y0:y1, x0:x1].astype(np.float32) / 255.0
            gm_p = grad_mag[y0:y1, x0:x1]
            lp_p = lap[y0:y1, x0:x1]

            vec = [
                float(bgr_p[:, :, 0].mean()),
                float(bgr_p[:, :, 1].mean()),
                float(bgr_p[:, :, 2].mean()),
                float(bgr_p[:, :, 0].std()),
                float(bgr_p[:, :, 1].std()),
                float(bgr_p[:, :, 2].std()),
                float(hsv_p[:, :, 0].mean()),
                float(hsv_p[:, :, 1].mean()),
                float(gm_p.mean()),
                float(gm_p.std()),
                float(lp_p.mean()),
                float(lp_p.max()),
                float(r / GRID_SIZE),
                float(c / GRID_SIZE),
            ]
            patches.append(vec)
    return np.asarray(patches, dtype=np.float32)


def greedy_coreset_subsample(bank: np.ndarray, target_count: int = 180) -> np.ndarray:
    """Greedy k-center coreset subsampling as used in PatchCore."""
    if len(bank) <= target_count:
        return bank
    selected_idx = [0]
    min_dists = np.linalg.norm(bank - bank[0], axis=1)
    for _ in range(1, target_count):
        next_idx = int(np.argmax(min_dists))
        selected_idx.append(next_idx)
        new_dists = np.linalg.norm(bank - bank[next_idx], axis=1)
        min_dists = np.minimum(min_dists, new_dists)
    return bank[selected_idx]


def export_onnx_model(coreset: np.ndarray, feat_mean: np.ndarray, feat_std: np.ndarray) -> None:
    """
    Exports an ONNX model:
      Input: patch_features [N, 14]
      1. Standardize: X_norm = (X - mean) / std
      2. Squared Euclidean distance to Coreset M [K, 14]:
         dist2 = sum(X_norm^2) + sum(M^2)^T - 2 * X_norm @ M^T
      3. Patch anomaly score: min_k sqrt(max(dist2, 0))
    """
    M_norm = ((coreset - feat_mean) / feat_std).astype(np.float32)
    M_T = M_norm.T.astype(np.float32)
    M_norm_sq = np.sum(M_norm ** 2, axis=1, keepdims=True).T.astype(np.float32)  # [1, K]

    X_in = helper.make_tensor_value_info("patch_features", TensorProto.FLOAT, [144, FEAT_DIM])
    patch_scores_out = helper.make_tensor_value_info("patch_scores", TensorProto.FLOAT, [144])

    init_mean = helper.make_tensor("feat_mean", TensorProto.FLOAT, [1, FEAT_DIM], feat_mean.flatten().tolist())
    init_std = helper.make_tensor("feat_std", TensorProto.FLOAT, [1, FEAT_DIM], feat_std.flatten().tolist())
    init_mt = helper.make_tensor("coreset_T", TensorProto.FLOAT, list(M_T.shape), M_T.flatten().tolist())
    init_msq = helper.make_tensor("coreset_sq", TensorProto.FLOAT, list(M_norm_sq.shape), M_norm_sq.flatten().tolist())
    init_two = helper.make_tensor("const_two", TensorProto.FLOAT, [1], [2.0])
    init_zero = helper.make_tensor("const_zero", TensorProto.FLOAT, [1], [0.0])
    init_axes_1 = helper.make_tensor("axes_1", TensorProto.INT64, [1], [1])

    nodes = [
        helper.make_node("Sub", ["patch_features", "feat_mean"], ["x_centered"]),
        helper.make_node("Div", ["x_centered", "feat_std"], ["x_norm"]),
        helper.make_node("Mul", ["x_norm", "x_norm"], ["x_sq"]),
        helper.make_node("ReduceSum", ["x_sq", "axes_1"], ["x_sq_sum"], keepdims=1),
        helper.make_node("MatMul", ["x_norm", "coreset_T"], ["x_mt"]),
        helper.make_node("Mul", ["x_mt", "const_two"], ["two_x_mt"]),
        helper.make_node("Add", ["x_sq_sum", "coreset_sq"], ["sum_sq"]),
        helper.make_node("Sub", ["sum_sq", "two_x_mt"], ["dist2_raw"]),
        helper.make_node("Max", ["dist2_raw", "const_zero"], ["dist2"]),
        helper.make_node("Sqrt", ["dist2"], ["dist"]),
        helper.make_node("ReduceMin", ["dist", "axes_1"], ["patch_scores"], keepdims=0),
    ]

    graph = helper.make_graph(
        nodes,
        "MedVerifyPatchCore",
        [X_in],
        [patch_scores_out],
        initializer=[init_mean, init_std, init_mt, init_msq, init_two, init_zero, init_axes_1],
    )
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 18)])
    model.ir_version = 9
    onnx.checker.check_model(model)
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    onnx.save(model, str(ONNX_PATH))


def main() -> None:
    ref_images = sorted(REF_DIR.glob("*.png"))
    if len(ref_images) < 15:
        raise RuntimeError(f"Expected 15-20 reference images in {REF_DIR}, found {len(ref_images)}")

    all_patches = []
    per_image_patches = []
    for img_path in ref_images:
        img = cv2.imread(str(img_path))
        feats = extract_patch_features(img)
        all_patches.append(feats)
        per_image_patches.append(feats)

    bank = np.vstack(all_patches)
    feat_mean = bank.mean(axis=0, keepdims=True)
    feat_std = np.maximum(bank.std(axis=0, keepdims=True), 1e-4)

    coreset = greedy_coreset_subsample(bank, target_count=320)
    export_onnx_model(coreset, feat_mean, feat_std)

    # Calibrate normalization scale on reference set
    import onnxruntime as ort

    sess = ort.InferenceSession(str(ONNX_PATH), providers=["CPUExecutionProvider"])
    ref_max_scores = []
    for feats in per_image_patches:
        scores = sess.run(["patch_scores"], {"patch_features": feats})[0]
        ref_max_scores.append(float(np.percentile(scores, 95)))

    scale = max(float(np.mean(ref_max_scores)) * 2.4, 1.5)
    meta = {
        "model_name": "PatchCore-ONNX-FewShot-v1",
        "reference_count": len(ref_images),
        "coreset_size": int(len(coreset)),
        "grid_size": GRID_SIZE,
        "score_scale": scale,
        "default_threshold": 0.55,
    }
    META_PATH.write_text(json.dumps(meta, indent=2))
    print(f"Exported ONNX model to {ONNX_PATH} (coreset={len(coreset)}, refs={len(ref_images)})")


if __name__ == "__main__":
    main()
