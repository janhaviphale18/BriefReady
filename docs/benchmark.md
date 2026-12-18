# Rules-mode reference outputs

These are reproducibility references captured from the running app in rules mode (`LLM_MODE=rules`) on 18 December 2026. They come from the backend rules engine and the frontend store flow; no AI provider was involved. They are not accuracy claims about AI extraction.

To reproduce, start the backend with rules mode:

```powershell
$env:LLM_MODE="rules"
npm run dev:backend
```

```bash
LLM_MODE=rules npm run dev:backend
```

Start the frontend with `npm run dev:frontend` and open <http://localhost:3000/workspace>. Select a sample on Paste, or paste the exact sample text from [README.md](../README.md#built-in-samples).

## 1. Built-in sample analysis (backend rules response)

Every sample response below has `engine: "rules"`, `provider: "rules"`, `attempts: 0`, `saved: false`, `sample: true`, and this exact `notice`:

> Sample request. Rule-based result only, not an AI call on your text. Configure an AI provider to analyse any request.

The frontend replaces the notice on Paste with:

> Sample request checked. This is a rules result, not an AI call on your text.

### Counts

| Sample | Requirements | Atomic facts | Vague terms | Fork cards |
|---|---:|---:|---:|---:|
| Restaurant | 12 | 22 | 2 | 10 |
| Photographer | 10 | 21 | 1 | 7 |
| Bakery | 11 | 22 | 0 | 8 |
| Pottery studio | 12 | 25 | 0 | 8 |

### Requirements by sample

Each row is `decisionKey: status — value` (quote in the last column).

**Restaurant**

| Decision | Status | Value | Quote |
|---|---|---|---|
| booking | Unclear | A booking flow, enquiry or live slots | Customers should be able to book tables soon. |
| payment | Missing | Not decided | |
| pages | Missing | Not decided | |
| launch | Unclear | A launch date | Customers should be able to book tables soon. |
| finishLine | Missing | Not decided | |
| content | Confirmed | Client supplies the menu | We will provide the menu. |
| accounts | Missing | Not decided | |
| notifications | Missing | Not decided | |
| cancellation | Missing | Not decided | |
| style | Confirmed | Modern visual direction | I want a modern website for my restaurant. |
| hosting | Missing | Not decided | |
| updates | Missing | Not decided | |

**Photographer**

| Decision | Status | Value | Quote |
|---|---|---|---|
| payment | Missing | Not decided | |
| pages | Confirmed | Portfolio page | need a portfolio website. |
| launch | Unclear | A launch date | I need it live before the wedding season. |
| finishLine | Missing | Not decided | |
| content | Confirmed | Client supplies the photos | I will send the photos. |
| accounts | Missing | Not decided | |
| notifications | Missing | Not decided | |
| style | Confirmed | Creative visual direction | I want something creative that shows my weddings and portraits. |
| hosting | Missing | Not decided | |
| updates | Missing | Not decided | |

**Bakery**

| Decision | Status | Value | Quote |
|---|---|---|---|
| ordering | Confirmed | Online ordering | People should be able to order cakes online for collection. |
| payment | Missing | Not decided | |
| pages | Confirmed | About, Gallery pages | We also want a gallery and a page about us. |
| launch | Confirmed | Launch in March | The site should launch in March. |
| finishLine | Missing | Not decided | |
| content | Missing | Not decided | |
| accounts | Missing | Not decided | |
| notifications | Missing | Not decided | |
| style | Missing | Not decided | |
| hosting | Missing | Not decided | |
| updates | Missing | Not decided | |

**Pottery studio**

| Decision | Status | Value | Quote |
|---|---|---|---|
| booking | Confirmed | Online class booking | We want people to book classes online |
| payment | Missing | Not decided | |
| pages | Missing | Not decided | |
| launch | Confirmed | Launch on 15 March | Launch is planned for 15 March. |
| finishLine | Missing | Not decided | |
| content | Confirmed | Client supplies the class descriptions | We will send photos of the studio and our class descriptions. |
| accounts | Missing | Not decided | |
| notifications | Missing | Not decided | |
| cancellation | Missing | Not decided | |
| style | Missing | Not decided | |
| hosting | Confirmed | Client owns the domain | We already own the domain potterybarn.co.uk |
| updates | Missing | Not decided | |

> Fixture disclosure: the pottery studio time and hosting sentence ("Launch is planned for 15 March. We already own the domain potterybarn.co.uk and will host it ourselves.") is inferred in this repository. The original fixture wording from the earlier request was not supplied and cannot be checked against a source; the captured values above are for this repository's fixture text.

### Vague terms

| Sample | Phrase | Decision | Explanation |
|---|---|---|---|
| Restaurant | soon | launch | No date. "Soon" could mean next week or next quarter. |
| Restaurant | modern | style | A look, not a decision. Ask for a reference site you both agree on. |
| Photographer | creative | style | An open visual brief. Ask for two references you both like. |
| Bakery | — | — | none |
| Pottery studio | — | — | none |

### Fork card decision keys

- Restaurant: `booking, payment, pages, launch, finishLine, accounts, notifications, cancellation, hosting, updates`
- Photographer: `payment, launch, finishLine, accounts, notifications, hosting, updates`
- Bakery: `payment, finishLine, content, accounts, notifications, style, hosting, updates`
- Pottery studio: `payment, pages, finishLine, accounts, notifications, cancellation, style, updates`

### Atomic facts

Restaurant (22 facts):

| Key | Decision group | Title | Status | Value | Quote |
|---|---|---|---|---|---|
| style | style | Visual style | Confirmed | Modern visual direction | I want a modern website for my restaurant. |
| designDetails | style | Design details | Unclear | Design details, still undecided | I want a modern website for my restaurant. |
| booking | booking | Booking flow | Unclear | A booking flow, enquiry or live slots | Customers should be able to book tables soon. |
| launch | launch | Launch date | Unclear | A launch date | Customers should be able to book tables soon. |
| content | content | Content supplier | Confirmed | Client supplies the menu | We will provide the menu. |
| onlinePayment | payment | Online payment | Missing | Not decided | |
| pages | pages | Pages | Missing | Not decided | |
| reviewDate | reviewDate | Review date | Missing | Not decided | |
| promotionDate | promotionDate | Promotion date | Missing | Not decided | |
| finishLine | finishLine | Finish line | Missing | Not decided | |
| writtenContent | content | Written content | Missing | Not decided | |
| privacy | privacy | Privacy and legal pages | Missing | Not decided | |
| placeholders | placeholders | Placeholder content | Missing | Not decided | |
| admin | updates | Content admin | Missing | Not decided | |
| updates | updates | Updates after launch | Missing | Not decided | |
| maintenance | updates | Maintenance | Missing | Not decided | |
| contact | contact | Contact route | Missing | Not decided | |
| notifications | notifications | Notifications | Missing | Not decided | |
| hosting | hosting | Hosting | Missing | Not decided | |
| domain | hosting | Domain | Missing | Not decided | |
| seo | seo | Search visibility | Missing | Not decided | |
| accounts | accounts | User accounts | Missing | Not decided | |

Non-missing facts in the other samples (all remaining facts are `Missing`, value `Not decided`, empty quote):

**Photographer** (5 non-missing, 16 missing = 21)

| Key | Group | Title | Status | Value | Quote |
|---|---|---|---|---|---|
| pages | pages | Pages | Confirmed | Portfolio page | need a portfolio website. |
| style | style | Visual style | Confirmed | Creative visual direction | I want something creative that shows my weddings and portraits. |
| designDetails | style | Design details | Unclear | Design details, still undecided | I want something creative that shows my weddings and portraits. |
| content | content | Content supplier | Confirmed | Client supplies the photos | I will send the photos. |
| launch | launch | Launch date | Unclear | A launch date | I need it live before the wedding season. |

**Bakery** (4 non-missing, 18 missing = 22)

| Key | Group | Title | Status | Value | Quote |
|---|---|---|---|---|---|
| ordering | ordering | Ordering flow | Confirmed | Online ordering | People should be able to order cakes online for collection. |
| delivery | ordering | Delivery or collection | Confirmed | Collection only | People should be able to order cakes online for collection. |
| pages | pages | Pages | Confirmed | About, Gallery pages | We also want a gallery and a page about us. |
| launch | launch | Launch date | Confirmed | Launch in March (normalised: March) | The site should launch in March. |

**Pottery studio** (9 non-missing, 16 missing = 25)

| Key | Group | Title | Status | Value | Quote |
|---|---|---|---|---|---|
| booking | booking | Booking flow | Confirmed | Online class booking | We want people to book classes online |
| bookingMethod | booking | Booking method | Unclear | Booking method, still undecided | We want people to book classes online |
| classSchedule | booking | Workshop timetable | Confirmed | Workshop timetable | see our workshop timetable. |
| classDescriptions | content | Class descriptions | Confirmed | Client supplies the class descriptions | We will send photos of the studio and our class descriptions. |
| content | content | Content supplier | Confirmed | Client supplies the photos | We will send photos of the studio and our class descriptions. |
| shop | ordering | Online shop | Unclear | Online shop not decided | We are not sure whether we want a shop yet. |
| launch | launch | Launch date | Confirmed | Launch on 15 March (normalised: 15 March) | Launch is planned for 15 March. |
| domain | hosting | Domain | Confirmed | Client owns the domain | We already own the domain potterybarn.co.uk |
| hosting | hosting | Hosting | Confirmed | Hosting handled by the client | will host it ourselves. |

## 2. Canonical restaurant workspace flow (rules mode)

Captured from the frontend store flow on the restaurant sample with approval name "Asha Rao". Timestamps and project IDs vary per run; counts, statuses, notices and labels below are fixed.

### Analyse

- Stage moves to `label`.
- Frontend notice: `Sample request checked. This is a rules result, not an AI call on your text.`
- Engine: `rules`; `sampleKey: "sample"`.
- Graph: **24 nodes** (22 atomic fact nodes + 2 vague-term question nodes "soon" and "modern"), **2 edges** (blocking relations from those questions to launch and style), **1 admission** (analysis).

### Demo reply

Reply text:

> Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.

Frontend result: notice `5 changes waiting for your decision.`, **5 pending proposals**, **12 open items**:

| # | Title | Display type | Before | After | Quote | Note |
|---|---|---|---|---|---|---|
| 1 | Booking flow | modification | Open: A booking flow, enquiry or live slots | Stated: Customers choose a live time slot | Customers must choose a time slot. | |
| 2 | Booking method | modification | Open: A booking flow, enquiry or live slots | Stated: Live time slots | Customers must choose a time slot. | |
| 3 | Online payment | removal | Open: Not decided | Excluded: No online payment | We don't need online payment. | |
| 4 | Launch date | modification | Open: A launch date | Stated: Launch by 20 January | Launch by 20 January. | |
| 5 | Visual style | modification | Stated: Modern visual direction | Open: A visual direction, still undecided | The design might be simple. | Hedge note |

Exact visual-style warning on card and API: `Hedged or incomplete wording keeps this open. Ask a follow-up question.` Follow-up: `Can you share a website whose look you like, and what you like about it?`

Backend `scopeChanges` raw kinds for the same reply are: booking `modification`, bookingMethod `modification`, onlinePayment `addition` (status Missing → Excluded), launch `modification` (`normalised: "20 January"`), style `modification`; all have `conflict: false` and empty `support` warnings except style's hedge warning. The frontend proposal card classifies online payment as `removal` because its proposed status is Excluded.

### Verdicts and approvals

Accept booking, booking method, online payment and launch; reject visual style. After all verdicts the pending count is 0. Then approve **Booking flow** and **Launch date** in Label.

Recorded statuses after verdicts and approvals:

| Decision | Status |
|---|---|
| Booking flow | approved |
| Booking method | stated |
| Online payment | excluded |
| Launch date | approved |
| Visual style | stated |
| Content supplier | stated |

Graph after approvals: **31 nodes, 10 edges**.

### Baseline v1

Freeze with note "Agreed after the second call":

- Notice: `Baseline v1 frozen by Asha Rao.`
- Version `1`, parent `null`, approval `{ approvedBy: "Asha Rao", approvedAt: <timestamp>, note: "Agreed after the second call" }`.
- Changelog: `["First baseline."]`.
- Snapshot: 31 nodes, 10 edges.
- Admission: kind `baseline`, title `Baseline v1 frozen`, detail `31 nodes, 10 relations. Approved by Asha Rao.`, quote `null`, actor `Asha Rao`.

### Drift reply

Reply: `We now want online payment too.`

- Notice: `1 change waiting for your decision.`
- API proposals: 1 proposal titled Online payment, `before` Excluded / `No online payment`, `after` Confirmed / `Online payment`, quote `We now want online payment too.`
- Frontend card: type `contradiction`, before `Excluded: No online payment`, after `Stated: Online payment`, `proposedStatus: "conflicted"`, note `This conflicts with the confirmed value “No online payment”. Nothing is overwritten until you approve.`
- 12 open items remain: `designDetails` (Design details), `pages` (Pages), `reviewDate` (Review date), `promotionDate` (Promotion date), `finishLine` (Finish line), `writtenContent` (Written content), `privacy` (Privacy and legal pages), `placeholders` (Placeholder content), `admin` (Content admin), `updates` (Updates after launch), `maintenance` (Maintenance), `contact` (Contact route). Each has kind `open`, status `Unclear`, and reason `Extracted as an atomic scope fact.`; only `designDetails` carries the quote `I want a modern website for my restaurant.` (the others have empty quotes).
- Drift count before accepting: 0 (the live graph matched baseline v1).

### Accept the payment change while on Drift

- Notice: `Change accepted. Baseline v2 frozen; v1 kept.`
- Baselines: 2; latest version 2; parent version 1.
- v2 changelog (9 items, in order):

  1. `Online payment: excluded to conflicted`
  2. `Reworded Online payment`
  3. `Added Payment step`
  4. `Added Payment provider connection`
  5. `Added A test payment succeeds in the agreed method.`
  6. `Relation produces added` (×2 total)
  7. `Relation requires_test added` (×2 total)

  The full list has 9 entries: items 1–5 plus two `Relation produces added` and two `Relation requires_test added`.
- Drift after accept: 0 (new latest baseline is v2).
- Online payment node: status `conflicted`, detail `Online payment`.
- Pending proposals: none.
- Graph: **34 nodes, 14 edges**.

### Receipt

Receipt header from the captured run (project ID and timestamps vary):

```text
# Scope receipt: I want a modern website for my restaurant. Customers shou...

Sample request. Rule-based result, not an AI call on the client text.
Project ID: project_c19b452822c4724f
Updated: 2026-12-18T03:54:30.725Z
```

Receipt section order (always present, `_None._` when empty):

`## Agreed scope`, `## Open decisions`, `## Excluded`, `## Stated by the client, not approved`, `## Client statements`, `## Deliverables, approved only`, `## Deliverables still proposed`, `## Acceptance tests, approved only`, `## Inferred, awaiting your decision`, `## Template suggestions, not client requests`, `## Evidence ledger`, `## Approval`, `## Approval history`, `## Drift since baseline`.

In the captured v2 receipt:

- Agreed scope contained only **Booking flow** (approved) and **Launch date** (approved).
- Open decisions listed 18 items including Online payment (conflicted) and the open/missing atomic facts (template-origin suggestions are excluded from the open decisions list and appear under Template suggestions instead).
- Excluded was `_None._` in the final state because Online payment had become conflicted.
- Stated by the client, not approved listed **Visual style** (stated), **Content supplier** (stated) and **Booking method** (stated).
- Template suggestions, not client requests listed the 11 template-origin missing decision items (Pages, Review date, Promotion date, Finish line, Written content, Privacy and legal pages, Placeholder content, Content admin, Updates after launch, Maintenance, Contact route).
- Approval read `- Version 2 frozen <timestamp> by Asha Rao.`
- Rules-engine label for a non-sample project: `Rules-engine result. Limited extraction, not AI parity.`

## 3. Reply reconciliation cases (backend rules API)

All cases use `engine: "rules"`, `provider: "rules"`, `attempts: 0`, `saved: false`. Timestamps omitted.

### Bakery launch moved to April

Context: current launch fact `Confirmed`, value `Launch in March`, quote `The site should launch in March.`  
Reply: `The site should launch in April.`

- Proposal: title `Launch date`, before Confirmed / `Launch in March`, after Confirmed / `Launch in April`, quote `The site should launch in April.`, warnings `[]`, conflict `false`, followUp `null`.
- Scope change: `key: "launch"`, `decisionKey: "launch"`, kind `modification`, before `{ status: "Confirmed", value: "Launch in March", quote: "" }`, after `{ status: "Confirmed", value: "Launch in April" }`, quote `The site should launch in April.`, warnings `[]`, conflict `false`, `refinement: true`, `normalised: "April"`.
- Returned fact: key `launch`, Confirmed, `Launch in April`, `normalised: "April"`, quote `The site should launch in April.`
- API `notice`: empty string.

### Pottery studio confirms the uncertain shop

Reply: `We do want a shop for a few small pieces.`  
With the proper prior context (`shop` Unclear / `Online shop not decided`, and `ordering` Missing; covered by `backend/tests/replyReconcile.test.ts`):

- One scope change only: `key: "shop"`, title `Online shop`, kind `modification`, before status `Unclear`, after Confirmed / `Online shop`, support `supported`; no `ordering` change.
- In the workspace E2E flow the accepted card shows heading `Online shop — Stated` and Label then shows the node as Stated / `Online shop`.
- Note: an isolated raw API call that omitted the prior shop/ordering fact context produced `key: "shop"`, kind `addition`, before Missing / `Not decided`. That is why the prior scope context matters; the canonical reconciliation with context is `modification` against `shop`, not `ordering`.

### Pottery studio repeats the launch date

Reply: `Launch by 15 March.`  
Context: launch fact Confirmed, `Launch on 15 March`, normalised `15 March`, quote `Launch is planned for 15 March.`

- `proposals: []`, `scopeChanges: []`, `openItems: []`, `facts: 1`.
- Returned fact: key `launch`, Confirmed, value `Launch by 15 March`, `normalised: "15 March"`, quote `Launch by 15 March.`
- Notice: `No scope change. The reply repeats what is already agreed or adds nothing new.`

### Pottery studio moves the launch date

Reply: `Launch by 20 March.`

- Scope change: `key: "launch"`, kind `modification`, before Confirmed / `Launch on 15 March`, after Confirmed / `Launch by 20 March`, quote `Launch by 20 March.`, warnings `[]`, conflict `false`, `refinement: true`, `normalised: "20 March"`.
- Returned fact: key `launch`, Confirmed, `Launch by 20 March`, `normalised: "20 March"`.

### Bare affirmation

Reply: `Yes, that works.` (matched by `isBareAffirmation`; also covers "Yes", "yes, that works" and similar)

- HTTP 200 in every mode, `attempts: 0`, empty `proposals`, `facts`, `scopeChanges`, `openItems`.
- Notice: `A bare yes changes nothing. Ask the client to state which outcome they agree to.`

### Deferral

Reply: `We will decide the booking flow later.`  
Context: no current facts (typical rules test input).

- Proposal: title `Booking flow`, before Unclear / `A booking flow, enquiry or live slots`, after Unclear / `Booking flow deferred`, quote `We will decide the booking flow later.`, warnings `["Hedged or incomplete wording keeps this open. Ask a follow-up question."]`, conflict `false`, followUp `Should customers send an enquiry, or pick a live available time slot?`
- Scope change: `key: "booking"`, kind `deferral`, before Unclear / `A booking flow, enquiry or live slots`, after Deferred / `Booking flow deferred`, quote `We will decide the booking flow later.`, warnings `["This is deferred. It stays open instead of being settled."]`, conflict `false`.
- Open item: `key: "booking"`, kind `deferred`, status `Deferred`, quote `We will decide the booking flow later.`, reason `This decision is deferred. Keep it open until the client gives a date or outcome.`
- Returned fact: key `booking`, Deferred, `Booking flow deferred`.

### Exclusion conflict (unit-tested behaviour)

Test input: reply `We need online ordering and online payment.`, no requirements, context facts `[{ key: "ordering", status: "Excluded", value: "No online ordering" }]`, context exclusions `[{ key: "ordering", title: "Ordering flow" }]`.

- `scopeChanges` contains only `onlinePayment` (the excluded `ordering` topic is blocked).
- `openItems[0]` matches `{ key: "ordering", kind: "exclusion_conflict" }`.

Related unit case: reply `We'll take an online deposit.` against fact `onlinePayment` Excluded / `No online payment` / quote `We don't need online payment.` yields one scope change: `key: "onlinePayment"`, kind `contradiction`, `conflict: true`, `previousQuote: "We don't need online payment."`, `support: "supported"`.

## 4. Built-in sample limits and unverified areas

- Rules mode is a deterministic keyword/sentence fallback, not AI parity. Counts differ across samples because the extraction is pattern-based. It can misclassify a topic when words overlap and it never reads attachments.
- The four samples are static data duplicated intentionally in backend and frontend (same text, different display order). Production logic does not require a fixture match; any 20–20,000 character request goes through the engine, and in AI mode even the sample text is sent to the provider rather than short-circuited.
- The pottery studio fixture wording is inferred in this repository; the original wording was not supplied.
- AI/provider extraction on these requests has **not** been run against live Gemini or Groq credentials. Provider behaviour was verified only with mocked adapters in unit/route tests. See [ai-disclosure.md](ai-disclosure.md) and [progress.md](progress.md).
- Deployment, live URL behaviour and Lighthouse results are not verified. See [deployment.md](deployment.md).
