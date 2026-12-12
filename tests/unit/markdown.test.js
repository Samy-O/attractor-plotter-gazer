import {test} from 'node:test';
import assert from 'node:assert/strict';
import {markdown, inline, safeUrl} from '../../js/markdown.js';

test('paragraphs are split on blank lines; lines inside one join', () => {
  assert.equal(markdown('One\ntwo\n\nThree'), '<p>One\ntwo</p>\n<p>Three</p>');
});

test('headings start at h3 (the dialog title is the h2)', () => {
  assert.equal(markdown('# Title\n## Sub\n#### Deep'), '<h3>Title</h3>\n<h4>Sub</h4>\n<h6>Deep</h6>');
});

test('bullet and numbered lists, with continuation lines and a start number', () => {
  assert.equal(markdown('- a\n- b\n  more\n* c'), '<ul><li>a</li><li>b\nmore</li><li>c</li></ul>');
  assert.equal(markdown('1. one\n2. two'), '<ol><li>one</li><li>two</li></ol>');
  assert.equal(markdown('3. three\n4. four'), '<ol start="3"><li>three</li><li>four</li></ol>');
  assert.equal(markdown('Intro\n- item'), '<p>Intro</p>\n<ul><li>item</li></ul>');
});

test('quotes, rules, code blocks and comments', () => {
  assert.equal(markdown('> quoted\n> still'), '<blockquote><p>quoted\nstill</p></blockquote>');
  assert.equal(markdown('a\n\n---\n\nb'), '<p>a</p>\n<hr>\n<p>b</p>');
  assert.equal(markdown('```\n<b>x</b> **y**\n```'), '<pre><code>&lt;b&gt;x&lt;/b&gt; **y**</code></pre>');
  assert.equal(markdown('<!-- hidden\nnote -->\nShown'), '<p>Shown</p>');
});

test('inline emphasis, code and line breaks', () => {
  assert.equal(inline('**bold** and *it* and _it2_'), '<strong>bold</strong> and <em>it</em> and <em>it2</em>');
  assert.equal(inline('`a*b*c`'), '<code>a*b*c</code>');
  assert.equal(inline('snake_case_name stays'), 'snake_case_name stays');
  assert.equal(inline('2 * 3 * 4'), '2 * 3 * 4');
  assert.equal(inline('one  \ntwo'), 'one<br>\ntwo');
});

test('links: external ones open in a new tab, text keeps its emphasis', () => {
  assert.equal(inline('[**Lorenz**](https://en.wikipedia.org/wiki/Lorenz_system)'),
    '<a href="https://en.wikipedia.org/wiki/Lorenz_system" target="_blank" rel="noopener noreferrer"><strong>Lorenz</strong></a>');
  assert.equal(inline('[up](#top)'), '<a href="#top">up</a>');
  assert.equal(inline('<https://a.b/c>'), '<a href="https://a.b/c" target="_blank" rel="noopener noreferrer">https://a.b/c</a>');
  assert.equal(inline('![A plot](docs/p.png)'), '<img src="docs/p.png" alt="A plot">');
});

test('nothing in the file can inject markup or script', () => {
  assert.equal(markdown('<script>alert(1)</script>'), '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  assert.equal(inline('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(inline('[x](javascript:alert(1))'), 'x)');            // the link is dropped, its text kept
  assert.equal(inline('[x](JavaScript:alert)'), 'x');
  assert.equal(inline('![x](data:image/svg+xml,abc)'), '![x](data:image/svg+xml,abc)');
  assert.equal(inline('[x](https://a.b/"onmouseover=y)'), '<a href="https://a.b/&quot;onmouseover=y" target="_blank" rel="noopener noreferrer">x</a>');
  assert.equal(safeUrl('mailto:a@b.c'), 'mailto:a@b.c');
  assert.equal(safeUrl('vbscript:x'), null);
});
