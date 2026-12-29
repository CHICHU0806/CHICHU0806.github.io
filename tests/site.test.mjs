import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { parse } from 'parse5'

const dir = new URL('../docs/', import.meta.url)
const files = new Set(readdirSync(dir, { recursive: true }).map(file => file.replaceAll('\\', '/')))
const read = name => readFileSync(new URL(name, dir), 'utf8')
const index = JSON.parse(read('search.json'))
const pages = new Map()

function inspect(file) {
    const html = read(file)
    const links = []
    const neighbors = {}
    const related = []
    const ids = new Set()
    const tags = []
    function visit(node, inRelated = false) {
        if (node.tagName) {
            const attr = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]))
            if ('data-related' in attr) inRelated = true
            if (inRelated && node.tagName === 'a') related.push(attr.href)
            if (attr.id) {
                assert(!ids.has(attr.id), file + ' duplicate id ' + attr.id)
                ids.add(attr.id)
            }
            if (attr.href) links.push(attr.href)
            if (node.tagName === 'a' && ['prev', 'next'].includes(attr.rel)) {
                assert(!(attr.rel in neighbors), file + ' duplicate ' + attr.rel)
                neighbors[attr.rel] = attr.href
            }
            if (attr.src) links.push(attr.src)
            if (attr['data-src']) links.push(attr['data-src'])
            if (attr.srcset) {
                for (const item of attr.srcset.split(',')) {
                    const [url, size] = item.trim().split(/\s+/)
                    assert.match(size, /^[1-9]\d*w$/, file + ' invalid srcset')
                    links.push(url)
                }
            }
            if (node.tagName === 'style') {
                const css = node.childNodes.map(node => node.value).join('')
                for (const [, href] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) links.push(href)
            }
            if (node.tagName === 'img' && attr.src?.includes('/images/')) {
                assert(Number(attr.width) > 0 && Number(attr.height) > 0, file + ' image without dimensions')
                assert('alt' in attr, file + ' image without alt')
            }
            tags.push(node.tagName)
        }
        node.childNodes?.forEach(child => visit(child, inRelated))
    }
    visit(parse(html))
    return { html, ids, links, tags, neighbors, related }
}

for (const file of files) if (file.endsWith('.html')) pages.set(file, inspect(file))

const root = 'https://test.invalid'
const base = pages.get('index.html').links.find(href => href.endsWith('/mark.png')).slice(0, -'mark.png'.length)

function checkLink(page, href) {
    assert(!/%5c|\\/i.test(href), page + ' contains an escaped backslash in a URL')
    const link = new URL(href, root + base + page)
    if (link.origin !== root) return
    assert(link.pathname.startsWith(base), page + ' link escapes base path: ' + href)
    let path = decodeURIComponent(link.pathname.slice(base.length))
    if (!path || path.endsWith('/')) path += 'index.html'
    assert(files.has(path), page + ' missing target ' + href)
    if (link.hash && pages.has(path)) {
        assert(pages.get(path).ids.has(decodeURIComponent(link.hash.slice(1))), page + ' missing anchor ' + href)
    }
}

test('The original public entries have real HTML pages', () => {
    const routes = ['index.html', '404.html', 'about/index.html', 'posts/index.html',
        'projects/index.html', 'projects/1/index.html',
        ...['0-2', '1-1', '2-1', '2-2', '3-1', '3-2'].map(id => 'posts/' + id + '/index.html')]
    for (const file of routes) assert(pages.has(file), file)
    assert(files.has('.nojekyll'))
})

test('The sitemap contains the canonical URL of each indexable page exactly once', () => {
    const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
    const expected = []
    for (const { html } of pages.values()) {
        const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
        if (canonical) expected.push(canonical)
        else assert(html.includes('name="robots" content="noindex"'))
    }
    assert.deepEqual(urls.sort(), expected.sort())
    assert.equal(new Set(urls).size, urls.length)
    if (base === '/') assert(read('robots.txt').includes('Sitemap: ' + new URL('sitemap.xml', urls[0])))
})

test('Every page has one title, one main heading and valid internal links, assets and anchors', () => {
    for (const [file, { html, links, tags }] of pages) {
        for (const tag of ['title', 'main', 'h1']) {
            assert.equal(tags.filter(t => t === tag).length, 1, file + ' ' + tag)
        }
        assert(!/katex-error|internal-api-drive-stream|\/download\/authcode\//i.test(html), file)
        for (const href of links) checkLink(file, href)
    }
    for (const file of files) {
        if (!file.endsWith('.css')) continue
        for (const [, href] of read(file).matchAll(/url\(["']?([^"')]+)["']?\)/g)) checkLink(file, href)
    }
})

test('Search result links and every indexed heading resolve to the matching document', () => {
    const routes = new Set()
    for (const item of index) {
        checkLink('search.json', item.href)
        assert(!routes.has(item.href), 'duplicate result ' + item.href)
        routes.add(item.href)
        const file = item.href.slice(base.length) + 'index.html'
        assert(pages.get(file).tags.includes('article'), file)
        for (const [, slug] of item.headings) checkLink('search.json', item.href + '#' + slug)
    }
    assert.equal(routes.size, [...pages.values()].filter(p => p.html.includes('class="prose"')).length)
})

test('Every published post belongs to one series and its neighbors match the archive order', () => {
    const published = new Set(index.map(item => item.href).filter(href => href.startsWith(base + 'posts/')))
    const archived = []
    for (const [path, { links }] of pages) {
        if (!path.startsWith('posts/series/')) continue
        const list = links.filter(href => published.has(href))
        archived.push(...list)
        list.forEach((href, i) => {
            const { neighbors } = pages.get(href.slice(base.length) + 'index.html')
            assert.equal(neighbors.prev, list[i - 1], href + ' previous')
            assert.equal(neighbors.next, list[i + 1], href + ' next')
        })
    }
    assert.deepEqual(archived.sort(), [...published].sort())
})

test('Project references and post backlinks are unique and reciprocal', () => {
    const entries = new Map(index.map(({ href }) => [href, pages.get(href.slice(base.length) + 'index.html')]))
    for (const [href, { related }] of entries) {
        const target = href.startsWith(base + 'posts/') ? 'projects/' : 'posts/'
        assert.equal(new Set(related).size, related.length, href + ' duplicate relation')
        for (const url of related) {
            assert(url.startsWith(base + target), href + ' unexpected related link ' + url)
            assert(entries.get(url)?.related.includes(href), url + ' is missing a backlink to ' + href)
        }
    }
})

test('The homepage stays independent of article code and math assets', () => {
    const home = pages.get('index.html')
    assert(!/katex|highlight\.js|hljs-|markdown-it/i.test(home.html))
    assert(!home.links.some(href => href.includes('/images/posts/')))
    assert(pages.get('posts/3-1/index.html').html.includes('class="katex"'))
    assert(pages.get('posts/3-1/index.html').links.some(href => href.includes('/katex.min.')))
    assert(!pages.get('posts/0-2/index.html').links.some(href => href.includes('/katex.min.')))
    assert(pages.get('posts/1-1/index.html').html.includes('data-copy-code'))
})

test('Only the homepage references replay media, and neither angle preloads', () => {
    const home = pages.get('index.html')
    const videos = [...home.html.matchAll(/<video\b([^>]*)>/g)]
    assert.equal(videos.length, 2)
    for (const [, attrs] of videos) {
        assert.match(attrs, /data-src="[^"]+\.mp4"/)
        assert.match(attrs, /preload="none"/)
        assert.match(attrs, /\bplaysinline\b/)
        assert.match(attrs, /\bmuted\b/)
        assert.doesNotMatch(attrs, /\s(src=|autoplay\b)/)
    }
    assert.match(home.html, /<img [^>]*srcset="[^"]+\.webp \d+w[^"]*"/)
    for (const [page, data] of pages) {
        if (page !== 'index.html') assert(!data.links.some(link => link.endsWith('.mp4')), page)
    }
})

test('The published tree excludes model sources, mesh exports and intermediate data', () => {
    for (const file of files) {
        assert.doesNotMatch(file, /\.(?:usd\w*|stp|step|obj|stl|gltf|glb|urdf|fbx|blend\d*|ply|np[yz]|py|pt|ckpt)$/i)
    }
    for (const name of ['jump', 'profile']) {
        const path = [...files].find(path => path.startsWith('assets/' + name + '.') && path.endsWith('.mp4'))
        assert(path)
        const video = readFileSync(new URL(path, dir))
        assert(video.length <= 700 * 1024, name + ' exceeds the replay budget')
        assert(video.indexOf('moov') > 0 && video.indexOf('moov') < video.indexOf('mdat'), name + ' fast start')
        assert(video.includes('avc1') && !video.includes('soun'), name + ' must be a silent H.264 clip')
    }
})

test('Articles keep the original screenshot, responsive alternatives and accessible mathematics', () => {
    const tools = pages.get('posts/0-2/index.html')
    assert(tools.links.some(link => link.endsWith('.png') && link.includes('/images/posts/')))
    assert(tools.links.some(link => link.endsWith('.webp') && link.includes('/responsive-images/')))
    const math = pages.get('posts/3-2/index.html')
    assert(math.tags.includes('math'))
    assert.match(math.html, /class="katex-display" style="--math-height:/)
    assert(![...files].some(file => /KaTeX_.*\.(woff|ttf)$/.test(file)))
})
