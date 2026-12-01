import pytest

from atlas.analytics.sql import TEMPLATES, UnsafeSQL, validate


@pytest.mark.parametrize("bad", [
    "DELETE FROM customers",
    "DROP TABLE tickets",
    "UPDATE customers SET mrr = 0",
    "SELECT 1; DROP TABLE customers",
    "SELECT * FROM pg_shadow",
    "SELECT * FROM traces",
    "WITH x AS (DELETE FROM tickets RETURNING *) SELECT * FROM x",
    "INSERT INTO actions (kind) VALUES ('x')",
])
def test_rejects_unsafe(bad):
    with pytest.raises(UnsafeSQL):
        validate(bad)


def test_adds_limit():
    assert "LIMIT 500" in validate("SELECT * FROM customers")


@pytest.mark.parametrize("name", list(TEMPLATES))
def test_templates_are_valid(name):
    validate(TEMPLATES[name])
