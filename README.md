# BIOSTREAM — Multimodal Biosignal & 3D Biomechanics Platform

**"One Platform. Every Signal. Complete Human Insight."**  
Developed by **Strategic Ventures**, Greams Road, Chennai, Tamil Nadu 600006, India.

---

## Repository Structure

```text
Daniel/
├── .gitignore                  # Global ignore rules for Python, Node/Next.js, Vercel, DB & Blender caches
├── README.md                   # Global setup, run, and Vercel deployment guide
├── blender/
│   ├── anatomy_web.glb         # Rigged Draco-compressed 3D anatomy model (9 movement animations)
│   ├── index.html              # Standalone Three.js browser visualizer for anatomy_web.glb
│   ├── serve.py                # Local HTTP server for the standalone browser viewer
│   └── view_in_blender.py      # Blender Python script to import & frame anatomy_web.glb
└── Biostream/
    ├── start_biostream.ps1     # One-command local launcher (FastAPI + Next.js)
    ├── docker-compose.yml      # Full-stack Docker Compose setup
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

## 3. Deploying Frontend + 3D Blender Model to Vercel

1. Push the repository to GitHub (the root `.gitignore` excludes `.venv/`, `node_modules/`, `.next/`, `__pycache__/`, and local SQLite/HDF5 data).
2. In **Vercel**, import the repository and set:
   - **Root Directory:** `Biostream/frontend`
   - **Framework Preset:** `Next.js`
   - **Build Command:** `npm run build`
   - **Environment Variables:**
     - `NEXT_PUBLIC_API_URL` = URL of your deployed FastAPI backend (e.g. `https://api.yourdomain.com`)
     - `NEXT_PUBLIC_WS_URL` = WebSocket URL of your backend (e.g. `wss://api.yourdomain.com`)
3. Make sure your backend's `BIOSTREAM_CORS_ORIGINS` environment variable includes your Vercel deployment URL (`https://your-app.vercel.app`).
4. Static 3D assets (`/models/anatomy_web.glb` and `/draco/*`) are served directly from `Biostream/frontend/public/` on Vercel CDN.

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
