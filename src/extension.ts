import * as vscode from 'vscode';
import { insertCompletion, completeWithInstruction } from './insertCompletion';
import { rewriteSelection } from './rewriteSelection';
import { GhostTextProvider } from './ghostTextProvider';
import { checkConnection } from './ollamaClient';
import { alternativesManager } from './alternativesManager';
import { initStatusBar, resetStatusBar } from './statusBar';

export function activate(context: vscode.ExtensionContext): void {
  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.command = 'prosemancer.checkOllama';
  context.subscriptions.push(statusBar);
  initStatusBar(statusBar);

  context.subscriptions.push(
    vscode.commands.registerCommand('prosemancer.complete', () => insertCompletion()),
    vscode.commands.registerCommand('prosemancer.completeWithInstruction', completeWithInstruction),
    vscode.commands.registerCommand('prosemancer.rewrite', rewriteSelection),
    vscode.commands.registerCommand('prosemancer.checkOllama', async () => {
      const { ok, model } = await checkConnection();
      if (ok) {
        statusBar.text = `$(check) Ollama: ${model}`;
        statusBar.tooltip = 'Ollama is running — click to recheck';
        vscode.window.showInformationMessage(`Prosemancer: connected to Ollama (${model})`);
      } else {
        statusBar.text = `$(error) Ollama: offline`;
        statusBar.tooltip = 'Ollama not reachable — run: ollama serve';
        vscode.window.showErrorMessage(
          'Prosemancer: cannot reach Ollama. Run `ollama serve` in a terminal.'
        );
      }
      statusBar.show();
    })
  );

  // Clear alternative state when user makes their own edits
  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument(() => {
      if (!alternativesManager.suppressClear && alternativesManager.get()) {
        alternativesManager.clear();
        resetStatusBar();
      }
    })
  );

  // Register ghost text provider if mode includes ghost
  const mode = vscode.workspace
    .getConfiguration('writingScaffold')
    .get<string>('completion.mode', 'command');

  if (mode === 'ghost' || mode === 'both') {
    context.subscriptions.push(
      vscode.languages.registerInlineCompletionItemProvider(
        { language: 'markdown' },
        new GhostTextProvider()
      )
    );
  }

  const updateStatusBar = (editor: vscode.TextEditor | undefined) => {
    if (editor?.document.languageId === 'markdown') {
      resetStatusBar();
      statusBar.show();
    } else {
      statusBar.hide();
    }
  };

  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(updateStatusBar));
  updateStatusBar(vscode.window.activeTextEditor);
}

export function deactivate(): void {}
