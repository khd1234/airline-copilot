from openai import OpenAI

from . import config

# Same OpenAI client you already use for chat. Only the base_url differs,
# so any OpenAI-compatible provider works.
_client = OpenAI(base_url=config.EMBED_BASE_URL, api_key=config.EMBED_API_KEY)

BATCH = 32  # send several texts per request: much faster than one by one


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Turn each text into a list of EMBED_DIM numbers (same order as input)."""
    out: list[list[float]] = []
    for i in range(0, len(texts), BATCH):
        batch = texts[i : i + BATCH]
        resp = _client.embeddings.create(
            model=config.EMBED_MODEL,
            input=batch,
            dimensions=config.EMBED_DIM,
        )
        if len(resp.data) != len(batch):
            raise RuntimeError(
                f"Embedding count mismatch: expected {len(batch)}, got {len(resp.data)}"
            )
        items = list(enumerate(resp.data))
        if all(d.index is not None for d in resp.data):
            items.sort(key=lambda pair: pair[1].index)
        out.extend(d.embedding for _, d in items)
    return out


def embed_one(text: str) -> list[float]:
    return embed_texts([text])[0]