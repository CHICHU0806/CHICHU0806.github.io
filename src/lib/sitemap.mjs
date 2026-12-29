import { writeFile } from 'node:fs/promises'

// The Pages site uses directory URLs. Take the list from Astro so that new
// entries and series don't need a second route registry.
export function sitemap(site, base) {
    const root = new URL(base, site)
    return {
        name: 'static-sitemap',
        hooks: {
            'astro:build:done': async ({ dir, pages }) => {
                const urls = pages.map(page => page.pathname)
                    .filter(path => path !== '404/')
                    .sort()
                    .map(path => new URL(path, root).href.replaceAll('&', '&amp;'))
                const xml = [
                    '<?xml version="1.0" encoding="UTF-8"?>',
                    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
                    ...urls.map(url => '  <url><loc>' + url + '</loc></url>'),
                    '</urlset>',
                    '',
                ]
                await writeFile(new URL('sitemap.xml', dir), xml.join('\n'))
                if (base === '/') {
                    const robots = 'User-agent: *\nAllow: /\nSitemap: ' + new URL('sitemap.xml', root) + '\n'
                    await writeFile(new URL('robots.txt', dir), robots)
                }
            },
        },
    }
}
