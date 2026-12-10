# BIOSTREAM — Real-Time Multimodal Biosignal Processing & 3D Human Biomechanics Platform

**"One Platform. Every Signal. Complete Human Insight."**  
Developed by **Strategic Ventures**, Greams Road, Chennai, Tamil Nadu 600006, India.

## Quick Start (Local Windows / Linux / macOS)

### 1. Start the FastAPI Backend
```powershell
cd backend
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
OpenAPI documentation is available at `h[ttp://127.0.0.1:8000/docs](http://127.0.0.1:8000/api/health — ok)`.

### 2. Start the Next.js Frontend
```powershell
cd frontend
npm run dev
```
Open `(http://localhost:3000/plety)` in your browser.

### 3. Default Development Credentials
| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `Biostream#2026` |
| Researcher | `researcher` | `Research#2026` |
| Clinician | `clinician` | `Clinic#2026` |

## Testing
```powershell
cd backend
python -m pytest -v tests/test_biostream.py

cd ..\frontend
npm run build
```

## Architecture & Hardware Integration
See [ARCHITECTURE.md](ARCHITECTURE.md) and [backend/app/devices/README_HARDWARE.md](backend/app/devices/README_HARDWARE.md).
