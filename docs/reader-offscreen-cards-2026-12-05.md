# Reader plugin 0.3.15 — normal-isolation offscreen card capture

## Scope and evidence

Base `9b56af3a6546e2b5bacc7bf0720a77aced58016d`, branch
`codex/plugin-offscreen-cards-1205`. Only plugin code is changed. Reader service,
schema, canonical import contract and production data are unchanged.

The supplied raw export was read in memory only. No private body, message ID,
program, URL or screenshot is in this repository. The original source is unchanged.
This is a local replay of real input, **not** a real ChatGPT account capture or
production Reader committed acceptance.

### Confirmed cause, not a timeout hypothesis

1. Read-only inspection of affected received packages found no PNG members at
   upload time; Reader was not dropping existing image assets.
2. Normal Chrome 158.0.8127.37 with sandbox iframe isolation: the last twelve
   complex source replies produce **0/71** PNGs. All 71 raster attempts fail at
   the upstream `snapshotPng` zero-layout check. Making the iframe opaque/visible
   makes no difference. No debugger is attached to the offscreen host.
3. The prior Puppeteer 25.14 defaults added
   `--disable-features=IsolateSandboxedIframes`. Removing that override exposes
   the failure; the same old code succeeds when isolation is disabled. Previous
   browser passes did not cover the user's normal Chrome execution environment.
4. Deterministic synthetic regression fails the same PNG assertion on the exact
   0.3.14 base, then passes on this implementation, without disabling isolation.

## Minimal adaptation and comparison with the original ZIP path

Reference remains MIT upstream `letheli710/chat-intelligent-ui-exporter`, pinned
`0a37146972131288645f2a4638fb0af5c2472bac`. No search engine or new third-party
dependency was used. Its `fast-content.js` ZIP path, `sandbox.js` and
`dil-render.js` supply segmentation, component rendering, readable words,
alternate-state recovery and the foreignObject PNG approach. A foreground
export sandbox does not establish offscreen OOPIF layout support.

| File | Change / invariant |
| --- | --- |
| `reader/static-sandbox.js` | Source evaluation stays in the opaque, terminable Worker. Existing segment/text/state handling remains. Send only generated inert markup to layout, never compiled programs or a callable tree. Static AppBlocks preserve html/body classes, styles and selectors; no authored JS. |
| `reader/static-raster.js` | Disposable same-origin **script-disabled** frame supports actual offscreen layout. `sandbox=allow-same-origin` never includes `allow-scripts`. Strict CSP denies script, network, forms, object and base changes. Inert template parsing precedes tag/attribute stripping. Keep original 720px card layout, 2× raster and 24M-pixel guard. PNG → owned OPFS → original archive/upload path. |
| `reader/static-capture.js` | Private one-use MessageChannel RPC, single in-flight raster, finite typed ID, cancellation and source guard, no late asset writes. Frame/port removal cancels layout work, independent 5-second layout bound within existing per-segment deadline. |
| `reader/host.html`, `reader/center.html` | Both actual background saves and local-export imports load the same adapter. No content-script renderer injection or public rendering endpoint. |
| `scripts/package-reader.cjs` | 0.3.15, one extra internal file; same extension ID, API permissions, origins and manifest sandbox policy. |
| browser regression + CI | Explicitly enable sandbox iframe isolation; no offscreen debugger, no `--no-sandbox`, no isolation bypass. Package bytes are exercised through single/append/batch/text-only actual capture/upload wire with synthetic HTTP. |

Four independent original/Reader card raster comparisons retain identical
dimensions and **zero changed pixels**. Searchable card text, folded notes,
alternative states and originals remain in the ZIP. Progress remains in the
existing compact controls; no new permanent diagnostic panel.

## Review and tests

Node 24; installed Chrome 158.0.8127.37; Edge 158.0.4370.45;
Puppeteer-core 25.14.0; no dependency changes.

```text
node --test --test-force-exit tests/*.test.cjs
node scripts/reader-offscreen-cards-check.cjs
node scripts/reader-static-cards-check.cjs
READER_STATIC_UPSTREAM=<pinned checkout> node scripts/reader-card-zip-check.cjs
READER_STATIC_UPSTREAM=<pinned checkout> node scripts/reader-native-capture-check.cjs
```

Set TEMP/TMP to the approved task root first. Windows offscreen test uses real
installed Chrome with normal isolation; CI uses runner Chrome and runner temp.
The test-only runtime bridge is never packaged for distribution.

- Full Node: **626 total / 563 passed / 0 failed / 63 pre-existing private-fixture
  skips**. New tests cover typed raster replies, cancellation/late pixels,
  rejected raster, immutable security boundary and both packaging surfaces.
- Normal-isolation offscreen gate: **13 checks**; actual PNG and message ownership
  in single/append/batch uploaded ZIPs; intentional text-only omission; twelve
  sequential segments; static AppBlock and body styling; blocked scripts/network;
  cancellation and zero leaked frames. Not a server committed receipt.
- Existing real-browser suites: static **29**, upstream ZIP **6** plus **4**
  upload modes, native lifecycle **12**. No thresholds/assertions weakened.
- Supplied source: **146** DIL-bearing messages, **246/246 PNGs**, zero unavailable
  preview placeholders. **6** replies retain existing partial-content flags
  (unchanged from the working foreground/isolation-disabled reference); absence
  of originals or unsupported components is not falsely marked complete.
- Synthetic raster images visually inspected: Chinese choice labels, selected
  state, numeric values, date/slider and table all visible. No private pixels saved.

Review found and corrected static AppBlock body styling loss during the layout
move; a pixel-level background/class-selector regression now covers it. Direct
malicious markup remains unable to run script, navigate, or make probe requests.

Failures retained: baseline 0/71, visible-frame 0/2; synthetic baseline fails PNG
gate; full-1 has two old-version expectation mismatches (updated to 0.3.15);
full-2 has the unchanged 5ms HTML-validation gate at 5.17ms while the separate
browser suites also ran. Full-3 passes without overlapping browser workloads;
the Node suite's existing internal parallelism and 5ms gate are unchanged.
Failed logs remain in the approved task directory; summary evidence is included.

## Delivery and manual acceptance boundary

Exact revision CI and desktop installation are separate gates, recorded in the
delivery receipt only after completion. Do not use prior CI or these local runs
to certify an arbitrary later commit. No Reader deployment is required.

After desktop replacement, reload Chat Reader in `chrome://extensions`, refresh
ChatGPT and resave a formerly failing conversation with attachments enabled.
Verify inline card PNGs, folded searchable words, original files and final Reader
committed status. Repeat selected append or batch as appropriate. Already saved
image-less records cannot acquire missing PNGs merely by reloading this extension;
an explicit save/update is required, subject to existing source/branch decisions.

Native ChatGPT animations with no source/pixels, dynamic AppBlocks that require
authored script, unsupported components and unavailable originals retain their
previous explicit partial behavior. This fix does not claim every interactive
runtime can be reproduced from raw JSON alone.
