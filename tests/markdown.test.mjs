import test from 'node:test'
import assert from 'node:assert/strict'
import { parseFragment } from 'parse5'
import { createMarkdownProcessor } from '../src/lib/markdown-processor.js'
import { renderMarkdownWithToc } from '../src/lib/markdown.js'

const md = await createMarkdownProcessor('/blog/').createRenderer()

test('Headings have plain labels and unique anchors, even for a literal suffix', () => {
    const source = '## **同名**\n## 同名\n## 同名-2\n### BSP\\_FDCAN'
    const { toc } = renderMarkdownWithToc(source)
    assert.deepEqual(toc.map(h => h.id), ['同名', '同名-2', '同名-2-2', 'bsp_fdcan'])
    assert.equal(toc.at(-1).title, 'BSP_FDCAN')
})

test('Firmware headings cannot steal page or search controls as their anchors', () => {
    const { toc } = renderMarkdownWithToc('## `main()`\n## Top\n## Search\n## main()')
    assert.deepEqual(toc.map(h => h.id), ['main-2', 'top-2', 'search-2', 'main-3'])
})

test('Highlighted lines can be copied with whitespace and multiline comments intact', () => {
    const source = '\n/* line one\n   line two */\n\n  if (x < y && ok) {\n    run();\n  }\n'
    const { html } = renderMarkdownWithToc('```cpp\n' + source + '\n```')
    const result = []
    function getText(n) {
        return n.nodeName === '#text' ? n.value : n.childNodes.map(getText).join('')
    }
    function collect(n) {
        if (n.attrs?.some(a => a.value === 'code-line-content')) result.push(getText(n))
        n.childNodes?.forEach(collect)
    }
    collect(parseFragment(html))
    assert.equal(result.join('\n'), source)
    assert.match(html, /data-copy-code/)
    assert.match(html, /hljs-comment/)
})

test('Math, internal links and image sizes are rendered at build time', async () => {
    const { code } = await md.render('$$x^2$$\n\n[文章](/posts/)\n\n![板卡](images/posts/F407-Board/CAN/image1.png)')
    assert.match(code, /class="katex"/)
    assert.match(code, /href="\/blog\/posts\/"/)
    assert.match(code, /src="\/blog\/images\/posts\//)
    assert.match(code, /width="\d+" height="\d+"/)
    assert.match(code, /loading="lazy"/)
    assert.doesNotMatch(code, /katex-error/)
})

test('Broken assets, duplicate page headings, invalid math and signed URLs fail the build', async () => {
    await assert.rejects(md.render('![missing](/images/absent-file.png)'), /ENOENT/)
    await assert.rejects(md.render('# Duplicate'), /title/)
    await assert.rejects(md.render('$$\\doesnotexist$$'), /KaTeX/)
    await assert.rejects(md.render('![image](https://example.org/download/authcode/?code=test)'), /授权/)
    assert.doesNotMatch((await md.render('<script>alert(1)</script>')).code, /<script>/)
})

test('Image queries are kept in URLs, never in file names', async () => {
    const { code } = await md.render('![本地](/images/千里马头.png?v=2) ![外链](//example.org/photo.jpg)')
    assert.match(code, /src="\/blog\/images\/[^"]+\.png\?v=2"/)
    assert.match(code, /src="\/\/example\.org\/photo.jpg"/)
})

test('Offscreen formulas, code and tables can be reached with a keyboard before hydration', async () => {
    const source = ['$$x^2$$', '```c\nint main(void);\n```', '| a | b |\n|---|---|\n| 1 | 2 |'].join('\n\n')
    const { code } = await md.render(source)
    assert.match(code, /<span tabindex="0" class="katex-display" style="--math-height:/)
    assert.match(code, /<pre tabindex="0" style="--rows:1">/)
    assert.match(code, /<table tabindex="0">/)
})
