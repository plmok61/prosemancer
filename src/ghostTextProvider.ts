import * as vscode from 'vscode';
import { buildMessages } from './contextBuilder';
import { getCompletion } from './ollamaClient';

export class GhostTextProvider implements vscode.InlineCompletionItemProvider {
  private debounceTimer: ReturnType<typeof setTimeout> | undefined;
  private abortController: AbortController | undefined;

  async provideInlineCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position,
    _context: vscode.InlineCompletionContext,
    token: vscode.CancellationToken
  ): Promise<vscode.InlineCompletionList | null> {
    if (document.languageId !== 'markdown') return null;

    // Cancel any in-flight request and pending debounce
    this.abortController?.abort();
    clearTimeout(this.debounceTimer);

    return new Promise((resolve) => {
      this.debounceTimer = setTimeout(async () => {
        if (token.isCancellationRequested) { resolve(null); return; }

        this.abortController = new AbortController();
        token.onCancellationRequested(() => this.abortController?.abort());

        try {
          const messages = await buildMessages(document, position);
          const completion = await getCompletion(messages, this.abortController.signal);

          if (!completion || token.isCancellationRequested) { resolve(null); return; }

          resolve(
            new vscode.InlineCompletionList([
              new vscode.InlineCompletionItem(
                completion,
                new vscode.Range(position, position)
              ),
            ])
          );
        } catch {
          resolve(null);
        }
      }, 1500);
    });
  }
}
