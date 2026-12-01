"""LLM provider abstraction.

Every agent talks to `get_llm()`, never to a vendor SDK. The default MockLLM is
deterministic and free, so the whole platform runs and is testable offline.
Real providers are opt-in with ATLAS_LLM=anthropic|openai plus an API key.
"""
import json
import os
import re
from dataclasses import dataclass

import httpx

from atlas.config import LLM_PROVIDER


@dataclass
class Completion:
    text: str
    model: str
    input_tokens: int
    output_tokens: int
    cost_usd: float = 0.0


def _tokens(s: str) -> int:
    return max(1, len(s) // 4)


SYNONYMS = {
    "churn": ["cancel", "cancellation", "leave", "downgrade"],
    "cancel": ["churn", "cancellation"],
    "price": ["pricing", "invoice", "billing", "cost"],
    "pricing": ["price", "invoice", "billing"],
    "sync": ["offline", "mobile", "conflict"],
    "mobile": ["ios", "android", "app", "sync"],
    "slow": ["latency", "delay", "waiting"],
    "support": ["response", "ticket", "sla"],
    "complaints": ["tickets", "feedback"],
}


class MockLLM:
    """Rule-based stand-in that follows the same contract as a real model."""

    name = "mock"

    def complete(self, task: str, prompt: str) -> Completion:
        handler = getattr(self, f"_{task}")
        out = handler(prompt)
        return Completion(out, "mock-1", _tokens(prompt), _tokens(out))

    def _route(self, prompt: str) -> str:
        q = prompt.lower()
        agents = ["researcher", "investigator", "reporter"]
        if re.search(r"churn|retention|retain|cancel|lost|losing|affect|impact|why|cause|rate|revenue|mrr|how many|count|segment|trend|increase|drop|customers", q):
            agents.insert(0, "analyst")
        return json.dumps(agents)

    def _rewrite(self, prompt: str) -> str:
        words = re.findall(r"[a-z0-9]+", prompt.lower())
        extra = [s for w in words for s in SYNONYMS.get(w, [])]
        return " ".join(dict.fromkeys(words + extra))

    def _write(self, prompt: str) -> str:
        # The reporter passes a JSON draft; a real model would turn it into prose.
        draft = json.loads(prompt)
        return draft["summary"]


class AnthropicLLM:
    name = "anthropic"

    def __init__(self):
        self.key = os.environ["ANTHROPIC_API_KEY"]
        self.model = os.getenv("ATLAS_MODEL", "claude-haiku-5-5")

    def complete(self, task: str, prompt: str) -> Completion:
        r = httpx.post(
            "https://api.anthropic.com/v1/messages",
            headers={"x-api-key": self.key, "anthropic-version": "2023-06-01"},
            json={"model": self.model, "max_tokens": 1024,
                  "system": f"You are the ATLAS {task} step. Reply with the result only.",
                  "messages": [{"role": "user", "content": prompt}]},
            timeout=60,
        )
        r.raise_for_status()
        data = r.json()
        return Completion(data["content"][0]["text"], self.model,
                          data["usage"]["input_tokens"], data["usage"]["output_tokens"])


def get_llm():
    if LLM_PROVIDER == "anthropic":
        return AnthropicLLM()
    return MockLLM()
