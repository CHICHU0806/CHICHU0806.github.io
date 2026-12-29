import test from 'node:test'
import assert from 'node:assert/strict'
import { frameAt, timeAt, phaseAt, frames, fps, speeds } from '../src/components/motion/timeline.ts'

test('Scrubbing round-trips every frame and clamps the media clock at both ends', () => {
    for (let i = 0; i < frames; i++) {
        assert.equal(frameAt(i / fps), i)
        assert.equal(frameAt(timeAt(i)), i)
    }
    assert.equal(frameAt(-0.1), 0)
    assert.equal(frameAt(frames / fps), frames - 1)
    assert.equal(frames / fps, 4.8)
    assert.equal(frames / fps * speeds[0], 1.2)
})

test('Both angles share the same takeoff, airborne, touchdown and recovery cuts', () => {
    const transitions = Array.from({ length: frames }, (_, i) => phaseAt(i))
        .filter((phase, i, all) => !i || phase !== all[i - 1])
    assert.deepEqual(transitions, ['站立', '蓄力', '起跳', '腾空', '缓冲', '回正', '站立'])
    assert.equal(phaseAt(57), '起跳')
    assert.equal(phaseAt(58), '腾空')
    assert.equal(phaseAt(86), '腾空')
    assert.equal(phaseAt(87), '缓冲')
})
