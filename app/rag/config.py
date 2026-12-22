import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.environ["RAG_DATABASE_URL"]
EMBED_BASE_URL = os.environ["EMBED_BASE_URL"]
EMBED_API_KEY = os.environ["EMBED_API_KEY"]
EMBED_MODEL = os.environ["EMBED_MODEL"]
EMBED_DIM = int(os.getenv("EMBED_DIM", "768"))