import { readFileSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { imageSize } from 'image-size'
import { renderMarkdownWithToc } from './markdown.js'

const publicDir = resolve('public')

function imageAttributes(src, base) {
    if (/^(?:https?:)?\/\//i.test(src)) return { src }
    const path = src.replace(/^\/+/, '')
    const file = resolve(publicDir, decodeURIComponent(path.split(/[?#]/, 1)[0]))
    if (!file.startsWith(publicDir + sep)) throw new Error('插图路径越界')
    const { width, height } = imageSize(readFileSync(file))
    return { src: base + path, width, height }
}

// Astro invokes this only at build time or in the local dev server.
export function createMarkdownProcessor(base) {
    return {
        name: 'markdown-it',
        options: { base },
        async createRenderer() {
            return {
                async render(source, { frontmatter = {} } = {}) {
                    if (/internal-api-drive-stream\.feishu\.cn|\/download\/authcode\//i.test(source)) {
                        throw new Error('正文包含临时授权链接，请替换为本地资源。')
                    }
                    const { html, toc } = renderMarkdownWithToc(source, {
                        image: src => imageAttributes(src, base),
                        base,
                    })
                    if (toc.some(item => item.level === 1)) throw new Error('标题已由 title 生成，正文请从 ## 开始。')
                    return {
                        code: html,
                        metadata: {
                            frontmatter: { ...frontmatter, hasMath: html.includes('class="katex"') },
                            headings: toc.map(({ id, level, title }) => ({ slug: id, depth: level, text: title })),
                            localImagePaths: [],
                            remoteImagePaths: [],
                        },
                    }
                },
            }
        },
    }
}
