"""ATLAS investigation workflow (LangGraph).

supervisor -> [analyst] -> researcher -> investigator -> verifier -> reporter

Each node reads and writes the shared state. Every step is traced, and any
action the reporter proposes is stored as "pending" until a human approves it.
"""
import json
import re
from datetime import date
from decimal import Decimal
from typing import Any, TypedDict

from langgraph.graph import END, StateGraph

from atlas.analytics import sql
from atlas.providers.llm import get_llm
from atlas.retrieval.search import hybrid_search
from atlas.tracing import Trace

GENERIC_REASONS = {"budget cuts", "no longer needed", "missing features", "switched to a competitor"}


class State(TypedDict, total=False):
    question: str
    plan: list[str]
    facts: dict[str, Any]      # sql name -> {"sql": ..., "rows": [...]}
    evidence: dict[str, list]  # topic -> retrieved chunks
    causes: list[dict]
    report: dict
    trace: Trace
    conn: Any


def _num(v):
    return float(v) if isinstance(v, Decimal) else v


def _rows(rows):
    return [{k: (_num(v) if not isinstance(v, date) else v.isoformat()) for k, v in r.items()} for r in rows]


_STOP = {"a", "an", "the", "to", "of", "and", "or", "in", "on", "for", "with", "no", "longer"}


def _stems(text):
    """Crude stemming (first 4 letters) so 'price' matches 'pricing'."""
    return {w[:4] for w in re.findall(r"[a-z]+", text.lower()) if w not in _STOP and len(w) > 2}


def supervisor(s: State):
    with s["trace"].span("supervisor", "route the question to agents") as step:
        out = get_llm().complete("route", s["question"])
        step.update(input_tokens=out.input_tokens, output_tokens=out.output_tokens)
        plan = json.loads(out.text)
        step["detail"] = "plan: " + " -> ".join(plan)
    return {"plan": plan}


def analyst(s: State):
    facts = {}
    for name in ("churn_total", "churn_by_segment", "churn_reasons", "churn_mobile", "response_time", "tickets_by_month", "releases"):
        with s["trace"].span("analyst", f"SQL: {name}") as step:
            safe, rows = sql.run(s["conn"], sql.TEMPLATES[name])
            facts[name] = {"sql": safe, "rows": _rows(rows)}
            step["rows"] = len(rows)
    return {"facts": facts}


def researcher(s: State):
    reasons = [r["churn_reason"] for r in s.get("facts", {}).get("churn_reasons", {}).get("rows", [])]
    topics = reasons or [s["question"]]
    evidence = {}
    for topic in topics:
        with s["trace"].span("researcher", f"hybrid search: {topic}") as step:
            # internal knowledge and customer voice are searched separately so tickets can't crowd out docs
            internal = hybrid_search(s["conn"], topic, k=4, kinds=["doc", "release"])
            voice = hybrid_search(s["conn"], topic, k=6, kinds=["ticket", "feedback"], since=date(2026, 6, 1))
            hits = internal + voice
            evidence[topic] = [{**h, "source_date": h["source_date"].isoformat()} for h in hits]
            step["hits"] = len(hits)
    return {"evidence": evidence}


def investigator(s: State):
    with s["trace"].span("investigator", "correlate churn reasons with evidence") as step:
        reasons = s.get("facts", {}).get("churn_reasons", {}).get("rows", [])
        causes = []
        for r in reasons:
            topic = r["churn_reason"]
            words = _stems(topic)
            hits = [h for h in s["evidence"].get(topic, []) if words & _stems(h["text"])]
            causes.append({
                "cause": topic,
                "customers_lost": r["customers"],
                "mrr_lost": r["mrr"],
                "citations": [{"doc_id": h["doc_id"], "title": h["title"], "kind": h["kind"], "date": h["source_date"],
                               "quote": h["text"][:220]} for h in hits],
            })
        step["detail"] = f"{len(causes)} candidate causes"
    return {"causes": causes}


def verifier(s: State):
    """A cause is supported only if numbers back it AND at least 2 documents mention it, one of them internal."""
    with s["trace"].span("verifier", "check every cause has evidence") as step:
        out = []
        for c in s["causes"]:
            kinds = {x["kind"] for x in c["citations"]}
            supported = c["customers_lost"] > 0 and len(c["citations"]) >= 2 and bool(kinds & {"doc", "release"})
            if c["cause"] in GENERIC_REASONS and not supported:
                note = "generic reason with no internal evidence"
            elif not supported:
                note = "not enough evidence"
            else:
                note = f"{len(c['citations'])} sources, incl. {', '.join(sorted(kinds & {'doc', 'release'}))}"
            out.append({**c, "supported": supported, "note": note})
        step["detail"] = f"{sum(c['supported'] for c in out)} of {len(out)} causes supported"
    return {"causes": out}


ACTIONS = {
    "mobile sync problems": "Ship field-level merge for mobile sync and contact the accounts that reported lost offline edits.",
    "price increase": "Offer affected Starter accounts a grandfathered price for 6 months and review the Starter packaging.",
    "slow support": "Restore a priority queue for high-severity tickets until first response is back under the 8 hour SLA.",
}


def reporter(s: State):
    with s["trace"].span("reporter", "write the report") as step:
        facts = s.get("facts", {})
        total = {r["quarter"]: r for r in facts.get("churn_total", {}).get("rows", [])}
        q2, q3 = total.get("Q2 2026"), total.get("Q3 2026")
        headline = ""
        if q2 and q3:
            r2 = q2["churned"] / q2["active_at_start"]
            r3 = q3["churned"] / q3["active_at_start"]
            headline = (f"Churn rose from {r2:.1%} in Q2 to {r3:.1%} in Q3 2026 "
                        f"({q2['churned']} to {q3['churned']} customers, €{q3['churned_mrr']:,.0f} MRR lost in Q3).")
        top = [c for c in s["causes"] if c["supported"]][:3]
        summary = headline + " Main causes: " + "; ".join(
            f"{c['cause']} ({c['customers_lost']} customers, €{c['mrr_lost']:,.0f} MRR)" for c in top) + "."
        out = get_llm().complete("write", json.dumps({"summary": summary, "causes": top}))
        step.update(input_tokens=out.input_tokens, output_tokens=out.output_tokens)
        actions = [{"cause": c["cause"], "action": ACTIONS.get(c["cause"], f"Investigate {c['cause']} with the owning team.")} for c in top]
        report = {
            "summary": out.text,
            "causes": s["causes"],
            "actions": actions,
            "headline": {
                "q2_rate": round(q2["churned"] / q2["active_at_start"], 4) if q2 else None,
                "q3_rate": round(q3["churned"] / q3["active_at_start"], 4) if q3 else None,
                "q2_churned": q2["churned"] if q2 else None,
                "q3_churned": q3["churned"] if q3 else None,
                "q3_mrr_lost": q3["churned_mrr"] if q3 else None,
            },
            "charts": {k: facts[k]["rows"] for k in ("churn_total", "churn_by_segment", "churn_reasons", "tickets_by_month", "response_time", "releases") if k in facts},
            "sql": {k: v["sql"] for k, v in facts.items()},
        }
    return {"report": report}


def _after_supervisor(s: State):
    return "analyst" if "analyst" in s["plan"] else "researcher"


def build_graph():
    g = StateGraph(State)
    for name, fn in [("supervisor", supervisor), ("analyst", analyst), ("researcher", researcher),
                     ("investigator", investigator), ("verifier", verifier), ("reporter", reporter)]:
        g.add_node(name, fn)
    g.set_entry_point("supervisor")
    g.add_conditional_edges("supervisor", _after_supervisor, {"analyst": "analyst", "researcher": "researcher"})
    g.add_edge("analyst", "researcher")
    g.add_edge("researcher", "investigator")
    g.add_edge("investigator", "verifier")
    g.add_edge("verifier", "reporter")
    g.add_edge("reporter", END)
    return g.compile()


GRAPH = build_graph()


def investigate(conn, question: str):
    trace = Trace(question)
    final = GRAPH.invoke({"question": question, "trace": trace, "conn": conn})
    report = final["report"]
    conn.execute("INSERT INTO traces (id, question, steps, report) VALUES (%s,%s,%s::jsonb,%s::jsonb)",
                  (trace.id, question, json.dumps(trace.steps), json.dumps(report)))
    for a in report["actions"]:
        conn.execute("INSERT INTO actions (trace_id, kind, payload) VALUES (%s,'create_task',%s::jsonb)", (trace.id, json.dumps(a)))
    actions = conn.execute("SELECT id, payload, status FROM actions WHERE trace_id=%s ORDER BY id", (trace.id,)).fetchall()
    return {"trace_id": trace.id, "report": report, "steps": trace.steps, "totals": trace.totals(), "actions": actions}
