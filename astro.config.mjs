import { defineConfig } from 'astro/config'
import { createMarkdownProcessor } from './src/lib/markdown-processor.js'
import { responsiveImages } from './src/lib/responsive-images.mjs'
import { sitemap } from './src/lib/sitemap.mjs'

// Keep the existing docs/ publishing contract. A project Pages site can opt into a subpath.
const path = (process.env.SITE_BASE || '').trim().replace(/^\/+|\/+$/g, '')
const base = path ? `/${path}/` : '/'
const site = process.env.SITE_URL || 'https://chichu0806.github.io'

export default defineConfig({
    output: 'static',
    outDir: './docs',
    base,
    site,
    trailingSlash: 'always',
    build: { assets: 'assets', inlineStylesheets: 'always' },
    integrations: [responsiveImages(), sitemap(site, base)],
    vite: {
        plugins: [{
            name: 'katex-woff2',
            enforce: 'pre',
            transform(css, id) {
                if (!id.split('?')[0].endsWith('/katex/dist/katex.min.css')) return
                return css.replace(/,url\([^)]*\.(?:woff|ttf)\) format\([^)]+\)/g, '')
                    .replaceAll('font-display:block', 'font-display:swap')
            },
        }],
    },
    prerenderConflictBehavior: 'error',
    devToolbar: { enabled: false },
    markdown: { processor: createMarkdownProcessor(base) },
})
