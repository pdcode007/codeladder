import os
import sys
from pathlib import Path

# Tests exercise the real logic with no LLM, DB or Redis configured (deterministic fallbacks).
os.environ["USE_MOCKS"] = "false"
os.environ["LLM_API_KEY"] = ""
os.environ["OLLAMA_URL"] = ""
os.environ["DATABASE_URL"] = ""
os.environ["REDIS_URL"] = ""
os.environ["REPLAY_DOCKER"] = "false"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
