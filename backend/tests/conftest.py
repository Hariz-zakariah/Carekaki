import os
import tempfile

# Must be set before the app is imported.
_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_db.close()
os.environ.update({
    "AI_PROVIDER": "mock",
    "TTS_PROVIDER": "off",
    "SCHEDULER": "off",
    "DEMO_CACHE": "off",
    "DATABASE_URL": f"sqlite:///{_db.name}",
})

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db import reset_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture
def client():
    reset_db()
    with TestClient(app) as c:  # lifespan seeds the demo family
        yield c
