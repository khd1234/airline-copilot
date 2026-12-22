import re
from dataclasses import dataclass

MAX_CHARS = 900  # a chunk longer than this gets split by paragraph


@dataclass
class Chunk:
    source: str    # file name, used for citations, e.g. "baggage.md"
    section: str   # the "## heading" this text sits under
    content: str   # what we embed and later show to the model


def chunk_markdown(source: str, text: str) -> list[Chunk]:
    """Split a markdown file into one chunk per '## section'.

    Each chunk starts with the document title and section heading. That helps
    the embedding: 'Saver fare cancellation' carries more meaning than a bare
    paragraph that just says 'a fee of 25% applies'.
    """
    title_match = re.search(r"^# (.+)$", text, re.MULTILINE)
    title = title_match.group(1).strip() if title_match else source

    chunks: list[Chunk] = []
    # split just before each '## ' heading
    for part in re.split(r"(?m)^(?=## )", text):
        part = part.strip()
        if not part.startswith("## "):
            continue  # the title / intro before the first section
        heading, _, body = part.partition("\n")
        section = heading.removeprefix("## ").strip()
        body = body.strip()
        if not body:
            continue

        for piece in _split_long(body):
            chunks.append(
                Chunk(
                    source=source,
                    section=section,
                    content=f"{title} / {section}\n{piece}",
                )
            )
    return chunks


def _split_long(body: str) -> list[str]:
    if len(body) <= MAX_CHARS:
        return [body]
    pieces, current = [], ""
    for para in body.split("\n\n"):
        if current and len(current) + len(para) > MAX_CHARS:
            pieces.append(current.strip())
            current = ""
        current += para + "\n\n"
    if current.strip():
        pieces.append(current.strip())
    return pieces