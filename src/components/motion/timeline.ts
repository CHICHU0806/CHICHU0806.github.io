// Presentation frames only. Both camera angles use the same 30 fps edit.
export const frames = 144
export const fps = 30
export const speeds = [0.25, 0.5, 1]

export function frameAt(seconds: number) {
    return Math.max(0, Math.min(frames - 1, Math.floor(seconds * fps + 1e-5)))
}

export function timeAt(frame: number) {
    // Seek into the frame, away from rounding errors at sample boundaries.
    return (frame + 0.5) / fps
}

export function phaseAt(frame: number) {
    if (frame <= 11 || frame >= 133) return '站立'
    if (frame <= 41) return '蓄力'
    if (frame <= 57) return '起跳'
    if (frame < 87) return '腾空'
    if (frame <= 103) return '缓冲'
    return '回正'
}
