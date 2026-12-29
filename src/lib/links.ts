import type { Entry } from './content'
import type { SeriesId } from '../data/series'

export function url(path = '') {
    return import.meta.env.BASE_URL + path.replace(/^\/+/, '')
}

export function entryUrl(entry: Entry) {
    return url(`${entry.collection}/${entry.id}/`)
}

export function seriesUrl(id: SeriesId) {
    return url(`posts/series/${id}/`)
}
