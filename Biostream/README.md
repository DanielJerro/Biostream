# BIOSTREAM — Real-Time Multimodal Biosignal Processing & 3D Human Biomechanics Platform

**"One Platform. Every Signal. Complete Human Insight."**

Developed by **Strategic Ventures**, Greams Road, Chennai, Tamil Nadu 600006, India.

## Run with Docker

The root [Dockerfile](Dockerfile) builds the Next.js frontend, installs the FastAPI runtime dependencies from
[backend/requirements.txt](backend/requirements.txt), and runs both applications in one container. Next.js serves the
public port and proxies `/api` and `/ws` to FastAPI internally.

```powershell
docker compose up --build
```

Open `http://localhost:3000`. The API health endpoint is available at `http://localhost:3000/api/health`.

The `biostream_data` volume stores SQLite, recordings, reports, and exports. To use a custom secret:

```powershell
$env:BIOSTREAM_SECRET_KEY = "replace-with-a-long-random-secret"
docker compose up --build
```

## Deploy to Render Free Tier

1. Push this `Biostream` directory to GitHub.
2. In Render, create a **Web Service** and choose **Docker**.
3. Set the repository root directory to `Biostream`.
4. Leave the Dockerfile path as `Dockerfile` and use the default Docker build.
5. Add these environment variables:
   - `BIOSTREAM_SECRET_KEY`: a long random value
   - `BIOSTREAM_DATA_DIR`: `/app/data`
   - `BIOSTREAM_DB_PATH`: `/app/data/biostream.db`
6. Deploy. Render supplies `PORT`; the container listens on it automatically.

No separate frontend or backend service is required. Render's free-tier filesystem is ephemeral, so database and
recordings are not retained after a restart or redeploy. Use a paid persistent disk for durable data.

## Local development

Backend:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Frontend:

```powershell
cd frontend
npm ci
npm run dev
```

For local development, the frontend uses `http://127.0.0.1:8000` as its API default. To exercise the Docker proxy,
use `docker compose up --build`.

## Default credentials

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `Biostream#2026` |
| Researcher | `researcher` | `Research#2026` |
| Clinician | `clinician` | `Clinic#2026` |

Change these credentials before a public deployment.

## Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v tests/test_biostream.py

cd ..\frontend
npm run build
```

## Architecture and hardware

See [ARCHITECTURE.md](ARCHITECTURE.md) and
[backend/app/devices/README_HARDWARE.md](backend/app/devices/README_HARDWARE.md).
