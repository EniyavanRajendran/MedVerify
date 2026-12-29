# MEDVERIFY — Deployment Guide (Windows 11 / WSL2 & Ubuntu 20.04/22.04)

## Option A: Full Docker Compose Stack

```bash
cp .env.example .env
# Edit JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, EHR_MASTER_KEY_HEX, MFA_ENCRYPTION_KEY_HEX
# For demo without live Fabric peer containers, set FABRIC_MODE=local-dev-ledger
docker compose up -d --build
docker exec -it medverify-backend npm run seed
```

Services:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/v1/health`
- AI Service: `http://localhost:8000/health`
- MongoDB: `mongodb://localhost:27017/medverify`

## Option B: Local Native Services (Development)

1. Ensure MongoDB 6.x/7.x is running on `127.0.0.1:27017`.
2. **AI Service**:
   ```bash
   cd ai-service
   pip install -r requirements.txt
   python scripts/generate_reference_dataset.py
   python -m scripts.build_patchcore_onnx
   uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```
3. **ZKP Artifacts**:
   ```bash
   cd zkp && npm install && npm run compile && npm run setup
   ```
4. **Backend**:
   ```bash
   cd backend && npm install && npm run seed && npm run dev
   ```
5. **Frontend**:
   ```bash
   cd frontend && npm install && npm run dev
   ```

## Option C: Live Hyperledger Fabric 2.5 Network (WSL2 / Ubuntu)

Run `bash fabric-network/scripts/deploy-chaincode.sh`, place MSP credentials in `fabric-network/organizations`, and set `FABRIC_MODE=gateway` in `.env`.
