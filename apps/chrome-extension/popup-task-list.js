/**
 * Renders the task tree in the popup.
 *
 * Pure view: it draws a tree and calls back when the user acts on a row. It
 * never fetches, never mutates and never reloads, so changing how a task
 * looks cannot change what a click does, and vice versa.
 *
 * Attaches to self.TaskTrasker.taskList.
 */

;(function () {
  self.TaskTrasker = self.TaskTrasker || {}

  var dom = self.TaskTrasker.dom
  var groups = self.TaskTrasker.groups
  var icons = self.TaskTrasker.icons
  var lib = self.TaskTrasker.lib

  /**
   * Draw the tree into the task list.
   *
   * @param {object} view       { tree, expandedTaskIds }
   * @param {object} handlers   { onToggleExpand, onCycleStatus, onEdit, onDelete }
   */
  function render(view, handlers) {
    dom.clear(dom.elements.taskList)

    if (view.tree.length === 0) {
      dom.showEmpty(true)
      return
    }

    dom.showEmpty(false)

    for (var i = 0; i < view.tree.length; i++) {
      dom.elements.taskList.appendChild(renderTaskItem(view.tree[i], view, handlers))
    }
  }

  function renderTaskItem(task, view, handlers) {
    var hasChildren = Boolean(task.children && task.children.length > 0)
    var isExpanded = view.expandedTaskIds.has(task.id)

    var item = document.createElement('div')
    var row = document.createElement('div')
    row.className = 'task-item'

    row.appendChild(renderExpandButton(task, hasChildren, isExpanded, handlers))
    row.appendChild(renderContent(task, hasChildren))
    row.appendChild(renderStatusBadge(task, handlers))
    row.appendChild(renderIconButton('task-edit', 'Edit task', icons.createPencilIcon(), function () {
      handlers.onEdit(task)
    }))
    row.appendChild(renderIconButton('task-delete', 'Delete task', icons.createCloseIcon(), function () {
      handlers.onDelete(task)
    }))

    item.appendChild(row)

    if (hasChildren && isExpanded) {
      var childrenEl = document.createElement('div')
      childrenEl.className = 'task-children'
      for (var i = 0; i < task.children.length; i++) {
        childrenEl.appendChild(renderTaskItem(task.children[i], view, handlers))
      }
      item.appendChild(childrenEl)
    }

    return item
  }

  function renderExpandButton(task, hasChildren, isExpanded, handlers) {
    var button = document.createElement('button')
    button.className =
      'task-expand' + (isExpanded ? ' expanded' : '') + (!hasChildren ? ' no-children' : '')
    button.appendChild(icons.createChevronIcon())
    button.addEventListener('click', function () {
      if (!hasChildren) return
      handlers.onToggleExpand(task)
    })
    return button
  }

  function renderContent(task, hasChildren) {
    var content = document.createElement('div')
    content.className = 'task-content'

    var title = document.createElement('div')
    title.className = 'task-title' + (task.status === 'done' ? ' done' : '')
    title.textContent = task.title
    content.appendChild(title)

    var dueInfo = lib.formatDueDate(task.due_at)
    if (dueInfo || hasChildren || task.group_name) {
      content.appendChild(renderMeta(task, hasChildren, dueInfo))
    }

    return content
  }

  function renderMeta(task, hasChildren, dueInfo) {
    var meta = document.createElement('div')
    meta.className = 'task-meta'

    if (dueInfo) {
      var due = document.createElement('span')
      due.className = 'task-due' + (dueInfo.overdue ? ' overdue' : '')
      due.textContent = dueInfo.text
      meta.appendChild(due)
    }

    if (hasChildren) {
      var doneCount = task.children.filter(function (child) { return child.status === 'done' }).length
      var count = document.createElement('span')
      count.className = 'task-children-count'
      count.textContent = doneCount + '/' + task.children.length + ' done'
      meta.appendChild(count)
    }

    if (task.group_name) {
      var color = groups.groupColor(task.group_name)
      var tag = document.createElement('span')
      tag.className = 'task-group-tag'
      tag.textContent = task.group_name
      tag.style.background = color.bg
      tag.style.color = color.text
      meta.appendChild(tag)
    }

    return meta
  }

  function renderStatusBadge(task, handlers) {
    var badge = document.createElement('button')
    badge.className = 'status-badge ' + task.status
    badge.textContent = lib.STATUS_LABELS[task.status]
    badge.title = 'Click to change status'
    badge.addEventListener('click', function () {
      badge.textContent = '...'
      badge.disabled = true
      handlers.onCycleStatus(task)
    })
    return badge
  }

  function renderIconButton(className, title, icon, onClick) {
    var button = document.createElement('button')
    button.className = className
    button.title = title
    button.appendChild(icon)
    button.addEventListener('click', onClick)
    return button
  }

  self.TaskTrasker.taskList = { render: render }
})()
