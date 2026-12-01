"""OpenTelemetry setup.

Off by default. Set OTEL_EXPORTER_OTLP_ENDPOINT (e.g. http://localhost:4318 for the
local Jaeger in docker-compose) and every request produces one trace:
HTTP request -> agent spans -> SQL queries, with tokens and cost as attributes.
"""
import os

from opentelemetry import trace

tracer = trace.get_tracer("atlas")


def setup(app):
    if not os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT"):
        return
    from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
    from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
    from opentelemetry.instrumentation.psycopg import PsycopgInstrumentor
    from opentelemetry.sdk.resources import Resource
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import BatchSpanProcessor

    provider = TracerProvider(resource=Resource.create({"service.name": os.getenv("OTEL_SERVICE_NAME", "atlas-api")}))
    provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(), schedule_delay_millis=1000))
    trace.set_tracer_provider(provider)
    PsycopgInstrumentor().instrument(enable_commenter=False)
    FastAPIInstrumentor.instrument_app(app)
