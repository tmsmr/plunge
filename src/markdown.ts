export function renderMarkdown(source: string): string {
  const lines = source.split('\n');
  let html = '';
  let inCodeBlock = false;
  let codeBlockLang = '';
  let codeBlockLines: string[] = [];
  let inList = false;

  function flushCodeBlock(): void {
    if (codeBlockLines.length > 0) {
      const code = escapeHtml(codeBlockLines.join('\n'));
      const langAttr = codeBlockLang ? ` class="language-${escapeHtml(codeBlockLang)}"` : '';
      html += `<pre><code${langAttr}>${code}</code></pre>\n`;
      codeBlockLines = [];
      codeBlockLang = '';
    }
  }

  function flushList(): void {
    if (inList) {
      html += '</ul>\n';
      inList = false;
    }
  }

  for (const rawLine of lines) {
    const line = rawLine;

    if (inCodeBlock) {
      if (line.trimStart().startsWith('```')) {
        flushCodeBlock();
        inCodeBlock = false;
      } else {
        codeBlockLines.push(line);
      }
      continue;
    }

    if (line.trimStart().startsWith('```')) {
      flushList();
      const trimmed = line.trimStart();
      codeBlockLang = trimmed.slice(3).trim();
      inCodeBlock = true;
      continue;
    }

    if (line.trimStart().startsWith('- ')) {
      if (!inList) {
        html += '<ul>\n';
        inList = true;
      }
      const item = inlineMarkdown(line.trimStart().slice(2));
      html += `  <li>${item}</li>\n`;
      continue;
    } else {
      flushList();
    }

    const trimmed = line.trim();
    if (trimmed === '') {
      html += '<br>\n';
      continue;
    }

    const headerMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      const text = escapeHtml(headerMatch[2]);
      html += `<h${level}>${text}</h${level}>\n`;
      continue;
    }

    html += `<p>${inlineMarkdown(trimmed)}</p>\n`;
  }

  if (inCodeBlock) {
    flushCodeBlock();
  }
  flushList();

  return html.trim();
}

function inlineMarkdown(text: string): string {
  let html = escapeHtml(text);

  // links: [text](url)
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, rawHref) => {
    const href = rawHref.trim();
    if (/^(javascript|data|vbscript):/i.test(href)) {
      return `<a>${text}</a>`;
    }
    return `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
  });

  // bold: **text**
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  // italic: *text* (but not inside already-converted tags)
  html = html.replace(/(^|[^*])\*([^*]+)\*(?![*])/g, '$1<em>$2</em>');

  // inline code: `code`
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  return html;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
