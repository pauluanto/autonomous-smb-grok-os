# Mega-Hub v2 — central system for a hotel and restaurant group

**Construction of all 14 stages (S1–S14) completed on 1 January 2027 at 10:31 (UTC+1).** This document describes a private system built for an independent group with two properties, five legal entities, seasonal operations, and a renovation project. The private application and its data are not included in this repository.

## Why I built it

A hotel and restaurant group keeps its information in many places: accounting software, banks, booking systems, emails, contracts, and spreadsheets. If each AI agent collected and calculated information on its own, I could get different answers to the same question. The Hub gives me and every agent one shared reference.

## What was built

The agent team built the system in 14 stages, through one master working thread in T3 Code. The first stages set up the shared data and the separation between companies. The middle stages added each part of the business and the calculations. The last stages reviewed completeness, backups, and approval controls, then built the three interfaces.

| Business area | What the Hub helps me follow |
|---|---|
| Finance | Cash, invoices, taxes, and loans |
| Hotels and pricing | Bookings, occupancy, and revenue |
| Restaurants | Sales, dish costs, and margins |
| Renovation | Works, quotes, spending, deadlines, and compliance |
| Maintenance and housekeeping | Repairs, cleaning, linen, and stock |
| People | Staffing, seasonal teams, and payroll indicators |
| Purchasing | Suppliers and purchase prices |
| Sales, websites, and brand | Website activity, marketing, and customer requests |
| Contracts, insurance, and legal | Contract renewals, insurance claims, and safety requirements |
| Property and assets | Buildings, leases, and rents |
| AI coordination | What each agent may read, and which approvals are required |
| IT and continuity | Networks, security, backups, and recovery |

Six calculation engines turn this information into useful figures:

1. Cash, taxes, and loan commitments.
2. Revenue, restaurant margins, and purchasing.
3. Renovation costs and compliance.
4. Field operations, staff, and equipment.
5. Contracts, insurance claims, and property.
6. Cross-business analysis and access controls.

These engines use fixed calculation rules, so the same data gives the same result. The AI agents read and explain those figures; they do not replace the financial calculations. **21 financial alerts** draw my attention to situations that may cost money or need a decision, such as a low cash forecast or a rise in supplier prices.

## Where the data comes from

An inventory of **108 professional tools** was used to plan the Hub's data connections. Data can enter in four ways:

- Direct connections to business software, such as accounting, banking, and booking systems.
- Emails and documents, such as invoices, quotes, and contracts.
- Spreadsheet exports and files uploaded manually.
- Manually kept registers and reports entered by the team on the ground.

Background tasks process incoming information without blocking the screens. Contracts, leases, and other documents can be searched by meaning, not only by exact words. Encrypted backups and recovery procedures are part of the system.

## Keeping companies separate

The database itself prevents one company from reading another company's information. If no permission has been given, access is refused. Personal information is stored separately from business information.

## Knowing whether to trust a figure

Every figure records its source, the company or activity it covers, and when the source data was recorded. It also carries one of four statuses:

| Status | Meaning |
|---|---|
| **Fresh** | The figure is up to date |
| **Stale** | The figure is too old and should be checked before use |
| **Unknown** | The data is missing or could not be read |
| **Confirmed zero** | The value really is zero |

A missing figure is therefore never displayed as if it were zero. If a source keeps returning errors, the Hub stops reading it temporarily and flags the problem.

## Three interfaces

### Management dashboard

Four views give me a quick overview:

- **Today:** what needs attention and which decisions are waiting.
- **Money:** cash, invoices, and financial alerts, company by company.
- **Properties:** hotel and restaurant operations.
- **Renovation:** progress and spending on the works.

The dashboard is read-only. It keeps all five entities strictly separate and shows the freshness of every figure.

### Field team app

The team uses a single screen on a phone with three simple actions. It works without an internet connection, so the team can keep working and the reports can be synchronized when the connection returns. It displays no financial information. This first version covers one property; the second property will be added before it opens.

### Business partner view

A business partner sees only the company they are involved in. If the system receives information outside that scope, it refuses to display it.

## Testing results

| Check | Result on 1 January 2027 |
|---|---|
| Automated tests | 6,633 out of 6,633 passed |
| Fresh-copy test | The same tests passed in a clean copy of the project, with the clock set to universal time (UTC) |
| Automated checks on GitHub | All checks passed |
| Deliberate failures | 54 failures were introduced on purpose; all 54 were detected |
| Passwords and access keys | No leaks found by the automated scan |
| Interfaces | All three tested in a browser with made-up data |

## Coverage and what remains

Of the **224 business needs** listed for 2027–2032, **191 are fully delivered** and **33 are partly delivered**. The partial items still need an external data source or depend on the opening of the renovated property.

Another **149 advanced features**, intended for later versions, are switched off by default. I will enable them one step at a time after checking each one.

At the end of construction, the previous Hub remained in service. The next steps for putting the new one into daily use are:

1. Install the new Hub alongside the previous one and check that backups can be restored.
2. Connect the remaining business data sources, starting with read-only access.
3. Test the screens with real data and on a real phone.
4. Have accounting and legal rules reviewed where needed.
5. Replace the previous system only after my written approval.

## Planned next stages

These later stages apply only to the existing group. Timing depends on how the first version performs in daily use.

| Stage | Plan |
|---|---|
| Connect and stabilize | Connect live banking, hotel bookings, accounting, email, and documents; confirm figures against the original sources |
| Extend operations | Add the second property to the field app, connect website statistics, and monitor equipment such as Wi-Fi and televisions |
| Prepare approved changes | Let agents prepare changes that I can approve with one click, within fixed limits |
| Limited automation | Allow selected low-risk routine actions under rules and limits that I have approved in writing |
| Longer-term view | Keep a constantly updated picture of the finances and assets of all existing companies, with major decisions still in my hands |

## Controlling each connection

Each connected service has its own level of permission:

| Mode | Behavior |
|---|---|
| **Read-only — starting point** | Read data without making changes |
| **Prepare changes — later stage** | An agent prepares a change, and I approve that exact version. If the proposal changes, the approval no longer applies |
| **Limited automation — later stage** | Only low-risk actions run automatically, within rules and limits that I have explicitly approved in writing |

Actions are recorded in a history that cannot be rewritten. An immediate **STOP** control returns one connection, or all connections, to read-only mode. The general rules for every agent remain those in [governance/red-lines.example.md](../governance/red-lines.example.md).
