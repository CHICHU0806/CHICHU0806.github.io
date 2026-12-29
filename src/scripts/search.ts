import { search, type SearchEntry } from '../lib/search'

const dialog = document.querySelector<HTMLDialogElement>('#search')!
const field = dialog.querySelector('input')!
const results = dialog.querySelector<HTMLElement>('.results')!
const state = dialog.querySelector<HTMLElement>('[role=status]')!
const row = dialog.querySelector('template')!.content.firstElementChild!
let entries: SearchEntry[] | undefined
let selected = -1

function filter() {
    if (!entries) return
    const nodes = search(entries, field.value).map(({ href, title, label }, index) => {
        const link = row.cloneNode(true) as HTMLAnchorElement
        link.id = `match:${index}`
        link.href = href
        link.querySelector('strong')!.textContent = title
        link.querySelector('small')!.textContent = label
        return link
    })
    field.removeAttribute('aria-activedescendant')
    field.setAttribute('aria-expanded', String(nodes.length > 0))
    results.replaceChildren(...nodes)
    selected = -1
    results.scrollTop = 0
    state.textContent = !nodes.length ? '没有匹配的内容，试试其他关键词。'
        : field.value.trim() ? `找到 ${nodes.length} 条结果` : '全部文章和项目'
}

async function open() {
    dialog.showModal()
    field.focus()
    field.select()
    if (!entries) {
        state.textContent = '正在加载索引…'
        try {
            const response = await fetch(dialog.dataset.src!)
            if (!response.ok) throw new Error()
            entries = await response.json()
        } catch {
            state.textContent = '加载失败，请关闭搜索后重试。'
            return
        }
    }
    filter()
}

field.addEventListener('input', filter)
field.addEventListener('keydown', event => {
    const items = results.querySelectorAll('a')
    if (!items.length || event.isComposing) return
    if (event.key === 'Enter') {
        event.preventDefault()
        items[Math.max(selected, 0)].click()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        items[selected]?.setAttribute('aria-selected', 'false')
        const step = event.key === 'ArrowDown' ? 1 : -1
        selected = selected < 0 ? (step === 1 ? 0 : items.length - 1)
            : (selected + step + items.length) % items.length
        items[selected].setAttribute('aria-selected', 'true')
        field.setAttribute('aria-activedescendant', items[selected].id)
        items[selected].scrollIntoView({ block: 'nearest' })
    }
})
document.querySelector('#open-search')!.addEventListener('click', open)
dialog.querySelector('button')!.addEventListener('click', () => dialog.close())
results.addEventListener('click', event => {
    if ((event.target as Element).closest('a')) dialog.close()
})
dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close()
})
document.addEventListener('keydown', event => {
    if (event.isComposing || event.repeat || document.querySelector('dialog[open]')) return
    if ((event.target as Element)?.closest('input,textarea,select,[contenteditable]')) return
    if (((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') ||
        (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey)) {
        event.preventDefault()
        void open()
    }
})
