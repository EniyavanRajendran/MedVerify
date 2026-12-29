"""FastAPI microservice for MEDVERIFY PatchCore ONNX Packaging Inspection."""

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.inspector import PatchCoreInspector

app = FastAPI(title="MEDVERIFY AI Packaging Inspection Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

inspector: PatchCoreInspector | None = None


@app.on_event("startup")
def startup_event() -> None:
    global inspector
    inspector = PatchCoreInspector()


@app.get("/")
def root() -> dict:
    return {
        "service": "MEDVERIFY AI Packaging Inspection Service",
        "status": "running",
        "endpoints": {
            "health": "/health",
            "inspect": "POST /api/ai/inspect",
            "docs": "/docs"
        }
    }


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "model_loaded": inspector is not None,
        "model_name": inspector.meta.get("model_name") if inspector else None,
    }


@app.post("/api/ai/inspect")
async def inspect_packaging(
    file: UploadFile = File(...),
    unit_uuid: str | None = Form(default=None),
    threshold: float | None = Form(default=None),
) -> dict:
    if inspector is None:
        raise HTTPException(status_code=503, detail="PatchCore ONNX model not loaded")
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded image is empty")
    try:
        result = inspector.inspect_bytes(contents, threshold=threshold)
        result["unit_uuid"] = unit_uuid
        return result
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
