import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { seriesIds } from './data/series'

const text = z.string().trim().min(1)
const entry = z.object({
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '网址标识只用小写字母、数字和连字符'),
    title: text,
    date: z.iso.date(),
    summary: text,
    tags: z.array(text).default([]),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
}).strict()

// Render each file with the current processor and image dimensions when building its route.
// Persisting HTML by Markdown digest alone would miss changes to either of those inputs.
const content = (base: string) => glob({ base, pattern: '**/*.md', deferRender: true })

const posts = defineCollection({
    loader: content('./src/posts'),
    schema: entry.extend({
        series: z.enum(seriesIds),
        order: z.number().int().positive().optional(),
    }),
})

const projects = defineCollection({
    loader: content('./src/projects'),
    schema: entry.extend({
        category: text,
        related: z.array(text).refine(ids => new Set(ids).size === ids.length, '关联文章重复').default([]),
    }),
})

export const collections = { posts, projects }
