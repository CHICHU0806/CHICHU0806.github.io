import { defineConfig } from 'astro/config'
import { createMarkdownProcessor } from './src/lib/markdown-processor.js'

// Keep the existing docs/ publishing contract. A project Pages site can opt into a subpath.
const path = (process.env.SITE_BASE || '').trim().replace(/^\/+|\/+$/g, '')
const base = path ? `/${path}/` : '/'

export default defineConfig({
    output: 'static',
    outDir: './docs',
    base,
    site: process.env.SITE_URL || 'https://chichu0806.github.io',
    trailingSlash: 'always',
    build: { assets: 'assets' },
    prerenderConflictBehavior: 'error',
    devToolbar: { enabled: false },
    markdown: { processor: createMarkdownProcessor(base) },
})
