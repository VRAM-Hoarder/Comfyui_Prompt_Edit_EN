/**
 * ComfyUI Prompt Edit Extension
 * Provides UI for editing prompts with pause/continue functionality
 */

// Original work Copyright (c) xuchenxu168
// Modified 2026 by VRAM-Hoarder: Added interrupt handling, autostart_large_editor toggle, lock_current_prompt toggle, and English UI.

import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

// Store active edit dialogs
const activeDialogs = new Map();

// Create the edit dialog
// sessionId === null opens the dialog in "local mode": there is no waiting workflow
// (e.g. the prompt is locked), so the text is only written back to the node, without server calls.
function createEditDialog(sessionId, text, nodeId, onConfirmCallback, node = null) {
    const isLocal = !sessionId;
    const dialogKey = sessionId || `local-${nodeId}`;

    // Do not stack several local dialogs for the same node
    if (isLocal && activeDialogs.has(dialogKey)) {
        return activeDialogs.get(dialogKey).overlay;
    }

    // Create overlay
    const overlay = document.createElement('div');
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.7);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10000;
    `;

    // Create dialog container
    const dialog = document.createElement('div');
    dialog.style.cssText = `
        background: #2b2b2b;
        border: 2px solid #4a9eff;
        border-radius: 8px;
        padding: 20px;
        min-width: 800px;
        max-width: 90vw;
        max-height: 90vh;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
        display: flex;
        flex-direction: column;
    `;

    // Create title
    const title = document.createElement('h3');
    title.textContent = '✏️ Edit Prompt';
    title.style.cssText = `
        margin: 0 0 10px 0;
        color: #4a9eff;
        font-size: 20px;
        font-weight: bold;
    `;

    // Create subtitle with instructions
    const subtitle = document.createElement('p');
    subtitle.textContent = isLocal
        ? 'The prompt is locked. Edit the text below and click "Save" to store it in the node. The workflow is not paused.'
        : 'Edit the text below, then click the "Continue" button when done';
    subtitle.style.cssText = `
        margin: 0 0 15px 0;
        color: #aaa;
        font-size: 14px;
    `;

    // Create textarea
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.cssText = `
        width: 100%;
        min-height: 400px;
        max-height: 70vh;
        padding: 15px;
        font-size: 16px;
        font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
        line-height: 1.6;
        background: #1a1a1a;
        color: #fff;
        border: 1px solid #555;
        border-radius: 4px;
        resize: vertical;
        box-sizing: border-box;
    `;

    // Create button container
    const buttonContainer = document.createElement('div');
    buttonContainer.style.cssText = `
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 15px;
    `;

    // Create confirm button
    const confirmButton = document.createElement('button');
    confirmButton.textContent = isLocal ? '✓ Save' : '✓ Continue';
    confirmButton.style.cssText = `
        padding: 10px 20px;
        background: #4CAF50;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
        font-weight: bold;
    `;
    confirmButton.onmouseover = () => {
        confirmButton.style.background = '#45a049';
    };
    confirmButton.onmouseout = () => {
        confirmButton.style.background = '#4CAF50';
    };

    // Create cancel button
    const cancelButton = document.createElement('button');
    cancelButton.textContent = '✗ Cancel';
    cancelButton.style.cssText = `
        padding: 10px 20px;
        background: #f44336;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
    `;
    cancelButton.onmouseover = () => {
        cancelButton.style.background = '#da190b';
    };
    cancelButton.onmouseout = () => {
        cancelButton.style.background = '#f44336';
    };

    // Confirm button handler
    confirmButton.onclick = async () => {
        const editedText = textarea.value;

        // Local mode: only update the node, no server session involved
        if (isLocal) {
            if (onConfirmCallback) {
                onConfirmCallback(editedText);
            }
            overlay.remove();
            activeDialogs.delete(dialogKey);
            return;
        }

        try {
            const response = await api.fetchApi('/prompt_edit/confirm', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    session_id: sessionId,
                    edited_text: editedText
                })
            });

            if (response.ok) {
                // Call the callback if provided
                if (onConfirmCallback) {
                    onConfirmCallback(editedText);
                }

                // Clear session_id from node after confirmation
                if (node) {
                    node.session_id = null;
                }

                // Close dialog
                overlay.remove();
                activeDialogs.delete(sessionId);
            } else if (response.status === 404) {
                // Session not found - workflow already completed
                console.warn('Session not found, workflow already completed');
                alert('The workflow has already finished and can no longer be edited. Please run the workflow again.');
                // Close dialog anyway
                overlay.remove();
                activeDialogs.delete(sessionId);
                // Clear session_id from node
                if (node) {
                    node.session_id = null;
                }
            } else {
                console.error('Failed to confirm prompt edit');
                alert('Confirmation failed, please try again');
            }
        } catch (error) {
            console.error('Error confirming prompt edit:', error);
            alert('Confirmation failed: ' + error.message);
        }
    };

    // Cancel button handler
    cancelButton.onclick = async () => {
        // Local mode: just close the dialog
        if (isLocal) {
            overlay.remove();
            activeDialogs.delete(dialogKey);
            return;
        }

        try {
            const response = await api.fetchApi('/prompt_edit/cancel', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    session_id: sessionId
                })
            });

            if (response.ok) {
                // Close dialog
                overlay.remove();
                activeDialogs.delete(sessionId);
            } else if (response.status === 404) {
                // Session not found - just close the dialog
                console.warn('Session not found, closing dialog anyway');
                overlay.remove();
                activeDialogs.delete(sessionId);
            } else {
                console.error('Failed to cancel prompt edit');
                alert('Cancel failed, please try again');
            }
        } catch (error) {
            console.error('Error canceling prompt edit:', error);
            // Close dialog anyway
            overlay.remove();
            activeDialogs.delete(sessionId);
        }
    };

    // Auto-update text as user types (optional, for real-time sync)
    let updateTimeout;
    textarea.oninput = () => {
        if (isLocal) {
            return;  // nothing to sync without a server session
        }
        clearTimeout(updateTimeout);
        updateTimeout = setTimeout(async () => {
            try {
                await api.fetchApi('/prompt_edit/update', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        session_id: sessionId,
                        edited_text: textarea.value
                    })
                });
            } catch (error) {
                console.error('Error updating prompt:', error);
            }
        }, 500);
    };

    // Assemble dialog
    buttonContainer.appendChild(cancelButton);
    buttonContainer.appendChild(confirmButton);

    dialog.appendChild(title);
    dialog.appendChild(subtitle);
    dialog.appendChild(textarea);
    dialog.appendChild(buttonContainer);

    overlay.appendChild(dialog);

    // Add to document
    document.body.appendChild(overlay);
    
    // Focus textarea
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    
    // Store dialog reference
    activeDialogs.set(dialogKey, {
        overlay,
        textarea,
        confirmButton,
        cancelButton
    });
    
    return overlay;
}

// Register extension
app.registerExtension({
    name: "Comfy.PromptEdit",
    
    async setup() {
        // Listen for session_id from the server
        api.addEventListener("prompt_edit_session", (event) => {
            const { session_id, node_id, text, autostart } = event.detail;

            console.log('Prompt edit session received:', {
                session_id,
                node_id,
                text
            });

            // Find the node and store the session_id and text on it
            const node = app.graph._nodes.find(n => n.id == node_id);
            if (node) {
                node.session_id = session_id;
                node.current_text = text;
                node.updateLockState?.();  // a pending session always enables Continue

                // Update the text widget with the incoming text
                const textWidget = node.widgets.find(w => w.name === "edited_text_widget");
                if (textWidget && text) {
                    textWidget.value = text;
                    app.graph.setDirtyCanvas(true);
                }

                // Open the edit dialog automatically if the "Autostart Large Editor" switch is on
                // The server sends the switch value it executed with; fall back to the widget value.
                const autostartWidget = node.widgets.find(w => w.name === "autostart_large_editor");
                const shouldAutostart = (autostart !== undefined) ? !!autostart : !!(autostartWidget && autostartWidget.value);
                console.log('Prompt Edit autostart:', { fromServer: autostart, widget: autostartWidget ? autostartWidget.value : 'widget not found', shouldAutostart });
                if (shouldAutostart) {
                    createEditDialog(session_id, text, node_id, (editedText) => {
                        // Update the node's text widget when dialog is confirmed
                        if (textWidget) {
                            textWidget.value = editedText;
                            node.current_text = editedText;
                            app.graph.setDirtyCanvas(true);
                        }
                    }, node);
                }

                console.log(`Session ID ${session_id} stored on node ${node_id}`);
            }
        });
    },
    
    async beforeRegisterNodeDef(nodeType, nodeData, app) {
        // Add custom styling or behavior to Prompt_Edit nodes if needed
        if (nodeData.name === "Prompt_Edit") {
            const onNodeCreated = nodeType.prototype.onNodeCreated;
            const onConfigure = nodeType.prototype.onConfigure;

            // Widget values are restored after creation when a workflow is loaded
            nodeType.prototype.onConfigure = function() {
                const configureResult = onConfigure?.apply(this, arguments);
                this.updateLockState?.();
                return configureResult;
            };

            nodeType.prototype.onNodeCreated = function() {
                const result = onNodeCreated?.apply(this, arguments);

                // Add visual indicator that this node will pause execution
                this.color = "#2a5a2a";
                this.bgcolor = "#1a3a1a";

                // Store the current text
                this.current_text = "";

                // Store the current text
                this.current_text = "";

                // Find the multiline text widget (it's automatically created from INPUT_TYPES)
                // We'll update it when text arrives from the server

                // Add an "Open Large Editor" button that opens the dialog
                const editButton = this.addWidget("button", "📝 Open Large Editor", null, () => {
                    // Find the text widget
                    const textWidget = this.widgets.find(w => w.name === "edited_text_widget");
                    const lockWidget = this.widgets.find(w => w.name === "lock_current_prompt");

                    // No waiting workflow: if the prompt is locked, edit the frozen text locally
                    if (!this.session_id) {
                        if (lockWidget && lockWidget.value) {
                            createEditDialog(null, textWidget ? textWidget.value : "", this.id, (editedText) => {
                                if (textWidget) {
                                    textWidget.value = editedText;
                                }
                                this.current_text = editedText;
                                app.graph.setDirtyCanvas(true);
                            }, this);
                        } else {
                            alert('Please run the workflow first to load the text');
                        }
                        return;
                    }

                    const currentText = textWidget ? textWidget.value : this.current_text;

                    if (currentText || this.current_text) {
                        // Open the edit dialog with current text
                        createEditDialog(this.session_id, currentText || this.current_text, this.id, (editedText) => {
                            // Callback to update the widget when dialog is confirmed
                            if (textWidget) {
                                textWidget.value = editedText;
                            }
                            this.current_text = editedText;
                            app.graph.setDirtyCanvas(true);
                        }, this);
                    } else {
                        alert('Please run the workflow first to load the text');
                    }
                });
                editButton.serialize = false;

                // Add a "Continue" button
                const continueButton = this.addWidget("button", "✓ Continue", null, () => {
                    // Greyed out while the prompt is locked
                    if (continueButton.disabled) {
                        return;
                    }

                    // Find the text widget
                    const textWidget = this.widgets.find(w => w.name === "edited_text_widget");
                    const editedText = textWidget ? textWidget.value : this.current_text;

                    // Send confirmation to backend if we have a session_id
                    if (this.session_id) {
                        api.fetchApi('/prompt_edit/confirm', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({
                                session_id: this.session_id,
                                edited_text: editedText
                            })
                        }).then(response => {
                            if (response.ok) {
                                console.log('Prompt edit confirmed');
                                // Clear session_id after confirmation
                                this.session_id = null;
                                // Visual feedback
                                continueButton.name = "✓ Continued";
                                setTimeout(() => {
                                    this.updateLockState();
                                }, 2000);
                            } else {
                                console.error('Failed to confirm prompt edit');
                                alert('Confirmation failed, please try again');
                            }
                        }).catch(error => {
                            console.error('Error confirming prompt edit:', error);
                            alert('Confirmation failed: ' + error.message);
                        });
                    } else {
                        alert('Please run the workflow first');
                    }
                });
                continueButton.serialize = false;

                // "Lock current prompt for next run(s)": grey out Continue while locked.
                // A pending session (workflow is waiting) always keeps Continue enabled.
                this.updateLockState = () => {
                    const lockWidget = this.widgets.find(w => w.name === "lock_current_prompt");
                    const locked = !!(lockWidget && lockWidget.value) && !this.session_id;
                    continueButton.disabled = locked;
                    continueButton.name = locked ? "✓ Continue (locked)" : "✓ Continue";
                    this.setDirtyCanvas?.(true, true);
                };

                const lockWidget = this.widgets.find(w => w.name === "lock_current_prompt");
                if (lockWidget) {
                    const originalCallback = lockWidget.callback;
                    lockWidget.callback = (...args) => {
                        const callbackResult = originalCallback?.apply(lockWidget, args);
                        this.updateLockState();
                        return callbackResult;
                    };
                }
                this.updateLockState();

                return result;
            };
        }
    }
});

console.log("Prompt Edit extension loaded (autostart + lock switch build, local editor)");

