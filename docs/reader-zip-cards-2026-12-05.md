# Reader 0.3.14 — Markdown ZIP cards and visible save stages

> Subsequent real-source regression found these Chromium runs disabled
> `IsolateSandboxedIframes` through Puppeteer defaults. They did not certify
> normal Chrome offscreen rendering. Keep this historical evidence; the failure,
> corrected boundary and explicit-isolation gate are recorded in
> [the 0.3.15 follow-up](reader-offscreen-cards-2026-12-05.md).

## Scope and pins

- Reader plugin base: `4a90e545d6e4e0825de656f803c0c99a8d42cb02` (desktop 0.3.13).
- Branch: `codex/plugin-zip-cards-1205`; Reader service/schema unchanged.
- Reference: **letheli710/chat-intelligent-ui-exporter**, SSH HEAD rechecked as
  `0a37146972131288645f2a4638fb0af5c2472bac`, version 1.3.7, MIT / 2026 letheli710.
- Exact entry: `extension/locales/zh_CN.js` `dock.zip.sub` = `.zip · 文字＋图片＋卡片`;
  `fast-content.js` `exportAs → run('zip')`, not HTML, PDF, or merely native animation capture.
- No search engine, browser GitHub CI, real account capture, production write or Reader deployment.
  Live Actions inspection and desktop replacement were separately authorized by the user.

## Root causes reproduced before edits

The installed renderer was missing upstream component and recovery code. A PNG existing did
not establish that choice labels, numeric values or computed text were preserved. Card images
were not prepared before rasterization; interpreter resources named only in UI constants were
not archived. Failed compiler recovery and alternate-state Markdown were incomplete.

Six synthetic inputs all fail content/resource comparisons on the 0.3.13 base:
choice props, resolved failed quiz, authored literal recovery, alternate math/code blocks,
date/slider/table controls, and an interpreter chart plus CSV named only in constants.
No user conversation was used. The original exporter was actually driven through its ZIP
button in its test harness, then independently compared with real Chromium rasterization.

## Focused review: click → saved result

| Original code / behavior | Reader adaptation and review result |
| --- | --- |
| `fast-content.js` `quickExport`, `load`, `assertCurrent`, `ids`, `exportAs`, `run` | Keep existing trusted click, device/target approval, source scope, branch, selection and generation. `source-control → source-actions → capture`; batch uses the same capture. No rendering during navigation. |
| `loadConversation` / `records` | Keep Reader's paginated, lazy byte-range source and full-content path. New `cardResources` discovers image URLs and exact interpreter paths from UI source/constants; excludes template-generated guesses. |
| `renderStatic`, `pictures`, `thumbnail`, `fetchImage` | Download original images once into this attempt's OPFS, bind by message ID, render small local copies. Only `https://images.openai.com/*` adds a narrow host grant; no credentials, redirects or generic fetch RPC. Interpreter files retain the existing authenticated source API. |
| `dil-render.js` `evaluate`, component handlers, `toMarkdown`, `toHtml` | Sync pinned component semantics including unknown prop text, radio choices, date controls, slider marks, flow, carousel and colSpan. Preserve native reference slots and legacy formula behavior. Default `toHtml` slider API remains compatible; PNG uses upstream layout. |
| `sandbox.js` `snapshot`, `segments`, `withImages`, `snapshotPng` | Same segmentation/layout/raster mechanism in private opaque sandbox. Compiled programs run only in a terminable Worker. Keep 24M-pixel guard, no-network CSP, literal SVG event stripping, cancellation and ownership checks. |
| `redrawCards`, `mergeSegments` | Up to three draw attempts per failed segment, same evaluated tree. Finished segments survive later failure; no successful PNG is replaced with another execution's frame. |
| `rescueMd`, `rescued`, `literalTexts` | Resolved questions/options/explanations and readable authored literals survive compiler failure. Text is escaped, not OCR/AI, and failed/unknown components remain partial. |
| `cardMarkdown`, `withVariants` | Ordinary prose stays prose; card PNG plus folded searchable text. Preserve alternate-state labels and complete math/code blocks; no line-wise deduplication. Recovered original image and CSV resources are retained. |
| `attachData`, `downloadFiles`, `downloadSandboxFiles`, dataframes | Original file bytes via existing source routes or exact local ZIP members. Stream/CRC/size/ownership checks remain. Failed streams preserve measured bytes but do not archive truncated files. |
| `shootLearning`, `captureLearning` | Retain previous bounded verified native viewport sweep, screenshot slots, cancellation and stable reading-anchor restore. Show native capture and restore phases. A non-current batch conversation or local export cannot invent missing native pixels. |
| `run('zip')` ZIP assembly and download | Adapt output to Reader's `conversation.md`, `reader/source.jsonl`, manifest and OPFS streaming ZIP, preserving body hashes, stable source paths and asset ownership. Reader upload is resumable/idempotent; original download-success is **not** Reader save-success. |
| Reader `host → upload → transfer-state` | Measured upload → received/processing → actual committed result. No new automatic approval of missing content, share changes or conflicts. |

### Intentional boundaries (not silently claimed as upstream parity)

- Upstream picture-list optional HTML/table layout and gallery strips are not introduced into
  Reader: complete card PNG, folded text and original files are retained instead.
- Source-authored AppBlock JavaScript, interactive HTML export, automatic public share creation
  and map tile/network execution are not adopted. Static AppBlock content is retained; scripts,
  missing map visuals or external dependencies make the result partial. No extra privileges to
  make these look complete. Raw compiled UI data is not uploaded.
- A local official export can only supply resources actually present in its archive. It cannot
  reproduce ChatGPT native animations without pixels. Missing resources remain explicit.
- The user's problematic real card was not provided as an inspectable source fixture. Real
  ChatGPT and final Reader committed acceptance remain user-owned, not inferred from these tests.

## Progress interaction contract

Reuse the current compact save status and each batch row. Do not add a persistent diagnostics
panel or a second progress card. State changes are immediate; same-stage measurements are
coalesced by the existing throttle (UI 300 ms, persistent host 900 ms).

`读取对话 → 核对来源 → 整理消息 → 接收附件 / 准备本条回答的卡片图片
→ 恢复卡片文字 → 渲染本条回答的卡片 n / total → 读取卡片其他状态
→ 保存本条回答的交互画面 → 恢复阅读位置 → 生成导入包 → 上传到 Reader
→ Reader 已接收 / 正在处理 → 已存入 Reader`

Optional stages appear only when that work occurs. Counts are **for the current reply**, not
a guessed conversation-wide denominator; processed cards are not necessarily successful cards.
No percentage without a real denominator, no fake timer. Card milestones contain only finite
enum stages and nonnegative integer counts, never body text, program, filename or URL. They do
not reset the renderer deadline; only completed segments prove progress. Final pending progress
is flushed before closing. Cancellation, source change, quota failure and partial content remain
separate from committed success. Text-only still recovers card words/states but does not draw PNGs.

## Review findings fixed

1. Unknown card props and failed code lost readable content: pinned upstream recovery adopted.
2. Images/CSV referenced only by UI data never reached the ZIP: resource pre-stage and exact
   source-owned mapping added to both live and official-export adapters.
3. Known card image fallback URLs produced false unidentified-asset warnings: only exact known
   references are discounted; unknown asset pointers still fail closed.
4. No feedback during compiler/raster work: private numeric progress now reaches single save,
   selected append, web batch, local archive, task ledger and ordinary compact controls.
5. Literal SVG event attributes could reach UI-thread layout: stripped before rasterization.
6. Original image timeout/truncation: bounded no-progress network wait, retained measured bytes,
   no truncated asset; cancellation remains separate.
7. Existing HTML validation <5 ms gate failed locally at 6.35 and 5.40 ms per card under parallel
   tests. Replaced repeated live-collection traversal with a single document-order tree walk.
   Every XML/tag/attribute/text check and the original **5 ms** assertion remains intact.

## Reproducible tests and remaining gates

Node 24; jsdom 26.1.0; Puppeteer-core 25.14.0; Edge 158.0.4370.45.
Set process `TEMP` and `TMP` to the authorized task directory before running.

```text
node --test --test-force-exit tests/*.test.cjs
READER_STATIC_UPSTREAM=<pinned local upstream> node scripts/reader-card-zip-check.cjs
READER_APP_LOOP_PROBE=1 node scripts/reader-static-cards-check.cjs
READER_STATIC_UPSTREAM=<pinned local upstream> node scripts/reader-native-capture-check.cjs
```

- Final local Node run: **621 tests, 558 pass, 0 fail, 63 pre-existing private-fixture skips**.
- ZIP comparison: **6/6**, including preserved complete alternate formulas and original files.
  Four real upstream/Reader card rasters: same dimensions, **0 changed pixels**.
- Actual single/append/batch/text-only capture/host/archive/upload wires with real Chromium card
  renderer: **4/4**; synthetic HTTP only, not production committed. Original downloads once.
- Static safety/OPFS/browser suite: **29/29**, including infinite compiler and AppBlock programs,
  SVG event strings, missing dependencies and cancellation. Network probe requests: zero.
- Native lifecycle suite: **12/12**, including source identity, viewport loading, cancellation,
  reading restore; independent upstream native raster also matches at zero changed pixels.
- Real compact progress screenshots: 375/900 px × light/dark, no horizontal overflow; synthetic
  runtime state. No claim of accessibility conformance or real account acceptance.
- Full-1 (4 failed), full-2/full-3 (1 failed each) and intermediate fixture corrections are retained
  alongside subsequent green runs. No gate/skip/timeout was relaxed to obtain a pass.

Evidence: [results and screenshots](evidence/zip-cards-2026-12-05/).
Exact commit CI, canonical checksum verification and desktop readback are separate delivery
gates; do not treat these local results as certification of a later revision.

### User acceptance after reloading the extension

Reload Chat Reader in Chrome extensions, accept the narrow image-host grant if asked, then
refresh ChatGPT. Save a previously failing conversation with attachments included. Verify
card-render progress, labels/options/values, PNG position, folded searchable words and original
images/files in Reader. Repeat via selected append and batch. Confirm only a Reader committed
receipt produces success; missing native pixels or unsupported content must not claim complete.
