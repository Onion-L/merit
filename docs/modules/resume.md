# Résumé and storage

## Ownership

The author should be able to tailor one application without changing any other. Keep content, presentation and editing history independent across résumés. Keep device preferences and temporary workspace choices out of portable documents.

A change of template must preserve the author's decisions. A hidden section or photo remains available for later use. Folding a panel must never affect what a recipient sees.

## Editing

- Keep résumé rules independent of the interface, storage and editor runtime. Give each fact a single owner and derive labels, counts and other summaries from it.
- Preserve identity across edits, moves and undo. Treat custom and built-in content consistently when deciding what is meaningful, what is visible and which language to use.
- Give each résumé a single undo history. Group continuous typing within a field. Keep intentional formatting, structural edits and bulk adjustments independently reversible.
- Apply the same validity rules to manual edits, presets and recovered content. A value the editor accepts must survive saving and reopening.

## Persistence and recovery

Users must be able to tell what is saved. Protect the last successful save from stale writes, unrelated edits and failed retries. Keep unsaved work available after an error. Discard only the work the user chose to discard.

Treat local data and backups as potentially old, incomplete or damaged. Preserve recoverable work and avoid overwriting unreadable originals. When changing what a résumé can contain, verify older files, new documents, copying, undo, saving, reopening and backup recovery. Plan an explicit migration for incompatible changes.

For the reasons behind these rules, see [D5, D8, D18, D19, D21 and D25–D29](../DECISION.md).
