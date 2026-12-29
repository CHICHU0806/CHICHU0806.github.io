import type { APIRoute } from 'astro'
import { render } from 'astro:content'
import { getPosts, getProjects } from '../lib/content'
import { entryUrl } from '../lib/links'
import { series } from '../data/series'
import type { SearchEntry } from '../lib/search'

// No article bodies in the client index. Load only when the dialog opens.
export const GET: APIRoute = async () => {
    const entries = [...await getPosts(), ...await getProjects()]
    const items = await Promise.all(entries.map(async (entry): Promise<SearchEntry> => ({
        title: entry.data.title,
        tags: entry.data.tags,
        summary: entry.data.summary,
        group: entry.collection === 'posts' ? series[entry.data.series].title : '项目 · ' + entry.data.category,
        href: entryUrl(entry),
        headings: (await render(entry)).headings.map(({ text, slug }) => [text, slug]),
    })))
    return Response.json(items)
}
