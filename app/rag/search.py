"""Retrieval function + a tiny CLI.   python -m app.rag.search "your question" """
import sys
from dataclasses import dataclass

from .embeddings import embed_one
from .store import connect, to_pgvector


@dataclass
class Hit:
    source: str
    section: str
    content: str
    score: float  # 1.0 = identical meaning, lower = less related


def search(query: str, k: int = 4) -> list[Hit]:
    qvec = to_pgvector(embed_one(query))
    with connect() as conn:
        rows = conn.execute(
            """SELECT source, section, content, 1 - (embedding <=> %s::vector) AS score
               FROM rag_chunks
               ORDER BY embedding <=> %s::vector
               LIMIT %s""",
            (qvec, qvec, k),
        ).fetchall()
    return [Hit(*r) for r in rows]


if __name__ == "__main__":
    q = " ".join(sys.argv[1:]) or "Can I get a refund if I cancel a Saver ticket?"
    print(f"Q: {q}\n")
    for h in search(q):
        print(f"[{h.score:.3f}] {h.source} > {h.section}")
        print("   " + h.content.replace("\n", "\n   ")[:260] + "\n")