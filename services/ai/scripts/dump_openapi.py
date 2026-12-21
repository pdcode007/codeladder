"""Write the service's OpenAPI spec to stdout or a file (used by `npm run generate-types`)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.main import app  # noqa: E402

spec = json.dumps(app.openapi(), indent=2)
if len(sys.argv) > 1:
    Path(sys.argv[1]).write_text(spec, encoding="utf-8")
else:
    print(spec)
