import test from 'node:test'
import assert from 'node:assert/strict'
import { search } from '../src/lib/search.ts'

const entries = [
    { title: '四元数', group: '数学推导', href: '/math/', tags: ['Mahony'],
      summary: '运动控制', headings: [['归一化', '归一化'], ['四元数共轭', '共轭']] },
    { title: 'BSP_FDCAN', group: 'H723', href: '/board/', tags: ['MC02'],
      summary: '工具配置', headings: [['过滤器配置', 'filter']] },
]

test('Search terms match across headings and metadata without joining unrelated fields', () => {
    assert.equal(search(entries, '归一化 共轭')[0].href, '/math/')
    assert.equal(search(entries, '四元数数学').length, 0)
    assert.equal(search(entries, '不存在').length, 0)
    assert.equal(search(entries, '').length, 2)
})

test('Search supports full-width characters, case folding and exact section navigation', () => {
    assert.equal(search(entries, 'ｂｓｐ-fdcan')[0].href, '/board/')
    assert.equal(search(entries, 'mC02 过滤器')[0].href, '/board/#filter')
    assert.equal(decodeURIComponent(search(entries, '四元数 共轭')[0].href), '/math/#共轭')
})
