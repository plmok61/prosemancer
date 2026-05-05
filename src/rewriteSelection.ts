import * as vscode from 'vscode';
import { buildMessages } from './contextBuilder';
import { getCompletion } from './ollamaClient';
import { alternativesManager } from './alternativesManager';
import { resetStatusBar } from './statusBar';

export async function rewriteSelection(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'markdown') return;

  const selection = editor.selection;
  if (selection.isEmpty) {
    vscode.window.showWarningMessage('Prosemancer: Select text to rewrite.');
    return;
  }

  const selectedText = editor.document.getText(selection);

  const instruction = await vscode.window.showInputBox({
    prompt: 'Rewrite instruction (Enter to skip)',
    placeHolder: "e.g. 'shorter', 'more vivid', 'remove adverbs'",
  });
  if (instruction === undefined) return; // Escape pressed

  const abortController = new AbortController();

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: 'Prosemancer: Rewriting…',
      cancellable: true,
    },
    async (_, cancelToken) => {
      cancelToken.onCancellationRequested(() => abortController.abort());

      try {
        const messages = await buildMessages(editor.document, selection.start, {
          mode: 'rewrite',
          selectedText,
          instruction: instruction || undefined,
        });

        const result = await getCompletion(messages, abortController.signal);
        if (!result) return;

        await editor.edit(
          (edit) => edit.replace(selection, result),
          { undoStopBefore: true, undoStopAfter: true }
        );

        // Rewrite clears cycling state
        alternativesManager.clear();
        resetStatusBar();
      } catch (err: unknown) {
        if ((err as Error)?.name === 'AbortError') return;
        vscode.window.showErrorMessage(
          `Prosemancer: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  );
}
