# Foundation reconciliation gate — closure record

**Status:** Closed for implementation of the [first vertical slice](../plans/first-slice.md), with the visual-asset and brand-export items below explicitly deferred. **Date:** 2026-12-28. **Baseline:** `main` at `3b895be` (foundation PR #1 merged).

This record closes the foundation reconciliation gate in [ROADMAP.md](../../ROADMAP.md). It does not claim that missing artwork was recovered. It records what exists, what does not, what was decided and what remains a bounded follow-up.

## Outcome

The product direction, requirements, architecture boundaries and recovered design decisions are clear enough to start one manual end-to-end slice. The approved interactive walkthrough source, approved walkthrough screenshots and final Canva brand exports are **not** in the repository. They were not recovered during this review and are not treated as approved assets.

Those missing assets do not block the first slice because the slice adds no final brand artwork, tokens, fonts, templates or product screenshots. It tests the canonical document model, local save and reopen, real page preview and print-to-PDF.

## Remote and concurrent work checked

| Item | State at review | Effect on this record |
| --- | --- | --- |
| `origin/main` | `3b895be`, merged foundation PR #1 | Starting point for the gate and plan |
| Foundation PR #1 | Merged | Reviewed through the committed documents and history |
| PR #5, public repository quality and brand assurance | Open on `chore/public-repository-qa` at `c6690c5`; not merged | Reviewed; not assumed as part of this baseline. It documents login-gated Canva links and missing walkthrough artwork separately |
| PR #2, coding-agent skills | Open, documentation only; stacked on the old foundation branch | No runtime overlap |
| PR #3, Developer Hub | Open, documentation only; stacked on the old foundation branch | No runtime overlap |
| PR #4, unattended development proof of concept | Closed, not merged | No effect |
| `design/thoth-icon-library-v2` | Branch only; candidate archive, not on `main` | Confirms the rejected AI Review SVG and unapproved icon candidates must not enter the application |
| `automation/unattended-poc` | Branch only; closed draft PR | No effect |

## Gate checklist

| Gate requirement | Evidence reviewed | Result |
| --- | --- | --- |
| Review the existing foundation PR | PR #1 is merged at `3b895be`; [PRODUCT.md](../../PRODUCT.md), [SPECIFICATIONS.md](../../SPECIFICATIONS.md), [ROADMAP.md](../../ROADMAP.md), [ADR-0001](../decisions/ADR-0001-product-direction.md), [architecture](../architecture/overview.md), [walkthrough](../design/walkthrough.md), [brand guidance](../assets/brand/README.md) and [research register](../research/evidence-register.md) were read | **Complete.** The documents agree on manual-first authoring, canonical-model-first build order, open editor-engine decision and honest capability status |
| Recover approved walkthrough source and visual assets | No interactive walkthrough source or approved image exports exist in the checkout. The walkthrough document records recovered text and journey contracts only. The original Canva links require owner access | **Not recovered; deferred.** No screenshot, prototype or image was reconstructed. See CF-01 |
| Reconcile product and architecture decisions | Decisions are recorded below and mapped to the [first-slice plan](../plans/first-slice.md) | **Complete for this slice** |
| Verify the Canva brand exports | The owner-held Canva brand kit is authoritative. Approved vector masters, logo variants, typography and icon exports are absent. The existing raster logo is present and unchanged; the repository banner is a repository-only asset | **Unable to verify exports; deferred.** The existing logo and banner are preserved. See CF-02 |
| Record a baseline for implementation | Source inventory, requirement status and command results are recorded below | **Complete.** The baseline includes existing lint and lockfile failures |
| Create bounded implementation work | The [first-slice plan](../plans/first-slice.md) defines issue-ready work packages S0–S5 | **Complete as a written plan.** No GitHub issues were created by this change |

## Decisions that reconcile the current repository

| Area | Observed position | Decision for the first slice |
| --- | --- | --- |
| Document model | The prototype has hardcoded editor content and no canonical document model | Build the versioned canonical model first. Stored documents must not use BlockNote JSON or another editor's private format. The canonical model is the only saved source of truth |
| Editor engine | BlockNote 0.22 is installed and its final selection is **open** in [editor-engine.md](../architecture/editor-engine.md) | Use the installed BlockNote only through a narrow, replaceable adapter for the slice. This is a spike choice, not engine approval. If the adapter cannot preserve IDs, undo or supported content, stop and evaluate before coupling storage to it |
| Theme | The prototype uses a vivid emerald/lime accent. The recovered design correction specifies a blended navy and forest direction with paper and mist light surfaces | Do not restyle the application in this slice and do not claim brand-token compliance. Use the existing shell without adding new brand assets or fonts. Final UI tokens remain deferred pending approved exports and owner review |
| Navigation and pages | `DocumentThumbnails.tsx` creates one tile per heading, labels it as a page and lets drag reorder tiles without changing the document | Keep outline navigation separate from real page thumbnails. Page thumbnails must render pages produced by the page-layout model. Remove the fake tile reorder from the Pages view |
| Knowledge panel | `NeuralBrainViewer.tsx` draws generated nodes and edges and has no stored records | It is not Seshat. Do not add records, links or production Seshat claims in this slice. Seshat stays outside the slice |
| Save and export controls | The header shows Save and Export icons without handlers | Wire Save and Export for the slice. Hide or disable any other control that still has no function rather than leaving a false affordance |
| AI | No component-aware proposal or review path exists | Keep the slice fully manual and usable without AI, accounts or network access |
| Public design references | Several Canva links return a login page to visitors; PR #5 proposes replacing those public links with local documentation | This change does not depend on PR #5 or copy its files. The closure record uses repository-relative references only |
| Research and templates | All research sources remain gated candidates; no template profile is validated | Do not add templates, profile rules or external research claims in this slice |

## Journey coverage

The [walkthrough handoff](../design/walkthrough.md) defines five P0 journeys. The first slice covers only the parts below.

| Journey | Coverage in the first slice |
| --- | --- |
| J01 — start and reach an editable document without mandatory AI | Partial: create a blank document directly, without sign-in or AI |
| J02 — create, choose type and style, set page properties, edit and save | Partial: fixed general document with fixed A4 page settings; no type, style or page-settings chooser |
| J03 — Create ↔ Design linked content | Not covered |
| J04 — Seshat evidence round trip | Not covered |
| J05 — save, recovery and versions | Partial: explicit Save, reopen after refresh, visible save states and stale-revision rejection. Autosave, crash recovery and version history are not covered |

## Implementation baseline — 28 December 2026

### Repository and tools

- Branch: `freebuff/72554873bf01ea2508248f1d`, started from the fetched `origin/main` commit `3b895bec8bf3587482001ec4ac8008e759009347`.
- Existing application: Vite 5.4, React 18.3, TypeScript 5.8, Tailwind 3.4, BlockNote 0.22, React Resizable Panels and React Three Fiber.
- Runtime used for the check: Node `v24.22.1`, npm `11.19.1`, Bun `1.3.14`.
- Requirement register: 25 requirements, all still `Planned`; none is marked `Implemented` or `Verified` by this record.

### Source inventory

| Source area | Observed baseline |
| --- | --- |
| `src/components/PaperEditor.tsx` | Hardcoded heading and paragraph demo; scroll position updates the active heading section |
| `src/components/DocumentThumbnails.tsx` | One placeholder tile per heading; drag only reorders tiles; no page measurement |
| `src/components/NeuralBrainViewer.tsx` | 40 generated nodes and 60 generated edges; no source records |
| `src/components/ThothHeader.tsx` | Search, Save, Export and Settings icons have no handlers |
| `src/contexts/WorkspaceContext.tsx` | Active section, section count and scroll request only |
| Document, storage, layout and export modules | None exist on `main` |

### Commands actually run

| Check | Result | Details |
| --- | --- | --- |
| `npm ci` | **Failed** | `package-lock.json` is out of sync with `package.json`; direct dependencies including BlockNote, Three.js, dnd-kit and Vitest are missing from the lockfile. No lockfile was changed |
| `bun install --frozen-lockfile` | **Passed** | 788 packages installed from the existing Bun lockfile |
| `npm run lint` | **Failed** | 3 errors and 8 warnings. Errors: empty interfaces in `src/components/ui/command.tsx:24` and `src/components/ui/textarea.tsx:5`; `require()` in `tailwind.config.ts:97` |
| `npm run test` | **Passed** | 1 test file, 1 placeholder test in `src/test/example.test.ts`; no application behaviour is covered |
| `npm run build` | **Passed** | Production build completed. Warnings: CSS `@import` order in `src/index.css`, a BlockNote/ProseMirror `__serializeForClipboard` export warning, JavaScript chunks over 500 kB and old Browserslist data |

No browser session, UI interaction or PDF check was part of this baseline. The test and build results above are baseline facts only; they are not acceptance evidence for any product requirement.

## Carry-forward register

| ID | Item | Trigger or owner | Blocks first slice? |
| --- | --- | --- | --- |
| CF-01 | Recover approved interactive walkthrough source and image exports, with source, version, rights and concept/implemented status | Owner/design; before any product screenshot or walkthrough UI claim | No. Screenshots are not used as product imagery |
| CF-02 | Obtain approved logo variants, typography, vector icons and final UI tokens from the authoritative Canva kit | Owner/brand; before brand restyle, custom-font work or icon replacement | No. The slice preserves the existing mark and adds no final brand assets |
| CF-03 | Agree one package manager and lockfile; fix the 3 existing lint errors | Before feature pull requests; see S0 in the slice plan | **Resolved 28 December 2026 by S0.** Bun 1.3.14 is the package manager and `bun.lock` is the single canonical lockfile. The npm and legacy binary Bun lockfiles were removed without dependency upgrades. The 3 lint errors were fixed. See [S0 in the first-slice plan](../plans/first-slice.md) |
| CF-04 | Decide the long-term editor engine and record the ADR | Milestone 04 or earlier if the BlockNote adapter fails an acceptance check | No for the bounded adapter spike |
| CF-05 | Decide the long-term page-layout and direct PDF engine and record the ADR | Before replacing browser print-to-PDF or claiming broad layout/export fidelity | No for the print-to-PDF slice |
| CF-06 | Review and merge or close PR #5 separately | Owner/reviewer | No. This record does not depend on its files |

## Exit rule

The gate is closed for the bounded work in [the first-slice plan](../plans/first-slice.md). Reopen it before work that needs final brand artwork or tokens, approved walkthrough screenshots, a change to the architecture boundaries, or a long-term editor, layout or PDF engine commitment. Missing optional artwork must not be silently recreated.
