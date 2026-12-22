import psycopg
from psycopg import sql

from . import config

# {dim} is filled in below with a safe integer literal.
SCHEMA = sql.SQL(
    """
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS rag_chunks (
    id           BIGSERIAL PRIMARY KEY,
    source       TEXT NOT NULL,
    section      TEXT NOT NULL,
    content      TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    embedding    vector({dim}) NOT NULL,
    UNIQUE (source, content_hash)
);

CREATE INDEX IF NOT EXISTS rag_chunks_embedding_idx
    ON rag_chunks USING hnsw (embedding vector_cosine_ops);
"""
).format(dim=sql.Literal(config.EMBED_DIM))


def connect() -> psycopg.Connection:
    return psycopg.connect(config.DATABASE_URL)


def init_schema(conn: psycopg.Connection) -> None:
    conn.execute(SCHEMA)
    conn.commit()


def to_pgvector(vec: list[float]) -> str:
    """pgvector accepts a text literal like '[0.1,0.2,...]' cast with ::vector."""
    return "[" + ",".join(f"{x:.7f}" for x in vec) + "]"