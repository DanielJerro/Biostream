# BIOSTREAM — Multimodal Biosignal & 3D Biomechanics Platform

**"One Platform. Every Signal. Complete Human Insight."**  
Developed by **Strategic Ventures**, Greams Road, Chennai, Tamil Nadu 600006, India.

---

## Repository Structure

```text
Daniel/
├── .gitignore                  # Global ignore rules for Python, Node/Next.js, DB & Blender caches
├── README.md                   # Global setup and deployment guide
├── blender/
│   ├── anatomy_web.glb         # Rigged Draco-compressed 3D anatomy model (9 movement animations)
│   ├── index.html              # Standalone Three.js browser visualizer for anatomy_web.glb
│   ├── serve.py                # Local HTTP server for the standalone browser viewer
│   └── view_in_blender.py      # Blender Python script to import & frame anatomy_web.glb
└── Biostream/
    ├── start_biostream.ps1     # One-command local launcher (FastAPI + Next.js)
    ├── Dockerfile              # Single-container FastAPI + Next.js production image
    ├── docker-compose.yml      # Local full-stack Docker Compose setup
    ├── backend/                # FastAPI, SciPy DSP, WebSockets, SQLite & HDF5/EDF+/PDF engine
    └── frontend/               # Next.js 14 clinical UI + integrated Blender 3D WebGL viewer
```

---

## 1. Quick Start (Local Windows)

### Backend Setup (`Biostream/backend`)
```powershell
cd Biostream\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### Frontend Setup (`Biostream/frontend`)
If `node` / `npm` is installed under `%LOCALAPPDATA%\Programs\nodejs` and not on your default `PATH`, prepend it first:
```powershell
$env:PATH = "$env:LOCALAPPDATA\Programs\nodejs;$env:PATH"
cd Biostream\frontend
npm install
npm run build
```

### Run Both Servers (One Command)
From `Biostream/`:
```powershell
.\start_biostream.ps1
```
This automatically uses `backend\.venv\Scripts\python.exe` if present and starts:
- **Frontend:** `http://localhost:3000` (Showcase landing page: `http://localhost:3000/landing`)
- **Backend API Docs:** `http://127.0.0.1:8000/docs`

### Run in Development Mode (Two Terminals)
- **Terminal 1 (Backend):**
  ```powershell
  cd Biostream\backend
  .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
  ```
- **Terminal 2 (Frontend):**
  ```powershell
  $env:PATH = "$env:LOCALAPPDATA\Programs\nodejs;$env:PATH"
  cd Biostream\frontend
  npm run dev
  ```

### Default Login Credentials
| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `Biostream#2026` |
| Researcher | `researcher` | `Research#2026` |
| Clinician | `clinician` | `Clinic#2026` |

---

## 2. Standalone 3D Blender Anatomy Viewer (`blender/`)

The rigged 3D model (`anatomy_web.glb`, Draco-compressed with 9 movement clips: `Stand`, `Walk`, `Run`, `Sit`, `Jump`, `Turn`, `Eat`, `Comb`, `Toilet`) is also bundled inside `Biostream/frontend/public/models/anatomy_web.glb` with local Draco decoders in `Biostream/frontend/public/draco/`.

To preview the standalone asset outside the main app:
- **In browser:**
  ```powershell
  python blender\serve.py
  ```
- **In Blender:**
  ```powershell
  blender --python blender\view_in_blender.py
  ```

---

## 3. Deploying the Full Application to Render

The application uses a single Docker container so it fits one Render free-tier web service:

1. Push the repository to GitHub.
2. Create a **Web Service** in Render and select **Docker**.
3. Set the root directory to `Biostream`.
4. Keep the Dockerfile path as `Dockerfile`.
5. Add `BIOSTREAM_SECRET_KEY` with a long random value.
6. Set `BIOSTREAM_DATA_DIR=/app/data` and `BIOSTREAM_DB_PATH=/app/data/biostream.db`.
7. Deploy. Render provides the public `PORT` automatically.

The frontend and API share the same public URL. Next.js proxies `/api` and `/ws` to FastAPI inside the container.
Render's free tier does not preserve local files across restarts or redeploys; use a paid persistent disk if database,
recordings, reports, or exports must survive.

For local Docker:

```powershell
cd Biostream
docker compose up --build
```

---

## 4. Verification & Tests

```powershell
# Backend tests
cd Biostream\backend
.\.venv\Scripts\python.exe -m pytest -v tests/test_biostream.py

# Frontend production build check
$env:PATH = "$env:LOCALAPPDATA\Programs\nodejs;$env:PATH"
cd ..\frontend
npm run build
```
