/* RIO language definition for Monaco (port of rio.lang), NASM-ish asm, and the editor themes */
window.registerRioLanguages = function (monaco) {
  const KEYWORDS = ['let', 'print', 'if', 'else', 'repeat', 'while', 'end', 'fn', 'call', 'import', 'wait', 'ask', 'askyn', 'stop'];
  window.RIO_KEYWORDS = KEYWORDS;

  monaco.languages.register({ id: 'rio', extensions: ['.rio'], aliases: ['RIO'] });
  monaco.languages.setLanguageConfiguration('rio', {
    comments: { lineComment: '..' },
    wordPattern: /[A-Za-z_][\w.]*/,
    brackets: [['(', ')'], ['[', ']'], ['{', '}']],
    autoClosingPairs: [{ open: '"', close: '"', notIn: ['string', 'comment'] }, { open: '(', close: ')' }, { open: '[', close: ']' }, { open: '{', close: '}' }],
    surroundingPairs: [{ open: '"', close: '"' }, { open: '(', close: ')' }, { open: '[', close: ']' }],
    onEnterRules: [
      { beforeText: />>\s*$/, action: { indentAction: monaco.languages.IndentAction.Indent } },
    ],
    indentationRules: {
      increaseIndentPattern: />>\s*$/,
      decreaseIndentPattern: /^\s*end\b/,
    },
  });
  monaco.languages.setMonarchTokensProvider('rio', {
    keywords: KEYWORDS,
    tokenizer: {
      root: [
        [/\.\..*$/, 'comment'],
        [/"/, { token: 'string', next: '@string' }],
        [/^(\s*)(fn|call)(\s+)([A-Za-z_][\w.]*)/, ['white', 'keyword', 'white', 'entity.name.function']],
        [/^(\s*)([$&])(\s*)([A-Za-z_][\w.]*)/, ['white', 'keyword.operator', 'white', 'entity.name.function']],
        [/^(\s*)(@\?|[~^?!@$&+]|<<)/, ['white', 'keyword.operator']],
        [/>>(?=\s*$)/, 'tag'],
        [/\b\d+\b/, 'number'],
        [/\bturn\b/, 'constant'],
        [/[A-Za-z_][\w.]*/, { cases: { '@keywords': 'keyword', '@default': 'identifier' } }],
      ],
      string: [
        [/\\[ntr"\\]/, 'string.escape'],
        [/[^\\"]+/, 'string'],
        [/"/, { token: 'string', next: '@pop' }],
        [/$/, { token: 'string', next: '@pop' }],
      ],
    },
  });

  monaco.languages.register({ id: 'nasm', extensions: ['.asm', '.nasm'], aliases: ['Assembly (NASM)'] });
  monaco.languages.setLanguageConfiguration('nasm', {
    comments: { lineComment: ';' },
    brackets: [['[', ']'], ['(', ')']],
    autoClosingPairs: [{ open: '[', close: ']' }, { open: '(', close: ')' }, { open: '"', close: '"', notIn: ['string'] }],
  });
  monaco.languages.setMonarchTokensProvider('nasm', {
    ignoreCase: true,
    tokenizer: {
      root: [
        [/;.*$/, 'comment'],
        [/"[^"]*"|'[^']*'/, 'string'],
        [/^\s*[A-Za-z_.$][\w.$]*:/, 'entity.name.function'],
        [/\b(section|segment|global|extern|bits|default|org|equ|times|db|dw|dd|dq|resb|resw|resd|resq|align|use64|use32|%define|%macro|%endmacro|%include)\b/, 'keyword'],
        [/\b(r[a-d]x|e[a-d]x|[a-d][xlh]|r[sd]i|e[sd]i|[sd]il|r[sb]p|e[sb]p|r(8|9|1[0-5])[dwb]?|xmm\d+|ymm\d+|rip)\b/, 'variable.predefined'],
        [/\b(0x[0-9a-f]+|[0-9][0-9a-f]*h|\d+)\b/, 'number'],
        [/\b(mov|lea|push|pop|call|ret|jmp|j[a-z]{1,3}|cmp|test|add|sub|mul|imul|div|idiv|inc|dec|and|or|xor|not|neg|shl|shr|sar|sal|syscall|int|nop|leave|cmov[a-z]+|set[a-z]+|movzx|movsx|rep|movs[bwdq]|stos[bwdq]|lods[bwdq]|cld|std|hlt)\b/, 'keyword.control'],
      ],
    },
  });

  const base = (dark) => ({
    base: dark ? 'vs-dark' : 'vs', inherit: true,
    rules: dark ? [
      { token: 'comment', foreground: '6a737d', fontStyle: 'italic' },
      { token: 'string', foreground: '9ece6a' }, { token: 'string.escape', foreground: '56d4dd' },
      { token: 'keyword', foreground: '4aa3ff', fontStyle: 'bold' }, { token: 'keyword.operator', foreground: 'ff9e64' },
      { token: 'keyword.control', foreground: '4aa3ff' },
      { token: 'entity.name.function', foreground: 'e0af68' }, { token: 'tag', foreground: 'bb9af7' },
      { token: 'number', foreground: 'ff9e64' }, { token: 'constant', foreground: 'bb9af7' },
      { token: 'variable.predefined', foreground: 'f7768e' },
    ] : [
      { token: 'comment', foreground: '6a737d', fontStyle: 'italic' },
      { token: 'string', foreground: '22863a' }, { token: 'string.escape', foreground: '0a7f8f' },
      { token: 'keyword', foreground: '005cc5', fontStyle: 'bold' }, { token: 'keyword.operator', foreground: 'd9480f' },
      { token: 'keyword.control', foreground: '005cc5' },
      { token: 'entity.name.function', foreground: '8a5a00' }, { token: 'tag', foreground: '6f42c1' },
      { token: 'number', foreground: 'd9480f' }, { token: 'constant', foreground: '6f42c1' },
      { token: 'variable.predefined', foreground: 'c2185b' },
    ],
    colors: dark ? {
      'editor.background': '#16171b', 'editor.lineHighlightBackground': '#1d1f25', 'editorGutter.background': '#16171b',
      'editorLineNumber.foreground': '#4d515a', 'editorLineNumber.activeForeground': '#9aa0ac',
      'editor.selectionBackground': '#0077fd44', 'minimap.background': '#16171b',
      'editorWidget.background': '#1d1e23', 'editorWidget.border': '#2c2e35',
    } : {
      'editor.background': '#ffffff', 'editor.lineHighlightBackground': '#f3f6fb', 'editorGutter.background': '#ffffff',
      'editor.selectionBackground': '#0077fd33',
    },
  });
  monaco.editor.defineTheme('rio-dark', base(true));
  monaco.editor.defineTheme('rio-light', base(false));
};
