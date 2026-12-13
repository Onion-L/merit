<div align="center">

<img src="assets/icon.png" alt="Merit icon" width="88" />

# Merit

**A resume editor for macOS and the web — write, lay out, preview live, and export anytime.**

macOS (AppKit) & Web &nbsp;·&nbsp; Light & Dark Mode &nbsp;·&nbsp; English & 简体中文

[Features](#features) &nbsp;·&nbsp; [Templates](#templates--styling) &nbsp;·&nbsp; [Import & Export](#import--export) &nbsp;·&nbsp; [Tech Stack](#tech-overview) &nbsp;·&nbsp; [Commands](#run-test--package) &nbsp;·&nbsp; [Docs](#documentation)

<br />

<img src=".github/preview.png" alt="Merit in light and dark mode" />

<sub>Left: Light Mode &nbsp;|&nbsp; Right: Dark Mode</sub>

</div>

---

## Product

### Features

<table>
<tr>
<td width="50%" valign="top">

**Live WYSIWYG A4 Layout**
- **Side-by-side editing**: Edit fields on the left while real A4 pages paginate live on the right.
- **Click-to-locate**: Click any section or entry on the preview to scroll straight to it in the editor.
- **Flexible workspace**: Zoom in, zoom out, Fit Page, and drag to resize the content panel.

</td>
<td width="50%" valign="top">

**Eight Sections, Freely Arranged**
- **Complete structure**: Basics (with photo), Summary, Experience, Education, Projects, Skills, Certificates, and Languages.
- **Drag, hide & rename**: Reorder sections by dragging, hide any section from preview and exports, or customize titles.
- **Rich text**: Bold, italic, underline, links, bulleted lists, and indentation with multi-step undo/redo.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**Multi-Resume Library & Tabs**
- **Library views**: Switch between grid and list views with instant keyword search.
- **Organize & manage**: Sort by last edited, name, or date created; rename, duplicate, or delete anytime.
- **Tabbed workspace**: Keep multiple resumes open side by side like browser tabs.

</td>
<td width="50%" valign="top">

**Bilingual & Native Feel**
- **Languages**: Built-in **English** and **简体中文** UI, plus system language detection.
- **Appearance**: Seamless **Light**, **Dark**, and **System** themes across UI and preview.
- **Auto-save**: Enabled by default, with an option in Settings to switch to manual save.

</td>
</tr>
</table>

### Templates & Styling

Switch templates anytime in the right inspector — your content reflows automatically without re-entering anything:

| Template | Style |
| :--- | :--- |
| **Classic** | One column and clean rules — the safe choice for applications. |
| **Minimal Serif** | Serif type and a centered head — quiet and deliberate. |
| **Two-Column** | Skills and languages beside your experience. |
| **Swiss** | Bold headings over accent rules — direct and orderly. |
| **Minimal** | Light type and white space, without rules. |
| **Timeline** | A rail with a dot for each entry. |

**Fine-grained style controls:**
- **Fonts**: Inter, Helvetica Neue, Avenir Next, Georgia, Times New Roman, or system UI font
- **Typography & spacing**: Body size (`pt`), line spacing, section spacing (`pt`), and page margins (`mm`)
- **Density presets**: **Loose / Standard / Compact** set body size, line spacing, section spacing and margins together; the one in use stays highlighted until any value is 15% off its own
- **Accent color**: Built-in color swatches or any custom `#HEX` value, with one-click reset to defaults

### Import & Export

<table>
<tr>
<th width="50%" align="left">Import Into Merit</th>
<th width="50%" align="left">Export From Merit</th>
</tr>
<tr>
<td valign="top">

Importing always creates a new resume and leaves existing ones untouched.

- **PDF** *(text-based)* — extracts text and profile photo
- **Word (`.docx`)** — extracts structure and profile photo
- **Markdown / Plain Text** (`.md` / `.txt`)
- **Merit JSON Backup** — restores content, template, and style

</td>
<td valign="top">

Exports match the exact paginated layout shown in the preview.

- **PDF** — standard paginated A4 document ready to send
- **PNG Images** — one high-resolution image per page, numbered
- **Markdown** — content-only text (save file or copy to clipboard)
- **JSON Backup** — full data & style (save file or copy to clipboard)

</td>
</tr>
</table>

---

## Technical Overview & Documentation

### Tech Overview

| Layer | Implementation |
| :--- | :--- |
| **Runtime & UI** | **NSH (Native Shell) 0.8.1** — TSX + Tailwind classes over reactive `signal` / `computed` state in a QuickJS sandbox |
| **Native Targets** | Single codebase rendered via **AppKit** on macOS and **HTML / Web** in the browser; system `Share` via `nsh-extra` |
| **Dependencies** | Zero `package.json` or npm packages; managed strictly via `nsh` (`nsh.json` & `nsh.lock`) |
| **Layout & Formats** | Unified text measurement, pagination, and rendering across preview and exports; in-app PDF, DOCX, Markdown, PNG & ZIP engines |

### Run, Test & Package

All commands go through `nsh` (`0.8.1`). Use `~/.local/bin/nsh` if it is not on your `PATH`:

```bash
# Run
nsh run                          # Launch macOS desktop app (default)
nsh run --target web             # Launch web version (add --port <port> if needed)

# Check & Test
nsh check                        # Static type check
nsh test                         # Run all headless tests
nsh test --target macos          # Run UI/rendering tests on macOS host
nsh test --target web            # Run tests on web host

# Build & Package
nsh build
nsh package --target macos
nsh package --target web
```

> [!NOTE]
> Real targets compile `nsh-extra` using the Rust toolchain. Web packaging additionally requires the `wasm32-unknown-unknown` target, `llvm-ar` from rustup's `llvm-tools` component, and `wasm-bindgen-cli` (`0.2.129`).

### Documentation

| Document | Scope |
| :--- | :--- |
| [Contributing](CONTRIBUTING.md) | Reporting bugs, testing changes and opening pull requests |
| [Code of Conduct](CODE_OF_CONDUCT.md) | Community standards and reporting concerns |
| [Security Policy](SECURITY.md) | Reporting vulnerabilities privately |
| [AGENTS.md](AGENTS.md) | Project overview, commands, and NSH coding rules |
| [docs/DECISION.md](docs/DECISION.md) | Architectural decisions (`D1`–`D25`) |
| [docs/modules/conventions.md](docs/modules/conventions.md) | Code style, state management, and testing conventions |
| [docs/modules/resume.md](docs/modules/resume.md) | Resume data model, storage, undo history, and tab sessions |
| [docs/modules/platform.md](docs/modules/platform.md) | File import, PDF/PNG/Markdown export, and web host |
| [docs/modules/ui.md](docs/modules/ui.md) | Design system tokens, component kit rules, and i18n conventions |
| [docs/modules/screens.md](docs/modules/screens.md) | App shell, library, and editor screens |
