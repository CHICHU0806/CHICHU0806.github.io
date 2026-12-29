import { getCollection, type CollectionEntry } from 'astro:content'

export type Post = CollectionEntry<'posts'>
export type Project = CollectionEntry<'projects'>
export type Entry = Post | Project

// ISO dates sort lexically. A stable tie-breaker keeps a same-day tutorial in order.
function byId(a: Entry, b: Entry) {
    return a.id.localeCompare(b.id, 'en', { numeric: true })
}

function byDate(a: Entry, b: Entry) {
    return b.data.date.localeCompare(a.data.date) || byId(a, b)
}

export async function getPosts() {
    return (await getCollection('posts', ({ data }) => !data.draft)).sort(byDate)
}

export async function getProjects() {
    return (await getCollection('projects', ({ data }) => !data.draft)).sort(byDate)
}

function byReadingOrder(a: Post, b: Post) {
    return (a.data.order ?? Infinity) - (b.data.order ?? Infinity)
        || a.data.date.localeCompare(b.data.date)
        || byId(a, b)
}

// The archive and previous/next links always use the same ordered groups.
export function groupBySeries(posts: Post[]) {
    const groups = Object.groupBy(posts, post => post.data.series)
    for (const entries of Object.values(groups)) entries.sort(byReadingOrder)
    return groups
}

// A project owns the list of references. Derive backlinks without editing the posts.
export async function getLinkedContent() {
    const [projects, posts] = await Promise.all([getProjects(), getPosts()])
    const bySlug = new Map(posts.map(post => [post.id, post]))
    const projectsByPost = new Map<Post, Project[]>()
    const details = projects.map(project => ({
        project,
        related: project.data.related.map(id => {
            const post = bySlug.get(id)
            if (!post) throw new Error(`项目 ${project.id} 关联了未发布或不存在的文章 ${id}`)
            const backlinks = projectsByPost.get(post) ?? []
            backlinks.push(project)
            projectsByPost.set(post, backlinks)
            return post
        }),
    }))
    return { posts, projects: details, projectsByPost }
}
