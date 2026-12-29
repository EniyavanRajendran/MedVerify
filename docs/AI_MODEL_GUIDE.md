# MEDVERIFY — AI Packaging Inspection Guide (PatchCore ONNX)

## Architecture (`ai-service/`)

1. **Few-Shot Reference Dataset (`ai-service/datasets/genuine_reference/`)**: 18 reference medicine packaging images generated via `scripts/generate_reference_dataset.py` (with realistic micro-print bands, holographic seal patterns, blister elements, and GTIN barcodes).
2. **PatchCore ONNX Pipeline (`scripts/build_patchcore_onnx.py`)**:
   - Extracts a 12×12 spatial patch grid (144 patches × 14 texture/color/Sobel/Laplacian features).
   - Performs greedy k-center coreset subsampling (`coreset=320`).
   - Exports an executable **ONNX** computation graph (`models/patchcore_medverify.onnx`, opset 18) computing minimum Euclidean patch distances against the coreset memory bank via `onnxruntime`.
3. **Inference & Heatmap (`app/inspector.py`, `app/main.py`)**:
   - Exposes `POST /api/ai/inspect`, normalizes scores `[0, 1]`, classifies against threshold `0.55`, highlights defect zones (`Seal tampering`, `Micro-print irregularity`, `Blister/capsule anomaly`), and returns an OpenCV `COLORMAP_JET` overlay.
   - **Mandatory Disclaimer**: AI visual anomaly scoring is probabilistic and does **not** constitute definitive proof of counterfeit medicine.
