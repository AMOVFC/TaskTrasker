/**
 * The task edit modal.
 *
 * Owns its own open/closed state and the id being edited; it hands the
 * edited values back through the onSave callback and does not persist
 * anything itself.
 *
 * Attaches to self.TaskTrasker.editModal.
 */

;(function () {
  self.TaskTrasker = self.TaskTrasker || {}

  var dom = self.TaskTrasker.dom
  var el = dom.elements

  var editingTaskId = null
  var onSaveHandler = null

  /**
   * Wire up the modal's own controls once.
   *
   * @param {object} handlers  { onSave(taskId, fields) -> Promise<{ok, error?}> }
   */
  function init(handlers) {
    onSaveHandler = handlers.onSave

    el.modalClose.addEventListener('click', close)
    el.modalCancel.addEventListener('click', close)
    el.modalSave.addEventListener('click', save)

    // Clicking the backdrop, but not the dialog itself, dismisses.
    el.editModal.addEventListener('click', function (event) {
      if (event.target === el.editModal) close()
    })

    el.modalTitleInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') save()
      if (event.key === 'Escape') close()
    })
    el.modalGroupInput.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') close()
    })
    el.modalDueInput.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') close()
    })
  }

  /**
   * @param {object} task           the task to edit
   * @param {string[]} groupNames   existing groups, offered as autocomplete
   */
  function open(task, groupNames) {
    editingTaskId = task.id

    el.modalTitleInput.value = task.title
    el.modalGroupInput.value = task.group_name || ''
    el.modalDueInput.value = task.due_at ? task.due_at.slice(0, 10) : ''

    renderGroupSuggestions(groupNames)

    el.modalError.classList.add('hidden')
    el.editModal.classList.remove('hidden')
    el.modalTitleInput.focus()
    el.modalTitleInput.select()
  }

  function close() {
    el.editModal.classList.add('hidden')
    editingTaskId = null
  }

  async function save() {
    if (!editingTaskId) return

    var title = el.modalTitleInput.value.trim()
    if (!title) {
      dom.showError(el.modalError, 'Title cannot be empty.')
      return
    }

    el.modalSave.disabled = true
    el.modalCancel.disabled = true

    var result = await onSaveHandler(editingTaskId, {
      title: title,
      group_name: el.modalGroupInput.value.trim() || null,
      due_at: el.modalDueInput.value ? new Date(el.modalDueInput.value).toISOString() : null,
    })

    el.modalSave.disabled = false
    el.modalCancel.disabled = false

    if (result.ok) {
      close()
    } else {
      dom.showError(el.modalError, result.error)
    }
  }

  function renderGroupSuggestions(groupNames) {
    dom.clear(el.modalGroupSuggestions)

    for (var i = 0; i < groupNames.length; i++) {
      var option = document.createElement('option')
      option.value = groupNames[i]
      el.modalGroupSuggestions.appendChild(option)
    }
  }

  self.TaskTrasker.editModal = { init: init, open: open, close: close }
})()
