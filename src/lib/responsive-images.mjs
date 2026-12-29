import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse, serialize } from 'parse5'
import sharp from 'sharp'

const folder = 'responsive-images/v1'
const sizes = '(max-width: 880px) 88vw, 775px'
const widths = [800, 1440]
const attr = (node, key) => node.attrs?.find(a => a.name === key)?.value

function* screenshots(node, prose = false) {
    if (node.tagName === 'picture') return
    if (node.tagName === 'img' && prose && attr(node, 'srcset') === undefined) yield node
    const inside = prose || attr(node, 'class')?.split(/\s+/).includes('prose')
    for (const child of node.childNodes ?? []) yield* screenshots(child, inside)
}

async function localFile(root, base, src) {
    if (!src?.startsWith(base + 'images/')) return
    let path
    try { path = decodeURIComponent(src.slice(base.length).split(/[?#]/, 1)[0]) }
    catch { return }
    if (!/\.(png|jpe?g|webp)$/i.test(path) || /[\\:\0]/.test(path) || path.split('/').includes('..')) return
    const file = await realpath(join(root, path)).catch(() => null)
    if (file?.startsWith(join(root, 'images') + sep)) return file
}

async function previews(file, { cache, output, url }) {
    const source = await readFile(file)
    const { width, pages, orientation } = await sharp(source).metadata()
    if (!width || pages > 1 || orientation > 1) return []

    // Preserve small text exactly at native resolution. Only resized previews are lossy.
    const key = createHash('sha256').update(source).update(sharp.versions.webp).digest('hex').slice(0, 16)
    const candidates = []
    for (const target of new Set(widths.map(w => Math.min(w, width)))) {
        const name = key + '-' + target + '.webp'
        const cached = join(cache, name)
        let bytes = await readFile(cached).catch(error => {
            if (error.code !== 'ENOENT') throw error
        })
        if (!bytes) {
            const options = target === width ? { lossless: true } : { quality: 90, smartSubsample: true }
            bytes = await sharp(source).resize(target).webp(options).toBuffer()
            await writeFile(cached, bytes)
        }
        if (bytes.length >= source.length) continue
        await writeFile(join(output, name), bytes)
        candidates.push(url + name + ' ' + target + 'w')
    }
    return candidates
}

// Process the final static site. Drafts, dev previews and the original files are untouched.
export function responsiveImages() {
    let config
    return {
        name: 'responsive-images',
        hooks: {
            'astro:config:done': context => { config = context.config },
            'astro:build:done': async ({ dir, logger }) => {
                const root = await realpath(fileURLToPath(dir))
                const base = config.base
                const prefix = config.build.assets + '/' + folder + '/'
                const output = join(root, prefix)
                const cache = join(fileURLToPath(config.cacheDir), folder)
                await Promise.all([mkdir(cache, { recursive: true }), mkdir(output, { recursive: true })])
                const jobs = new Map()
                let images = 0, total = 0
                for (const name of await readdir(root, { recursive: true })) {
                    if (!name.endsWith('.html')) continue
                    const page = join(root, name)
                    const html = await readFile(page, 'utf8')
                    if (!html.includes('class="prose"') || !html.includes('src="' + base + 'images/')) continue
                    const doc = parse(html)
                    let changed = false
                    for (const img of screenshots(doc)) {
                        const file = await localFile(root, base, attr(img, 'src'))
                        if (!file) continue
                        if (!jobs.has(file)) {
                            jobs.set(file, previews(file, { cache, output, url: base + prefix }).catch(error => {
                                logger.warn('无法优化插图 ' + name + ' · ' + error.message)
                                return []
                            }))
                        }
                        const candidates = await jobs.get(file)
                        if (!candidates.length) continue
                        img.attrs.push({ name: 'srcset', value: candidates.join(', ') })
                        if (!attr(img, 'sizes')) {
                            const auto = attr(img, 'loading') === 'lazy' ? 'auto, ' : ''
                            img.attrs.push({ name: 'sizes', value: auto + sizes })
                        }
                        changed = true
                        images++
                        total += candidates.length
                    }
                    if (changed) await writeFile(page, serialize(doc))
                }
                if (images) logger.info(images + ' 张正文图片，' + total + ' 个候选')
            },
        },
    }
}
