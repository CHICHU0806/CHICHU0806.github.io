import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse } from 'parse5'
import sharp from 'sharp'
import { responsiveImages } from '../src/lib/responsive-images.mjs'

async function fixture(t) {
    const root = await mkdtemp(join(tmpdir(), 'chichu-images-'))
    t.after(() => rm(root, { recursive: true }))
    const cache = join(root, 'cache')
    const site = join(root, 'docs')
    const images = join(site, 'images', '教程')
    await mkdir(images, { recursive: true })

    async function build(html, base = '/blog/') {
        const page = join(site, 'index.html')
        await writeFile(page, '<!doctype html><article><div class="prose">' + html + '</div></article>')
        const { hooks } = responsiveImages()
        const warnings = []
        hooks['astro:config:done']({ config: {
            base, cacheDir: pathToFileURL(cache), build: { assets: 'assets' },
        } })
        await hooks['astro:build:done']({
            dir: pathToFileURL(site),
            logger: { info() {}, warn: message => warnings.push(message) },
        })
        const results = {}
        function visit(node) {
            if (node.tagName === 'img') {
                const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]))
                results[attrs.id] = attrs
            }
            node.childNodes?.forEach(visit)
        }
        visit(parse(await readFile(page, 'utf8')))
        return { results, warnings }
    }
    return { site, images, cache: join(cache, 'responsive-images/v1'), build }
}

function screenshot(file, width) {
    return sharp({ create: { width, height: width / 2, channels: 3, background: '#2b27ce' } })
        .png({ compressionLevel: 0 }).toFile(file)
}

test('Screenshots keep original dimensions and queries. Small screenshots use lossless WebP', async t => {
    const { site, images, build } = await fixture(t)
    await screenshot(join(images, '大图.png'), 1600)
    await screenshot(join(images, '小图.png'), 512)
    const src = '/blog/images/' + encodeURIComponent('教程') + '/大图.png?v=2'
    const { results } = await build(
        '<img id="big" loading="lazy" width="1600" height="800" alt="板卡" src="' + src + '">' +
        '<img id="small" src="/blog/images/教程/小图.png">'
    )
    const { srcset, sizes, ...original } = results.big
    assert.deepEqual(original, { src, id: 'big', loading: 'lazy', width: '1600', height: '800', alt: '板卡' })
    assert.match(sizes, /^auto, /)
    for (const [set, expected] of [[srcset, [800, 1440]], [results.small.srcset, [512]]]) {
        const candidates = set.split(', ')
        assert.equal(candidates.length, expected.length)
        for (const [i, candidate] of candidates.entries()) {
            const [url, width] = candidate.split(' ')
            assert(url.startsWith('/blog/assets/'))
            assert.equal(width, expected[i] + 'w')
            const bytes = await readFile(join(site, url.slice('/blog/'.length)))
            const meta = await sharp(bytes).metadata()
            assert.deepEqual([meta.format, meta.width, meta.height], ['webp', expected[i], expected[i] / 2])
            if (meta.width === 512) assert.equal(bytes.subarray(12, 16).toString(), 'VP8L')
        }
    }
})

test('Unchanged builds reuse the cache. Replacing a source changes the public URL', async t => {
    const { images, cache, build } = await fixture(t)
    const src = join(images, '截图.png')
    await screenshot(src, 1000)
    const html = '<img id="img" src="/images/教程/截图.png">'
    const first = await build(html, '/')
    const files = await readdir(cache)
    const times = () => Promise.all(files.map(async name => (await stat(join(cache, name))).mtimeMs))
    const before = await times()
    assert.equal(files.length, 2)
    assert.deepEqual((await build(html, '/')).results, first.results)
    assert.deepEqual(await times(), before)
    await screenshot(src, 1200)
    assert.notEqual((await build(html, '/')).results.img.srcset, first.results.img.srcset)
})

test('Custom, external, missing, invalid, out-of-root and already smaller images are untouched', async t => {
    const { images, site, build } = await fixture(t)
    await screenshot(join(site, 'private.png'), 200)
    await screenshot(join(images, 'test.png'), 128)
    await writeFile(join(images, 'broken.png'), 'invalid')
    await sharp({ create: { width: 1, height: 1, channels: 3, background: 'white' } })
        .webp({ lossless: true }).toFile(join(images, 'tiny.webp'))
    const { results, warnings } = await build([
        '<picture><img id="picture" src="/blog/images/教程/test.png"></picture>',
        '<img id="custom" src="/blog/images/教程/test.png" srcset="provided.webp 100w">',
        '<img id="outside" src="/blog/images/%2e%2e/private.png">',
        '<img id="domain" src="//example.org/images/test.png">',
        '<img id="other" src="/other/images/教程/test.png">',
        '<img id="tiny" src="/blog/images/教程/tiny.webp">',
        '<img id="missing" src="/blog/images/教程/missing.png">',
        '<img id="broken" src="/blog/images/教程/broken.png">',
    ].join(''))
    for (const [id, attrs] of Object.entries(results)) {
        assert.equal(attrs.srcset, id === 'custom' ? 'provided.webp 100w' : undefined, id)
        assert(!attrs.sizes)
    }
    assert.equal(warnings.length, 1)
})
