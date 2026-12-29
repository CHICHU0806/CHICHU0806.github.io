import { createRenderer } from './renderer'

export function mountGyroscope(figure: HTMLElement) {
    const canvas = figure.querySelector('canvas')!
    const fallback = figure.querySelector('svg')!
    const caption = figure.querySelector('figcaption')!
    const play = figure.querySelector<HTMLButtonElement>('[data-play]')!
    const reset = figure.querySelector<HTMLButtonElement>('[data-reset]')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const renderer = createRenderer(canvas)
    if (!renderer) return

    canvas.hidden = caption.hidden = false
    fallback.style.display = 'none'

    let time = 0, yaw = 0, pitch = 0
    let playing = !reduced.matches
    let visible = false, frame = 0, previous = 0
    let drag: { x: number; y: number; id: number } | undefined

    function paint() {
        renderer!.draw(time, yaw, pitch)
    }
    function tick(now: number) {
        frame = requestAnimationFrame(tick)
        const elapsed = now - previous
        if (elapsed < 1000 / 30 - 1) return
        time += Math.min(.06, elapsed / 1000)
        previous = now
        paint()
    }
    function schedule() {
        cancelAnimationFrame(frame)
        if (playing && !drag && visible && !document.hidden) {
            previous = performance.now()
            frame = requestAnimationFrame(tick)
        }
    }
    function setPlaying(value: boolean) {
        playing = value
        figure.classList.toggle('paused', !playing)
        play.title = playing ? '暂停动画' : '播放动画'
        play.setAttribute('aria-label', play.title)
        schedule()
    }
    function home() {
        yaw = pitch = time = 0
        paint()
    }

    canvas.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0) return
        canvas.setPointerCapture(e.pointerId)
        drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
        schedule()
    })
    canvas.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return
        const sensitivity = Math.PI / canvas.clientHeight
        yaw += (e.clientX - drag.x) * sensitivity
        pitch += (e.clientY - drag.y) * sensitivity
        drag.x = e.clientX
        drag.y = e.clientY
        paint()
    })
    canvas.addEventListener('lostpointercapture', () => {
        drag = undefined
        schedule()
    })
    canvas.addEventListener('keydown', e => {
        switch (e.key) {
            case 'ArrowLeft': yaw -= .13; break
            case 'ArrowRight': yaw += .13; break
            case 'ArrowUp': pitch -= .13; break
            case 'ArrowDown': pitch += .13; break
            case ' ': setPlaying(!playing); break
            case 'Home': home(); break
            default: return
        }
        e.preventDefault()
        paint()
    })
    play.addEventListener('click', () => setPlaying(!playing))
    reset.addEventListener('click', home)
    canvas.addEventListener('dblclick', home)
    reduced.addEventListener('change', () => setPlaying(!reduced.matches))
    document.addEventListener('visibilitychange', schedule)
    new ResizeObserver(() => {
        renderer.resize()
        paint()
    }).observe(canvas)
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        schedule()
    }).observe(canvas)
    canvas.addEventListener('webglcontextlost', () => {
        setPlaying(false)
        canvas.hidden = caption.hidden = true
        fallback.style.display = ''
    })
    setPlaying(playing)
}
