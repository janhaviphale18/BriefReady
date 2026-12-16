# Benchmark reference answers

These are the reference answers for the required demo, captured from the deterministic rules engine. They are a reproducibility check, not an accuracy claim about AI extraction.

Run the backend with `LLM_MODE=rules` so no model call is involved:

```powershell
$env:LLM_MODE="rules"
npm --prefix backend run dev
```

```bash
LLM_MODE=rules npm --prefix backend run dev
```

Then open <http://localhost:3000/scope> and paste the request below. Every value in this document was produced by the running rules engine on 16 December 2026. The engine is deliberately conservative and its limits are listed at the end.

## 1. Demo request

> I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.

### Expected extraction

The rules response is `engine: "rules"`, `sample: true`, `saved: false`, with this notice:

> Sample request. Rule-based result only, not an AI call on your text. Configure an AI provider to analyse any request.

The response now carries 21 atomic facts. `decisionKey` groups a fact under an area, while `key` is the specific decision. A quote always appears in the request; an empty quote means the fact was not mentioned.

| # | Key | Decision key | Title | Status | Value | Quote |
|---|---|---|---|---|---|---|
| 1 | `booking` | booking | Booking flow | Unclear | A booking flow, enquiry or live slots | "Customers should be able to book tables soon." |
| 2 | `launch` | launch | Launch date | Unclear | A launch date | "Customers should be able to book tables soon." |
| 3 | `content` | content | Content supplier | Confirmed | Client supplies the menu | "We will provide the menu." |
| 4 | `style` | style | Visual style | Unclear | A visual direction, still undecided | "I want a modern website for my restaurant." |
| 5 | `onlinePayment` | payment | Online payment | Missing | Not decided | none |
| 6 | `pages` | pages | Pages | Missing | Not decided | none |
| 7 | `reviewDate` | reviewDate | Review date | Missing | Not decided | none |
| 8 | `promotionDate` | promotionDate | Promotion date | Missing | Not decided | none |
| 9 | `finishLine` | finishLine | Finish line | Missing | Not decided | none |
| 10 | `writtenContent` | content | Written content | Missing | Not decided | none |
| 11 | `privacy` | privacy | Privacy and legal pages | Missing | Not decided | none |
| 12 | `placeholders` | placeholders | Placeholder content | Missing | Not decided | none |
| 13 | `admin` | updates | Content admin | Missing | Not decided | none |
| 14 | `updates` | updates | Updates after launch | Missing | Not decided | none |
| 15 | `maintenance` | updates | Maintenance | Missing | Not decided | none |
| 16 | `contact` | contact | Contact route | Missing | Not decided | none |
| 17 | `notifications` | notifications | Notifications | Missing | Not decided | none |
| 18 | `hosting` | hosting | Hosting | Missing | Not decided | none |
| 19 | `domain` | hosting | Domain | Missing | Not decided | none |
| 20 | `seo` | seo | Search visibility | Missing | Not decided | none |
| 21 | `accounts` | accounts | User accounts | Missing | Not decided | none |

Reasons shown by the engine:

- Booking and launch: "“soon” leaves the outcome open."
- Style: "“modern” leaves the outcome open."
- Content: "A clear statement supports this."
- Every Missing row: "Not mentioned in the request."

The response keeps the legacy 12-row `requirements` summary and 11 fork cards for the Round 2 surface, but `/scope` builds the graph from `facts` when that array is non-empty. Each fact becomes one decision node; matching quote offsets are re-verified in the browser. No template deliverables or acceptance tests are attached at extraction time.

### Vague terms

| Phrase | Decision | Explanation |
|---|---|---|
| soon | `launch` | No date. "Soon" could mean next week or next quarter. |
| modern | `style` | A look, not a decision. Ask for a reference site you both agree on. |

### How Round 3 maps these labels

- Confirmed with a verified quote becomes `stated`.
- Missing and Unclear become `open`; missing facts are marked with the `template` origin so they appear under template suggestions, not client scope.
- Excluded becomes `excluded`.
- Nothing is approved. Content stays `stated` until a person presses Approve.
- Separate facts stay separate: for example `hosting` and `domain`, `contact` and `notifications`, and `admin` versus `updates` and `maintenance`.

## 2. Demo reply

> Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.

### Expected proposals

The rules response is `engine: "rules"` and contains exactly four proposals, in this order:

| Decision | Before | After | Quote | Reason |
|---|---|---|---|---|
| Booking flow | Unclear: A booking flow, enquiry or live slots | Confirmed: Customers choose a live time slot | "Customers must choose a time slot." | The client's reply states this directly. |
| Online payment | Missing: Not decided | Excluded: No online payment | "We don't need online payment." | The reply explicitly rules this out. |
| Launch date | Unclear: A launch date | Confirmed: Launch by 20 January | "Launch by 20 January." | The client's reply states this directly. |
| Visual style | Unclear: A visual direction, still undecided | Unclear: A visual direction, still undecided | "The design might be simple." | The reply is hedged or incomplete. |

The response also returns `scopeChanges` for the atomic fact keys and `openItems` for facts that remain missing, deferred or in conflict with an exclusion. The frontend prefers `scopeChanges` and falls back to the legacy `proposals` list.

The style proposal also carries the warning "Hedged or incomplete wording keeps this open. Ask a follow-up question." and the follow-up "Can you share a website whose look you like, and what you like about it?".

### Expected verdicts

Accept booking, payment and launch. Reject style. In Round 3 the accepted decisions become `stated` or `excluded`; they are not automatically approved. Review them in Label or Graph and press Approve on booking and launch. Payment is `excluded`, so it does not need approval.

After those verdicts the fact graph shows:

| Decision | Graph status |
|---|---|
| Booking flow | Approved |
| Launch date | Approved |
| Online payment | Excluded |
| Content supplier | Stated (approve it as well if you want a second agreed item) |
| Visual style | Open |
| The remaining atomic facts | Open or template-suggested |

Approving an open decision is blocked until its wording is edited, so the vague booking value cannot become agreed scope by accident. A fact that is still missing stays out of every normal simulator selector and appears only under "Suggested questions — not yet requested by client", where it can be dismissed.

## 3. Baseline v1

Freeze with any note, for example "Agreed after the second call".

Expected result:

- Version 1, parent version `null`.
- Approval record: the local display name (default "This browser") and the freeze time.
- Changelog: `First baseline.`
- Audit entry: "Baseline v1 frozen" with the node and relation counts.
- The Receipt tab separates agreed scope, open decisions, excluded scope, client statements, approved deliverables, proposed deliverables, approved acceptance tests, inferred items, template suggestions, evidence, approval, approval history and drift. Only approved decisions are listed as agreed scope; stated client facts are shown under their own heading.
- The receipt labels the run honestly: "Sample request. Rule-based result, not an AI call on the client text." The preview and the exported Markdown use the same sections.

## 4. Drift after the baseline

Paste this second message after freezing v1:

> We now want online payment too. Launch stays on 20 January.

Expected proposals:

| Decision | Before | After | Quote |
|---|---|---|---|
| Online payment | Excluded: No online payment | Confirmed: Online payment | "We now want online payment too." |
| Launch date | Approved: Launch by 20 January | Confirmed: Launch by 20 January | "Launch stays on 20 January." |

Accept only the online payment proposal. The Drift stage then reports **9 changes** since baseline v1:

- status: Online payment (excluded to stated)
- wording: Online payment (No online payment to Online payment)
- added: Payment step, Payment provider connection, and the payment acceptance test (3 items)
- relation: two `produces` and two `requires_test` relations (4 items)

The panel shows all 9 items. Accepting the launch proposal as well would add a status change from approved to stated and require approval again. The added deliverables are the online-payment variant, not the offline-payment variant, because the accepted outcome is "Online payment".

## 5. Guard rails to check by hand

| Input | Expected result |
|---|---|
| "Yes, that works." as the reply | No proposals. Notice: "A bare yes changes nothing. Ask the client to state which outcome they agree to." |
| A reply that reopens something you manually excluded | No proposal. The open items panel reports an exclusion conflict, and nothing is reopened until you decide. |
| A reply that reopens an exclusion the client stated | A change is proposed with a conflict warning, and accepting it is your decision. |
| A reply that defers a decision ("We will decide the booking flow later") | The change is classified as a deferral with its exact quote. Accepting sets the decision to deferred instead of agreed. |
| Clarify on a pending change | Recorded as `clarification_requested` with an audit entry. The graph does not change. |
| Edit then accept a pending change | The edited value is applied, the proposal is marked `edited`, and the reply quote stays on the record. |
| Accept a change while watching drift | The next baseline version is frozen; the earlier version stays readable and is recorded as its parent. |
| A request under 20 characters | Blocked before the call: "Add at least 20 characters so there is something to check." |
| A request over 20,000 characters | Blocked before the call: "Keep the request under 20000 characters. Split a longer thread into rounds." |
| An internal payroll system request | Accepted and analysed as website scope only. The UI states that internal business systems are not modelled. |
| Approve an open decision without editing it | Blocked: "Record the agreed answer before approving this decision." |
| Accept a change to an approved decision | Card warns "Changes agreed scope" and the action reads "Accept and re-approve". |
| Reload the page | The project, stage, draft text and display name are restored from IndexedDB. |
| Freeze without any approved item | Blocked: "Approve at least one decision before freezing a baseline." |

For the payroll example the rules engine returns 10 Missing decisions, no vague terms and 10 fork cards. The UI notice is the product behaviour under test; the exact rules result is not a useful benchmark because the request is outside the website domain.

## 6. Rules-mode limits

Rules mode is a deterministic fallback, not AI parity. Known behaviour:

- It uses keyword and sentence matching. A phrase can trigger the wrong decision. For example, "Quick update: launch moves to 15 March" also proposes an Updates-after-launch change.
- It can keep a clear answer open when the sentence looks hedged, and it can miss an answer that is split across several sentences.
- It returns template fork cards, not request-specific reasoning.
- It never reads attachments and never models internal business systems.
- It does not choose between the two plans. The user chooses.

The UI labels every rules result "Rules engine · limited extraction" or "Sample request · rules engine". It never presents a rules result as an AI call.

## 7. Not benchmarked

- AI extraction accuracy. No held-back labelled set has been scored, so no precision or recall number is claimed.
- Gemini or Groq response quality on these exact prompts. A live run can differ from rules mode and between model versions.
- Deployment behaviour. Vercel deployment is manual and unverified; see [deployment.md](deployment.md).
