// A profile is a closed path in the radius/axial plane of a turned part.
type Point = [number, number]
type Vector = [number, number, number]
type Axis = 'x' | 'y' | 'z'
export type Rotation = number[]
const { sin, cos, PI, hypot } = Math
const turn = 2 * PI

// Column-major, matching the mat3 uniforms used by WebGL.
const x = (a: number) => [1,0,0, 0,cos(a),sin(a), 0,-sin(a),cos(a)]
const y = (a: number) => [cos(a),0,-sin(a), 0,1,0, sin(a),0,cos(a)]
const z = (a: number) => [cos(a),sin(a),0, -sin(a),cos(a),0, 0,0,1]

function compose(first: Rotation, ...next: Rotation[]) {
    return next.reduce((a, b) => b.map((_, i) => {
        const row = i % 3
        const col = i - row
        return a[row] * b[col] + a[row + 3] * b[col + 1] + a[row + 6] * b[col + 2]
    }), first)
}

// Each frame inherits the previous frame's motion around the common pair of pivots.
export function rotations(time: number, yaw: number, pitch: number) {
    const outer = compose(y(yaw), x(pitch), z(.56), x(.8 + .15 * sin(.36 * time)), z(-.74 + .18 * sin(.32 * time)))
    const middle = compose(outer, x(-1.78 + .18 * sin(.53 * time)))
    const inner = compose(middle, y(1.35 + .32 * sin(.45 * time)))
    const rotor = compose(inner, y(PI / 2), z(time * .78))
    return [outer, middle, inner, rotor]
}

function roundedProfile(inner: number, outer: number, halfDepth: number, bevel: number) {
    const points: Point[] = []
    for (let corner = 0; corner < 4; corner++) {
        const r = corner === 0 || corner === 3 ? outer - bevel : inner + bevel
        const h = corner < 2 ? halfDepth - bevel : -halfDepth + bevel
        for (let i = 0; i <= 4; i++) {
            const angle = (corner + i / 4) * PI / 2
            points.push([r + bevel * cos(angle), h + bevel * sin(angle)])
        }
    }
    return points
}

const violet = 0, brass = 1, enamel = 2, graphite = 3

export function buildGeometry() {
    const vertices: number[] = []
    const indices: number[] = []
    const parts: { start: number; count: number }[] = []

    function finishPart() {
        const last = parts.at(-1)
        const start = last ? last.start + last.count : 0
        parts.push({ start, count: indices.length - start })
    }

    // One interleaved mesh per moving assembly, no per-frame geometry creation.
    function turnPart(profile: Point[], metal: number, detail = 0, axis: Axis = 'z', segments = 144) {
        function orient(a: number, b: number, c: number): Vector {
            if (axis === 'x') return [c, a, b]
            if (axis === 'y') return [b, c, a]
            return [a, b, c]
        }
        for (let i = 0; i < profile.length; i++) {
            const [r0, h0] = profile[i]
            const [r1, h1] = profile[(i + 1) % profile.length]
            const length = hypot(r1 - r0, h1 - h0)
            if (!length || (!r0 && !r1)) continue
            const nr = (h1 - h0) / length
            const nh = (r0 - r1) / length
            for (let j = 0; j <= segments; j++) {
                const angle = turn * j / segments
                const u = cos(angle), v = sin(angle)
                const n = orient(nr * u, nr * v, nh)
                const k = vertices.length / 8
                vertices.push(...orient(u * r0, v * r0, h0), ...n, metal, detail)
                vertices.push(...orient(u * r1, v * r1, h1), ...n, metal, detail)
                if (j < segments) indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
            }
        }
    }

    function shaft(axis: Axis, from: number, to: number, radius: number, metal: number) {
        const b = Math.min(.008, (to - from) * .28)
        turnPart([[radius-b, from], [radius, from+b], [radius, to-b], [radius-b, to], [0, to], [0, from]], metal, 0, axis, 36)
    }

    function pivots(axis: Axis, min: number, max: number) {
        for (const sign of [-1, 1]) {
            function pair(start: number, end: number, radius: number, metal: number) {
                shaft(axis, sign > 0 ? start : -end, sign > 0 ? end : -start, radius, metal)
            }
            pair(min, max, .036, brass)
            pair(min, min + .045, .066, graphite)
            pair(max - .15, max - .085, .06, brass)
            pair(max - .01, max + .023, .091, graphite)
            pair(max + .022, max + .047, .079, brass)
            pair(max + .046, max + .053, .045, violet)
            pair(max + .052, max + .056, .022, brass)
        }
    }

    turnPart(roundedProfile(1.155, 1.25, .083, .015), violet, 1, 'z', 192)
    pivots('x', .983, 1.25)
    finishPart()

    turnPart(roundedProfile(.923, 1.0, .066, .012), brass, 2)
    pivots('y', .735, 1)
    finishPart()

    turnPart(roundedProfile(.67, .75, .065, .013), enamel, 3)
    pivots('x', .46, .75)
    shaft('x', -.65, .65, .034, brass)
    finishPart()

    // Machined flywheel, recessed faces and hub.
    turnPart(roundedProfile(.335, .493, .122, .024), violet, 4)
    turnPart(roundedProfile(.308, .358, .126, .009), brass)
    turnPart(roundedProfile(.098, .325, .046, .009), enamel, 5)
    turnPart(roundedProfile(.03, .146, .156, .022), brass)
    shaft('z', -.21, .21, .082, graphite)
    shaft('z', -.27, .27, .061, brass)
    finishPart()

    return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices), parts }
}
