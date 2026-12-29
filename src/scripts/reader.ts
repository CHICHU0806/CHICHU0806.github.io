const body = document.querySelector<HTMLElement>('.prose')!
const progress = document.querySelector<HTMLElement>('.reading-progress')!

// Use native anchors so copied links, keyboard navigation, and browser history all work.
const toc = document.querySelector<HTMLDetailsElement>('.toc')
const compact = matchMedia('(max-width: 960px)')
const links = Array.from(toc?.querySelectorAll('a') ?? [])
const titles = links.map(link => document.getElementById(decodeURIComponent(link.hash.slice(1)))!)
let current = -1
let positions: number[] = []
let distance = 0
let dirty = true

function fitToc() {
    if (toc) toc.open = !compact.matches
}
fitToc()
compact.addEventListener('change', fitToc)
toc?.addEventListener('click', event => {
    if (compact.matches && (event.target as Element).closest('a')) toc.open = false
})

function updateReadingPosition() {
    const y = scrollY
    if (dirty) {
        positions = titles.map(title => title.getBoundingClientRect().top + y)
        distance = y + body.getBoundingClientRect().bottom - innerHeight
        dirty = false
    }
    const fraction = distance > 0 ? y / distance : 0
    const next = positions.findLastIndex(top => top < y + 145)
    progress.style.transform = `scaleX(${Math.max(0, Math.min(1, fraction))})`
    if (next === current) return
    links[current]?.removeAttribute('aria-current')
    current = next
    const active = links[current]
    if (!active) return
    active.setAttribute('aria-current', 'location')
    if (!compact.matches && toc?.open) {
        const nav = active.parentElement!
        const y = active.getBoundingClientRect().top - nav.getBoundingClientRect().top
        if (y < 0 || y + active.offsetHeight > nav.clientHeight) nav.scrollTop += y - nav.clientHeight / 3
    }
}

let frame = 0
function schedule() {
    if (frame) return
    frame = requestAnimationFrame(() => {
        frame = 0
        updateReadingPosition()
    })
}
function measure() {
    dirty = true
    schedule()
}
const layout = new ResizeObserver(measure)
layout.observe(body)
if (toc) layout.observe(toc)
window.addEventListener('scroll', schedule, { passive: true })
window.addEventListener('resize', measure)
schedule()

// Don't force layout of all deferred formulas and listings to check keyboard access.
const nearby = new Set<HTMLElement>()
function updateScrollStops() {
    const overflowing = new Set([...nearby].filter(element => element.scrollWidth > element.clientWidth))
    nearby.forEach(element => {
        if (overflowing.has(element)) {
            if (element.tabIndex !== 0) element.tabIndex = 0
        } else if (element !== document.activeElement) element.removeAttribute('tabindex')
    })
}
const widths = new ResizeObserver(updateScrollStops)
const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
        const element = entry.target as HTMLElement
        if (entry.isIntersecting) {
            nearby.add(element)
            widths.observe(element)
        } else {
            if (nearby.delete(element)) element.tabIndex = 0
            widths.unobserve(element)
        }
    }
}, { rootMargin: '360px 0px' })
body.querySelectorAll('pre,table,.katex-display').forEach(el => visibility.observe(el))
document.fonts.addEventListener('loadingdone', () => {
    measure()
    updateScrollStops()
})

body.querySelectorAll<HTMLButtonElement>('[data-copy-code]').forEach(button => {
    const block = button.closest('.code-block')!
    let timer: number
    button.addEventListener('click', async () => {
        const source = Array.from(block.querySelectorAll('.code-line-content'), line => line.textContent).join('\n')
        try {
            await navigator.clipboard.writeText(source)
            button.textContent = '已复制'
        } catch {
            const area = document.createElement('textarea')
            area.value = source
            area.readOnly = true
            area.setAttribute('aria-label', '选中的代码，请手动复制')
            area.style.cssText = 'display:block;width:100%;padding:10px;font:14px var(--mono);'
            block.before(area)
            area.select()
            button.textContent = '已选中，请手动复制'
            area.addEventListener('blur', () => area.remove(), { once: true })
        }
        clearTimeout(timer)
        timer = window.setTimeout(() => { button.textContent = '复制代码' }, 2000)
    })
})

const viewer = document.querySelector<HTMLDialogElement>('.image-viewer')!
const preview = viewer.querySelector('img')!
viewer.addEventListener('click', () => viewer.close())
viewer.addEventListener('close', () => preview.removeAttribute('src'))
body.querySelectorAll('img').forEach((image, i) => {
    if (image.closest('a')) return
    const caption = /^(image(\.png)?)?$/i.test(image.alt) ? `插图 ${i + 1}` : image.alt
    image.tabIndex = 0
    image.setAttribute('role', 'button')
    image.setAttribute('aria-label', '查看大图，' + caption)
    image.addEventListener('click', () => {
        preview.src = image.src
        preview.alt = caption
        viewer.showModal()
    })
    image.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            image.click()
        }
    })
})
