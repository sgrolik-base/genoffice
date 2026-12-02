# GenOffice Presenter Tools — design

Date: 2026-12-01. Base: official v0.13.886, c57dc1a2a20a2af38cdaeedb536d86960d7eb382.
Status: implementation authorized by the explicit user fork/add/install request and saved temporary-overlay choice. No separate design approval is claimed.

## Intent
The user wants to present an agent-created PPTX and add live pasted text, basic shapes and colored marks without leaving the presentation. Speaker notes should allow emphasis on selected important words. Keep the controls compact. Maintain this feature on a source fork across future upstream releases.

## Confirmed decisions
The user chose temporary overlays in review round scope-1 at 2026-12-01T16:05:14+0100. Their added requirements: text as an overlay, yellow, and a color-wheel choice. Pen thickness and a highlighter were also explicitly requested. Live overlays must not change the PPTX.

## Approaches considered
1. Temporary live overlays — selected by the user. Changes remain in the current show session and are mirrored to the audience.
2. Live overlays with an explicit Save to deck — optional persistence, more controls and save paths; not selected.
3. Immediate permanent slide edits — modifies the PPTX while presenting; not selected.

For distribution, the proposed engineering choice is the existing standalone slides app, branded GenOffice Presenter, installed alongside the official suite. It contains the upstream slide editor and our presenter changes, without rebuilding the unrelated spreadsheet Rust engine. This packaging choice is a proposal, not a prior user decision.

## Live overlay controls
Use one compact toolbar in Presenter View and normal full-screen slideshow. Groups: pointer/text, drawing tools, shapes, styling, undo/clear. Presenter-only controls are not mirrored to the audience.

- Text: click to place a text box and type or paste plain text with Ctrl+V. Pasting outside a text field creates a text overlay on the current slide. Text uses the selected color; a small text-size choice is available. Drag a text overlay to reposition it. Never treat pasted text as HTML or instructions.
- Drawing: pen and translucent highlighter, with three clearly labeled thickness presets. Highlighter has a fixed readable translucency, not an opacity editor. Thickness scales with the slide, so presenter and audience see matching marks.
- Shapes: rectangle, ellipse, line and arrow, created by dragging. Shapes are outlines; no layering panel, gradients or shape library.
- Colors: a short palette including yellow, red, blue, green, white and black, plus a real hue/saturation color wheel with a brightness slider and hex field in one optional popover. Existing text-entry focus must survive styling controls.
- Correction: undo the most recent overlay action; clear the current slide, with undo restoring the cleared content. No full diagram editor.

Overlays are kept separately per slide when navigating within the current show. End show discards them. They are never put in PPTX, autosave, notes, AI prompts or the recent-file index. Presenter-to-audience messages carry normalized geometry, thickness, color, type and text. Late audience startup gets the current overlay snapshot. Pen/laser behavior, transitions, navigation and blackout remain functional.

## Speaker notes emphasis
The existing plain speaker notes are the default source. Add selective bold and italic controls for highlighted words, not only whole-pane styling. Existing A+/A- remains the overall reading-size control. Notes stay private to the presenter; neither their text nor formatting is sent to the audience overlay.

Proposed persistence: store selected-word emphasis as standard PPTX notes run formatting, so it survives reopening and remains usable outside this fork. This is separate from the explicitly temporary slide overlays. Read existing rich runs; do not strip existing formatting just by opening the file. Only a deliberate notes edit changes notes. Preserve the plaintext getNotes/setNotes contract for old callers. Saving and undo must use the existing session transaction and autosave path; no sidecar or global document rewrite.

## Architecture and scope
Extend the existing renderer annotation layer and presenter IPC rather than introduce another process. A small shared annotation state/render/toolbar module serves PresenterView, SlideShowView and the read-only AudienceView. Pure geometry and history functions are tested independently; UI tests cross the actual interaction surface. Extend notes read/write at the existing notes seam. Follow upstream formatting and source conventions. No new runtime service.

Typed text and pasted text must not trigger slideshow shortcuts. Escape cancels text editing before an unrelated global show action. Pointer gestures must not advance slides. No screenshots of slide contents as an editing substitute. No AI or API key is needed.

## Fork, build and future upstream updates
Keep upstream as the official repository and custom/presenter-tools as the feature branch. A local fork exists. The existing public GitHub fork sgrolik-base/genoffice has now been verified as forked from genspark-ai/genoffice; the connected GitHub tool confirms admin/push permission. Terminal GitHub authentication is stale, so publish through the connected GitHub Git Data tools if needed. The fork pre-existed this check; do not claim this task created it.

Build a uniquely named/versioned per-user GenOffice Presenter app, with its own user-data directory, shortcut and app identity. Do not replace the signed official GenOffice suite or its updater. A custom build will not have Genspark's signing certificate; do not bypass MDM or Windows security blocks if encountered.

Provide a repeatable, manually invoked update command that accepts an explicit upstream stable tag. It fetches that tag, checks for a clean worktree, merges on a temporary upgrade branch, stops on conflicts, runs the focused tests/typecheck/build, and produces a versioned custom artifact. It never silently installs a failed/untested build. Record upstream/custom commits, artifact hash and verification result. Keep the last working build for rollback. No scheduled tasks, automatic release polling, daemon or automatic host installation.

## Acceptance checks
1. In a slideshow, paste multiline Czech text and draw all four shapes in yellow and a wheel-selected custom color; nothing advances unintentionally. Pen/highlighter thickness differences are visible. Undo and clear work.
2. The audience sees the same overlay content at its own slide size; private notes and toolbar do not appear. A late audience view can catch up. Automated sync tests do not alone prove a real second monitor.
3. Selected speaker-note words can be bold/italic while surrounding words are unchanged; save and reopen preserve that formatting and plaintext. Untouched notes remain unchanged.
4. Temporary overlay drawing/text does not modify the source PPTX. Navigating away/back preserves session marks; ending the show discards them.
5. A separate custom build launches and opens a fixture PPTX. Record unit, typecheck, build and actual UI evidence separately. If native UI/MDM access blocks testing or installation, deliver the source/build evidence and label the unverified parts precisely.

## Builder choices
Exact filenames, state reducer shape, keyboard shortcuts and spacing may be decided by the implementer. Keep the color wheel custom code small and accessible. Reuse existing GenOffice rich-text helpers where appropriate. No speculative tools beyond this scope.
