[![CI](https://github.com/pauluanto/autonomous-smb-grok-os/actions/workflows/ci.yml/badge.svg)](https://github.com/pauluanto/autonomous-smb-grok-os/actions/workflows/ci.yml)

# Autonomous SMB Grok OS

**A reusable blueprint for running a small or mid-sized business with a team of specialized AI agents.**

This blueprint condenses the operating model behind a live organization of **11 professional Grok Bot agents** and an engineering studio in **T3 Code**. As of 30 December 2026, that organization ran **21 active routines**: email triage, executive briefings, operational follow-ups, and monitoring.

It is designed for a founder who wants agents to do most of the preparation and coordination, while keeping a single conversation and a clear approval boundary.

**Live showcase:** [https://builder-os-0c52.apps.grok.bot](https://builder-os-0c52.apps.grok.bot)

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
