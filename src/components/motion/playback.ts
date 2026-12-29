import { frameAt, frames, phaseAt, speeds, timeAt } from './timeline'

export function mountStudy(study: HTMLElement) {
    const videos = Array.from(study.querySelectorAll('video'))
    const controls = study.querySelector<HTMLElement>('.controls')!
    const transport = controls.querySelector<HTMLButtonElement>('.transport')!
    const camera = controls.querySelector<HTMLButtonElement>('.camera')!
    const expand = study.querySelector<HTMLButtonElement>('.expand')!
    const speed = controls.querySelector<HTMLButtonElement>('.speed')!
    const slider = controls.querySelector('input')!
    const phase = controls.querySelector<HTMLElement>('.phase')!
    const counter = controls.querySelector<HTMLElement>('.frame span')!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const { connection } = navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string }
    }

    let active = videos[0]
    if (!active.canPlayType('video/mp4')) return

    let rate = 0
    let visible = false
    let intent: boolean | undefined
    let tick = 0

    function draw(frame: number) {
        const label = phaseAt(frame)
        counter.textContent = String(frame + 1).padStart(3, '0')
        if (phase.textContent !== label) phase.textContent = label
        slider.valueAsNumber = frame
        slider.style.setProperty('--played', frame / (frames - 1) * 100 + '%')
        slider.setAttribute('aria-valuetext', `${label}，第 ${frame + 1} 帧，共 ${frames} 帧`)
    }

    function show(video: HTMLVideoElement) {
        if (video !== active || video.seeking || video.readyState < 2) return
        for (const item of videos) item.toggleAttribute('data-visible', item === active)
        draw(frameAt(video.currentTime))
    }

    function updateButton(playing: boolean) {
        transport.toggleAttribute('data-playing', playing)
        transport.title = playing ? '暂停跳跃' : '播放跳跃'
        transport.setAttribute('aria-label', transport.title)
    }

    // Sample the media clock, never advance a synthetic animation timeline.
    function sample(_: number, { mediaTime }: VideoFrameCallbackMetadata) {
        if (active.paused) return
        if (!active.seeking) draw(frameAt(mediaTime))
        tick = active.requestVideoFrameCallback(sample)
    }

    function pause() {
        if (tick) active.cancelVideoFrameCallback(tick)
        tick = 0
        active.pause()
        updateButton(false)
    }

    function seek() {
        if (!active.hasAttribute('src')) {
            active.src = active.dataset.src!
            active.preload = 'auto'
            active.load()
        } else if (active.readyState >= 1) {
            active.currentTime = timeAt(slider.valueAsNumber)
        }
    }

    function sync() {
        if (!visible || document.hidden || !intent) return pause()
        if (!active.hasAttribute('src')) seek()
        const video = active
        video.playbackRate = speeds[rate] / speeds[0]
        updateButton(true)
        video.play().catch(error => {
            if (video !== active || error.name === 'AbortError') return
            intent = false
            pause()
        })
    }

    for (const video of videos) {
        video.muted = true
        video.addEventListener('loadedmetadata', () => {
            if (active === video && slider.valueAsNumber) seek()
        })
        video.addEventListener('loadeddata', () => show(video))
        video.addEventListener('seeked', () => show(video))
        if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
            video.addEventListener('playing', () => {
                if (video !== active) return
                if (tick) video.cancelVideoFrameCallback(tick)
                tick = video.requestVideoFrameCallback(sample)
            })
        } else video.addEventListener('timeupdate', () => show(video))
        video.addEventListener('error', () => {
            if (video !== active) return
            pause()
            intent = false
            controls.hidden = true
            videos.forEach(item => item.removeAttribute('data-visible'))
        })
    }

    transport.addEventListener('click', () => {
        intent = !intent
        sync()
    })
    slider.addEventListener('input', () => {
        intent = false
        pause()
        draw(slider.valueAsNumber)
        seek()
    })
    camera.addEventListener('click', () => {
        pause()
        const side = active === videos[0]
        active = videos[Number(side)]
        camera.toggleAttribute('data-side', side)
        camera.querySelector('span')!.textContent = side ? '正侧' : '前侧'
        camera.title = side ? '切换到前侧视角' : '切换到正侧视角'
        camera.setAttribute('aria-label', (side ? '正侧，' : '前侧，') + camera.title)
        seek()
        sync()
    })
    speed.addEventListener('click', () => {
        rate = (rate + 1) % speeds.length
        active.playbackRate = speeds[rate] / speeds[0]
        speed.textContent = speeds[rate] + '×'
        speed.setAttribute('aria-label', speed.textContent + '，切换播放速度')
    })

    if (document.fullscreenEnabled) {
        expand.hidden = false
        expand.addEventListener('click', async () => {
            try {
                if (document.fullscreenElement === study) await document.exitFullscreen()
                else await study.requestFullscreen()
            } catch { expand.hidden = true }
        })
        study.addEventListener('fullscreenchange', () => {
            expand.title = document.fullscreenElement === study ? '退出全屏' : '全屏查看动作'
            expand.setAttribute('aria-label', expand.title)
        })
    }

    draw(0)
    controls.hidden = false
    new IntersectionObserver(([entry]) => {
        visible = entry.intersectionRatio >= 0.2
        sync()
    }, { threshold: 0.2 }).observe(study)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pagehide', pause)
    window.addEventListener('pageshow', sync)
    reduce.addEventListener('change', () => {
        if (reduce.matches) {
            intent = false
            pause()
        }
    })

    // Only start the first angle automatically after the static page has painted.
    function introduce() {
        if (intent !== undefined || reduce.matches || connection?.saveData ||
            ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')) return
        intent = true
        sync()
    }
    const afterPaint = () => window.setTimeout(introduce, 600)
    if (document.readyState === 'complete') afterPaint()
    else window.addEventListener('load', afterPaint, { once: true })
}
