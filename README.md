[![CI](https://github.com/pauluanto/autonomous-smb-grok-os/actions/workflows/ci.yml/badge.svg)](https://github.com/pauluanto/autonomous-smb-grok-os/actions/workflows/ci.yml)

# Autonomous SMB Grok OS

**A reusable blueprint for running a small or mid-sized business with a team of specialized AI agents.**

This blueprint condenses the operating model behind a live organization of **11 professional Grok Bot agents** and an engineering studio in **T3 Code**. As of 30 December 2026, that organization ran **21 active routines**: email triage, executive briefings, operational follow-ups, and monitoring.

It is designed for a founder who wants agents to do most of the preparation and coordination, while keeping a single conversation and a clear approval boundary.

**Live showcase:** [https://builder-os-0c52.apps.grok.bot](https://builder-os-0c52.apps.grok.bot) · [4-page dossier (PDF)](https://builder-os-0c52.apps.grok.bot/PA-Morelli-Grok-for-Builders-Dossier.pdf)

> This repository combines the operating blueprint with two executable, strict TypeScript reference packages (`@grok-os/governance-guard` and `@grok-os/paper-journal-analyzer`). It includes no company data, credentials, or private application code — all fixtures are 100% synthetic.

## Executable TypeScript packages

| Package | Path | What it provides |
|---|---|---|
| `@grok-os/governance-guard` | [packages/governance-guard](packages/governance-guard) | Multi-agent guardrail engine enforcing `prepare != send`, direct written owner approval on sensitive actions (`send`, `payment`, `deploy`, `destructive`), max-3 handoff limit with loop detection, and `read`/`write` capability isolation |
| `@grok-os/paper-journal-analyzer` | [packages/paper-journal-analyzer](packages/paper-journal-analyzer) | Tolerant JSONL paper-journal analyzer on synthetic data (`SIM-FUT`) with multi-horizon MFE/MAE (`30s`, `2m`, `5m`, `15m`), commission and adverse-slippage realism, deterministic `lossTags`, and per-slot summary metrics |

## Quickstart

Requires **Node.js 22+** and **pnpm 10+**.

```bash
pnpm install
pnpm typecheck
pnpm test
```

## Read in 60 seconds

| File | What you get |
|---|---|
| [governance/red-lines.example.md](governance/red-lines.example.md) | The shared safety rules every agent follows |
| [architecture/agent-roster.example.yaml](architecture/agent-roster.example.yaml) | The 11 roles, their responsibilities, and their boundaries |
| [engineering/t3-code-workflow.md](engineering/t3-code-workflow.md) | How code moves from a brief to a reviewed release |
| [LICENSE](LICENSE) | MIT license |

## Mega-Hub v2 — 30 December 2026

**Status: Sprint 1 active as of 30 December 2026.** Mega-Hub v2 is the upgraded data and signal core across the existing group's entities. This repository describes that architecture; it does not contain the private application code or its data.

```mermaid
flowchart TB
    Hub[("Layer 1 — Mega-Hub v2<br/>Source of truth and deterministic math")]
    Bot["Layer 2 — Grok Bot<br/>Multi-agent coordination<br/>Role-scoped MCP signals"]
    OS["Morelli OS<br/>4-view CEO cockpit"]
    Terrain["Morelli Terrain<br/>1 screen, 3 gestures, offline"]
    Associate["Associate view<br/>Strictly isolated by RLS"]
    Hub --> Bot
    Bot --> OS
    Bot --> Terrain
    Bot --> Associate
    Founder["Owner<br/>Versioned written GO"] <--> Bot
```

| Layer | Responsibility |
|---|---|
| **1. Mega-Hub v2** | Stores canonical data, enforces entity isolation, and computes deterministic results |
| **2. Grok Bot** | Coordinates specialized agents; each agent reads only the MCP signals allowed for its role |
| **3. Thin, replaceable facades** | **Morelli OS**, a four-view CEO cockpit; **Morelli Terrain**, a one-screen, three-gesture offline field app; and an **Associate view** strictly isolated by row-level security |

### Data and signal core

| Component | Role |
|---|---|
| **PostgreSQL + FORCE RLS** | Deny-by-default isolation between entities, with a separate personal vault |
| **pgvector** | Semantic document memory for contracts, leases, and PDFs |
| **Procrastinate** | Python real-time job queue backed by PostgreSQL |
| **108 business tools** | Mapped across four ingestion levels: **A** APIs, **B** email and PDFs, **C** CSV files, **D** contract registry |
| **Zero fake zero** | Four freshness states — **Fresh**, **Stale**, **Unknown**, and **Confirmed Zero** — with circuit breakers that stop bad reads |
| **21 deterministic signals** | Measure financial impact using canonical data |
| **Human-in-the-loop governance** | Consequential actions require a versioned written **GO** from the owner |

### Mega-Hub roadmap — V1 to V6

The following roadmap is **planned**. It covers only the owner's existing group and its existing entities; it creates no new companies. Dates are targets.

| Version | Target | Scope |
|---|---|---|
| **V1** | 15 March 2027 — Sprint 2 | PostgreSQL + FORCE RLS with **5 sealed vaults**; four vital data flows (**Pennylane**, **Thaïs**, **Gmail**, **Drive**); four-state "zero fake zero" contract; encrypted backup; **Morelli Terrain** offline v1 |
| **V2** | Spring 2027 | Live bank data (**Qonto** and professional accounts); contracts and tacit renewals with **pgvector**; capital-expenditure tracking for the **Marengo** renovation; insurance claims and compliance for public-access buildings and accessibility (**ERP/PMR**); **Morelli OS** four views, a 12-month cash simulator, and the RLS-isolated Associate view |
| **V3** | Summer 2027 | Wi-Fi and TV monitoring (**UniFi**); live websites and conversion statistics; group food and beverage purchasing; payroll-to-revenue ratio; multi-site VIP CRM; in-house Revenue Management in shadow comparison mode |
| **V4** | Autumn 2027–2028 | Active Editor mode with versioned one-click **GO**: bounded minimum/maximum pricing in **Thaïs**, **Pennylane** pre-reconciliation, a 10-second cancellation window in **App Mails**, and website and Wi-Fi actions |
| **V5** | 2028+ | Bounded Autopilot for low-risk rules approved by the owner: strict minimum/maximum pricing bands, automatic closure of online travel agency (OTA) inventory, routine accounting categorization, self-healing Wi-Fi and TV, and predictive food and beverage and staffing |
| **V6** | Horizon | Full real-time financial and asset twin across existing entities: **90%** of work prepared or executed behind the scenes, with **100%** of major decisions remaining in the owner's hands |

### Per-connector autonomy switch

Each connector will have its own autonomy level, separate from the others:

| Mode | Behavior |
|---|---|
| **Mode 1 — Read-only** | The connector can read data but cannot execute changes |
| **Mode 2 — Editor + versioned one-click GO** | The agent prepares a change; the owner approves that exact version with one click |
| **Mode 3 — Bounded Autopilot** | Low-risk actions run only within owner-approved rules and hard caps |

This model will use an **immutable audit log**. An instant **STOP** switch will return either one connector or all connectors to **Read-only**.

## Architecture

```mermaid
flowchart TB
    Owner["Founder / Owner<br/>Approves high-stakes actions"]
    CoS["Chief of Staff<br/>Single point of contact"]
    Owner <--> CoS

    subgraph Business["Business agents"]
        Finance["Finance"]
        Ops["Operations"]
        Desk["Front Desk"]
        Projects["Projects & Renovation"]
        Brand["Brand"]
    end

    subgraph Tech["Engineering agents"]
        Lead["Tech Lead<br/>T3 Code & Git"]
        Engineer["Staff Engineer"]
    end

    subgraph Oversight["Challenge & governance"]
        Strategy["Strategy Challenger"]
        Systems["Systems Governance"]
    end

    Partner["Shared Partner Desk<br/>Restricted shared space"]

    CoS --> Business
    CoS --> Tech
    CoS --> Oversight
    CoS --> Partner
    Lead --> Engineer
    Engineer --> T3["T3 Code<br/>One master thread per project"]

    Data[("Shared data layer & documents<br/>Read-only by default")]
    Business -.-> Data
    CoS -.-> Data
```

The Staff Engineer reports to the Tech Lead; the other specialists report to the Chief of Staff, who returns one concise summary to the owner. Each task has exactly one owner at a time.

## How a day works

1. **Morning.** A routine reads the owner's calendar, emails, and data sources, then prepares a briefing that starts with decisions.
2. **During the day.** Event-driven routines wake an agent when an important email or webhook arrives. The agent classifies it, gathers context, and prepares a response. Drafts stay inside the agent's own workspace.
3. **On demand.** The owner asks the Chief of Staff for something. The Chief of Staff routes it to the responsible specialist. Major decisions also go to the Strategy Challenger.
4. **Evening.** The Chief of Staff reports three things: what is done, what is waiting for approval, and what is blocked.

If a routine finds nothing new, it stays silent.

## Engineering workflow

### Two complementary build engines

| Engine | Use |
|---|---|
| **T3 Code** | Local multi-model engineering workbench for durable codebases and Git repositories. Keep **one master thread per repository**, with subagents attached to it. |
| **Grok Build** | Native **Grok** models, such as **Grok 4.7**, for rapid prototypes, public showcases, and read-only audits. Third-party models are not used in Grok Build. |

```mermaid
flowchart LR
    A["Need"] --> B["Chief of Staff"]
    B --> C["Tech Lead<br/>Priorities, brief"]
    C --> D["T3 Code master thread<br/>Isolated Git worktree"]
    D --> E["Typecheck + build + tests"]
    E --> F{"Risk?"}
    F -->|"UI only"| G["Single review"]
    F -->|"Core, risk, persistence,<br/>execution, security"| H["Review + independent<br/>second audit"]
    G --> I["Owner decision"]
    H --> I
    I -->|"Written approval"| J["Merge / deploy"]
```

## Four engineering lessons

### 1. Write approval gates into the tools, not just the prompts

Agents are useful when they can act, and dangerous when "prepare" and "execute" are the same capability. Keep email and source systems read-only wherever possible. Require the owner's approval directly in the acting agent's own conversation. An approval relayed by another agent does not count.

### 2. Give every fact a source, a scope, and a date

A fluent agent can repeat an outdated number with complete confidence. Store where each figure came from, what it covers, and when it was read. Mark missing or stale data explicitly, and refuse to present stale data as current. Agents should display canonical values rather than recompute their own versions.

### 3. One point of contact, one owner per task, one thread per project

More agents create more handoffs. Routing everything through a Chief of Staff keeps the owner's attention intact. One master thread per engineering project keeps context, subagents, and decisions in one place. Detailed handoffs live in files; messages between agents carry only a short pointer.

### 4. Treat deployed state and Git state as something to reconcile

Releasing to production is only safe if the repository matches what is actually running. Record which version is live, which one is being prepared, and which one is proposed. Before any deployment, compare the candidate with the live version. Scale reviews with risk: a visual-only change should not wait for the same double review as a change to execution or security.

## Get started

1. Copy [governance/red-lines.example.md](governance/red-lines.example.md) into every agent's instructions and replace the placeholders.
2. Start with the Chief of Staff and one or two specialists from [architecture/agent-roster.example.yaml](architecture/agent-roster.example.yaml). Add a role only when a recurring responsibility has no owner.
3. Connect data sources with read-only permissions. Prefer platform-enforced scopes over instructions alone.
4. Run a recurring task manually twice. If the result is consistently useful, turn it into a scheduled or event-driven routine.
5. Put every serious project in a private Git repository and follow [engineering/t3-code-workflow.md](engineering/t3-code-workflow.md).
6. Review active routines regularly. Remove duplicates and temporary routines that have reached their end date.

## Scope and license

Adapt the roles to your own business. Enforcement depends on the permissions available in your agent platform and connected services; written rules are a baseline, not a substitute for least-privilege access.

Released under the [MIT License](LICENSE).
