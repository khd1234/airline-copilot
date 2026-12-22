"""Read docs/policies/*.md, chunk, embed, store.  Run:  python -m app.rag.ingest"""
import hashlib
from pathlib import Path

from .chunking import chunk_markdown
from .embeddings import embed_texts
from .store import connect, init_schema, to_pgvector

DOCS_DIR = Path(__file__).resolve().parents[2] / "docs" / "policies"


def sha(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def main() -> None:
    files = sorted(DOCS_DIR.glob("*.md"))
    if not files:
        raise SystemExit(f"No .md files found in {DOCS_DIR}")

    with connect() as conn:
        init_schema(conn)
        total_new = total_removed = 0

        for path in files:
            chunks = chunk_markdown(path.name, path.read_text(encoding="utf-8"))
            wanted = {sha(c.content): c for c in chunks}

            rows = conn.execute(
                "SELECT content_hash FROM rag_chunks WHERE source = %s", (path.name,)
            ).fetchall()
            existing = {r[0] for r in rows}

            # 1. delete chunks that no longer exist in the file
            stale = existing - wanted.keys()
            if stale:
                conn.execute(
                    "DELETE FROM rag_chunks WHERE source = %s AND content_hash = ANY(%s)",
                    (path.name, list(stale)),
                )

            # 2. embed + insert only the new/changed chunks
            fresh = [(h, c) for h, c in wanted.items() if h not in existing]
            if fresh:
                vectors = embed_texts([c.content for _, c in fresh])
                for (h, c), vec in zip(fresh, vectors):
                    conn.execute(
                        """INSERT INTO rag_chunks (source, section, content, content_hash, embedding)
                           VALUES (%s, %s, %s, %s, %s::vector)""",
                        (c.source, c.section, c.content, h, to_pgvector(vec)),
                    )

            conn.commit()
            total_new += len(fresh)
            total_removed += len(stale)
            print(f"{path.name}: {len(chunks)} chunks ({len(fresh)} new, {len(stale)} removed)")

        row = conn.execute("SELECT count(*) FROM rag_chunks").fetchone()
        count = row[0] if row is not None else 0
        print(f"Done. {total_new} embedded, {total_removed} removed, {count} chunks in table.")


if __name__ == "__main__":
    main()