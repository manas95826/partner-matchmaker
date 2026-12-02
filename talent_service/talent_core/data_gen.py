"""Deterministic synthetic consultant roster.

Generates a realistic-looking bench of independent consultants and partner-firm
specialists. Seeded, so every run (and every demo) yields the same roster.
"""

from __future__ import annotations

import random
from datetime import date, timedelta

SEED = 1729

FIRST = [
    "Aino", "Mateo", "Priya", "Lukas", "Sofia", "Jonas", "Amara", "Henrik", "Yuki", "Elena",
    "Kofi", "Maja", "Ravi", "Clara", "Emil", "Leila", "Tomasz", "Ingrid", "Diego", "Freya",
    "Omar", "Nora", "Viktor", "Hana", "Sebastian", "Zara", "Anders", "Mei", "Julien", "Astrid",
    "Rafael", "Ida", "Tariq", "Linnea", "Marco", "Saanvi", "Felix", "Olga", "Karim", "Signe",
    "Bruno", "Agnieszka", "Niels", "Chiara", "Arjun", "Elif", "Pieter", "Ines", "Mikkel", "Wiktoria",
]
LAST = [
    "Virtanen", "García", "Nair", "Becker", "Rossi", "Lindqvist", "Okafor", "Mortensen", "Tanaka",
    "Popescu", "Mensah", "Kowalska", "Iyer", "Schneider", "Holm", "Haddad", "Nowak", "Berg",
    "Fernández", "Jensen", "Farouk", "Andersson", "Novak", "Sato", "Müller", "Khan", "Nielsen",
    "Chen", "Moreau", "Larsen", "Costa", "Eriksson", "Rahman", "Dahl", "Bianchi", "Mehta",
    "Wagner", "Ivanova", "Saleh", "Kristensen", "Silva", "Wiśniewska", "de Vries", "Ferrari",
    "Patel", "Yılmaz", "Janssen", "Lopes", "Sørensen", "Zielińska",
]

CITIES = [
    # city, country, lat, lon, rate multiplier
    ("Copenhagen", "Denmark", 55.6761, 12.5683, 1.15),
    ("Aarhus", "Denmark", 56.1629, 10.2039, 1.05),
    ("Stockholm", "Sweden", 59.3293, 18.0686, 1.12),
    ("Oslo", "Norway", 59.9139, 10.7522, 1.20),
    ("Helsinki", "Finland", 60.1699, 24.9384, 1.05),
    ("Berlin", "Germany", 52.5200, 13.4050, 1.00),
    ("Munich", "Germany", 48.1351, 11.5820, 1.10),
    ("Amsterdam", "Netherlands", 52.3676, 4.9041, 1.12),
    ("London", "United Kingdom", 51.5072, -0.1276, 1.25),
    ("Warsaw", "Poland", 52.2297, 21.0122, 0.75),
    ("Kraków", "Poland", 50.0647, 19.9450, 0.72),
    ("Lisbon", "Portugal", 38.7223, -9.1393, 0.80),
    ("Madrid", "Spain", 40.4168, -3.7038, 0.85),
    ("Paris", "France", 48.8566, 2.3522, 1.10),
    ("Zurich", "Switzerland", 47.3769, 8.5417, 1.35),
    ("Dublin", "Ireland", 53.3498, -6.2603, 1.10),
    ("Brussels", "Belgium", 50.8503, 4.3517, 1.05),
    ("Tallinn", "Estonia", 59.4370, 24.7536, 0.80),
]

# Practice areas: (domain, titles, core skills, adjacent skills, certifications, bio fragments)
PRACTICES = [
    (
        "Cloud & Platform",
        ["Cloud Architect", "Platform Engineer", "Site Reliability Engineer", "DevOps Lead"],
        ["kubernetes", "terraform", "aws", "azure", "gcp", "helm", "argocd", "linux"],
        ["golang", "python", "prometheus", "grafana", "istio", "ansible", "openshift"],
        ["CKA", "AWS Solutions Architect Professional", "Azure Solutions Architect Expert",
         "HashiCorp Terraform Associate", "Google Professional Cloud Architect"],
        [
            "migrated a {sector} core platform from on-prem VMware to a multi-region Kubernetes estate",
            "built a golden-path internal developer platform that cut lead time from weeks to hours",
            "designed landing zones and policy-as-code guardrails for a regulated {sector} group",
            "ran a FinOps programme that trimmed cloud spend by a third without slowing delivery",
            "led SRE practice adoption, introducing SLOs, error budgets and blameless postmortems",
        ],
    ),
    (
        "Data & AI",
        ["ML Engineer", "Data Scientist", "AI Solutions Architect", "MLOps Engineer", "Search Engineer"],
        ["python", "pytorch", "llm", "rag", "vector search", "qdrant", "mlops", "nlp"],
        ["spark", "databricks", "airflow", "kubernetes", "fastapi", "langchain", "evaluation", "sql"],
        ["AWS Machine Learning Specialty", "Databricks ML Professional", "Google Professional ML Engineer",
         "Azure AI Engineer Associate"],
        [
            "shipped a retrieval-augmented assistant for {sector} analysts over millions of documents",
            "built hybrid semantic search with dense and BM25 retrieval plus payload filtering",
            "productionised fraud-scoring models with feature stores and drift monitoring",
            "designed an LLM evaluation harness that caught regressions before every release",
            "led an agentic workflow pilot where tool-calling agents automated case triage",
        ],
    ),
    (
        "Data Engineering",
        ["Data Engineer", "Analytics Engineer", "Data Platform Architect"],
        ["sql", "spark", "dbt", "airflow", "snowflake", "kafka", "python", "databricks"],
        ["scala", "flink", "bigquery", "terraform", "data modelling", "iceberg", "dagster"],
        ["Snowflake SnowPro Core", "Databricks Data Engineer Professional", "dbt Analytics Engineering",
         "Confluent Certified Developer for Apache Kafka"],
        [
            "rebuilt a {sector} data warehouse as a lakehouse on Iceberg with dbt-managed models",
            "designed real-time streaming pipelines on Kafka handling billions of events per day",
            "introduced data contracts and lineage so analysts could trust board-level metrics",
            "migrated legacy ETL from SSIS to Airflow and dbt with zero reporting downtime",
        ],
    ),
    (
        "Security",
        ["Security Architect", "Penetration Tester", "SOC Lead", "Cloud Security Engineer", "IAM Specialist"],
        ["security architecture", "threat modelling", "iam", "siem", "zero trust", "penetration testing",
         "incident response", "iso 27001"],
        ["azure", "aws", "kubernetes", "splunk", "sentinel", "python", "nis2", "dora"],
        ["CISSP", "OSCP", "CISM", "CCSP", "ISO 27001 Lead Auditor", "GIAC GCIH"],
        [
            "led red-team engagements against {sector} critical infrastructure",
            "designed a zero-trust access model for 40,000 employees across hybrid cloud",
            "ran NIS2 and DORA readiness programmes for a {sector} group",
            "stood up a 24/7 SOC with Sentinel, automated playbooks and threat hunting",
            "hardened Kubernetes clusters with admission policies and runtime detection",
        ],
    ),
    (
        "Software Engineering",
        ["Backend Engineer", "Full-Stack Engineer", "Tech Lead", "Software Architect", "Mobile Engineer"],
        ["java", "spring boot", "typescript", "react", "dotnet", "c#", "microservices", "postgresql"],
        ["kotlin", "golang", "graphql", "kafka", "node.js", "rust", "swift", "event sourcing"],
        ["Oracle Certified Professional Java", "Microsoft Certified: Azure Developer Associate",
         "AWS Developer Associate"],
        [
            "decomposed a {sector} monolith into domain-aligned Spring Boot services",
            "led a .NET modernisation from Framework 4.8 to .NET 9 on containers",
            "built a React and TypeScript trading front end with sub-100ms updates",
            "designed event-sourced order management handling peak retail traffic",
            "coached three squads on trunk-based development and continuous delivery",
        ],
    ),
    (
        "SAP & ERP",
        ["SAP S/4HANA Architect", "SAP FICO Consultant", "SAP Basis Engineer", "ERP Programme Lead"],
        ["sap s/4hana", "sap fico", "abap", "sap btp", "sap basis", "erp", "sap mm", "fiori"],
        ["sap ariba", "sap successfactors", "integration", "azure", "change management", "data migration"],
        ["SAP Certified Application Associate S/4HANA", "SAP Certified Technology Associate",
         "PMP"],
        [
            "led a brownfield S/4HANA conversion for a {sector} manufacturer across 14 countries",
            "designed finance close automation that shortened month-end by four days",
            "migrated SAP workloads to Azure with near-zero downtime cutover",
            "built BTP extensions and Fiori apps for shop-floor operations",
        ],
    ),
    (
        "Strategy & Delivery",
        ["Programme Manager", "Agile Coach", "Product Manager", "Transformation Lead", "Business Analyst"],
        ["programme management", "agile", "safe", "stakeholder management", "product strategy",
         "change management", "business analysis", "okrs"],
        ["scrum", "kanban", "jira", "budgeting", "vendor management", "lean", "prince2"],
        ["PMP", "SAFe Program Consultant", "PRINCE2 Practitioner", "Certified Scrum Professional",
         "PMI-ACP"],
        [
            "steered a €40M digital transformation for a {sector} organisation to on-time delivery",
            "introduced SAFe across 12 teams and cut release cycles from quarterly to fortnightly",
            "rescued a stalled {sector} programme by resetting scope, governance and vendor contracts",
            "set up product operating model with OKRs and outcome-based funding",
        ],
    ),
]

SECTORS = ["banking", "insurance", "public-sector", "defence", "energy", "pharma", "retail", "telecom",
           "logistics", "healthcare", "maritime", "automotive"]

LANG_BY_COUNTRY = {
    "Denmark": "Danish", "Sweden": "Swedish", "Norway": "Norwegian", "Finland": "Finnish",
    "Germany": "German", "Netherlands": "Dutch", "United Kingdom": "English", "Poland": "Polish",
    "Portugal": "Portuguese", "Spain": "Spanish", "France": "French", "Switzerland": "German",
    "Ireland": "English", "Belgium": "French", "Estonia": "Estonian",
}

SENIORITY = [  # name, years range, base daily rate EUR
    ("junior", (1, 3), 520),
    ("mid", (3, 7), 760),
    ("senior", (7, 13), 1000),
    ("principal", (13, 25), 1350),
]

CLEARANCES = ["none", "baseline", "secret", "top_secret"]

TODAY = date(2026, 12, 1)


def _pick_clearance(rng: random.Random, domain: str) -> int:
    weights = [55, 25, 14, 6]
    if domain == "Security":
        weights = [20, 30, 32, 18]
    return rng.choices(range(4), weights=weights)[0]


def generate(n: int = 640) -> list[dict]:
    rng = random.Random(SEED)
    roster: list[dict] = []
    used_names: set[str] = set()

    for i in range(n):
        while True:
            name = f"{rng.choice(FIRST)} {rng.choice(LAST)}"
            if name not in used_names:
                used_names.add(name)
                break

        domain, titles, core, adjacent, certs, frags = rng.choice(PRACTICES)
        sen_name, (ymin, ymax), base_rate = rng.choices(SENIORITY, weights=[15, 35, 35, 15])[0]
        years = rng.randint(ymin, ymax)
        city, country, lat, lon, mult = rng.choice(CITIES)

        skills = rng.sample(core, k=rng.randint(4, 6)) + rng.sample(adjacent, k=rng.randint(1, 3))
        # dedupe preserving order
        skills = list(dict.fromkeys(skills))
        clearance = _pick_clearance(rng, domain)

        rate = base_rate * mult * rng.uniform(0.88, 1.15) + clearance * 45
        rate = int(round(rate / 10) * 10)

        sectors = rng.sample(SECTORS, k=2)
        if clearance >= 2 and "defence" not in sectors:
            sectors[0] = "defence"

        langs = ["English"]
        native = LANG_BY_COUNTRY.get(country)
        if native and native != "English":
            langs.insert(0, native)
        if rng.random() < 0.35:
            extra = rng.choice(["German", "French", "Spanish", "Danish", "Swedish", "Polish", "Dutch"])
            if extra not in langs:
                langs.append(extra)

        n_certs = 0 if sen_name == "junior" and rng.random() < 0.6 else rng.randint(1, min(3, len(certs)))
        my_certs = rng.sample(certs, k=n_certs)

        days_out = rng.choices([0, rng.randint(1, 30), rng.randint(31, 90), rng.randint(91, 200)],
                               weights=[30, 30, 25, 15])[0]
        available_from = TODAY + timedelta(days=days_out)

        highlights = [f.format(sector=rng.choice(sectors)) for f in rng.sample(frags, k=min(3, len(frags)))]
        title = rng.choice(titles)
        if sen_name in ("senior", "principal") and not title.startswith(("Lead", "Principal")):
            title = f"{'Principal' if sen_name == 'principal' else 'Senior'} {title}"

        clearance_txt = {
            0: "",
            1: " Holds baseline security vetting.",
            2: " Holds active SECRET-level clearance and has worked on classified programmes.",
            3: " Holds active TOP SECRET clearance with experience on sensitive national-security programmes.",
        }[clearance]

        bio = (
            f"{title} based in {city} with {years} years of experience across "
            f"{sectors[0]} and {sectors[1]}. Recently {highlights[0]}. Previously {highlights[1]}"
            + (f", and {highlights[2]}" if len(highlights) > 2 else "")
            + f". Core strengths: {', '.join(skills[:5])}."
            + clearance_txt
        )

        roster.append({
            "id": i + 1,
            "name": name,
            "title": title,
            "seniority": sen_name,
            "domain": domain,
            "skills": skills,
            "sectors": sectors,
            "bio": bio,
            "city": city,
            "country": country,
            "location": {"lat": round(lat + rng.uniform(-0.06, 0.06), 5),
                         "lon": round(lon + rng.uniform(-0.09, 0.09), 5)},
            "remote_ok": rng.random() < 0.7,
            "day_rate_eur": rate,
            "clearance": CLEARANCES[clearance],
            "clearance_level": clearance,
            "languages": langs,
            "certifications": my_certs,
            "available_from": available_from.isoformat() + "T00:00:00Z",
            "years_experience": years,
            "rating": round(min(5.0, max(3.2, rng.gauss(4.45, 0.35))), 2),
            "projects_completed": rng.randint(2, 6) + years * rng.randint(1, 3),
        })
    return roster


if __name__ == "__main__":
    import json
    import sys

    json.dump(generate(), sys.stdout, ensure_ascii=False, indent=1)
