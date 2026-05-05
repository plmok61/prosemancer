import * as vscode from 'vscode';
import { buildMessages } from './contextBuilder';
import { streamCompletion } from './ollamaClient';
import { alternativesManager } from './alternativesManager';
import { setStatusBarText } from './statusBar';

export async function insertCompletion(instruction?: string): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'markdown') return;

  // If cycling alternatives, delete the previous completion first
  const prev = alternativesManager.get();
  if (prev) {
    const startPos = editor.document.positionAt(prev.insertedAt);
    const endPos = editor.document.positionAt(prev.insertedAt + prev.insertedLength);
    alternativesManager.suppressClear = true;
    await editor.edit(
      (edit) => edit.delete(new vscode.Range(startPos, endPos)),
      { undoStopBefore: true, undoStopAfter: true }
    );
    alternativesManager.suppressClear = false;
  }

  // Use same offset as previous completion when cycling, otherwise use cursor
  const baseOffset = prev
    ? prev.insertedAt
    : editor.document.offsetAt(editor.selection.active);
  const insertPosition = editor.document.positionAt(baseOffset);

  const abortController = new AbortController();
  let totalInserted = 0;

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: 'Prosemancer: Generating…',
      cancellable: true,
    },
    async (_, cancelToken) => {
      cancelToken.onCancellationRequested(() => abortController.abort());

      try {
        const messages = await buildMessages(editor.document, insertPosition, { instruction });

        alternativesManager.suppressClear = true;
        await streamCompletion(
          messages,
          async (chunk) => {
            const pos = editor.document.positionAt(baseOffset + totalInserted);
            await editor.edit(
              (edit) => edit.insert(pos, chunk),
              { undoStopBefore: totalInserted === 0, undoStopAfter: false }
            );
            totalInserted += chunk.length;
          },
          abortController.signal
        );
        await editor.edit(() => {}, { undoStopBefore: false, undoStopAfter: true });
        alternativesManager.suppressClear = false;

        if (totalInserted > 0) {
          alternativesManager.set(baseOffset, totalInserted);
          setStatusBarText(
            `↺ Alt ${alternativesManager.count} — ⌘⇧Space for another`,
            'Press Cmd+Shift+Space to generate a different completion'
          );
        }
      } catch (err: unknown) {
        alternativesManager.suppressClear = false;
        if ((err as Error)?.name === 'AbortError') return;
        vscode.window.showErrorMessage(
          `Prosemancer: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  );
}

export async function completeWithInstruction(): Promise<void> {
  const instruction = await vscode.window.showInputBox({
    prompt: 'Steer the completion (Enter to skip)',
    placeHolder: "e.g. 'more terse', 'interior monologue', 'skip forward 10 minutes'",
  });
  if (instruction === undefined) return; // Escape pressed
  await insertCompletion(instruction || undefined);
}
