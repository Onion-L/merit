# Decisions

Record a decision when a future maintainer will need its reason to choose between plausible alternatives. Keep each entry short. Include the date, the need, the trade-off and the obligation that follows. Mention only alternatives actually considered.

Keep decision numbers stable. To change a decision, add an entry and mark the earlier one superseded or narrowed. Entries apply unless marked otherwise. For writing and verification rules, see the [conventions](modules/conventions.md).

## Foundations

### D1 · A shared editor for macOS and the web

2026-11-27. Choose NSH to provide a native desktop experience and a web editor under the same product rules. Accurate text measurement was the deciding constraint. An editor that cannot predict where an A4 page ends cannot give a reliable preview.

### D2 · Portable, searchable PDF output

2026-11-28. Produce PDFs within Merit so that applicants can send a document whose typography travels with it and whose text hiring systems can read. Relying on browser printing would leave desktop users without an equivalent export. Accept the cost of maintaining font and PDF support across hosts.

### D3 · One layout for each résumé

2026-11-28. Readers trust the preview when deciding what fits. Give preview and paginated exports one authority over line and page breaks. Separate layout decisions for each output would require every typography fix to be repeated perfectly.

### D4 · Dark paper is a viewing preference

2026-11-28. A bright page can be uncomfortable in a dark workspace. Improve contrast for the writer while preserving the print appearance the recipient expects. A change of appearance must never repaginate the document.

### D5 · Style choices belong to the author

2026-11-28. A template offers a starting point. Trying another design must be reversible without reconstructing previous typography and spacing. Keep explicit style choices with each résumé.

### D6 · Complete translations

2026-11-28. Use Simplified Chinese as the reference for interface copy. Missing translations should block a change before users encounter them. Someone switching languages mid-session should never need to restart to see the new wording.

### D7 · Shared controls with platform behavior

2026-11-28. Build Merit's visual language on NSH's interaction primitives. Reimplementing focus, keyboard handling and modal behavior for each screen would make the interface harder to use consistently and expensive to maintain.

### D8 · Import without replacement

2026-11-28. Importing a file, including a backup, must create an independent résumé. A writer may be comparing revisions or recovering just one paragraph. Matching a name or a previous identity is insufficient permission to replace existing work.

### D9 · Fictional examples only

2026-11-28. A public sample may be copied into screenshots, reports and releases. Require invented identities, organizations and contact details. Exclude third-party portraits and private résumés from samples and fixtures. Earlier private sample material was removed from history on 2026-12-06.

## Workspace and maintenance

### D10 · Separate title and navigation

2026-11-28. **Superseded by D13.** A dedicated title area originally followed desktop window conventions and kept document navigation apart from system controls. It left too little room for actions at normal control sizes.

### D11 · Keep working documents private

2026-11-28, clarified 2026-12-06. Publish the maintenance rules and decision history with the project. Keep private requirements documents, plans and drafts out of version control. A contributor must be able to understand the reason for a rule without access to private material.

### D12 · Separate shared and area-specific guidance

2026-11-28, revised 2026-12-06. **Narrowed by D38.** A single comprehensive guide went stale and made every task require unrelated reading. Keep common instructions brief, place area-specific guidance with its subject and give long-lived decisions a stable reference.

### D13 · Give window controls breathing room

2026-11-28. **Superseded by D14.** The original navigation felt crowded. Unify the header surface and leave space around controls. Shrinking controls to fit would have made them harder to recognize and use.

### D14 · A single header row

2026-11-30. Give vertical space back to the résumé. A separate title repeated information already available in the active tab. Preserve clear controls, a draggable window and readable navigation even when several documents are open.

### D15 · Shortcut labels are promises

2026-12-05. Users rely on familiar desktop shortcuts even before opening a document. Keep application commands available throughout the workspace and editing commands specific to the active document. A shortcut shown in a menu must work in that context.

### D16 · Export in the résumé's language

2026-12-05. Someone writing an English résumé in a Chinese interface should get English headings and dates in Markdown. The writer's current interface preference must have no bearing on what another person reads.

### D17 · Treat a portrait as content

2026-12-05. Having to find the original photo again makes an import feel incomplete. Recover a likely portrait when practical, avoiding logos and decorative images. Keep the storage cost reasonable and allow the text to be recovered even when a picture is unreadable.

### D18 · Make manual saving meaningful

2026-12-05. Writers who turn off automatic saving must be able to distinguish a draft from saved work. An unrelated library action must never commit a draft. Offer save, discard and cancellation on close. Protect work on normal exit and make any failure visible.

### D19 · Let authors tailor section structure

2026-12-05. **Extended by D27 and D28.** Different applications call for different emphasis. Authors should be able to drag sections into order, rename them and hide them without erasing content. Keep the identifying information first. Preserve these choices per résumé so one application cannot change another.

## Editing and delivery

### D20 · Bold emphasis in the summary

2026-12-06. **Superseded by D21.** The initial scope favored compatibility with plain summaries and familiar text input. An overlay could handle simple emphasis but could not reliably follow the caret and selection as formatting grew more expressive.

### D21 · One editing history per résumé

2026-12-06. Use native rich editing to preserve input methods, selection and keyboard behavior. Keep the portable document independent of an editor's internal representation. Competing histories could undo a local text change when the writer expected a more recent document edit to be reversed.

### D22 · Restrict platform dependencies

2026-12-06. The NSH upgrade was justified by Chinese input and caret reliability. Retain system sharing through the optional sharing module, enabling only the capability needed. Recheck focus, window closing and quitting on real hosts when changing the runtime.

### D23 · Executable evidence for behavior

2026-12-06. **Superseded by D38.** A regression journal and implementation report aged faster than maintainers could update them. Prefer repeatable tests for observable behavior and keep the reasons behind design choices available separately.

### D24 · An independent website

2026-12-07. Use a separate web project for the public site. The demonstration should remain clear at different sizes and show editing in motion without loading the entire editor. A static capture would lose detail at higher zoom. Accept the cost of [comparing the demo with the app](../landing/AGENTS.md) when either changes. D33 covers hosting.

### D25 · Density reflects the current style

2026-12-07. A writer should be able to choose a density, fine-tune the result and undo the preset in one step. A separately remembered preset can become misleading after manual adjustments. Keep older documents visually stable when adjusting presets.

### D26 · Fit a page without sacrificing readability

2026-12-07. Offer fitting when a small amount of content spills over. Prefer reducing space around the text before shrinking the type. Stop at readable limits and respect tighter choices the writer has already made. A partial improvement is useful if the writer knows what still overflows and can undo the change in one step.

### D27 · Sections defined by the author

2026-12-07, extended 2026-12-08. Authors need room for both narrative and repeated entries outside the usual résumé categories. Give these sections the same editing and presentation rights as built-in sections. Preserve unfamiliar headings and their content on import. Restoring a deleted section must leave later edits intact.

### D28 · Additional contact details

2026-12-07. Local application customs vary too widely for a fixed field for each one. Allow a limited set of labeled details in the header. Protect space for the rest of the résumé and keep partially written details private until complete.

### D29 · Reversible photo visibility

2026-12-08. **Narrowed by D35.** A photo disappearing on a template switch looked like data loss. Let the writer choose whether to show it, consistently across designs. Preserve the original image when hiding or framing it so a later choice remains possible.

### D30 · Templates for different applications

2026-12-08. Support a compact first-job résumé, a restrained business layout and a sidebar treatment for shorter work histories. Distinguish designs through hierarchy and spacing. Every design must accommodate the author's content and remain legible to both people and application screening tools.

### D31 · Native desktop saving

2026-12-08. People expect to choose the destination and file name when exporting. A share sheet alone leaves that choice unclear. Use the system save panel through a narrow native extension so the editor needs no general permission to write throughout the device. Keep sharing optional.

### D32 · Recover presentation from a PDF

2026-12-09. When possible, help writers return to a design they previously exported. Preserve presentation information without embedding a second copy of the résumé or exposing hidden content. Other tools may discard metadata, so readable pages must remain sufficient for content recovery.

### D33 · Reproducible website releases

2026-12-09. Choose Cloudflare Workers for the public site. A maintainer must be able to build, preview and deploy the same site from a checkout. Treat changes to the hosting integration as compatibility changes and verify them before deployment.

### D34 · Write skills as a continuous passage

2026-12-11. Writers often group skills by subject and describe proficiency in their own words. A separate form per skill interrupted that work and truncated long names. Allow prose, emphasis and lists while retaining existing skill names and levels on migration.

### D35 · Preserve portrait proportions

2026-12-11. A square crop often removes the shoulders from an identification photo. Let rectangular frames follow the portrait's proportions within the available space. Keep a consistent height for visual stability and reserve centered cropping for circular frames.

### D36 · Lists can express sequence

2026-12-13. Some points represent ranked results or ordered steps. Support both bullets and numbering where writers need lists. Keep numbering consistent through nesting, moving and deleting items. Manually typed numbers would easily become stale.

### D37 · Explicit text size and alignment

2026-12-13. A writer choosing a size expects that printed point size to survive a change of body style. Let the template determine alignment until the writer overrides it. Otherwise switching designs could preserve a choice the writer never made.

### D38 · Separate intent from implementation

2026-12-26. Maintaining parallel explanations of the implementation made it possible for a clear, detailed guide to contradict the running app. Use the current code, configuration and tests to establish implementation facts. Reserve documentation for requirements, constraints, decisions and maintenance rules. Keep code free of comments. A refactor that preserves those commitments should require no documentation rewrite.
