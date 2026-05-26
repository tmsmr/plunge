import { describe, it, expect } from 'vitest';
import { renderMarkdown } from '../src/markdown.js';

describe('renderMarkdown', () => {
  it('renders plain text as paragraph', () => {
    const html = renderMarkdown('Hello world');
    expect(html).toBe('<p>Hello world</p>');
  });

  it('renders headers', () => {
    expect(renderMarkdown('# Title')).toBe('<h1>Title</h1>');
    expect(renderMarkdown('## Subtitle')).toBe('<h2>Subtitle</h2>');
    expect(renderMarkdown('### Third')).toBe('<h3>Third</h3>');
    expect(renderMarkdown('#### Fourth')).toBe('<h4>Fourth</h4>');
  });

  it('renders bold text', () => {
    const html = renderMarkdown('**bold**');
    expect(html).toBe('<p><strong>bold</strong></p>');
  });

  it('renders italic text', () => {
    const html = renderMarkdown('*italic*');
    expect(html).toBe('<p><em>italic</em></p>');
  });

  it('renders inline code', () => {
    const html = renderMarkdown('`code`');
    expect(html).toBe('<p><code>code</code></p>');
  });

  it('renders links', () => {
    const html = renderMarkdown('[text](https://example.com)');
    expect(html).toBe('<p><a href="https://example.com" target="_blank" rel="noopener">text</a></p>');
  });

  it('renders unordered lists', () => {
    const html = renderMarkdown('- one\n- two\n- three');
    expect(html).toBe('<ul>\n  <li>one</li>\n  <li>two</li>\n  <li>three</li>\n</ul>');
  });

  it('renders code blocks', () => {
    const html = renderMarkdown('```ts\nconst x = 1;\n```');
    expect(html).toBe('<pre><code class="language-ts">const x = 1;</code></pre>');
  });

  it('escapes HTML in text', () => {
    const html = renderMarkdown('<script>alert(1)</script>');
    expect(html).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  });

  it('handles mixed inline formatting', () => {
    const html = renderMarkdown('**bold** and *italic* and `code`');
    expect(html).toBe('<p><strong>bold</strong> and <em>italic</em> and <code>code</code></p>');
  });
});
