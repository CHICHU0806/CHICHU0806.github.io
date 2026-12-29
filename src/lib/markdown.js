import MarkdownIt from 'markdown-it'
import texmath from 'markdown-it-texmath'
import katex from 'katex'
import hljs from 'highlight.js'


const md = new MarkdownIt({
    html: false,
    linkify: true,
    typographer: true,
    breaks: false,

    highlight(code, language) {
        if (language && hljs.getLanguage(language)) {
            try {
                return hljs.highlight(code, {
                    language,
                    ignoreIllegals: true,
                }).value
            } catch {
                return md.utils.escapeHtml(code)
            }
        }

        return md.utils.escapeHtml(code)
    },
})


// Keep site-relative links working when hosted under a subdirectory.
md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
    const link = tokens[idx]
    const href = link.attrGet('href')
    if (env.base && /^\/(?!\/)/.test(href)) link.attrSet('href', env.base + href.slice(1))
    return self.renderToken(tokens, idx, options)
}

const renderImage = md.renderer.rules.image
md.renderer.rules.image = function (tokens, idx, options, env, self) {
    const image = tokens[idx]
    const attributes = env.image?.(image.attrGet('src')) ?? {}
    for (const [key, value] of Object.entries(attributes)) image.attrSet(key, String(value))
    image.attrSet('loading', 'lazy')
    image.attrSet('decoding', 'async')
    return renderImage(tokens, idx, options, env, self)
}

md.use(texmath, { engine: katex, delimiters: 'dollars' })

// Use texmath's delimiters but let KaTeX report errors directly to the build.
// Its default renderer silently converts some invalid commands to red text.
for (const kind of ['math_inline', 'math_inline_double', 'math_block', 'math_block_eqno']) {
    md.renderer.rules[kind] = (tokens, index) => {
        const token = tokens[index]
        const html = katex.renderToString(token.content, {
            displayMode: kind !== 'math_inline',
            strict: 'ignore',
            throwOnError: true,
        })
        if (kind !== 'math_block_eqno') return html
        return `<div class="eqno">${html}<span>(${md.utils.escapeHtml(token.info)})</span></div>`
    }
}


const languageLabelMap = {
    c: 'C',
    cpp: 'C++',
    cxx: 'C++',
    js: 'JavaScript',
    javascript: 'JavaScript',
    ts: 'TypeScript',
    json: 'JSON',
    bash: 'Bash',
    shell: 'Shell',
    powershell: 'PowerShell',
    text: 'Text',
    plaintext: 'Text',
}

function getLanguageLabel(language) {
    const normalizedLanguage = language.toLowerCase()
    return Object.hasOwn(languageLabelMap, normalizedLanguage)
        ? languageLabelMap[normalizedLanguage]
        : language.toUpperCase()
}

// Close and reopen multiline highlight spans at each row so copying preserves indentation.
function splitHighlightedCodeLines(highlightedCode) {
    const rawLines = highlightedCode.split('\n')
    const openTags = []

    return rawLines.map((rawLine, lineIndex) => {
        let line = openTags.join('')
        let cursor = 0

        for (const match of rawLine.matchAll(/<\/?span\b[^>]*>/g)) {
            const tag = match[0]

            line += rawLine.slice(cursor, match.index) + tag

            if (tag.startsWith('</')) {
                openTags.pop()
            } else {
                openTags.push(tag)
            }

            cursor = match.index + tag.length
        }

        line += rawLine.slice(cursor)

        if (lineIndex < rawLines.length - 1) {
            line += '</span>'.repeat(openTags.length)
        }

        return line
    })
}

function renderCodeLines(lines) {
    return lines
        .map((line, index) => {
            return `<span class="code-line"><span class="code-line-number" aria-hidden="true">${index + 1}</span><span class="code-line-content">${line}</span></span>`
        })
        .join('')
}

md.renderer.rules.fence = function (tokens, idx, options) {
    const token = tokens[idx]
    const rawInfo = token.info ? token.info.trim() : ''
    const language = rawInfo.split(/\s+/g)[0] || 'text'
    const code = token.content.replace(/\r?\n$/, '')

    const highlighted = options.highlight
        ? options.highlight(code, language)
        : md.utils.escapeHtml(code)

    const label = getLanguageLabel(language)
    const lines = renderCodeLines(splitHighlightedCodeLines(highlighted))

    return `<div class="code-block"><div class="code-header"><span class="code-lang">${md.utils.escapeHtml(label)}</span><button type="button" class="code-copy-button" data-copy-code>复制代码</button></div><pre><code class="hljs language-${md.utils.escapeHtml(language)}">${lines}</code></pre></div>`
}

function slugify(text) {
    const slug = text
        .normalize('NFKC')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^\p{L}\p{N}\-_]+/gu, '')
        .replace(/-+/g, '-')
        .replace(/^-+|-+$/g, '')

    return slug || 'section'
}

function createUniqueSlug(text, usedSlugs) {
    const baseSlug = slugify(text)
    let slug = baseSlug
    let suffix = 2

    while (usedSlugs.has(slug)) {
        slug = `${baseSlug}-${suffix}`
        suffix += 1
    }

    usedSlugs.add(slug)

    return slug
}

function getPlainText(tokens = []) {
    return tokens
        .map((token) => {
            if (token.children?.length) {
                return getPlainText(token.children)
            }

            if (token.type === 'softbreak' || token.type === 'hardbreak') {
                return ' '
            }

            return token.content || ''
        })
        .join('')
}

md.renderer.rules.heading_open = function (tokens, idx, options, env, self) {
    const token = tokens[idx]
    const contentToken = tokens[idx + 1]

    const level = Number(token.tag.replace('h', ''))
    const title = (
        getPlainText(contentToken?.children).trim() ||
        contentToken?.content?.trim() ||
        ''
    )
    const id = createUniqueSlug(title, env.headingSlugSet)

    token.attrSet('id', id)

    env.toc.push({
        id,
        level,
        title,
    })

    return self.renderToken(tokens, idx, options)
}


export function renderMarkdownWithToc(markdownText = '', { image, base } = {}) {
    const env = {
        image,
        base,
        toc: [],
        // A heading such as "main()" must not target the layout's skip link or a control.
        headingSlugSet: new Set(['main', 'top', 'theme', 'search', 'open-search', 'search-results']),
    }

    const html = md.render(markdownText, env)

    return {
        html,
        toc: env.toc,
    }
}
