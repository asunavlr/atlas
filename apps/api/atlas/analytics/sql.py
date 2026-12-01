"""Text-to-SQL with guardrails.

Generated SQL is parsed (sqlglot) and rejected unless it is a single read-only
SELECT over allowed tables. It then runs inside a READ ONLY transaction with a
statement timeout, so even a bad query cannot write or hang the database.
"""
import sqlglot
from sqlglot import exp

ALLOWED_TABLES = {"customers", "tickets", "feedback", "releases"}
FORBIDDEN = (exp.Insert, exp.Update, exp.Delete, exp.Drop, exp.Create, exp.Alter, exp.Command, exp.Merge, exp.TruncateTable)
MAX_ROWS = 500


class UnsafeSQL(ValueError):
    pass


def validate(sql: str) -> str:
    try:
        trees = sqlglot.parse(sql, read="postgres")
    except sqlglot.errors.ParseError as e:
        raise UnsafeSQL(f"could not parse: {e}") from e
    if len(trees) != 1 or trees[0] is None:
        raise UnsafeSQL("exactly one statement allowed")
    tree = trees[0]
    if not isinstance(tree, (exp.Select, exp.Union)):
        raise UnsafeSQL("only SELECT is allowed")
    if any(isinstance(n, FORBIDDEN) for n in tree.walk()):
        raise UnsafeSQL("write or DDL statement found")
    ctes = {c.alias_or_name for c in tree.find_all(exp.CTE)}
    tables = {t.name for t in tree.find_all(exp.Table)} - ctes
    if bad := tables - ALLOWED_TABLES:
        raise UnsafeSQL(f"table not allowed: {', '.join(sorted(bad))}")
    if isinstance(tree, exp.Select) and not tree.args.get("limit"):
        tree = tree.limit(MAX_ROWS)
    return tree.sql(dialect="postgres", pretty=True)


def run(conn, sql: str):
    safe = validate(sql)
    with conn.transaction():
        conn.execute("SET TRANSACTION READ ONLY")
        conn.execute("SET LOCAL statement_timeout = '3s'")
        rows = conn.execute(safe).fetchall()
    return safe, rows


# The mock "text-to-SQL" picks from vetted query templates. A real model would
# write the SQL; it still goes through validate() and run() above.
QUARTERS = "SELECT * FROM (VALUES ('Q2 2026', DATE '2026-04-01', DATE '2026-07-01'), ('Q3 2026', DATE '2026-07-01', DATE '2026-10-01')) AS v(quarter, start_d, end_d)"

TEMPLATES = {
    "churn_by_segment": f"""
        WITH q AS ({QUARTERS})
        SELECT q.quarter, c.segment,
          count(*) FILTER (WHERE c.signup_date < q.start_d AND (c.churned_at IS NULL OR c.churned_at >= q.start_d)) AS active_at_start,
          count(*) FILTER (WHERE c.churned_at >= q.start_d AND c.churned_at < q.end_d) AS churned
        FROM customers c CROSS JOIN q GROUP BY q.quarter, c.segment ORDER BY c.segment, q.quarter""",
    "churn_total": f"""
        WITH q AS ({QUARTERS})
        SELECT q.quarter,
          count(*) FILTER (WHERE c.signup_date < q.start_d AND (c.churned_at IS NULL OR c.churned_at >= q.start_d)) AS active_at_start,
          count(*) FILTER (WHERE c.churned_at >= q.start_d AND c.churned_at < q.end_d) AS churned,
          sum(c.mrr) FILTER (WHERE c.churned_at >= q.start_d AND c.churned_at < q.end_d) AS churned_mrr
        FROM customers c CROSS JOIN q GROUP BY q.quarter ORDER BY q.quarter""",
    "churn_reasons": """
        SELECT churn_reason, count(*) AS customers, sum(mrr) AS mrr
        FROM customers WHERE churned_at >= DATE '2026-07-01' AND churned_at < DATE '2026-10-01'
        GROUP BY churn_reason ORDER BY customers DESC""",
    "churn_mobile": """
        SELECT uses_mobile,
          count(*) FILTER (WHERE churned_at >= DATE '2026-07-01' AND churned_at < DATE '2026-10-01') AS churned_q3,
          count(*) FILTER (WHERE signup_date < DATE '2026-07-01' AND (churned_at IS NULL OR churned_at >= DATE '2026-07-01')) AS active_start_q3
        FROM customers GROUP BY uses_mobile""",
    "releases": """
        SELECT version, released_at, title FROM releases ORDER BY released_at""",
    "tickets_by_month": """
        SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, category, count(*) AS tickets
        FROM tickets WHERE created_at >= DATE '2026-04-01'
        GROUP BY 1, 2 ORDER BY 1, 2""",
    "response_time": """
        SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month,
          round(avg(first_response_hours), 1) AS avg_first_response_hours,
          count(*) FILTER (WHERE first_response_hours > 8) AS sla_breaches
        FROM tickets WHERE created_at >= DATE '2026-04-01' GROUP BY 1 ORDER BY 1""",
}
