"""Generates "Fieldstack", a fictional B2B SaaS company, with three planted causes of churn in Q3 2026.

1. Release 4.2 (Jul 8) shipped a new mobile sync engine that lost offline edits.
2. The Starter plan price went up 25% on Aug 1.
3. A support reorg in late June slowed first responses.

The agents are not told any of this. They have to find it in the data.
Seeded, so every run produces the same company.
"""
import random
from datetime import date, timedelta

R = random.Random(42)

FIRST = "Acme Birch Cobalt Delta Ember Falcon Granite Harbor Iris Juniper Kestrel Lumen Maple Nimbus Orion Pine Quartz Raven Sierra Tidal Umber Vertex Willow Zephyr".split()
LAST = "Labs Logistics Foods Studio Health Partners Systems Retail Works Group Supply Energy Media Freight Dental Legal".split()
REGIONS = ["Ireland", "UK", "Germany", "Brazil", "US", "Spain"]

RELEASE_42 = date(2026, 7, 8)
PRICE_CHANGE = date(2026, 8, 1)
REORG = date(2026, 6, 23)
SIM_END = date(2026, 9, 30)


def month_starts(a: date, b: date):
    d = date(a.year, a.month, 1)
    while d <= b:
        yield d
        d = date(d.year + (d.month == 12), d.month % 12 + 1, 1)


def rand_day(m: date) -> date:
    nxt = date(m.year + (m.month == 12), m.month % 12 + 1, 1)
    return m + timedelta(days=R.randrange((nxt - m).days))


def customers(n=1500):
    out = []
    for i in range(1, n + 1):
        seg = R.choices(["SMB", "Mid-Market", "Enterprise"], [0.6, 0.3, 0.1])[0]
        plan = {"SMB": R.choices(["Starter", "Growth"], [0.7, 0.3])[0],
                "Mid-Market": R.choices(["Growth", "Scale"], [0.7, 0.3])[0],
                "Enterprise": "Scale"}[seg]
        mrr = {"Starter": 49, "Growth": 199, "Scale": 899}[plan] * R.choice([1, 1, 1, 2, 3])
        signup = date(2024, 1, 1) + timedelta(days=R.randrange((date(2026, 8, 31) - date(2024, 1, 1)).days))
        out.append(dict(id=i, name=f"{R.choice(FIRST)} {R.choice(LAST)} {i}", segment=seg, plan=plan,
                        region=R.choice(REGIONS), uses_mobile=R.random() < (0.55 if seg == "SMB" else 0.35),
                        mrr=mrr, signup_date=signup, churned_at=None, churn_reason=None))
    return out


BASE_REASONS = ["budget cuts", "switched to a competitor", "no longer needed", "missing features"]


def simulate_churn(cs):
    base = {"SMB": 0.012, "Mid-Market": 0.007, "Enterprise": 0.003}
    for c in cs:
        for m in month_starts(c["signup_date"] + timedelta(days=60), SIM_END):
            q3 = m >= date(2026, 7, 1)
            causes = {"base": base[c["segment"]]}
            if q3 and c["uses_mobile"]:
                causes["mobile sync problems"] = 0.010
            if m >= PRICE_CHANGE and c["plan"] == "Starter":
                causes["price increase"] = 0.012
            if q3:
                causes["slow support"] = 0.003
            if R.random() < sum(causes.values()):
                reason = R.choices(list(causes), list(causes.values()))[0]
                c["churned_at"] = rand_day(m)
                c["churn_reason"] = R.choice(BASE_REASONS) if reason == "base" else reason
                break


TEMPLATES = {
    "how-to": [("How do I export reports to CSV?", "We need to export the monthly report to CSV for our accountant. Where is that option?"),
               ("Adding a new user", "How do I invite a colleague and give them read-only access?"),
               ("Setting up the Slack integration", "Trying to connect Slack notifications but the channel list is empty."),
               ("Custom fields on projects", "Can we add a custom field for cost center on each project?")],
    "bug": [("Dashboard chart shows wrong totals", "The weekly chart total does not match the table below it."),
            ("Password reset email not arriving", "Two of our users never receive the reset email."),
            ("Date filter ignores timezone", "Filtering by yesterday shows records from today for our team in Brazil.")],
    "billing": [("Need a copy of last invoice", "Please send the invoice for last month with our VAT number on it."),
                ("Change card on file", "Our company card changed, how do we update it?")],
    "feature-request": [("Dark mode please", "Our team works late and would love a dark theme."),
                        ("API rate limits too low", "We hit the API limit when syncing with our ERP every hour.")],
    "performance": [("Search is slow", "Searching across projects takes 5+ seconds for us.")],
    "mobile-sync": [("Offline edits lost after update", "Since the 4.2 update, changes our field team makes offline disappear when the phone reconnects."),
                    ("Mobile app not syncing", "The iOS app shows 'sync pending' forever since the last release. Our technicians cannot close jobs."),
                    ("Sync conflict deleted our notes", "After reconnecting, the app said there was a conflict and our notes from the site visit were gone."),
                    ("Android app duplicates records after sync", "Every time we go back online the app creates duplicate entries. Started after the July update.")],
    "price-increase": [("Why did our invoice go up?", "Our Starter invoice went from 49 to 61 this month. We did not change anything."),
                       ("Starter plan price increase", "We got the email about the new Starter price. 25% more is hard to justify for a small team like ours."),
                       ("Considering cancelling over price", "With the new pricing we are evaluating cheaper tools. Is there any discount for small teams?")],
}
SLOW = [" Also, this is the second time I am asking, no reply on the first ticket.",
        " We waited two days for an answer last time.",
        " Please respond faster, this is blocking our team."]


def tickets(cs):
    out, tid = [], 1
    for c in cs:
        end = min(c["churned_at"] or SIM_END, SIM_END)
        for m in month_starts(c["signup_date"], end):
            kinds = []
            if R.random() < 0.05:
                kinds.append(R.choices(["how-to", "bug", "billing", "feature-request", "performance"], [35, 25, 20, 15, 5])[0])
            if c["uses_mobile"] and m >= date(2026, 7, 1) and R.random() < 0.18:
                kinds.append("mobile-sync")
            if c["plan"] == "Starter" and m >= PRICE_CHANGE and R.random() < 0.10:
                kinds.append("price-increase")
            for k in kinds:
                day = rand_day(m)
                if k == "mobile-sync" and day < RELEASE_42:
                    day = RELEASE_42 + timedelta(days=R.randrange(1, 20))
                if k == "price-increase" and day < PRICE_CHANGE:
                    day = PRICE_CHANGE + timedelta(days=R.randrange(1, 25))
                if day > end:
                    continue
                subject, body = R.choice(TEMPLATES[k])
                after_reorg = day >= REORG
                hours = max(0.5, R.gauss(11, 4) if after_reorg else R.gauss(4.5, 1.5))
                if after_reorg and R.random() < 0.3:
                    body += R.choice(SLOW)
                category = "billing" if k == "price-increase" else ("bug" if k == "mobile-sync" else k)
                out.append(dict(id=tid, customer_id=c["id"], created_at=day, category=category,
                                subject=subject, body=body, priority="high" if k == "mobile-sync" else R.choice(["low", "normal", "normal"]),
                                first_response_hours=round(hours, 1)))
                tid += 1
    return out


FEEDBACK = {
    "good": ["Great tool, our team uses it every day.", "Reports save us hours each month.", "Support was quick and helpful."],
    "mobile": ["The mobile app has been unreliable since July, we lost work twice.", "Offline mode used to be the reason we chose you. Now sync breaks."],
    "price": ["Too expensive after the price change for a team of three.", "The new Starter price is not worth it for us."],
    "support": ["Support takes days to answer now.", "Response times got much worse this summer."],
}


def feedback(cs):
    out, fid = [], 1
    for c in cs:
        if R.random() > 0.2:
            continue
        d = date(2026, 4, 1) + timedelta(days=R.randrange(180))
        if c["churned_at"] and d > c["churned_at"]:
            continue
        pool = ["good"]
        if d >= date(2026, 7, 10) and c["uses_mobile"]:
            pool += ["mobile"] * 2
        if d >= PRICE_CHANGE and c["plan"] == "Starter":
            pool += ["price"] * 2
        if d >= REORG:
            pool.append("support")
        kind = R.choice(pool)
        out.append(dict(id=fid, customer_id=c["id"], created_at=d,
                        score=R.randint(8, 10) if kind == "good" else R.randint(2, 6), comment=R.choice(FEEDBACK[kind])))
        fid += 1
    return out


RELEASES = [
    ("4.0", date(2026, 2, 10), "Projects 2.0", "Rebuilt project pages with custom fields and faster loading."),
    ("4.1", date(2026, 4, 22), "Reporting improvements", "Scheduled reports, CSV export for all tables and new chart types."),
    ("4.2", date(2026, 7, 8), "New mobile sync engine",
     "Replaces the old mobile sync with a new engine built for offline-first field teams. Conflicts are now resolved automatically on the server. Known issue: in rare cases edits made offline may be overwritten when the device reconnects."),
    ("4.2.1", date(2026, 7, 29), "Mobile sync hotfix",
     "Partial fix for offline edits being overwritten on iOS. Android duplicate records after sync is still under investigation."),
    ("4.3", date(2026, 9, 2), "Slack and Teams integrations", "Notifications to Slack and Microsoft Teams channels, plus an improved API rate limit for Scale plans."),
]

DOCS = [
    ("doc-pricing-2026", "Pricing update effective August 1, 2026", date(2026, 7, 1),
     "Starting August 1, 2026 the Starter plan moves from 49 to 61 EUR per month, a 25% increase. Growth and Scale prices do not change.\n\nThe change funds the new mobile sync infrastructure. Existing Starter customers get no grandfathering period. Sales may offer a one-time 10% discount to accounts that threaten to cancel."),
    ("doc-support-reorg", "Support team reorganization", date(2026, 6, 20),
     "From June 23 the support team moves from regional queues to a single global queue. Two agents move to the onboarding team.\n\nWe expect first response times to rise for a few weeks while the team adjusts. Target first response remains 8 hours for normal priority tickets."),
    ("doc-sla", "Customer support SLA policy", date(2025, 11, 1),
     "Normal priority tickets get a first response within 8 business hours. High priority within 2 hours. Scale plan customers have a named account manager.\n\nBreaches of the SLA are reviewed weekly by the support lead."),
    ("doc-sync-design", "Mobile sync engine design (v2)", date(2026, 5, 2),
     "The v2 sync engine moves conflict resolution from the device to the server using last-write-wins per record.\n\nRisk: last-write-wins can discard offline edits when a newer server version exists. Mitigation planned for a later release: field-level merge."),
    ("doc-postmortem-sync", "Postmortem: offline edits lost after 4.2", date(2026, 8, 12),
     "Between July 8 and August 10 a share of mobile users lost offline edits after reconnecting. Root cause: last-write-wins resolution treated server timestamps as newer even when the device edit happened later, because of clock skew.\n\nImpact was highest for field service customers who rely on offline mode. 4.2.1 fixed iOS; Android duplicates remain open. Action items: field-level merge, clock skew correction, and outreach to affected accounts."),
    ("doc-churn-playbook", "Churn prevention playbook", date(2025, 9, 15),
     "Signals of churn risk: drop in weekly active users, two or more unresolved high priority tickets, negative feedback scores and invoice disputes.\n\nWhen a risk is detected, the account owner calls the customer within 48 hours and offers a success review."),
    ("doc-q2-review", "Q2 2026 business review", date(2026, 7, 5),
     "Q2 ended with healthy retention. Most churn came from small accounts citing budget cuts. Mobile usage grew, and field service is now our fastest growing vertical.\n\nPriorities for Q3: ship the new mobile sync engine, adjust Starter pricing, and consolidate support queues."),
    ("doc-onboarding", "Onboarding guide", date(2025, 3, 1),
     "New customers get a 30 day onboarding program: a kickoff call, data import help and a training session for admins.\n\nMost questions in the first month are about inviting users, permissions and CSV export."),
    ("doc-security", "Security and data handling policy", date(2025, 5, 10),
     "Customer data is encrypted at rest and in transit. Access to production is limited to on-call engineers and logged.\n\nCustomers can request a full export or deletion of their data at any time."),
    ("doc-api", "Public API guide", date(2025, 8, 1),
     "The REST API uses API keys per workspace. Rate limits: Starter 60 requests per minute, Growth 300, Scale 1000.\n\nWebhooks are available for project, task and invoice events."),
]


def build():
    cs = customers()
    simulate_churn(cs)
    return dict(customers=cs, tickets=tickets(cs), feedback=feedback(cs), releases=RELEASES, docs=DOCS)
