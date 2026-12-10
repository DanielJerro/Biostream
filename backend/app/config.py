"""Central configuration for BIOSTREAM backend."""
from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("BIOSTREAM_DATA_DIR", BASE_DIR / "data"))
RECORDINGS_DIR = DATA_DIR / "recordings"
REPORTS_DIR = DATA_DIR / "reports"
EXPORTS_DIR = DATA_DIR / "exports"
DB_PATH = Path(os.environ.get("BIOSTREAM_DB_PATH", DATA_DIR / "biostream.db"))

for _d in (DATA_DIR, RECORDINGS_DIR, REPORTS_DIR, EXPORTS_DIR):
    _d.mkdir(parents=True, exist_ok=True)

SECRET_KEY = os.environ.get(
    "BIOSTREAM_SECRET_KEY",
    "biostream-sv-research-platform-dev-key-change-in-production",
)
TOKEN_TTL_SECONDS = int(os.environ.get("BIOSTREAM_TOKEN_TTL", "43200"))  # 12 hours
CORS_ORIGINS = os.environ.get(
    "BIOSTREAM_CORS_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000",
).split(",")

APP_VERSION = "1.0.0"
ORGANIZATION_NAME = "Strategic Ventures"
ORGANIZATION_ADDRESS = "Greams Road, Chennai, Tamil Nadu 600006, India"
PRODUCT_NAME = "BIOSTREAM"
PRODUCT_TAGLINE = "One Platform. Every Signal. Complete Human Insight."
