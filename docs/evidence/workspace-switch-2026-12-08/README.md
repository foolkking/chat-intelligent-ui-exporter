# Workspace switching / 0.3.21

2026-12-08 (+08:00). Baseline: `2fa39906d0e3e5693978d12643f167d84f007a7f`.

## Findings and bounded changes

- The overlay already retained library/import iframes and the outline model. Do not replace that architecture.
- A warm library activation revalidated remotely, then replaced every row. Reconcile by stable conversation identity and row inputs instead; retain unchanged nodes, focus and scroll. Changed/new/deleted items still update, and errors do not clear the existing list. Returning to the library still performs a read-only freshness check, not a full page reload.
- Cold frame startup fetched packaged classic scripts one at a time. Queue those fixed resources together with `async=false`, preserving dependency execution order and the existing single-use frame grant. No remote code, permissions or new persistent caches.
- Initial import discovery exposed the legacy source chooser before the automatic ChatGPT source resolved. The chooser now starts hidden; a single transient loading line covers discovery. Success opens the existing conversation list; failure/absence/ambiguity reveals the existing usable source chooser. No implicit import authorization.

## Verification and retained failures

Three new deterministic regressions failed on the baseline (0/3): unchanged-row identity, cold resource queueing, first-import chooser flash. The first fixed targeted run passed 84/84. Added failure-path coverage verifies that discovery failure does not leave a permanent loading state.

Full command: `node --test --test-force-exit tests/*.test.cjs` (unchanged npm test command).

1. First full run: 624 passed, 1 failed, 63 existing private-fixture skips. The new failure test expected the wrong English phrase. Corrected it to assert the exact existing user-friendly error sentence; production wording was not changed.
2. Next full run: 624 passed, 1 failed, 63 existing skips. The untouched card validation performance gate measured **6.06 ms/card** against its existing **<5 ms** threshold. This is retained as a local timing failure, not dismissed as proof of correctness.
3. Same-input full rerun: **625 passed, 0 failed, 63 existing skips**, 27,901.5642 ms. No threshold, assertion semantics, test concurrency or skip policy was relaxed. Exact-commit CI remains an independent delivery gate.

## Built-in browser check

Real packaged HTML/CSS/JS with synthetic extension/Reader adapters at loopback; no real account or imported conversations. Source discovery was deliberately delayed 1,500 ms.

- Cold import visibly showed only “正在读取对话…” before the conversation list, not the old source-selection page.
- Library → import → library → outline → keyboard return to import retained the checked conversation and both original frame documents. Two frames in total; no observed old-step flash. The unchanged first library row retained identity before adding a new item.
- A synthetic Reader-side new conversation, with no push notification to the plugin, appeared after returning to the library. The first-row identity metric becomes false here **by design** because the newly inserted row is first; this is not evidence of a full rebuild.
- 1,231 × 871 viewport; compact ~360 × 680 popup, import/library content width 358 px. No horizontal overflow observed. Existing dark theme/layout and tab keyboard controls retained.
- Screenshot: [warm library with a new Reader item](library-warm.png). Machine observations: [browser measurements](browser-measurements.jsonl).

The synthetic outline contains no real long-conversation index. These checks do **not** establish real ChatGPT long-conversation speed, real account authorization, Chrome extension reload, or production import acceptance; those remain user validation. No fabricated timing improvement percentage.

## Exact CI and desktop delivery

`630d6d195f176e4933adbc2846017d2e42f8ebfb`, run **48076574632 / attempt 1** succeeded.
The concurrent main runner reported 618 passed / 0 failed / 63 existing skips.
Its force-exit behavior ended the navigation file before seven final cases; the existing
independent navigation gate executed **46/46**, including all seven, with zero skips,
and the exact-results verifier passed. Offscreen/uploaded-card and both two-tab gates passed.
This distinction is retained rather than claiming 625 tests in the main CI process.

Instance ZIP normalized to the exact neutral CI checksum, without expanded permissions.
Desktop folder and ZIP: **0.3.21, 69 independently read-back files**, preserving 0.3.20
rollback and all Chrome storage. User Chrome reload remains pending.
[Machine delivery receipt, hashes and rollback](delivery.json).
