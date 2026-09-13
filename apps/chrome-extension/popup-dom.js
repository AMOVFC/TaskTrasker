/**
 * Element lookups and view switching for the popup.
 *
 * The one place that reaches into popup.html by id, so a markup rename is
 * a change here rather than a hunt through the controller and the views.
 *
 * Attaches to self.TaskTrasker.dom.
 */

;(function () {
  self.TaskTrasker = self.TaskTrasker || {}

  /** How long an inline error stays on screen, in milliseconds. */
  var ERROR_VISIBLE_MS = 5000

  function byId(id) {
    return document.getElementById(id)
  }

  var elements = {
    loginView: byId('login-view'),
    mainView: byId('main-view'),
    btnSignIn: byId('btn-sign-in'),
    btnSignOut: byId('btn-sign-out'),
    loginError: byId('login-error'),
    inputNewTask: byId('input-new-task'),
    btnAddTask: byId('btn-add-task'),
    taskList: byId('task-list'),
    loading: byId('loading'),
    emptyState: byId('empty-state'),
    mainError: byId('main-error'),
    groupFilterBar: byId('group-filter-bar'),

    editModal: byId('edit-modal'),
    modalClose: byId('modal-close'),
    modalTitleInput: byId('modal-title-input'),
    modalGroupInput: byId('modal-group-input'),
    modalDueInput: byId('modal-due-input'),
    modalCancel: byId('modal-cancel'),
    modalSave: byId('modal-save'),
    modalError: byId('modal-error'),
    modalGroupSuggestions: byId('modal-group-suggestions'),
  }

  /** Remove every child of an element. */
  function clear(element) {
    while (element.firstChild) element.removeChild(element.firstChild)
  }

  function showLogin() {
    elements.loginView.classList.remove('hidden')
    elements.mainView.classList.add('hidden')
  }

  function showMain() {
    elements.loginView.classList.add('hidden')
    elements.mainView.classList.remove('hidden')
  }

  function showLoading(show) {
    elements.loading.classList.toggle('hidden', !show)
  }

  function showEmpty(show) {
    elements.emptyState.classList.toggle('hidden', !show)
  }

  /** Show a message in an inline error slot, hiding it again after a pause. */
  function showError(element, message) {
    element.textContent = message
    element.classList.remove('hidden')
    setTimeout(function () { element.classList.add('hidden') }, ERROR_VISIBLE_MS)
  }

  self.TaskTrasker.dom = {
    elements: elements,
    clear: clear,
    showLogin: showLogin,
    showMain: showMain,
    showLoading: showLoading,
    showEmpty: showEmpty,
    showError: showError,
  }
})()
