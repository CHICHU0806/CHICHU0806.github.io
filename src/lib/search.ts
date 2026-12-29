export type SearchEntry = {
    title: string
    group: string
    href: string
    summary: string
    tags: string[]
    headings: [label: string, slug: string][]
}

const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\s_-]+/g, '')

// Terms can span fields or sections, but a single term cannot cross a field boundary.
export function search(entries: SearchEntry[], query: string) {
    const terms = query.trim().split(/\s+/).map(normalize).filter(Boolean)
    return entries.flatMap(entry => {
        const fields = [entry.title, entry.group, ...entry.tags, entry.summary].map(normalize)
        const missing = terms.filter(term => !fields.some(field => field.includes(term)))
        const headings = entry.headings.map(([label]) => normalize(label))
        if (missing.some(term => !headings.some(heading => heading.includes(term)))) return []
        const index = missing.length ? headings.findIndex(text => missing.every(term => text.includes(term))) : -1
        // A match across several sections should open the article at its beginning.
        const section = entry.headings[index]
        return [{
            title: entry.title,
            href: entry.href + (section ? '#' + encodeURIComponent(section[1]) : ''),
            label: section ? '章节 · ' + section[0] : entry.group,
            titleMatch: terms.every(term => fields[0].includes(term)),
        }]
    }).sort((a, b) => Number(b.titleMatch) - Number(a.titleMatch))
}
