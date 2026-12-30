"""Quick retrieval check.  Run:  python -m app.rag.eval"""
from .. import config
from .search import search

# (question, source file that should be the top hit, section that should be the top hit)
SHOULD_FIND = [
    ("Can I get a refund if I cancel a Saver ticket?", "cancellation-and-refunds.md", "Saver fare cancellation"),
    ("How much does it cost to cancel a Flex fare?", "cancellation-and-refunds.md", "Flex fare cancellation"),
    ("My flight is 3 hours late, what are my options?", "changes-and-delays.md", "Flight delayed by more than 2 hours"),
    ("Can I take a power bank in my suitcase?", "baggage.md", "Restricted items"),
    ("How much checked luggage on a Saver fare?", "baggage.md", "Checked baggage on Saver fares"),
    ("I overslept and missed my flight", "changes-and-delays.md", "Missed flight"),
    ("I booked but haven't paid, can I cancel?", "cancellation-and-refunds.md", "Unpaid bookings"),
    ("Can I change my ticket to a different day?", "changes-and-delays.md", "Changing your travel date"),
]

# Nothing in our documents answers these. Their top score should fall BELOW the threshold.
SHOULD_NOT_FIND = [
    "What is the capital of France?",
    "Can I bring my pet dog in the cabin?",
    "What is the best hotel in Mumbai?",
    "Write me a poem about the sea",
]


def main() -> None:
    threshold = config.RAG_MIN_SCORE
    print(f"threshold = {threshold}\n")

    hit1 = ok_score = 0
    good_scores = []
    for q, src, sec in SHOULD_FIND:
        top = search(q, k=1)[0]
        right = (top.source, top.section) == (src, sec)
        hit1 += right
        ok_score += top.score >= threshold
        good_scores.append(top.score)
        print(f"{'PASS' if right else 'FAIL'}  {top.score:.3f}  {q}")
        if not right:
            print(f"        got {top.source} > {top.section}")

    print()
    bad_scores = []
    refused = 0
    for q in SHOULD_NOT_FIND:
        top = search(q, k=1)[0]
        bad_scores.append(top.score)
        refused += top.score < threshold
        print(f"{'PASS' if top.score < threshold else 'FAIL'}  {top.score:.3f}  {q}")

    n, m = len(SHOULD_FIND), len(SHOULD_NOT_FIND)
    print(f"\ncorrect top hit:        {hit1}/{n}")
    print(f"above threshold:        {ok_score}/{n}")
    print(f"correctly 'not found':  {refused}/{m}")
    print(f"lowest good score {min(good_scores):.3f}  |  highest junk score {max(bad_scores):.3f}")
    print("Pick a threshold between those two numbers.")


if __name__ == "__main__":
    main()