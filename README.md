# Prosemancer

AI prose completions for fiction writing, powered by a local [Ollama](https://ollama.com) model. No cloud, no subscription, no data leaving your machine.

Prosemancer reads your story's `canon/` files, `outline/outline.md`, and a voice instruction file to give the model the context it needs to write *in your project*, not in generic prose.

---

## Requirements

- [Ollama](https://ollama.com) installed and running locally
- A model pulled, e.g. `ollama pull mistral`
- Markdown files open in VS Code or Cursor

---

## Commands

| Command | Keybinding (Mac) | Keybinding (Win/Linux) | Description |
|---|---|---|---|
| Complete Prose | `Cmd+Shift+Space` | `Ctrl+Shift+Space` | Insert a completion at the cursor |
| Complete with Instruction | `Cmd+Option+Space` | `Ctrl+Alt+Space` | Prompt for steering text, then complete |
| Rewrite Selection | `Cmd+Shift+R` | `Ctrl+Shift+R` | Rewrite the selected passage in place |
| Check Ollama Connection | *(status bar)* | *(status bar)* | Verify the model server is reachable |

Commands are also available in the editor title bar and right-click context menu when a Markdown file is open.

### Cycling alternatives

After a completion is inserted, the status bar shows `↺ Alt 1 — ⌘⇧Space for another`. Press `Cmd+Shift+Space` again to delete the previous completion and generate a fresh alternative. The count increments with each alternative. Any manual edit clears the cycling state.

---

## Project structure

Prosemancer looks for these files relative to the workspace root:

```
.writing-instructions.md   # Author voice & style rules (highest priority)
outline/outline.md         # Chapter/arc overview for structural awareness
canon/                     # Reference files (characters, world, timeline, etc.)
  characters.md
  world.md
  ...
```

None of these are required. The extension works without them; they improve output quality.

### `.writing-instructions.md`

The most important file. Write it in first person or as direct instructions:

```markdown
Write in close third-person limited POV, past tense.
Short sentences. Avoid adverbs.
The protagonist's voice is dry and sardonic.
Action scenes use clipped, fragmented syntax.
```

### `canon/` files

Any `.md` files in `canon/` are injected as reference material. The model is instructed to use them for consistency only — not to reproduce or summarize them. Disable with `prosemancer.context.includeCanon: false`.

### `outline/outline.md`

A high-level chapter or arc breakdown. Helps the model understand where in the story the current passage falls.

---

## Settings

| Setting | Default | Description |
|---|---|---|
| `prosemancer.ollama.endpoint` | `http://localhost:11434` | Ollama server URL |
| `prosemancer.ollama.model` | `mistral` | Model name (e.g. `mistral`, `llama3.1`, `gemma3`) |
| `prosemancer.completion.mode` | `command` | `command` (manual trigger), `ghost` (auto after 1.5s), or `both` |
| `prosemancer.completion.maxTokens` | `300` | Max tokens per completion |
| `prosemancer.context.surroundingLines` | `100` | Lines before cursor sent as context |
| `prosemancer.context.includeCanon` | `true` | Whether to inject `canon/` files |

---

## Installation (development)

```bash
cd writing-scaffold-extension
npm install
npm run compile
```

Press `F5` in VS Code/Cursor to launch the Extension Development Host. To install permanently:

```bash
npm run package        # produces prosemancer-0.0.1.vsix
```

Then install via **Extensions → Install from VSIX…**

---

## Tips

- **Model choice matters.** `mistral` is fast. `llama3.1:8b` or `gemma3:12b` produce noticeably better prose at the cost of speed.
- **Keep `.writing-instructions.md` short and specific.** Five focused rules outperform a page of general advice.
- **Rewrite is additive.** If the first rewrite isn't right, undo (`Cmd+Z`), select again, and try with a different instruction.
- **Ghost text mode** is useful for light brainstorming; command mode is better for deliberate insertions you want to review before committing.
