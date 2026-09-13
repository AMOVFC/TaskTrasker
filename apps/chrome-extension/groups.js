/**
 * Group filtering and colouring.
 *
 * Pure functions with no DOM access, so they run under Node and are unit
 * tested. Extracted from popup.js, where they were unreachable from a test.
 *
 * In the extension runtime they attach to self.TaskTrasker.groups.
 * Under Node.js they export via module.exports.
 */

;(function (exports) {
  var GROUP_COLORS = [
    { bg: 'rgba(34, 211, 238, 0.18)', text: '#22d3ee' },   // cyan
    { bg: 'rgba(52, 211, 153, 0.18)', text: '#34d399' },    // emerald
    { bg: 'rgba(96, 165, 250, 0.18)', text: '#60a5fa' },    // blue
    { bg: 'rgba(251, 191, 36, 0.18)', text: '#fbbf24' },    // yellow
    { bg: 'rgba(167, 139, 250, 0.18)', text: '#a78bfa' },   // purple
    { bg: 'rgba(251, 146, 60, 0.18)', text: '#fb923c' },    // orange
  ]

  /**
   * Pick a stable colour for a group name. The same name always maps to the
   * same swatch, so a group keeps its colour between sessions and devices.
   */
  function groupColor(name) {
    var hash = 0
    for (var i = 0; i < name.length; i++) {
      hash = ((hash * 31) + name.charCodeAt(i)) & 0xffff
    }
    return GROUP_COLORS[hash % GROUP_COLORS.length]
  }

  /** Every distinct group name in a flat task list, sorted alphabetically. */
  function extractGroups(flatTasks) {
    var seen = new Set()
    var groups = []

    for (var i = 0; i < flatTasks.length; i++) {
      var name = flatTasks[i].group_name
      if (name && !seen.has(name)) {
        seen.add(name)
        groups.push(name)
      }
    }

    return groups.sort(function (a, b) { return a.localeCompare(b) })
  }

  /**
   * Keep only the branches of a task tree that touch `group`.
   *
   * A task is kept when it is in the group itself or when one of its
   * descendants is, so a matching subtask stays reachable through its parent.
   * Passing a null group returns the tree unchanged.
   */
  function filterTree(tree, group) {
    if (group === null || group === undefined) return tree

    var filtered = []
    for (var i = 0; i < tree.length; i++) {
      var node = filterNode(tree[i], group)
      if (node) filtered.push(node)
    }
    return filtered
  }

  function filterNode(node, group) {
    var filteredChildren = []

    if (node.children) {
      for (var i = 0; i < node.children.length; i++) {
        var child = filterNode(node.children[i], group)
        if (child) filteredChildren.push(child)
      }
    }

    if (node.group_name !== group && filteredChildren.length === 0) return null

    return Object.assign({}, node, { children: filteredChildren })
  }

  // --- Public API ---

  exports.GROUP_COLORS = GROUP_COLORS
  exports.groupColor = groupColor
  exports.extractGroups = extractGroups
  exports.filterTree = filterTree
})(
  typeof module !== 'undefined' && module.exports
    ? module.exports
    : ((self.TaskTrasker = self.TaskTrasker || {}),
       (self.TaskTrasker.groups = {}),
       self.TaskTrasker.groups)
)
