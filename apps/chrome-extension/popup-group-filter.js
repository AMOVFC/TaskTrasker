/**
 * The group filter pill bar.
 *
 * Draws one pill per group plus an "All" pill, and reports selection back to
 * the controller. Holds no state of its own.
 *
 * Attaches to self.TaskTrasker.groupFilter.
 */

;(function () {
  self.TaskTrasker = self.TaskTrasker || {}

  var dom = self.TaskTrasker.dom
  var groups = self.TaskTrasker.groups

  /**
   * @param {string[]} groupNames  every group present in the data
   * @param {string|null} activeGroup  the selected group, or null for "All"
   * @param {(group: string|null) => void} onSelect
   */
  function render(groupNames, activeGroup, onSelect) {
    var bar = dom.elements.groupFilterBar
    dom.clear(bar)

    if (groupNames.length === 0) {
      bar.classList.add('hidden')
      return
    }

    bar.classList.remove('hidden')
    bar.appendChild(makePill(null, 'All', activeGroup === null, onSelect))

    for (var i = 0; i < groupNames.length; i++) {
      bar.appendChild(makePill(groupNames[i], groupNames[i], activeGroup === groupNames[i], onSelect))
    }
  }

  function makePill(group, label, isActive, onSelect) {
    var pill = document.createElement('button')
    pill.className = 'group-pill' + (isActive ? ' active' : '')
    pill.textContent = label

    if (group !== null) {
      var color = groups.groupColor(group)
      pill.style.color = color.text
      if (isActive) {
        pill.style.background = color.bg
        pill.style.borderColor = color.text
      }
    } else if (isActive) {
      pill.style.color = 'var(--text-primary)'
      pill.style.borderColor = 'var(--text-muted)'
      pill.style.background = 'var(--bg-tertiary)'
    }

    pill.addEventListener('click', function () { onSelect(group) })
    return pill
  }

  self.TaskTrasker.groupFilter = { render: render }
})()
