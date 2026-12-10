# BIOSTREAM — Real-Time Multimodal Biosignal Processing & 3D Human Biomechanics Platform

**"One Platform. Every Signal. Complete Human Insight."**

Developed by **Strategic Ventures**, Greams Road, Chennai, Tamil Nadu 600006, India.

## Repository layout

```text
Biostream/
├── Dockerfile
├── docker-compose.yml
├── docker-entrypoint.sh
├── backend/
│   ├── app/
│   ├── requirements.txt
│   └── requirements-dev.txt
└── frontend/
    ├── package.json
    ├── package-lock.json
    ├── public/
    └── src/
```

The GitHub repository root is the `Biostream` project directory. Do not add another
`Biostream/` directory to the Render root path.

## Run locally with Docker

From the repository root:

```powershell
cd "C:\Users\somes\Desktop\PROJECT\STRATERGIC VENTURE\PROJECTS\Daniel\Biostream"
docker compose up --build
```

The root [Dockerfile](Dockerfile) builds the Next.js frontend, installs the FastAPI runtime dependencies from
[backend/requirements.txt](backend/requirements.txt), and runs both applications in one container. Next.js serves the
public port and proxies `/api` and `/ws` to FastAPI internally.

Open `http://localhost:3000`. The API health endpoint is available at `http://localhost:3000/api/health`.

The `biostream_data` volume stores SQLite, recordings, reports, and exports. To use a custom secret:

```powershell
$env:BIOSTREAM_SECRET_KEY = "replace-with-a-long-random-secret"
docker compose up --build
```

## Push to GitHub

From the repository root:

```powershell
cd "C:\Users\somes\Desktop\PROJECT\STRATERGIC VENTURE\PROJECTS\Daniel\Biostream"
git add .
git commit -m "Update BIOSTREAM"
git push origin main
```

The repository URL is:

```text
https://github.com/DanielJerro/Biostream.git
```

## Deploy to Render Free Tier

1. Open the Render Dashboard and select **New → Web Service**.
2. Connect the `DanielJerro/Biostream` repository.
3. Use these settings:

   | Setting | Value |
   |---|---|
   | Name | `Biostream` |
   | Language | `Docker` |
   | Branch | `main` |
   | Root Directory | Leave empty |
   | Dockerfile Path | `Dockerfile` |
   | Instance Type | `Free` |

4. Add these environment variables:

   - `BIOSTREAM_SECRET_KEY`: a long random value
   - `BIOSTREAM_DATA_DIR`: `/app/data`
   - `BIOSTREAM_DB_PATH`: `/app/data/biostream.db`

5. Select **Deploy Web Service**. Render supplies `PORT`; the container listens on it automatically.

The Render **Root Directory** must be empty because `Dockerfile` is at the repository root. Do not enter
`Biostream/`.

No separate frontend or backend service is required. Render's free-tier filesystem is ephemeral, so database and
recordings are not retained after a restart or redeploy. Use a paid persistent disk for durable data.

## Verify the deployment

Open:

```text
https://YOUR-SERVICE-NAME.onrender.com
```

Check the health endpoint:

```text
https://YOUR-SERVICE-NAME.onrender.com/api/health
```

It should return:

```json
{
  "status": "ok",
  "product": "BIOSTREAM",
  "organization": "Strategic Ventures",
  "version": "1.0.0"
}
```

## Local development

Run the commands from the repository root.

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

For local development, the frontend uses `http://127.0.0.1:8000` as its API default. To exercise the same-origin
Docker proxy, use `docker compose up --build`.

## Blender anatomy asset

The production frontend already bundles the model at `frontend/public/models/anatomy_web.glb` and the Draco decoders at
`frontend/public/draco/`. These files are included in the Docker build and do not require a separate Blender service.

For standalone local Blender viewing, use the separate `blender` directory from the original workspace:

```powershell
cd "C:\Users\somes\Desktop\PROJECT\STRATERGIC VENTURE\PROJECTS\Daniel\blender"
python serve.py
```

To open the model in Blender:

```powershell
cd "C:\Users\somes\Desktop\PROJECT\STRATERGIC VENTURE\PROJECTS\Daniel\blender"
blender --python view_in_blender.py
```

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

cd ../frontend
npm run build
```

## Architecture and hardware

See [ARCHITECTURE.md](ARCHITECTURE.md) and
[backend/app/devices/README_HARDWARE.md](backend/app/devices/README_HARDWARE.md).
