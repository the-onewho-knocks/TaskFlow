import { createPracticeView } from './practice.js';

const icons = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  circle: '<circle cx="12" cy="12" r="8.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  checkCircle: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  panel: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M9 5v14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  spark: '<path d="M12 2.5 14.5 9l6.5 3-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-3L12 2.5Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4.5 4.5"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  board: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 5v14m6-14v14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
  moon: '<path d="M20.4 15A8.8 8.8 0 0 1 9 3.6 8.8 8.8 0 1 0 20.4 15Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19m0-14-1.4 1.4M6.4 17.6 5 19"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18"/>',
  down: '<path d="M12 4v15m-6-6 6 6 6-6"/>',
  activity: '<path d="M4 19V5m0 14h16M8 15v-4m4 4V8m4 7V5m4 10v-5"/>',
  edit: '<path d="m15 5 4 4M4 20l1-5L16.5 3.5a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2L9 19l-5 1Z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v6m4-6v6"/>',
  logIn: '<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M4 12h11m-4-4 4 4-4 4"/>',
  logOut: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5m0-8h11m-4-4 4 4-4 4"/>'
};

const statuses = { TODO: 'To do', IN_PROGRESS: 'In progress', DONE: 'Completed' };
const descriptions = {
  all: 'A clear view of everything on your plate.',
  TODO: 'Tasks that are ready to get started.',
  IN_PROGRESS: 'Work that’s currently underway.',
  DONE: 'Everything you’ve already finished.'
};
const workspaceKey = 'daymark-demo-v1';
const sessionKey = 'daymark-session-v1';
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const taskDialog = $('#task-dialog');
const deleteDialog = $('#delete-dialog');
const authDialog = $('#auth-dialog');
const taskForm = $('#task-form');
const deleteForm = $('#delete-form');
const authForm = $('#auth-form');
const search = $('#search');
const taskContent = $('#task-content');
const accountAction = $('#account-action');
const apiOrigin = $('meta[name="daymark-api-origin"]').content;
const toast = $('#toast');
const undoButton = $('#toast-undo');
const pendingMoves = new Set();

let session = readStorage(sessionStorage, sessionKey);
let demoTasks = readStorage(localStorage, workspaceKey) ?? sampleTasks();
let tasks = session ? [] : demoTasks;
let activeFilter = 'all';
let view = 'list';
let loading = false;
let loadError = '';
let taskBeingEdited = null;
let taskBeingDeleted = null;
let registering = false;
let revision = 0;
let toastTimer;
let undoMove;
let demoStorageAvailable = writeStorage(localStorage, workspaceKey, demoTasks);
const practice = createPracticeView({ request, notify, readStorage, writeStorage });

function renderRoute() {
  const showingPractice = location.hash === '#practice';
  $('#task-workspace').hidden = showingPractice;
  $('#practice-workspace').hidden = !showingPractice;
  const link = $('#practice-link');
  link.classList.toggle('active', showingPractice);
  if (showingPractice) {
    link.setAttribute('aria-current', 'page');
    practice.activate(session?.token ?? null);
  } else {
    link.removeAttribute('aria-current');
  }
  document.title = showingPractice ? 'Practice · Daymark' : 'Daymark · Task workspace';
  return showingPractice;
}

function readStorage(storage, key) {
  try {
    return JSON.parse(storage.getItem(key));
  } catch {
    return null;
  }
}

function writeStorage(storage, key, value) {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function sampleTasks() {
  const samples = [
    ['Review weekly priorities', 'Pick the three things that matter most this week.', 'IN_PROGRESS'],
    ['Draft project update', 'Summarize progress, decisions, and next steps.', 'TODO'],
    ['Organize design references', 'Collect recent examples in one place.', 'DONE'],
    ['Prepare meeting agenda', 'Save time for open questions and decisions.', 'TODO'],
    ['Review onboarding notes', 'Pull recurring feedback into a short list.', 'IN_PROGRESS'],
    ['Send meeting recap', 'Share decisions and follow-up items with the team.', 'DONE']
  ];
  return samples.map(([title, description, status], index) => ({
    id: 'sample-' + index, title, description, status,
    createdAt: new Date(Date.now() - (index + 1) * 86_400_000).toISOString()
  }));
}

function drawIcon(container, name) {
  container.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
}

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value != null) node.textContent = value;
  return node;
}

function iconButton(icon, label, className, onClick) {
  const button = element('button', className);
  button.type = 'button';
  button.title = label;
  button.setAttribute('aria-label', label);
  const artwork = element('span');
  artwork.dataset.icon = icon;
  drawIcon(artwork, icon);
  button.append(artwork);
  button.addEventListener('click', onClick);
  return button;
}

async function request(path, { method = 'GET', body, token = session?.token } = {}) {
  const headers = { Accept: 'application/json, text/plain' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(apiOrigin + path, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw new Error(apiOrigin
      ? 'Couldn’t reach Daymark. The free server may be waking up. Try again in a minute.'
      : 'Couldn’t reach Daymark. Check that the server is running and try again.');
  }
  const isJson = response.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await response.json() : null;
  if (!response.ok) {
    if (response.status === 401 && token && session?.token === token) {
      showDemo();
      notify('Your session expired. Sign in again to access server tasks.');
    }
    const message = payload?.errors?.join(' · ') || payload?.message;
    const error = new Error(message || (response.status === 503
      ? 'Daymark’s session service is unavailable. Try again shortly.'
      : 'Something went wrong. Try again.'));
    error.status = response.status;
    throw error;
  }
  return payload;
}

async function loadTasks() {
  if (!session) return;
  const requestRevision = ++revision;
  loading = true;
  loadError = '';
  render();
  try {
    const results = await request('/api/tasks');
    if (!Array.isArray(results)) throw new Error('Daymark received an invalid task list.');
    if (requestRevision === revision) tasks = results;
  } catch (error) {
    if (requestRevision === revision) loadError = error.message;
  } finally {
    if (requestRevision === revision) {
      loading = false;
      render();
    }
  }
}

function showDemo() {
  ++revision;
  hideToast();
  session = null;
  writeStorage(sessionStorage, sessionKey, null);
  tasks = demoTasks;
  loading = false;
  loadError = '';
  resetFilters();
  render();
}

function resetFilters() {
  activeFilter = 'all';
  search.value = '';
}

function setTasks(nextTasks, movedId) {
  tasks = nextTasks;
  if (!session) {
    demoTasks = tasks;
    demoStorageAvailable = writeStorage(localStorage, workspaceKey, demoTasks);
  }
  render();
  if (movedId != null && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const entry = taskEntry(movedId);
    entry?.classList.add('task-arrived');
    entry?.addEventListener('animationend', () => entry.classList.remove('task-arrived'), { once: true });
  }
}

function hideToast() {
  clearTimeout(toastTimer);
  toast.hidden = true;
  undoButton.hidden = true;
  undoMove = null;
  $('#toast-status').textContent = '';
}

function notify(message, undo = null) {
  hideToast();
  undoMove = undo;
  undoButton.hidden = !undo;
  toast.hidden = false;
  $('#toast-message').textContent = message;
  $('#toast-status').textContent = undo ? message + ' Undo is available.' : message;
  function dismiss() {
    if (undo && toast.matches(':hover, :focus-within')) {
      toastTimer = setTimeout(dismiss, 1500);
    } else {
      hideToast();
    }
  }
  toastTimer = setTimeout(dismiss, undo ? 10000 : 4000);
}

function render() {
  const counts = { all: tasks.length, TODO: 0, IN_PROGRESS: 0, DONE: 0 };
  for (const task of tasks) counts[task.status]++;
  for (const count of $$('[data-count]')) count.textContent = counts[count.dataset.count];

  const progress = tasks.length ? Math.round(counts.DONE / tasks.length * 100) : 0;
  const completion = counts.DONE + ' of ' + tasks.length + ' complete';
  const percentageLabel = $('#progress-percent');
  if (percentageLabel.textContent !== progress + '%' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    percentageLabel.animate([{ scale: 1.15 }, { scale: 1 }], { duration: 300, easing: 'ease-out' });
  }
  percentageLabel.textContent = progress + '%';
  $('#progress-label').textContent = completion;
  $('.progress-ring').style.setProperty('--progress', progress + '%');
  $('#hero-progress').setAttribute('aria-label', completion + ', ' + progress + ' percent');
  const remaining = counts.TODO + counts.IN_PROGRESS;
  $('#hero-detail').textContent = tasks.length
    ? remaining + (remaining === 1 ? ' task remaining' : ' tasks remaining')
    : 'Add a task to start tracking progress.';

  const showingPractice = renderRoute();
  const currentTitle = statuses[activeFilter] ?? 'Overview';
  $('#breadcrumb-view').textContent = showingPractice ? 'Practice' : currentTitle;
  $('#page-title').textContent = currentTitle;
  $('#page-description').textContent = descriptions[activeFilter];
  for (const item of $$('.nav-item[data-filter]')) {
    const selected = !showingPractice && item.dataset.filter === activeFilter;
    item.classList.toggle('active', selected);
    if (selected) item.setAttribute('aria-current', 'true');
    else item.removeAttribute('aria-current');
  }
  for (const button of $$('[data-view]')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }

  $('#account-name').textContent = session?.username ?? 'Guest workspace';
  $('#account-detail').textContent = session?.email ?? (demoStorageAvailable ? 'Saved in this browser' : 'Temporary guest session');
  $('#avatar').textContent = (session?.username ?? 'D').charAt(0).toUpperCase();
  accountAction.lastElementChild.textContent = session ? 'Sign out' : 'Sign in';
  drawIcon(accountAction.firstElementChild, session ? 'logOut' : 'logIn');
  $('#workspace-mode').textContent = session ? 'Connected workspace' : demoStorageAvailable
    ? 'Guest mode · changes stay in this browser'
    : 'Guest mode · changes stay on this page';
  for (const button of $$('[data-new-task]')) button.disabled = loading;

  const query = search.value.trim().toLocaleLowerCase();
  const visible = tasks.filter(task => (activeFilter === 'all' || task.status === activeFilter)
    && (task.title + ' ' + (task.description ?? '')).toLocaleLowerCase().includes(query));
  $('#visible-count').textContent = visible.length;
  $('#load-error').hidden = !loadError;
  $('#load-error span').textContent = loadError;
  taskContent.setAttribute('aria-busy', String(loading));
  if (loading) taskContent.replaceChildren(emptyState('Loading tasks…', ''));
  else if (!visible.length) {
    const heading = loadError ? 'Tasks are unavailable' : query ? 'No matching tasks' : 'No tasks here yet';
    const detail = loadError ? 'Retry to reload your workspace.' : query
      ? 'Try searching by another title or description.'
      : 'Add a task to get started.';
    taskContent.replaceChildren(emptyState(heading, detail, !query && !loadError));
  } else {
    taskContent.replaceChildren(view === 'list' ? taskList(visible) : taskBoard(visible));
  }
}

function emptyState(title, detail, showCreate = false) {
  const empty = element('div', 'empty-state');
  empty.append(element('h3', null, title));
  if (detail) empty.append(element('p', null, detail));
  if (showCreate) {
    const create = element('button', 'button primary', 'New task');
    create.type = 'button';
    create.addEventListener('click', () => openTask());
    empty.append(create);
  }
  return empty;
}

function statusBadge(status) {
  return element('span', 'status ' + status, statuses[status]);
}

function taskDetails(task) {
  const name = element('div', 'task-main');
  const complete = task.status === 'DONE';
  const check = iconButton('check', (complete ? 'Reopen ' : 'Complete ') + task.title, 'task-check',
    event => toggleTask(task, event.currentTarget));
  check.setAttribute('aria-pressed', String(complete));
  if (!complete) check.replaceChildren();
  const text = element('div');
  text.append(element('span', 'task-title', task.title));
  if (task.description) text.append(element('span', 'task-description', task.description));
  name.append(check, text);
  return name;
}

function taskDate(task) {
  const date = new Date(task.createdAt);
  const label = task.createdAt && !Number.isNaN(date.valueOf()) ? dateFormat.format(date) : '—';
  const time = element('time', 'task-date', label);
  if (label !== '—') time.dateTime = task.createdAt;
  return time;
}

function taskActions(task) {
  const actions = element('div', 'row-actions');
  actions.append(
    iconButton('edit', 'Edit ' + task.title, 'icon-button', () => openTask(task)),
    iconButton('trash', 'Delete ' + task.title, 'icon-button delete', () => openDelete(task))
  );
  return actions;
}

function taskEntry(id) {
  return $('[data-task-id="' + CSS.escape(String(id)) + '"]', taskContent);
}

function markTaskEntry(entry, task) {
  entry.dataset.taskId = task.id;
  const busy = pendingMoves.has(task.id);
  if (busy) entry.setAttribute('aria-busy', 'true');
  else entry.removeAttribute('aria-busy');
  for (const control of $$('button, select', entry)) control.disabled = busy;
}

function taskList(visible) {
  const list = element('div', 'task-table');
  const headings = element('div', 'task-row table-heading');
  for (const [label, className] of [['Task'], ['Status'], ['Created', 'task-date'], ['Actions']]) {
    headings.append(element('span', className, label));
  }
  list.append(headings);
  const rows = element('div');
  rows.setAttribute('role', 'list');
  rows.setAttribute('aria-label', 'Tasks');
  for (const task of visible) {
    const row = element('div', 'task-row');
    row.setAttribute('role', 'listitem');
    row.append(taskDetails(task), statusBadge(task.status), taskDate(task), taskActions(task));
    markTaskEntry(row, task);
    rows.append(row);
  }
  list.append(rows);
  return list;
}

function taskBoard(visible) {
  const board = element('div', 'task-board');
  const groups = activeFilter === 'all' ? Object.keys(statuses) : [activeFilter];
  let draggedTask = null;
  let highlightedColumn = null;

  function highlight(column) {
    if (highlightedColumn === column) return;
    highlightedColumn?.classList.remove('drop-target');
    highlightedColumn = column;
    highlightedColumn?.classList.add('drop-target');
  }

  function finishDrag() {
    board.classList.remove('is-dragging');
    $('.is-dragged', board)?.classList.remove('is-dragged');
    highlight(null);
    draggedTask = null;
  }

  for (const status of groups) {
    const column = element('section', 'board-column');
    column.setAttribute('aria-label', statuses[status]);
    column.addEventListener('dragover', event => {
      if (!draggedTask || draggedTask.status === status) {
        highlight(null);
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      highlight(column);
    });
    column.addEventListener('dragleave', event => {
      if (!column.contains(event.relatedTarget) && highlightedColumn === column) highlight(null);
    });
    column.addEventListener('drop', event => {
      if (!draggedTask || draggedTask.status === status) return;
      event.preventDefault();
      const task = draggedTask;
      finishDrag();
      void moveTask(task, status);
    });
    const items = visible.filter(task => task.status === status);
    const header = element('div', 'column-heading');
    header.append(statusBadge(status), element('span', null, items.length));
    column.append(header);
    if (!items.length) column.append(element('p', 'empty-column', 'No tasks'));
    for (const task of items) {
      const card = element('article', 'board-card');
      const top = element('div', 'board-card-top');
      top.append(taskDetails(task));
      if (groups.length > 1) {
        const grip = element('span', 'drag-grip');
        grip.draggable = true;
        grip.title = 'Drag to move';
        grip.setAttribute('aria-hidden', 'true');
        drawIcon(grip, 'grip');
        grip.addEventListener('dragstart', event => {
          if (pendingMoves.has(task.id)) {
            event.preventDefault();
            return;
          }
          draggedTask = task;
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', String(task.id));
          event.dataTransfer.setDragImage(card, 20, 20);
          board.classList.add('is-dragging');
          card.classList.add('is-dragged');
        });
        grip.addEventListener('dragend', finishDrag);
        top.append(grip);
      }
      const footer = element('div', 'board-card-footer');
      footer.append(moveMenu(task), taskDate(task), taskActions(task));
      card.append(top, footer);
      markTaskEntry(card, task);
      column.append(card);
    }
    board.append(column);
  }
  return board;
}

function moveMenu(task) {
  const select = element('select', 'move-task');
  select.setAttribute('aria-label', 'Move ' + task.title + ' to another status');
  const prompt = new Option('Move to…', '', true, true);
  prompt.disabled = true;
  select.append(prompt);
  for (const [status, name] of Object.entries(statuses)) {
    if (status !== task.status) select.add(new Option(name, status));
  }
  select.addEventListener('change', () => {
    const status = select.value;
    select.value = '';
    void moveTask(task, status, select);
  });
  return select;
}

function openTask(task = null) {
  taskBeingEdited = task;
  taskForm.reset();
  $('.form-error', taskForm).textContent = '';
  $('#task-dialog-title').textContent = task ? 'Edit task' : 'New task';
  $('[type="submit"]', taskForm).textContent = task ? 'Save changes' : 'Create task';
  taskForm.elements.title.value = task?.title ?? '';
  taskForm.elements.description.value = task?.description ?? '';
  taskForm.elements.status.value = task?.status ?? (activeFilter === 'all' ? 'TODO' : activeFilter);
  taskDialog.showModal();
  taskForm.elements.title.focus();
}

async function saveTask(draft, existing) {
  const originalRevision = revision;
  let saved;
  if (session) {
    saved = await request(existing ? '/api/tasks/' + existing.id : '/api/tasks', {
      method: existing ? 'PUT' : 'POST', body: draft
    });
    if (!saved?.id) throw new Error('Daymark received an invalid task response.');
  } else {
    saved = { id: globalThis.crypto?.randomUUID?.() ?? 'demo-' + Date.now() + '-' + Math.random(),
      createdAt: new Date().toISOString(), ...existing, ...draft };
  }
  if (originalRevision !== revision) return;
  setTasks(existing ? tasks.map(task => task.id === existing.id ? saved : task) : [saved, ...tasks]);
}

function toggleTask(task, button) {
  const status = task.status === 'DONE' ? 'TODO' : 'DONE';
  return moveTask(task, status, button);
}

async function moveTask(task, status, trigger, isUndo = false) {
  if (pendingMoves.has(task.id) || task.status === status) return;
  const originalRevision = revision;
  const hadFocus = trigger && document.activeElement === trigger;
  pendingMoves.add(task.id);
  const entry = taskEntry(task.id);
  if (entry) markTaskEntry(entry, task);

  let saved;
  try {
    saved = session
      ? await request('/api/tasks/' + task.id + '/status', {
        method: 'PATCH', body: { previousStatus: task.status, status }
      })
      : { ...task, status, updatedAt: new Date().toISOString() };
    if (saved?.status !== status) throw new Error('Daymark received an invalid task response.');
  } catch (error) {
    if (originalRevision === revision) {
      if (error.status === 409 || error.status === 404) await loadTasks();
      const retryUndo = isUndo && originalRevision === revision
        ? { id: task.id, previousStatus: status, status: task.status }
        : null;
      notify(error.message, retryUndo);
    }
  } finally {
    pendingMoves.delete(task.id);
    const currentEntry = taskEntry(task.id);
    if (currentEntry) markTaskEntry(currentEntry, task);
  }

  if (saved?.status === status && originalRevision === revision) {
    setTasks(tasks.map(item => item.id === task.id ? saved : item), task.id);
    notify(isUndo ? 'Move undone.' : 'Moved to ' + statuses[status] + '.',
      isUndo ? null : { id: task.id, previousStatus: task.status, status });
  }
  if (hadFocus && (document.activeElement === document.body || document.activeElement === trigger)) {
    const currentEntry = taskEntry(task.id);
    const nextControl = currentEntry && $(trigger.matches('.task-check') ? '.task-check' : '.move-task', currentEntry);
    (nextControl ?? (!undoButton.hidden ? undoButton : $('.nav-item.active')))?.focus();
  }
}

undoButton.addEventListener('click', () => {
  const move = undoMove;
  if (!move || pendingMoves.has(move.id)) return;
  const task = tasks.find(item => item.id === move.id);
  if (task?.status !== move.status) {
    $('.nav-item.active')?.focus();
    notify('This task has changed since the move.');
    return;
  }
  undoMove = null;
  void moveTask(task, move.previousStatus, undoButton, true);
});

function openDelete(task) {
  taskBeingDeleted = task;
  $('.form-error', deleteForm).textContent = '';
  $('#delete-description').textContent = '“' + task.title + '” will be removed from this workspace.';
  deleteDialog.showModal();
  $('.secondary', deleteForm).focus();
}

function configureAuth() {
  const { email, password, username } = authForm.elements;
  $('#auth-title').textContent = registering ? 'Create a Daymark account' : 'Sign in to Daymark';
  $('#auth-switch').textContent = registering ? 'Back to sign in' : 'Create an account';
  $('[type="submit"]', authForm).textContent = registering ? 'Create account' : 'Sign in';
  $('#email-field').hidden = !registering;
  email.required = registering;
  username.minLength = registering ? 3 : 0;
  if (registering) username.maxLength = 50;
  else username.removeAttribute('maxlength');
  password.minLength = registering ? 6 : 0;
  password.autocomplete = registering ? 'new-password' : 'current-password';
  $('.form-error', authForm).textContent = '';
}

function bindDialog(form, submit) {
  const dialog = form.closest('dialog');
  const button = $('[type="submit"]', form);
  dialog.addEventListener('cancel', event => {
    if (button.disabled) event.preventDefault();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const buttons = $$('button', form);
    for (const control of buttons) control.disabled = true;
    const errorLabel = $('.form-error', form);
    errorLabel.textContent = '';
    try {
      await submit();
      dialog.close();
    } catch (error) {
      errorLabel.textContent = error.message;
    } finally {
      for (const control of buttons) control.disabled = false;
    }
  });
}

bindDialog(taskForm, async () => {
  const draft = Object.fromEntries(new FormData(taskForm));
  draft.title = draft.title.trim();
  draft.description = draft.description.trim();
  if (!draft.title) throw new Error('Enter a task title.');
  await saveTask(draft, taskBeingEdited);
  notify(taskBeingEdited ? 'Task updated.' : 'Task added.');
});

bindDialog(deleteForm, async () => {
  const task = taskBeingDeleted;
  const originalRevision = revision;
  if (session) await request('/api/tasks/' + task.id, { method: 'DELETE' });
  if (originalRevision !== revision) return;
  setTasks(tasks.filter(item => item.id !== task.id));
  notify('Task deleted.');
});

bindDialog(authForm, async () => {
  const values = Object.fromEntries(new FormData(authForm));
  values.username = values.username.trim();
  if (!values.username) throw new Error('Enter your username.');
  if (!registering) delete values.email;
  const data = await request('/api/auth/' + (registering ? 'register' : 'login'), {
    method: 'POST', body: values, token: null
  });
  if (!data?.token || !data.username) throw new Error('Couldn’t sign in. Check that the Daymark server is running.');
  session = data;
  writeStorage(sessionStorage, sessionKey, session);
  tasks = [];
  resetFilters();
  notify('Signed in as ' + session.username + '.');
  void loadTasks();
});

for (const icon of $$('[data-icon]')) drawIcon(icon, icon.dataset.icon);
for (const item of $$('[data-filter]')) item.addEventListener('click', () => {
  if (location.hash === '#practice') location.hash = 'tasks';
  activeFilter = item.dataset.filter;
  render();
});
window.addEventListener('hashchange', render);
for (const button of $$('[data-view]')) button.addEventListener('click', () => {
  view = button.dataset.view;
  render();
});
for (const button of $$('[data-new-task]')) button.addEventListener('click', () => openTask());
for (const button of $$('[data-close]')) button.addEventListener('click', () => button.closest('dialog').close());
search.addEventListener('input', render);
$('#retry').addEventListener('click', loadTasks);
$('#auth-switch').addEventListener('click', () => {
  registering = !registering;
  configureAuth();
});
accountAction.addEventListener('click', async () => {
  if (!session) {
    authForm.reset();
    registering = false;
    configureAuth();
    authDialog.showModal();
    authForm.elements.username.focus();
    return;
  }
  accountAction.disabled = true;
  try {
    await request('/api/auth/logout', { method: 'POST' });
    showDemo();
    notify('Signed out.');
  } catch (error) {
    if (session) notify(error.message);
  } finally {
    accountAction.disabled = false;
  }
});

const now = new Date();
const today = $('#today');
today.dateTime = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
today.lastElementChild.textContent = new Intl.DateTimeFormat(undefined, {
  weekday: 'short', month: 'short', day: 'numeric'
}).format(now);

if (session) void loadTasks();
else render();
