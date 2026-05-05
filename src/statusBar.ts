import * as vscode from 'vscode';

let _item: vscode.StatusBarItem | undefined;

export function initStatusBar(item: vscode.StatusBarItem): void {
  _item = item;
}

export function setStatusBarText(text: string, tooltip?: string): void {
  if (!_item) return;
  _item.text = text;
  if (tooltip) _item.tooltip = tooltip;
}

export function resetStatusBar(): void {
  if (!_item) return;
  _item.text = '$(pencil) Prosemancer';
  _item.tooltip = 'Click to check Ollama connection';
}
