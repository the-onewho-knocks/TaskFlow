const storageKey = 'daymark-practice-v1';
const sources = { leetcode: 'LeetCode', codeforces: 'Codeforces', euler: 'Project Euler' };
const dayLength = 86_400_000;
const fullDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' });
const monthName = new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' });

function localDay(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayLength;
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
}

export function createPracticeView({ request, notify, readStorage, writeStorage }) {
  const page = document.querySelector('#practice-workspace');
  const $ = selector => page.querySelector(selector);
  const sourceButtons = Array.from(page.querySelectorAll('[data-source]'));
  const patternFilter = $('#practice-pattern');
  const statusFilter = $('#practice-filter');
  const search = $('#practice-search');
  const results = $('#practice-results');
  const calendar = $('#activity-grid');
  const graphScroll = $('#activity-scroll');
  const expanded = new Map();

  let catalog = null;
  let catalogRequest;
  let identity;
  let generation = 0;
  let progress = {};
  let pending = new Set();
  let source = 'all';
  let loading = false;
  let loadError = '';
  let selectedDay;
  let scrollToRecent = true;

  function loadCatalog() {
    if (!catalogRequest) {
      catalogRequest = fetch('assets/practice-catalog.json').then(async response => {
        if (!response.ok) throw new Error('Couldn’t load the problem catalogue.');
        const entries = await response.json();
        if (!Array.isArray(entries) || !entries.length) throw new Error('The problem catalogue is unavailable.');
        return entries;
      }).catch(error => {
        catalogRequest = null;
        throw error;
      });
    }
    return catalogRequest;
  }

  async function load() {
    const currentGeneration = ++generation;
    const token = identity;
    loading = true;
    loadError = '';
    renderLists();
    try {
      const [entries, completions] = await Promise.all([
        loadCatalog(),
        token ? request('/api/practice/progress', { token }) : readStorage(localStorage, storageKey) ?? {}
      ]);
      if (currentGeneration !== generation) return;
      catalog = entries;
      progress = Object.fromEntries(entries
        .filter(problem => completions?.[problem.id] && Number.isFinite(Date.parse(completions[problem.id])))
        .map(problem => [problem.id, completions[problem.id]]));
      const patterns = [...new Set(entries.map(problem => problem.pattern))];
      const previousPattern = patternFilter.value;
      patternFilter.replaceChildren(new Option('All patterns', ''), ...patterns.map(pattern => new Option(pattern)));
      if (patterns.includes(previousPattern)) patternFilter.value = previousPattern;
    } catch (error) {
      if (currentGeneration === generation) loadError = error.message || 'Couldn’t load practice progress.';
    } finally {
      if (currentGeneration === generation) {
        loading = false;
        renderProgress();
        renderLists();
      }
    }
  }

  function activate(token) {
    if (identity !== token) {
      identity = token;
      progress = {};
      pending = new Set();
      selectedDay = undefined;
      scrollToRecent = true;
      $('#practice-mode').textContent = token
        ? 'Practice progress saved to your account'
        : 'Guest mode · Practice progress saved in this browser';
      renderProgress();
      void load();
    }
    if (scrollToRecent) requestAnimationFrame(showRecent);
  }

  function showRecent() {
    if (page.hidden || !scrollToRecent) return;
    graphScroll.scrollLeft = graphScroll.scrollWidth;
    scrollToRecent = false;
  }

  function renderProgress() {
    const today = localDay(new Date());
    const first = today - 364;
    const days = new Map();
    for (const [id, stamp] of Object.entries(progress)) {
      const day = localDay(new Date(stamp));
      if (!days.has(day)) days.set(day, []);
      days.get(day).push(id);
    }
    const recent = [...days.entries()].filter(([day]) => day >= first && day <= today);
    const recentTotal = recent.reduce((sum, [, problems]) => sum + problems.length, 0);
    const total = catalog?.length ?? 0;
    const solved = Object.keys(progress).length;
    let streak = 0;
    let date = days.has(today) ? today : today - 1;
    while (days.has(date)) {
      streak++;
      date--;
    }
    $('#practice-solved').firstChild.textContent = String(solved) + ' ';
    $('#practice-meter').max = Math.max(total, 1);
    $('#practice-meter').value = solved;
    $('#practice-total').textContent = solved + ' of ' + total + ' problems completed';
    $('#practice-streak').textContent = streak;
    $('#practice-active').textContent = recent.length;
    $('#activity-summary').textContent = recentTotal + (recentTotal === 1 ? ' solve' : ' solves') + ' in the last 365 days';

    const shouldKeepFocus = calendar.contains(document.activeElement);
    const offset = (new Date(first * dayLength).getUTCDay() + 6) % 7;
    const weeks = Math.ceil((365 + offset) / 7);
    const cells = new Map();
    const content = document.createDocumentFragment();
    calendar.style.setProperty('--weeks', weeks);
    for (const [label, row] of [['Mon', 2], ['Wed', 4], ['Fri', 6], ['Sun', 8]]) {
      const weekday = node('span', 'activity-weekday', label);
      weekday.style.gridRow = row;
      weekday.setAttribute('aria-hidden', 'true');
      content.append(weekday);
    }
    for (let day = first; day <= today; day++) {
      const date = new Date(day * dayLength);
      const index = day - first + offset;
      const column = 2 + Math.floor(index / 7);
      const count = days.get(day)?.length ?? 0;
      if (date.getUTCDate() === 1 || day === first && date.getUTCDate() < 24) {
        const month = node('span', 'activity-month', monthName.format(date));
        month.style.gridColumn = column;
        month.setAttribute('aria-hidden', 'true');
        content.append(month);
      }

      const cell = node('button', 'activity-cell');
      cell.type = 'button';
      cell.tabIndex = -1;
      cell.style.gridColumn = column;
      cell.style.gridRow = 2 + index % 7;
      cell.dataset.level = Math.min(count, 4);
      cell.dataset.day = date.toISOString().slice(0, 10);
      cell.title = fullDate.format(date) + ' · ' + count + (count === 1 ? ' solve' : ' solves');
      cell.setAttribute('aria-label', cell.title);
      cell.addEventListener('click', () => select(day));
      cell.addEventListener('focus', () => select(day));
      cell.addEventListener('keydown', event => {
        const steps = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };
        if (!Object.hasOwn(steps, event.key)) return;
        event.preventDefault();
        const next = Math.min(today, Math.max(first, day + steps[event.key]));
        cells.get(next)?.focus();
      });
      cells.set(day, cell);
      content.append(cell);
    }
    calendar.replaceChildren(content);
    let lastCell;
    function select(day) {
      selectedDay = day;
      const cell = cells.get(day);
      if (lastCell) {
        lastCell.tabIndex = -1;
        lastCell.classList.remove('selected');
      }
      cell.tabIndex = 0;
      cell.classList.add('selected');
      lastCell = cell;
      const titles = (days.get(day) ?? []).map(id => catalog?.find(problem => problem.id === id)?.title).filter(Boolean);
      const summary = cell.title + (titles.length ? ' · ' + titles.join(', ') : '');
      $('#activity-day').textContent = summary;
    }
    const initialDay = cells.has(selectedDay) ? selectedDay : today;
    select(initialDay);
    if (shouldKeepFocus) cells.get(initialDay)?.focus();
    requestAnimationFrame(showRecent);
  }

  function renderLists() {
    $('#practice-error').hidden = !loadError;
    $('#practice-error span').textContent = loadError;
    results.setAttribute('aria-busy', String(loading));
    for (const button of sourceButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.source === source));
    }
    if (loading || loadError || !catalog) {
      $('#practice-visible').textContent = '0';
      results.replaceChildren(node('div', 'empty-state', loading ? 'Loading problem lists…' : 'Problem lists are unavailable.'));
      return;
    }
    const query = search.value.trim().toLocaleLowerCase();
    const pattern = patternFilter.value;
    const completion = statusFilter.value;
    const matches = catalog.filter(problem => {
      const solved = Object.hasOwn(progress, problem.id);
      return (source === 'all' || problem.source === source)
        && (!pattern || problem.pattern === pattern)
        && (completion === 'all' || solved === (completion === 'solved'))
        && (!query || [problem.title, problem.number, problem.pattern, sources[problem.source]]
          .some(value => value.toLocaleLowerCase().includes(query)));
    });
    $('#practice-visible').textContent = matches.length;
    if (!matches.length) {
      results.replaceChildren(node('div', 'empty-state', 'No problems match these filters.'));
      return;
    }
    const groups = new Map();
    for (const problem of matches) {
      if (!groups.has(problem.pattern)) groups.set(problem.pattern, []);
      groups.get(problem.pattern).push(problem);
    }
    const fragment = document.createDocumentFragment();
    let groupIndex = 0;
    for (const [name, problems] of groups) {
      const group = node('details', 'practice-group');
      group.open = Boolean(query || pattern || expanded.get(name) !== false && (expanded.has(name) || groupIndex < 2));
      groupIndex++;
      const heading = node('summary', 'practice-group-heading');
      const finished = problems.filter(problem => Object.hasOwn(progress, problem.id)).length;
      heading.append(node('span', null, name), node('span', 'practice-group-count', finished + ' / ' + problems.length + ' solved'));
      heading.addEventListener('click', () => expanded.set(name, !group.open));
      const list = node('ul', 'practice-problems-list');
      list.append(...problems.map(problemRow));
      group.append(heading, list);
      fragment.append(group);
    }
    results.replaceChildren(fragment);
  }

  function problemRow(problem) {
    const solved = Object.hasOwn(progress, problem.id);
    const item = node('li', 'problem-row');
    const control = node('button', 'task-check problem-check', '✓');
    control.type = 'button';
    control.dataset.problem = problem.id;
    control.setAttribute('aria-pressed', String(solved));
    control.setAttribute('aria-label', (solved ? 'Mark as to do: ' : 'Mark as solved: ') + problem.title);
    control.disabled = pending.has(problem.id);
    control.addEventListener('click', () => void mark(problem, control));

    const text = node('div', 'problem-info');
    const link = node('a', 'problem-link', problem.title);
    link.href = problem.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const metadata = node('span', 'problem-source', sources[problem.source] + ' · ' + problem.number);
    text.append(link, metadata);
    item.append(control, text);
    if (problem.difficulty) item.append(node('span', 'problem-difficulty ' + problem.difficulty.toLowerCase(), problem.difficulty));
    const external = node('span', 'problem-external', '↗');
    external.setAttribute('aria-hidden', 'true');
    link.append(external);
    return item;
  }

  async function mark(problem, control) {
    if (pending.has(problem.id)) return;
    const moves = pending;
    const currentGeneration = generation;
    const token = identity;
    const wasFocused = document.activeElement === control;
    const nextSolved = !Object.hasOwn(progress, problem.id);
    moves.add(problem.id);
    control.disabled = true;
    try {
      let timestamp;
      if (token) {
        const path = '/api/practice/progress/' + encodeURIComponent(problem.id);
        const response = await request(path, { method: nextSolved ? 'PUT' : 'DELETE', token });
        timestamp = response?.completedAt;
      } else {
        timestamp = new Date().toISOString();
      }
      if (currentGeneration !== generation) return;
      if (nextSolved) {
        if (!timestamp || !Number.isFinite(Date.parse(timestamp))) throw new Error('Daymark received an invalid completion date.');
        progress[problem.id] = timestamp;
      } else {
        delete progress[problem.id];
      }
      if (!token && !writeStorage(localStorage, storageKey, progress)) {
        $('#practice-mode').textContent = 'Guest mode · Practice progress saved for this page only';
      }
      selectedDay = nextSolved ? localDay(new Date(timestamp)) : localDay(new Date());
      renderProgress();
      notify(nextSolved ? 'Problem marked as solved.' : 'Problem returned to your to-do list.');
    } catch (error) {
      if (currentGeneration === generation) notify(error.message);
    } finally {
      moves.delete(problem.id);
      if (currentGeneration === generation) {
        renderLists();
        if (wasFocused && document.activeElement === document.body && !page.hidden) {
          ($('[data-problem="' + CSS.escape(problem.id) + '"]') ?? statusFilter).focus();
        }
      }
    }
  }

  for (const button of sourceButtons) button.addEventListener('click', () => {
    source = button.dataset.source;
    renderLists();
  });
  for (const field of [patternFilter, statusFilter, search]) field.addEventListener('input', renderLists);
  $('#practice-retry').addEventListener('click', load);
  $('#practice-jump').addEventListener('click', event => {
    event.preventDefault();
    results.closest('section').scrollIntoView({ block: 'start' });
    search.focus({ preventScroll: true });
  });
  return { activate };
}
