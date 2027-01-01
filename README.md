# Autonomous SMB Grok OS

**A reusable blueprint for running a small or mid-sized business with a team of specialized AI agents and one central Hub.**

I run an independent hotel and restaurant group with two properties across five legal entities. Part of the business is seasonal, and one property is being renovated. Every day, I have to keep track of guests, staff, invoices, and suppliers.

To manage this, I work with **11 professional AI agents in Grok Bot**. As of 30 December 2026, they ran **21 active routines**: sorting emails, preparing morning and evening briefings, following up on operations, and monitoring the business. On **1 January 2027**, the agents finished building and testing the first version of **Mega-Hub v2**, the central system that brings the group's figures and documents together.

Before that, the foundation was already in place: a complete organization in which each agent owns a specific part of the business. The same team also built five other systems, described below.

The agents prepare the work. I make the decisions.

| Pillar | What to read |
|---|---|
| **1. The complete organization** | [11 agents, team rooms, daily routines, rules, and where information is stored](architecture/organization.md) |
| **2. Mega-Hub v2** | [The central system for figures, tasks, and decisions](hub/mega-hub-v2.md) |
| **3. Five other systems** | [Websites and AI concierge, renovation studio, email, finance, and trading copilot](projects/ecosystem.md) |

**[Read the presentation (PDF)](docs/Autonomous_SMB_Grok_OS_2027-01-01.pdf)**

> This repository shares the operating method and two code examples that you can run. It contains no company data, passwords, access keys, or private application code. All example data is made up.

## Mega-Hub v2 at a glance — 1 January 2027

My agent team completed all **14 stages of construction (S1 to S14)** in a single master working thread in **T3 Code**.

| Check or result | Outcome |
|---|---|
| Automated tests | **6,633 / 6,633 passed**, including in a fresh copy of the project set to UTC; all automated checks on GitHub passed |
| Deliberately introduced faults | **54 / 54 detected** |
| Scan for exposed passwords and access keys | **0 leaks found** |
| Business coverage | **12 business areas**, **6 calculation engines**, **21 financial alerts** |
| Business needs from a 224-item catalogue | **191 fully delivered**; **33 partly delivered**, awaiting external data sources or the opening of the renovated property |
| Advanced features beyond this first version | **149 switched off by default**, to be enabled step by step after approval |

These checks used test data. When construction finished, the new Hub still had to be checked with real business data and on a real phone before replacing the previous system.

Read the full description in [hub/mega-hub-v2.md](hub/mega-hub-v2.md).

## How the system fits together

```mermaid
flowchart TB
    Owner["Owner<br/>Sets priorities and gives written approval"]
    CoS["Chief of Staff<br/>Single coordinator"]
    Specialists["Specialist agents<br/>Finance, operations, front desk,<br/>renovation, brand, technology, strategy"]
    Hub[("Mega-Hub v2<br/>Shared figures, documents and calculations")]
    Sources["Business sources<br/>Accounting, banks, bookings,<br/>email, documents"]
    Dash["Management dashboard"]
    Field["Field team app"]
    Partner["Business partner view"]

    Owner <--> CoS
    CoS <--> Specialists
    Specialists <--> Hub
    Sources --> Hub
    Hub --> Dash
    Hub --> Field
    Hub --> Partner
```

| Part | What it does |
|---|---|
| **Mega-Hub v2** | Collects information, keeps each company separate, and calculates the figures that everyone uses |
| **Chief of Staff** | The only agent coordinating the system and the websites. It assigns work to specialists, checks the result, and brings me one short summary |
| **Specialist agents** | Each handles its own subject and sees only the information needed for that subject |
| **Three interfaces** | One for management, one for the team on the ground, and one for a business partner |

### The three interfaces

| Interface | Who uses it | What they can see and do |
|---|---|---|
| **Management dashboard** | Owner | Four read-only views: **Today**, **Money**, **Properties**, and **Renovation**. The five entities remain strictly separate, and every figure shows how recent and reliable it is |
| **Field team app** | The team at the hotel | Works on a phone, even without an internet connection. Three simple actions, and no financial information displayed. The first version covers one property |
| **Business partner view** | A partner in one company | Shows that one company only. If information from another company is present, the view refuses to display it |

## The agent team

| Specialty | Responsibility |
|---|---|
| Finance & accounting | Follows cash and invoices for each company, prepares forecasts and investor reports, and matches supplier invoices to bank transactions. |
| Hotel operations | Monitors bookings, occupancy, cancellations, staffing, and daily problems at the hotels. |
| Front desk | Sorts guest emails, prepares accurate replies, and escalates urgent requests to a person. |
| Construction & renovation | Tracks the renovation from plan to completion: deadlines, quotes, contractors' documents, and safety and accessibility requirements. |
| Brand & content | Keeps the group's identity consistent and drafts website content, publications, and presentations. |
| Strategy & challenge | Questions new ideas, tools, and plans before any work begins, and stops bad or unnecessary ideas early. |
| Tech Lead | Prioritizes software projects, writes the briefs, and reviews changes before anything is proposed for release. |
| Staff Engineer | Designs, builds, and tests the software that has been prioritized. |
| Systems & agent maintenance | Maintains the agents themselves: their instructions, routines, and backups. When an agent makes a mistake, it proposes a correction to the rule. |
| Shared partner assistant | Helps my business partner follow the company we share. It has no access to the parent company, the other companies, or my personal information. |

The Chief of Staff coordinates these ten specialist agents. The Staff Engineer reports to the Tech Lead. Each task has exactly one responsible agent at a time.

Agents that need to work on the same subject meet in small team rooms, such as **Management** and **Code**. Google Drive stores lasting documents for people, GitHub stores code, and Mega-Hub v2 stores figures, tasks, and decisions. See [the complete organization](architecture/organization.md) and [the agent permissions template](architecture/agent-roster.example.yaml).

## How the work is scheduled

The 21 routines cover morning decisions, emails and monitoring during the day, the evening report, and weekly and monthly reviews. See [the operating rhythm](architecture/organization.md#operating-rhythm).

## The 5 other production systems built with the team

| System | In brief |
|---|---|
| **Websites and AI concierge** | Four websites across three domains, with a multilingual concierge available around the clock |
| **2D/3D renovation studio** | Floor-by-floor technical plans and separate consultation packages for architects and contractors |
| **Email triage and tracking** | 8,698 emails organized into 618 conversations or topics, with read-only access to Gmail |
| **Finance and accounting** | Cash tracking across five entities, investment and investor reporting, and advance matching of supplier invoices |
| **Algorithmic trading copilot** | A separate project with strict risk limits, replay of past market sessions, and two independent AI reviews |

[Read the details of these five systems](projects/ecosystem.md).

## Approval rules

**Nothing is sent, paid, put online, signed, booked, cancelled, or deleted without my explicit written approval.**

I give that approval directly for the specific action. Another agent cannot pass on an approval, and a thumbs-up only means "prepare it". Email and business systems are read by default, without permission to change them. Every figure must state its source, what it covers, and its date.

The complete rules are in [governance/red-lines.example.md](governance/red-lines.example.md).

## How we build software

| Tool | What I use it for |
|---|---|
| **T3 Code** | All durable software projects and code stored on Git. One master working thread per project |
| **Grok Build** | Small quick pages, mock-ups, visuals, and lightweight prototypes, using only Grok's own models |

The Chief of Staff coordinates both. No other tool runs the system alongside it.

Development stays separate from the live business. A visual change gets one review; a change affecting calculations, saved data, permissions, or security also gets an independent second review. Nothing goes live without my written approval. See [engineering/t3-code-workflow.md](engineering/t3-code-workflow.md).

## Four lessons from running the system

### 1. Write approval gates into the tools, not just the prompts

Agents are useful when they can act, and dangerous when "prepare" and "execute" are the same capability. Keep email and source systems read-only wherever possible. Require the owner's approval directly in the acting agent's own conversation. An approval relayed by another agent does not count.

### 2. Give every fact a source, a scope, and a date

A fluent agent can repeat an outdated number with complete confidence. Store where each figure came from, what it covers, and when it was read. Mark missing or old data explicitly. Agents should use the figures calculated by the central Hub rather than create their own versions.

### 3. One point of contact, one owner per task, one thread per project

More agents create more handoffs. Routing everything through a single coordinator saves the owner's attention. One master thread per software project keeps context and decisions in one place. Detailed handoffs live in files; messages between agents carry only a short pointer.

### 4. Check what is actually running before releasing a change

Record which version is live, which one is being prepared, and which one is proposed. Before any release, compare the new version with the live one. Scale reviews with risk.

## Code examples

| Package | What it provides |
|---|---|
| [packages/governance-guard](packages/governance-guard) | Code that separates preparing an action from carrying it out, requires the owner's direct written approval for sending, paying, releasing, or deleting, and limits repeated handoffs between agents |
| [packages/paper-journal-analyzer](packages/paper-journal-analyzer) | A separate example that analyzes a simulated trading journal, including fees and price changes, using made-up data |

Requires **Node.js 22+** and **pnpm 10+**.

```bash
pnpm install
pnpm typecheck
pnpm test
```

## Get started

1. Copy [governance/red-lines.example.md](governance/red-lines.example.md) into every agent's instructions and replace the placeholders.
2. Start with the Chief of Staff and one or two specialists from [architecture/agent-roster.example.yaml](architecture/agent-roster.example.yaml). Add a role only when a recurring responsibility has no owner.
3. Connect data sources with read-only permissions. Prefer limits enforced by the connected service over written instructions alone.
4. Run a recurring task manually twice. If the result is consistently useful, turn it into a scheduled or event-driven routine.
5. Put every serious project in a private Git repository and follow [engineering/t3-code-workflow.md](engineering/t3-code-workflow.md).
6. Review active routines regularly. Remove duplicates and temporary routines that have reached their end date.

## Scope and license

Adapt the roles to your own business. Enforcement depends on the permissions available in your agent platform and connected services; written rules are a baseline, not a substitute for giving each agent only the access it needs.

Released under the [MIT License](LICENSE).
