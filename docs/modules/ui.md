# UI and localization

## Shared controls

Prefer platform behavior for keyboard interaction, focus, selection and accessibility. Keep appearance consistent through the shared controls. Let screens arrange controls and let the controls own their visual states. Add a shared variant when a new treatment has a reusable purpose.

- Use semantic colors and shared typography, spacing, shape, shadow and motion choices. Keep paper colors independent of the application theme.
- Check contrast and focus in light and dark appearances. Distinguish active, disabled, destructive and error states without relying solely on color.
- Give each screen at most one visually dominant action. Give icon-only controls accessible names and tooltips. Use Lucide icons consistently.
- Show a shortcut only when it works in the indicated context. Keep interactions usable without hover. Respect reduced motion and allow ongoing transitions to be interrupted.

## Language

Writers must be able to use the interface in one language while preparing a résumé in another. Respect the author's spelling, titles and language choices in the document and its exports.

- Start with Simplified Chinese copy and supply English in the same change. Keep placeholders and meaning consistent. Show each language's name in that language.
- Resolve interface copy when displayed so a language change takes effect immediately. Check longer translations in constrained controls and dialogs.
- Choose the language explicitly when formatting dates and provide a controllable reference time for tests. Never let the machine's locale silently change document output.

See [D4, D6, D7, D15 and D16](../DECISION.md).
