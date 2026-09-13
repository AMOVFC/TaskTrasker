import assert from 'node:assert/strict'
import test, { describe } from 'node:test'

import { GROUP_COLORS, extractGroups, filterTree, groupColor } from '../groups.js'

function node(id, groupName, children = []) {
  return { id, title: id, group_name: groupName, status: 'todo', children }
}

describe('groupColor', () => {
  test('returns a palette entry', () => {
    assert.ok(GROUP_COLORS.includes(groupColor('work')))
  })

  test('is stable for the same name', () => {
    assert.equal(groupColor('work'), groupColor('work'))
  })

  test('handles an empty name without throwing', () => {
    assert.ok(GROUP_COLORS.includes(groupColor('')))
  })
})

describe('extractGroups', () => {
  test('collects distinct names in alphabetical order', () => {
    const tasks = [
      { group_name: 'work' },
      { group_name: 'admin' },
      { group_name: 'work' },
      { group_name: 'Billing' },
    ]

    assert.deepEqual(extractGroups(tasks), ['admin', 'Billing', 'work'])
  })

  test('ignores tasks with no group', () => {
    assert.deepEqual(extractGroups([{ group_name: null }, { group_name: '' }, { group_name: undefined }]), [])
  })

  test('returns an empty list for no tasks', () => {
    assert.deepEqual(extractGroups([]), [])
  })
})

describe('filterTree', () => {
  test('returns the tree unchanged for a null group', () => {
    const tree = [node('a', 'work')]
    assert.equal(filterTree(tree, null), tree)
  })

  test('keeps only roots in the group', () => {
    const tree = [node('a', 'work'), node('b', 'home')]
    assert.deepEqual(filterTree(tree, 'work').map((item) => item.id), ['a'])
  })

  test('keeps a parent outside the group when a descendant matches', () => {
    const tree = [node('parent', 'home', [node('child', 'work')])]
    const filtered = filterTree(tree, 'work')

    assert.deepEqual(filtered.map((item) => item.id), ['parent'])
    assert.deepEqual(filtered[0].children.map((item) => item.id), ['child'])
  })

  test('drops non-matching children from a matching parent', () => {
    const tree = [node('parent', 'work', [node('keep', 'work'), node('drop', 'home')])]
    const filtered = filterTree(tree, 'work')

    assert.deepEqual(filtered[0].children.map((item) => item.id), ['keep'])
  })

  test('finds a match several levels deep', () => {
    const tree = [node('a', null, [node('b', null, [node('c', 'work')])])]
    const filtered = filterTree(tree, 'work')

    assert.equal(filtered[0].children[0].children[0].id, 'c')
  })

  test('does not mutate the input tree', () => {
    const tree = [node('parent', 'work', [node('keep', 'work'), node('drop', 'home')])]
    filterTree(tree, 'work')

    assert.deepEqual(tree[0].children.map((item) => item.id), ['keep', 'drop'])
  })

  test('returns an empty list when nothing matches', () => {
    assert.deepEqual(filterTree([node('a', 'home')], 'work'), [])
  })
})
