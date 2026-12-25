# 📝 ComfyUI Prompt Edit Node (EN)

> Forked from [xuchenxu168/Comfyui_Prompt_Edit](https://github.com/xuchenxu168/Comfyui_Prompt_Edit) with full English localization and workflow reliability improvements.

**A ComfyUI custom node that pauses your workflow so you can review and edit a text prompt before execution continues.**

---

## 📖 Introduction

**Prompt Edit** pauses workflow execution at the node, lets you edit the incoming text, and then continues with your edited version. It is useful whenever a prompt needs a human check before the expensive part of a workflow runs, for example when an LLM writes the prompt for an image, video or music model.

## 🆕 What's different from the original

| Change                                    | Details                                                                                                                                                                                                                                                     |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🌐 **English UI**                         | Dialog title, buttons, alerts and the timeout message are translated to English, and so are the code comments.                                                                                                                                              |
| ⏹️ **Stop/Interrupt works while waiting** | The original wait loop never checked for an interrupt, so pressing Stop in ComfyUI had no effect until you clicked Continue or the 1 hour timeout hit. The node now aborts immediately when the run is interrupted.                                         |
| 🧹 **Session cleanup**                    | The pending session is now removed in a `finally` block, so it is cleaned up on confirm, interrupt, timeout and errors.                                                                                                                                     |
| 🔀 **"Autostart Large Editor" switch**    | New boolean input on the node. Off (default): edit the text directly in the node and click **Continue**. On: the large popup editor opens automatically when the workflow pauses, as in the original. The **Open Large Editor** button works in both modes. |
| 🔒 **"Lock current prompt for next run(s)" switch** | New boolean input. While on, the text currently in the node's text box is frozen: the `text` input (e.g. the LLM output) is ignored, the workflow does not pause, and **Continue** is greyed out. This lets you rerun the workflow, for example with a new seed for the audio model, without your edits being overwritten. |

The new switches are the last widgets on the node, so workflows saved with the original node still load and simply get the default values.

> **Note:** This fork registers the same node and API routes as the original. Do not install both side by side.

## ✨ Key Features

- 🔌 **Wired input**: receives the text from another node via a connection
- ⏸️ **Pause execution**: the workflow waits at this node until you confirm
- 📝 **Two ways to edit**
  - Multiline text box inside the node, for quick edits
  - Popup large editor, for longer texts
- ✅ **Simple controls**
  - **Continue** confirms the edit and the workflow continues
  - **Cancel** closes the popup (the workflow keeps waiting)
- ⏹️ **Stop-safe**: the interrupt button aborts a waiting node immediately
- 🛡️ **Robust design**: the dialog can always be closed, and sessions are always cleaned up

## 🚀 Installation

### Method 1: Git

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/VRAM-Hoarder/Comfyui_Prompt_Edit_EN.git
```

Restart ComfyUI afterwards.

### Method 2: Manual download

1. Download the ZIP of this repository.
2. Extract it into `ComfyUI/custom_nodes/`.
3. Restart ComfyUI and hard-reload the browser page (Ctrl+Shift+R).

## 📦 Directory structure

```
Comfyui_Prompt_Edit_EN/
├── __init__.py          # Node implementation (backend)
├── web/
│   └── prompt_edit.js   # Frontend UI
├── pyproject.toml
├── LICENSE
└── README.md
```

## 🎯 Usage

### 1. Add the node

```
Right-click → Add Node → Ken-Chen → Prompt Edit ✏️
```

### 2. Connect it

```
[Text source node] → [Prompt Edit] → [Target node]
```

Example: `[LLM prompt enhancer] → [Prompt Edit] → [text splitter / generator]`

### 3. Run the workflow

1. Click **Queue** / **Run**.
2. When execution reaches Prompt Edit, the workflow pauses. The node's text box is filled with the incoming text.

### 4. Edit the text

**Option A: edit in the node (default)**

1. Edit the text in the node's text box.
2. Click **✓ Continue** on the node.

**Option B: edit in the large editor**

- Click **📝 Open Large Editor** on the node, edit the text, and click **✓ Continue** in the dialog.
- Or switch on **Autostart Large Editor** and the dialog opens by itself whenever the workflow pauses.

**Option C: mixed**

- Edit part of the text in the node, open the large editor to continue, and confirm there.

Closing the popup with **✗ Cancel** does not stop the workflow. It keeps waiting, and you can continue in the node.

### 5. Lock the prompt for the next runs

Once you are happy with the text, you can freeze it:

1. Confirm your edit with **✓ Continue** as usual.
2. Switch on **Lock current prompt for next run(s)**.
3. Queue the workflow again, for example with a new seed for the audio or image model.

While the lock is on:

- The node passes on the text from its text box and **ignores the `text` input**. The workflow does not pause, and **✓ Continue** is greyed out.
- The `text` input is lazy, so an upstream node that only feeds this input (e.g. the LLM) is not executed. If other nodes also use its output, it still runs, but its result is not used here.
- You can still change the frozen text, either directly in the node's text box or with **📝 Open Large Editor**. In the locked state the large editor has a **✓ Save** button that stores the text in the node without starting or pausing anything. The new text is used on the next run.
- Switch the lock off to receive new text from the input again. The workflow then pauses as usual.

If the text box is empty, there is nothing to lock, so the node pauses normally.

### 6. Continue or abort

- **✓ Continue** passes the edited text to the downstream nodes.
- **Stop / Interrupt** in ComfyUI aborts the run, even while the node is waiting.

## 🎨 Node interface

```
┌─────────────────────────────────────┐
│  Prompt Edit ✏️                     │
├─────────────────────────────────────┤
│ ● text (input)                      │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ multiline text box              │ │
│ └─────────────────────────────────┘ │
│                                     │
│ [ ] Autostart Large Editor          │
│ [ ] Lock current prompt for next    │
│     run(s)                          │
│ [📝 Open Large Editor]              │
│ [✓ Continue]                        │
│                                     │
│ ● edited_text (output)              │
└─────────────────────────────────────┘
```

<img width="1998" height="1079" alt="grafik" src="https://github.com/user-attachments/assets/4acc1f94-d104-4499-8136-cfdc31f2b6f8" />


## ⚙️ Technical details

### Node parameters

| Parameter                | Type             | Description                                                                          |
| ------------------------ | ---------------- | ------------------------------------------------------------------------------------ |
| `text`                   | STRING (input)   | Text received from another node (forced connection input, lazy)                      |
| `edited_text_widget`     | STRING (widget)  | Multiline text box inside the node                                                   |
| `autostart_large_editor` | BOOLEAN (widget) | Open the large popup editor automatically when the workflow pauses. Default: `False` |
| `lock_current_prompt`    | BOOLEAN (widget) | Freeze the text in the text box, ignore the `text` input and do not pause. Default: `False` |
| `edited_text`            | STRING (output)  | The edited text                                                                      |

### How it works

1. **Receive text**: the node receives the text via the `text` input.
2. **Create session**: a unique `session_id` is generated.
3. **Send to frontend**: the text and the autostart flag are sent to the browser via WebSocket.
4. **Pause**: the backend polls every 100 ms for the confirmation and checks for an interrupt on every cycle.
5. **User edits**: the frontend shows the text in the node and, if enabled, in the popup.
6. **Confirm**: clicking **Continue** calls the confirm endpoint.
7. **Continue**: the backend returns the edited text.
8. **Cleanup**: the session is removed (also on interrupt, timeout and errors).

### API endpoints

| Endpoint               | Method | Description                                   |
| ---------------------- | ------ | --------------------------------------------- |
| `/prompt_edit/update`  | POST   | Update text (auto-save, 500 ms debounce)      |
| `/prompt_edit/confirm` | POST   | Confirm the edit and continue execution       |
| `/prompt_edit/cancel`  | POST   | Close the dialog (the workflow keeps waiting) |

### Timeout

- Default timeout: **1 hour**. After that, the node raises an exception and the workflow stops.
- To change it, edit `__init__.py`:

```python
timeout = 3600  # seconds
```

### Dialog size

The popup size can be changed in `web/prompt_edit.js` (the `min-width` of the dialog and the `min-height` / `max-height` of the textarea).

## 🐛 Troubleshooting

**The node has no input port or the new switch is missing**
Restart ComfyUI, then hard-reload the browser (Ctrl+Shift+R).

**The Autostart switch has no effect**
Your browser is probably still using a cached copy of the old JavaScript. Hard-reload the page and open the browser console (F12). On startup you should see `Prompt Edit extension loaded (autostart switch build)`. When the workflow pauses, the console prints a `Prompt Edit autostart: {…}` line showing the value the server sent.

**The Lock switch has no effect, or Continue is not greyed out**
Hard-reload the page. On startup the console should show `Prompt Edit extension loaded (autostart + lock switch build, local editor)`. The lock only applies if the text box contains text. With an empty text box the node pauses normally.

**The popup does not close**
Check the browser console for errors, restart ComfyUI and reload the page.

**The text box in the node is a single line**
Make sure `multiline` is `True` for `edited_text_widget` in `__init__.py`, then restart ComfyUI and reload the page.

**"Confirmation failed" after pressing Stop**
If you press Stop while the popup is open, the popup stays on screen. The session no longer exists, so Continue shows this message. Just close the popup.

## ⚠️ Known limitations

- The pause message is sent to the most recently connected browser client. With several open tabs (or a second device), the popup may appear in a different tab than the one that queued the workflow.
- Only tested with a single browser tab, and not with subgraphs.

## 📚 Use cases

- ✅ **LLM prompt enhancers**: check and fix generated prompts before the expensive generation step
- ✅ **Image, video and music generation**: fine-tune prompts before running
- ✅ **Workflow debugging**: inspect and modify intermediate text
- ✅ **Quality control**: manually review auto-generated content
- ✅ **Creative iteration**: quickly try prompt variations

## 🤝 Contributing

Issues and pull requests are welcome. For problems with the original Chinese-language node, see the [upstream repository](https://github.com/xuchenxu168/Comfyui_Prompt_Edit).

## 🙏 Credits

All credit for the original node goes to [xuchenxu168](https://github.com/xuchenxu168). This fork only adds the English localization and the changes listed above.

## 📄 License

See the [LICENSE](LICENSE) file. The repository ships the Apache License 2.0 text. The original README stated "MIT License", so the upstream licensing is inconsistent. Please check the upstream repository for the author's intent.
