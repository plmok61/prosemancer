import * as vscode from 'vscode';
import * as path from 'path';
import { Message } from './ollamaClient';

export interface BuildOptions {
  mode?: 'complete' | 'rewrite';
  instruction?: string;
  selectedText?: string;
}

async function readFile(filePath: string): Promise<string> {
  try {
    const bytes = await vscode.workspace.fs.readFile(vscode.Uri.file(filePath));
    return Buffer.from(bytes).toString('utf-8');
  } catch {
    return '';
  }
}

async function readCanonFiles(workspaceRoot: string): Promise<string> {
  const canonUri = vscode.Uri.file(path.join(workspaceRoot, 'canon'));
  try {
    const entries = await vscode.workspace.fs.readDirectory(canonUri);
    const mdFiles = entries
      .filter(([name, type]) => type === vscode.FileType.File && name.endsWith('.md'))
      .map(([name]) => name)
      .sort();

    const sections = await Promise.all(
      mdFiles.map(async (file) => {
        const content = await readFile(path.join(workspaceRoot, 'canon', file));
        return `=== ${file} ===\n${content}`;
      })
    );
    return sections.filter(Boolean).join('\n\n');
  } catch {
    return '';
  }
}

export async function buildMessages(
  document: vscode.TextDocument,
  cursorPosition: vscode.Position,
  options: BuildOptions = {}
): Promise<Message[]> {
  const { mode = 'complete', instruction, selectedText } = options;
  const config = vscode.workspace.getConfiguration('prosemancer');
  const includeCanon = config.get<boolean>('context.includeCanon', true);
  const surroundingLines = config.get<number>('context.surroundingLines', 100);
  const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

  // --- Build reference blocks ---
  let voiceBlock = '';
  let outlineBlock = '';
  let canonBlock = '';

  if (workspaceRoot) {
    const [voice, outline, canon] = await Promise.all([
      readFile(path.join(workspaceRoot, '.writing-instructions.md')),
      readFile(path.join(workspaceRoot, 'outline', 'outline.md')),
      includeCanon ? readCanonFiles(workspaceRoot) : Promise.resolve(''),
    ]);

    if (voice) voiceBlock = `\n\n== AUTHOR'S VOICE & STYLE (follow these instructions above all else) ==\n${voice}`;
    if (outline) outlineBlock = `\n\n== STORY OUTLINE (for chapter/arc awareness) ==\n${outline}`;
    if (canon) canonBlock = `\n\n== REFERENCE MATERIAL (consistency only — do not reproduce or summarize) ==\n${canon}`;
  }

  // --- Build system prompt ---
  let systemPrompt: string;

  if (mode === 'rewrite') {
    systemPrompt =
      'You are a prose editor for a fiction author. ' +
      'Rewrite the passage provided by the user. ' +
      'Keep the same meaning, characters, and events — improve only the prose quality, rhythm, and clarity. ' +
      'Return only the rewritten passage. No commentary, no explanations, no headings.' +
      voiceBlock + outlineBlock + canonBlock;
  } else {
    systemPrompt =
      'You are a prose writing assistant for a fiction author. ' +
      'Write the next sentences or paragraphs of the story in the same voice, style, tense, and register as the passage. ' +
      'Write only prose — never summaries, character descriptions, explanations, or headings. ' +
      'Never repeat what was just written. If the passage ends mid-sentence, complete it naturally and continue.' +
      voiceBlock + outlineBlock + canonBlock;
  }

  // --- Build user message ---
  let userContent: string;

  if (mode === 'rewrite' && selectedText) {
    const instrSuffix = instruction ? ` Instruction: ${instruction}.` : '';
    userContent = `Rewrite this passage${instrSuffix}\n\n${selectedText}`;
  } else {
    const startLine = Math.max(0, cursorPosition.line - surroundingLines);
    const textBeforeCursor = document.getText(
      new vscode.Range(startLine, 0, cursorPosition.line, cursorPosition.character)
    );
    const instrSuffix = instruction ? `\n\nInstruction: ${instruction}` : '';
    userContent = `Continue this passage with prose only:${instrSuffix}\n\n${textBeforeCursor}`;
  }

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userContent },
  ];
}
