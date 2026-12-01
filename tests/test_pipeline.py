"""Needs the database: docker compose up -d db && python -m atlas.setup"""
from atlas.agents.graph import investigate
from atlas.db import session
from atlas.retrieval.search import hybrid_search

Q = "Why did customer churn increase in Q3? Compare complaints with product releases and recommend three actions."


def test_finds_the_three_planted_causes():
    with session() as c:
        out = investigate(c, Q)
    supported = {x["cause"] for x in out["report"]["causes"] if x["supported"]}
    assert {"mobile sync problems", "price increase", "slow support"} <= supported
    assert out["totals"]["cost_usd"] == 0.0


def test_every_supported_cause_cites_an_internal_source():
    with session() as c:
        out = investigate(c, Q)
    for cause in out["report"]["causes"]:
        if cause["supported"]:
            assert any(x["kind"] in ("doc", "release") for x in cause["citations"])


def test_hybrid_search_finds_postmortem():
    with session() as c:
        hits = hybrid_search(c, "root cause of lost offline edits", k=5, kinds=["doc"])
    assert hits[0]["doc_id"] == "doc-postmortem-sync"


def test_suggested_questions_reach_the_analyst():
    """Every suggestion in the UI must produce numbers, or the report has nothing to chart."""
    for q in ("Which customer segments churned the most last quarter, and why?", "Did the support reorganization affect retention?"):
        with session() as c:
            out = investigate(c, q)
        assert out["report"]["headline"]["q3_rate"] is not None, q
