import test from 'node:test'
import assert from 'node:assert/strict'
import { buildGeometry, rotations } from '../src/components/gyroscope/geometry.ts'

test('Each mesh section has valid triangle indices and unit normals', () => {
    const { parts, indices, vertices } = buildGeometry()
    assert.equal(parts.length, 4)
    assert.equal(parts.reduce((sum, p) => sum + p.count, 0), indices.length)
    assert(indices.every(i => i < vertices.length / 8))
    assert(vertices.every(Number.isFinite))
    for (let i = 0; i < vertices.length; i += 8) {
        assert(Math.abs(Math.hypot(...vertices.slice(i + 3, i + 6)) - 1) < 1e-5)
    }
})

test('All rotating bodies remain rigid and connected at their pivots', () => {
    const close = (a, b) => assert(Math.abs(a - b) < 1e-9)
    for (let i = 0; i < 90; i++) {
        const frames = rotations(i * .1, i * .4, i * .2)
        for (const matrix of frames) {
            for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
                let dot = 0
                for (let j = 0; j < 3; j++) dot += matrix[a * 3 + j] * matrix[b * 3 + j]
                close(dot, Number(a === b))
            }
        }
        const [outer, middle, inner, rotor] = frames
        for (let axis = 0; axis < 3; axis++) {
            close(outer[axis], middle[axis])
            close(middle[axis + 3], inner[axis + 3])
            close(inner[axis], rotor[axis + 6])
        }
    }
})
