"""Measures /investigate latency against a running API: python scripts/bench.py [n]"""
import json
import statistics
import sys
import time
import urllib.request

N = int(sys.argv[1]) if len(sys.argv) > 1 else 30
URL = "http://localhost:8000/investigate"
BODY = json.dumps({"question": "Why did customer churn increase in Q3?"}).encode()

ms = []
for i in range(N + 3):
    t = time.perf_counter()
    urllib.request.urlopen(urllib.request.Request(URL, BODY, {"content-type": "application/json"})).read()
    if i >= 3:  # warm-up
        ms.append((time.perf_counter() - t) * 1000)
ms.sort()
print(json.dumps({"n": N, "p50_ms": round(statistics.median(ms), 1), "p95_ms": round(ms[int(N * 0.95) - 1], 1)}))
