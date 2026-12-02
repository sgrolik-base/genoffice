# GenOffice Presenter Tools Implementation Plan

> **For agentic workers:** Execute task-by-task with TDD and an independent final review. Independent speaker-note work may be delegated under superpowers:dispatching-parallel-agents; root owns all integration files.

**Goal:** Add temporary live text/shapes, configurable drawing/highlighter tools and selective private-note emphasis to a maintainable custom GenOffice Presenter build.

**Architecture:** Reuse the standalone slides app, existing presenter/audience IPC and session transaction/save pipeline. Keep normalized live annotations in renderer session state; persist only explicit speaker-note formatting changes. Build a separately identified per-user app and a manual upstream merge/test/build path.

**Tech Stack:** TypeScript, React, Electron, existing npm workspaces, Vitest, electron-builder, PowerShell.

**Spec:** docs/superpowers/specs/2026-12-01-presenter-tools-design.md

## Global Constraints
- Base v0.13.886, c57dc1a2a20a2af38cdaeedb536d86960d7eb382; work on custom/presenter-tools.
- Temporary slide overlays never write PPTX, autosave, AI or localStorage. Keep per-slide overlays for the current show; exit discards them.
- Pen + highlighter with three widths; rectangle, ellipse, line, arrow; pasted plain-text overlays; yellow plus real color wheel.
- Private notes support selected bold/italic without stripping untouched notes or existing unrelated XML properties.
- Official suite remains installed; no automatic update polling/installation, scheduled tasks or daemons. Respect MDM/security blocks.
- Follow CLAUDE.md theme tokens and i18n conventions. No unrelated refactoring.

## Review Focus
- Typing/pasting multiline Czech text and emoji must not navigate/black out slides (Task 1/3 UI checks).
- Reversed drag geometry and different audience aspect/scale must preserve arrow direction and widths (Task 1 geometry/sync tests).
- Audience window attaching after drawing must receive the latest snapshot; notes remain private (Task 3 sync tests).
- Notes selection crossing run/paragraph boundaries must preserve unselected XML/format and survive save/reopen (Task 2 engine tests).
- Update conflicts, dirty worktrees and failed tests must stop before packaging/install (Task 4 script checks).

### Task 1: Temporary annotation model, rendering and compact tools
Files: create apps/slides/src/shared/show-annotations.ts; renderer/show-annotations.ts; components/ShowAnnotations.tsx; components/ShowColorWheel.tsx; tests/show-annotations.test.ts; tests/show-color-wheel.test.ts. Root owns these and renderer/styles.css.
Interfaces: shared ShowAnnotation union for stroke/highlighter (points), rectangle/ellipse/line/arrow (start/end), text (position,text,fontSize), all normalized geometry with color and reference-scale width. Pure annotation history supports commit/update/undo/clear. Canvas/tool controller is shared by presenter and normal slideshow.
- [ ] Write and run failing tests for per-slide undo/clear, backwards drags, clamping, color-wheel HSV↔hex and stroke scaling.
- [ ] Implement the minimal data model and wheel functions; rerun focused tests.
- [ ] Implement text paste/type placement and drag, drawing, palette/wheel, three widths, undo and clear. No persistent document/API writes.
- [ ] Test actual DOM text focus, paste and pointer gestures; ensure text is rendered as text, never raw HTML.

### Task 2: Selective speaker-notes emphasis
Owned independently by notes implementer: packages/pptx-engine/src/notes.ts, its index exports, tests/notes-emphasis.test.ts; apps/slides/src/renderer/components/PresenterNotes.tsx and tests/presenter-notes.test.ts only. Root owns IPC/preload/main integration and all shared CSS.
Interfaces: getSlideNotesFormatting(archive, slidePath) returns {text,runs:[{start,end,bold,italic}]}; formatSlideNotesRange(opened,slideIndex,start,end,{bold?,italic?}) returns boolean. Offsets are UTF-16 in the existing plaintext notes contract, including paragraph newlines. Preserve original XML/rPr outside selected emphasis; do not rebuild all notes. PresenterNotes receives formatting plus labels and onFormat(start,end,patch); selection formatting only, no full text editor required.
- [ ] Write/run failing tests: selected substring gets bold, neighboring text unchanged; italics crossing existing runs; XML-special/Czech/emoji text; save/reopen; untouched notes bytes; unrelated run properties preserved.
- [ ] Implement the helpers and exports without changing old getNotes/setNotes behavior; focused suite green.
- [ ] Add selectable private notes view and B/I controls preserving selection; test selected offsets and correct toggling. Existing whole-pane A+/A- stays outside this module.

### Task 3: Integrate both show modes and audience sync
Files: modify PresenterView.tsx, SlideShowView.tsx, AudienceView.tsx, ShowInk.tsx as needed; shared/ipc.ts, preload/index.ts, main/presenter-show.ts and slides-main.ts; minimal i18n keys; tests/presenter-annotations.test.ts and notes IPC tests.
Interfaces: add a typed annotation snapshot to presenter/audience show messages and late audience-ready state. Add get-notes-formatting / format-notes-range IPC backed by existing sessionTxn/undo/markMetaDirty path (formatting operation must be transaction safe). Renderer notes component only calls the formatting API. Never put note text in annotation messages.
- [ ] Write/run failing snapshot and shortcut-focus tests.
- [ ] Integrate shared live tools into presenter and normal show; ensure gestures do not trigger navigation and keep laser/blackout functional.
- [ ] Integrate note formatting API and UI; verify autosave/current notes refresh behavior.
- [ ] Run focused suites, existing show-keys/notes tests, slides/pptx-engine typecheck, lint/format and build.

### Task 4: Package, publish, upstream update path and install
Files: create custom presenter electron-builder config plus scripts/build-presenter.ps1 and update-presenter.ps1; add mods/PRESENTER-TOOLS.md; tests for deterministic update preflight where meaningful. Do not edit the official shell release config.
Interfaces: build script produces a versioned standalone GenOffice Presenter artifact and manifest (upstream/custom SHA, artifact SHA256, test result). Update command accepts an explicit vX.Y.Z tag, requires clean worktree, fetches/merges on an upgrade branch and stops on conflicts/test/build failure. No implicit installation.
- [ ] Validate dirty/tag/conflict/failure behavior before implementing update mutations.
- [ ] Build with unique app identity/product/executable/version and no default-association takeover; preserve rollback build.
- [ ] Publish source changes to the verified sgrolik-base/genoffice fork via connector Git Data if terminal auth remains unavailable; verify remote contents and commit.
- [ ] Independent full-diff review; fix material issues with regression tests, then run focused checks once more.
- [ ] Install the separate per-user custom app within the user's authorized scope; launch/open a fixture and verify actual UI if available. If Windows blocks it, stop without bypassing and report exact limit.
- [ ] Update Done Work guide/index/change log and preserve installer/evidence. Distinguish tests/build/process-launch from visible UI and real external-display verification.
