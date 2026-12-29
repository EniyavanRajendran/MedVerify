"""Generate 18 genuine medicine-packaging reference images and sample test images."""

from pathlib import Path
import cv2
import numpy as np


BASE_DIR = Path(__file__).resolve().parent.parent
REF_DIR = BASE_DIR / "datasets" / "genuine_reference"
SAMPLE_DIR = BASE_DIR / "datasets" / "samples"


def draw_genuine_pack(variant_idx: int, rng: np.random.Generator) -> np.ndarray:
    img = np.full((384, 384, 3), 245, dtype=np.uint8)

    # Outer pharmaceutical carton border (Deep Navy & Medical Blue)
    cv2.rectangle(img, (24, 24), (360, 360), (48, 24, 10), 4)
    cv2.rectangle(img, (28, 28), (356, 98), (120, 64, 18), -1)

    # Brand header text
    cv2.putText(img, "MEDICRAFT", (44, 62), cv2.FONT_HERSHEY_SIMPLEX, 0.85, (255, 255, 255), 2)
    cv2.putText(img, "AMOXICILLIN 500MG", (44, 86), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (210, 245, 240), 1)

    # Micro-print security stripe
    for x in range(36, 348, 6):
        cv2.line(img, (x, 112), (x, 126), (136, 148, 13), 2)

    # Tamper-evident holographic seal (right top)
    cv2.circle(img, (304, 178), 32, (165, 130, 20), 2)
    cv2.circle(img, (304, 178), 22, (200, 170, 50), -1)
    cv2.putText(img, "SEAL", (284, 183), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1)

    # Blister / capsule visual emblem
    cv2.rectangle(img, (44, 148), (242, 232), (235, 242, 250), -1)
    cv2.rectangle(img, (44, 148), (242, 232), (180, 195, 215), 1)
    for cx in (80, 135, 190):
        cv2.ellipse(img, (cx, 190), (20, 11), 0, 0, 360, (190, 95, 20), -1)
        cv2.ellipse(img, (cx + 7, 190), (13, 11), 0, 270, 90, (240, 240, 245), -1)

    # GS1 DataMatrix / barcode block
    for i in range(0, 160, 8):
        w = 3 if (i // 8) % 2 == 0 else 2
        cv2.rectangle(img, (44 + i, 260), (44 + i + w, 326), (25, 25, 30), -1)

    cv2.putText(img, "GTIN:08901234567890", (215, 286), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (30, 40, 60), 1)
    cv2.putText(img, "EXP:2028-12", (215, 310), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (30, 40, 60), 1)

    # Realistic mild camera illumination / sensor noise across genuine units
    brightness_shift = int(rng.integers(-6, 7))
    noise = rng.normal(0, 2.0, img.shape)
    out = np.clip(img.astype(np.float32) + brightness_shift + noise, 0, 255).astype(np.uint8)
    if variant_idx % 3 == 1:
        M = cv2.getRotationMatrix2D((192, 192), float(rng.uniform(-0.8, 0.8)), 1.0)
        out = cv2.warpAffine(out, M, (384, 384), borderValue=(245, 245, 245))
    return out


def main() -> None:
    REF_DIR.mkdir(parents=True, exist_ok=True)
    SAMPLE_DIR.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(42)

    for idx in range(18):
        img = draw_genuine_pack(idx, rng)
        cv2.imwrite(str(REF_DIR / f"genuine_pack_{idx + 1:02d}.png"), img)

    # Sample 1: genuine
    cv2.imwrite(str(SAMPLE_DIR / "sample_genuine.png"), draw_genuine_pack(99, rng))

    # Sample 2: seal tampering defect
    tampered = draw_genuine_pack(100, rng)
    cv2.line(tampered, (270, 145), (340, 215), (20, 20, 230), 6)
    cv2.rectangle(tampered, (278, 152), (332, 204), (35, 35, 210), -1)
    cv2.imwrite(str(SAMPLE_DIR / "sample_tampered_seal.png"), tampered)

    # Sample 3: micro-print & label irregularity
    label_defect = draw_genuine_pack(101, rng)
    cv2.rectangle(label_defect, (38, 108), (344, 134), (245, 245, 245), -1)
    cv2.rectangle(label_defect, (72, 168), (210, 212), (20, 180, 240), -1)
    cv2.imwrite(str(SAMPLE_DIR / "sample_label_defect.png"), label_defect)

    print(f"Generated 18 reference images in {REF_DIR} and 3 sample test images in {SAMPLE_DIR}")


if __name__ == "__main__":
    main()
