/**
 * Popup controller.
 *
 * Owns the popup's state (the loaded tasks, which group is filtered, which
 * rows are expanded) and connects the views to the task API. All markup
 * lives in the popup-*.js view modules and all pure logic in lib.js and
 * groups.js, so this file stays a wiring layer.
 */

;(function () {
  var auth = self.TaskTrasker.auth
  var tasks = self.TaskTrasker.tasks
  var lib = self.TaskTrasker.lib
  var dom = self.TaskTrasker.dom
  var el = dom.elements
  var groups = self.TaskTrasker.groups
  var icons = self.TaskTrasker.icons
  var groupFilter = self.TaskTrasker.groupFilter
  var taskList = self.TaskTrasker.taskList
  var editModal = self.TaskTrasker.editModal

  // --- State ---

  var state = {
    allTasksFlat: [],
    activeGroup: null, // null = All
    expandedTaskIds: new Set(),
  }

  // --- Rendering ---

  /** Redraw the filter bar and the task tree from current state. */
  function renderAll() {
    var groupNames = groups.extractGroups(state.allTasksFlat)

    groupFilter.render(groupNames, state.activeGroup, selectGroup)

    taskList.render(
      {
        tree: groups.filterTree(tasks.buildTaskTree(state.allTasksFlat), state.activeGroup),
        expandedTaskIds: state.expandedTaskIds,
      },
      taskHandlers,
    )

    el.inputNewTask.placeholder = state.activeGroup ? 'Add to ' + state.activeGroup + '…' : 'Add a task…'
  }

  function selectGroup(group) {
    state.activeGroup = group
    renderAll()
  }

  // --- Data ---

  async function loadTasks() {
    var result = await tasks.fetchTasks()

    if (!result.ok) {
      dom.showError(el.mainError, result.error)
      return
    }

    state.allTasksFlat = result.tasks

    // A group can disappear when its last task is deleted or regrouped.
    if (state.activeGroup !== null && !groups.extractGroups(state.allTasksFlat).includes(state.activeGroup)) {
      state.activeGroup = null
    }

    renderAll()
  }

  /** Ask the service worker to recompute the toolbar badge count. */
  function notifyBadgeRefresh() {
    chrome.runtime.sendMessage({ type: 'refresh-badge' }).catch(function () {})
  }

  /** Apply a task mutation, then refresh the badge and the list. */
  async function applyMutation(run) {
    var result = await run()

    if (result.ok) {
      notifyBadgeRefresh()
    } else {
      dom.showError(el.mainError, result.error)
    }

    await loadTasks()
    return result
  }

  // --- View handlers ---

  var taskHandlers = {
    onToggleExpand: function (task) {
      if (state.expandedTaskIds.has(task.id)) {
        state.expandedTaskIds.delete(task.id)
      } else {
        state.expandedTaskIds.add(task.id)
      }
      renderAll()
    },

    onCycleStatus: function (task) {
      void applyMutation(function () {
        return tasks.updateTaskStatus(task.id, lib.nextStatus(task.status))
      })
    },

    onEdit: function (task) {
      editModal.open(task, groups.extractGroups(state.allTasksFlat))
    },

    onDelete: function (task) {
      void applyMutation(function () { return tasks.deleteTask(task.id) })
    },
  }

  editModal.init({
    onSave: function (taskId, fields) {
      return applyMutation(function () { return tasks.patchTask(taskId, fields) })
    },
  })

  // --- Quick add ---

  async function handleAddTask() {
    var title = el.inputNewTask.value.trim()
    if (!title) return

    el.inputNewTask.disabled = true
    el.btnAddTask.disabled = true

    // New tasks join whichever group is currently being filtered to.
    var result = await tasks.createTask(title, null, 0, state.activeGroup)

    el.inputNewTask.disabled = false
    el.btnAddTask.disabled = false

    if (result.ok) {
      el.inputNewTask.value = ''
      el.inputNewTask.focus()
      notifyBadgeRefresh()
      await loadTasks()
    } else {
      dom.showError(el.mainError, result.error)
    }
  }

  el.btnAddTask.addEventListener('click', handleAddTask)
  el.inputNewTask.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') handleAddTask()
  })

  // --- Session ---

  function resetSignInButton() {
    dom.clear(el.btnSignIn)
    el.btnSignIn.appendChild(icons.createGoogleIcon())
    el.btnSignIn.appendChild(document.createTextNode('Sign in with Google'))
  }

  async function enterSignedInState() {
    dom.showMain()
    dom.showLoading(true)
    await loadTasks()
    dom.showLoading(false)
    el.inputNewTask.focus()
  }

  el.btnSignIn.addEventListener('click', async function () {
    el.btnSignIn.disabled = true
    el.btnSignIn.textContent = 'Signing in...'
    el.loginError.classList.add('hidden')

    try {
      await auth.signIn()
      await enterSignedInState()
      notifyBadgeRefresh()
    } catch (err) {
      dom.showError(el.loginError, err.message || 'Sign-in failed. Please try again.')
    } finally {
      el.btnSignIn.disabled = false
      resetSignInButton()
    }
  })

  el.btnSignOut.addEventListener('click', async function () {
    await auth.signOut()
    notifyBadgeRefresh()
    dom.showLogin()
  })

  // --- Start ---

  async function init() {
    if (await auth.getUser()) {
      await enterSignedInState()
    } else {
      dom.showLogin()
    }
  }

  init()
})()
