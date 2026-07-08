/* =========================================================
   AURORA — TODO PROGRESS TRACKER
   Vanilla JS only. All data lives in localStorage.
   ========================================================= */

(function () {
  'use strict';

  /* ---------------------------------------------------------
     STORAGE KEYS
  --------------------------------------------------------- */
  const LS_LISTS = 'aurora_lists';
  const LS_TASKS = 'aurora_tasks';
  const LS_THEME = 'aurora_theme';
  const LS_ACTIVE = 'aurora_active_list';
  const LS_SEEDED = 'aurora_seeded_v1';

  const EMOJI_CHOICES = ['📋', '💻', '🧮', '🗂️', '📚', '🗣️', '🧠', '🔁', '✨', '🎯'];

  /* ---------------------------------------------------------
     DOM REFERENCES
  --------------------------------------------------------- */
  const el = {
    listsScroll: document.getElementById('listsScroll'),
    addListBtn: document.getElementById('addListBtn'),
    activeListName: document.getElementById('activeListName'),
    activeListSub: document.getElementById('activeListSub'),
    deleteListBtn: document.getElementById('deleteListBtn'),
    addTaskForm: document.getElementById('addTaskForm'),
    taskInput: document.getElementById('taskInput'),
    taskList: document.getElementById('taskList'),
    emptyState: document.getElementById('emptyState'),
    emptyStateText: document.getElementById('emptyStateText'),
    filterBtns: document.querySelectorAll('.filter-btn'),
    searchInput: document.getElementById('searchInput'),
    themeToggle: document.getElementById('themeToggle'),
    statTotal: document.getElementById('statTotal'),
    statCompleted: document.getElementById('statCompleted'),
    statPending: document.getElementById('statPending'),
    statPercent: document.getElementById('statPercent'),
    statRing: document.getElementById('statRing'),
    modalOverlay: document.getElementById('modalOverlay'),
    newListForm: document.getElementById('newListForm'),
    newListInput: document.getElementById('newListInput'),
    emojiRow: document.getElementById('emojiRow'),
    cancelListBtn: document.getElementById('cancelListBtn'),
  };

  /* ---------------------------------------------------------
     STATE
  --------------------------------------------------------- */
  let lists = [];          // [{id, name, emoji, createdAt}]
  let tasks = [];          // [{id, listId, title, completed, createdAt, completedAt}]
  let activeListId = 'all'; // 'all' is a virtual aggregate view
  let currentFilter = 'all'; // all | pending | completed
  let searchTerm = '';
  let selectedEmoji = EMOJI_CHOICES[0];

  /* ---------------------------------------------------------
     PERSISTENCE HELPERS
  --------------------------------------------------------- */
  function loadFromStorage() {
    try {
      lists = JSON.parse(localStorage.getItem(LS_LISTS)) || [];
    } catch (e) { lists = []; }
    try {
      tasks = JSON.parse(localStorage.getItem(LS_TASKS)) || [];
    } catch (e) { tasks = []; }
    activeListId = localStorage.getItem(LS_ACTIVE) || 'all';
    normalizeTasks();
  }

  // Ensures every task has solveCount/history fields, even ones saved
  // before the revision-tracking feature existed.
  function normalizeTasks() {
    let changed = false;
    tasks.forEach(t => {
      if (!Array.isArray(t.history)) {
        t.history = t.completed && t.completedAt ? [t.completedAt] : [];
        changed = true;
      }
      if (typeof t.solveCount !== 'number') {
        t.solveCount = t.history.length;
        changed = true;
      }
    });
    if (changed) saveTasks();
  }

  function saveLists() {
    localStorage.setItem(LS_LISTS, JSON.stringify(lists));
  }
  function saveTasks() {
    localStorage.setItem(LS_TASKS, JSON.stringify(tasks));
  }
  function saveActiveList() {
    localStorage.setItem(LS_ACTIVE, activeListId);
  }

  /* ---------------------------------------------------------
     FIRST-RUN SEED DATA (only runs once, ever)
  --------------------------------------------------------- */
  function seedIfFirstRun() {
    if (localStorage.getItem(LS_SEEDED)) return;
    localStorage.setItem(LS_SEEDED, '1');
    if (lists.length > 0 || tasks.length > 0) return; // don't clobber existing data

    const now = Date.now();
    const dsaId = 'list_' + (now);
    const sqlId = 'list_' + (now + 1);

    lists = [
      { id: dsaId, name: 'DSA', emoji: '💻', createdAt: now },
      { id: sqlId, name: 'SQL', emoji: '🧮', createdAt: now + 1 },
    ];

    tasks = [
      { id: 't1', listId: dsaId, title: 'Two Sum', completed: true, createdAt: now - 1000 * 60 * 60 * 5, completedAt: now - 1000 * 60 * 60 * 3, solveCount: 3, history: [now - 1000 * 60 * 60 * 24 * 6, now - 1000 * 60 * 60 * 24 * 2, now - 1000 * 60 * 60 * 3] },
      { id: 't2', listId: dsaId, title: 'Merge Intervals', completed: false, createdAt: now - 1000 * 60 * 60 * 2, completedAt: null, solveCount: 0, history: [] },
      { id: 't3', listId: dsaId, title: 'Word Search', completed: false, createdAt: now - 1000 * 60 * 30, completedAt: null, solveCount: 0, history: [] },
      { id: 't4', listId: sqlId, title: 'Joins', completed: true, createdAt: now - 1000 * 60 * 60 * 20, completedAt: now - 1000 * 60 * 60 * 19, solveCount: 1, history: [now - 1000 * 60 * 60 * 19] },
      { id: 't5', listId: sqlId, title: 'Group By', completed: false, createdAt: now - 1000 * 60 * 60 * 10, completedAt: null, solveCount: 0, history: [] },
      { id: 't6', listId: sqlId, title: 'Window Functions', completed: false, createdAt: now - 1000 * 60 * 60 * 4, completedAt: null, solveCount: 0, history: [] },
    ];

    saveLists();
    saveTasks();
  }

  /* ---------------------------------------------------------
     UTILITIES
  --------------------------------------------------------- */
  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function formatClock(ts) {
    const d = new Date(ts);
    let h = d.getHours();
    const m = d.getMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    const mm = m < 10 ? '0' + m : m;
    return `${h}:${mm} ${ampm}`;
  }

  function formatFullDateTime(ts) {
    const d = new Date(ts);
    const opts = { month: 'short', day: 'numeric' };
    return `${d.toLocaleDateString(undefined, opts)} · ${formatClock(ts)}`;
  }

  function formatCreatedLabel(ts) {
    const d = new Date(ts);
    const today = new Date();
    const sameDay = d.toDateString() === today.toDateString();
    if (sameDay) return 'Created today';
    const opts = { month: 'short', day: 'numeric' };
    return 'Created ' + d.toLocaleDateString(undefined, opts);
  }

  // Smart completion label: relative duration if recent, absolute if long ago.
  function formatCompletionLabel(createdAt, completedAt) {
    const diffMs = completedAt - createdAt;
    const diffMin = Math.round(diffMs / 60000);

    if (diffMin < 1) return 'Completed instantly';
    if (diffMin < 60) return `Completed in ${diffMin} min`;

    const diffHrs = Math.round(diffMin / 60);
    if (diffHrs < 24) {
      const mins = diffMin % 60;
      return mins > 0 ? `Completed in ${diffHrs}h ${mins}m` : `Completed in ${diffHrs}h`;
    }

    // Long-running task: show absolute time instead of a huge duration
    return `Completed at ${formatClock(completedAt)}`;
  }

  // Builds a short "Revision history" tooltip listing the most recent solves.
  function formatHistoryTooltip(history) {
    if (!history || history.length === 0) return '';
    const recent = history.slice(-5).reverse(); // newest first, max 5
    const lines = recent.map((ts, i) => {
      const label = i === 0 ? 'Latest' : `${recent.length - i} before`;
      return `${label}: ${formatFullDateTime(ts)}`;
    });
    if (history.length > 5) lines.push(`+ ${history.length - 5} earlier`);
    return lines.join('<br>');
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  function splitTaskTitles(input) {
    return input
      .split(/[,\n]/)
      .map(part => part.trim())
      .filter(Boolean);
  }

  /* ---------------------------------------------------------
     DERIVED DATA
  --------------------------------------------------------- */
  function tasksForList(listId) {
    if (listId === 'all') return tasks;
    return tasks.filter(t => t.listId === listId);
  }

  function computeStats(taskArr) {
    const total = taskArr.length;
    const completed = taskArr.filter(t => t.completed).length;
    const pending = total - completed;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, pending, percent };
  }

  /* ---------------------------------------------------------
     RENDER: STATS (global, across all lists)
  --------------------------------------------------------- */
  const RING_CIRCUMFERENCE = 2 * Math.PI * 25; // r=25

  function renderStats() {
    const { total, completed, pending, percent } = computeStats(tasks);
    el.statTotal.textContent = total;
    el.statCompleted.textContent = completed;
    el.statPending.textContent = pending;
    el.statPercent.textContent = percent + '%';

    el.statRing.style.strokeDasharray = RING_CIRCUMFERENCE;
    const offset = RING_CIRCUMFERENCE * (1 - percent / 100);
    el.statRing.style.strokeDashoffset = offset;

    // color the ring based on progress, using the palette (violet -> teal -> green)
    let color = 'var(--accent-violet)';
    if (percent >= 100) color = 'var(--success-2)';
    else if (percent >= 50) color = 'var(--accent-teal)';
    el.statRing.style.stroke = color;
  }

  /* ---------------------------------------------------------
     RENDER: LIST PILLS
  --------------------------------------------------------- */
  const PILL_RING_CIRCUMFERENCE = 2 * Math.PI * 8; // r=8

  function renderListPills() {
    el.listsScroll.innerHTML = '';

    // Virtual "All Tasks" pill
    el.listsScroll.appendChild(buildPill({ id: 'all', name: 'All Tasks', emoji: '🗂️' }, tasksForList('all'), true));

    lists.forEach(list => {
      el.listsScroll.appendChild(buildPill(list, tasksForList(list.id), false));
    });
  }

  function buildPill(list, taskArr, isVirtual) {
    const { total, percent } = computeStats(taskArr);
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'list-pill' + (list.id === activeListId ? ' is-active' : '');
    pill.dataset.listId = list.id;

    const dashOffset = PILL_RING_CIRCUMFERENCE * (1 - percent / 100);

    pill.innerHTML = `
      <span class="pill-emoji">${list.emoji || '📋'}</span>
      <span>${escapeHtml(list.name)}</span>
      ${total > 0 ? `
        <svg class="pill-ring" viewBox="0 0 20 20">
          <circle class="pill-ring-track" cx="10" cy="10" r="8" fill="none" stroke-width="3"/>
          <circle class="pill-ring-fill" cx="10" cy="10" r="8" fill="none" stroke-width="3"
            stroke-dasharray="${PILL_RING_CIRCUMFERENCE}" stroke-dashoffset="${dashOffset}"/>
        </svg>
        <span class="pill-count">${total}</span>
      ` : '<span class="pill-count">0</span>'}
    `;

    pill.addEventListener('click', () => {
      activeListId = list.id;
      saveActiveList();
      renderAll();
    });

    return pill;
  }

  /* ---------------------------------------------------------
     RENDER: PANEL HEADER
  --------------------------------------------------------- */
  function renderPanelHeader() {
    if (activeListId === 'all') {
      el.activeListName.textContent = 'All Tasks';
      el.activeListSub.textContent = "Everything you're tracking, in one place";
      el.deleteListBtn.hidden = true;
    } else {
      const list = lists.find(l => l.id === activeListId);
      if (!list) {
        activeListId = 'all';
        saveActiveList();
        renderPanelHeader();
        return;
      }
      el.activeListName.textContent = `${list.emoji || ''} ${list.name}`.trim();
      const stats = computeStats(tasksForList(list.id));
      el.activeListSub.textContent = `${stats.total} task${stats.total === 1 ? '' : 's'} · ${stats.percent}% complete`;
      el.deleteListBtn.hidden = false;
    }
  }

  /* ---------------------------------------------------------
     RENDER: TASK LIST
  --------------------------------------------------------- */
  function renderTasks() {
    let taskArr = tasksForList(activeListId).slice();

    // filter
    if (currentFilter === 'pending') taskArr = taskArr.filter(t => !t.completed);
    if (currentFilter === 'completed') taskArr = taskArr.filter(t => t.completed);

    // search
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      taskArr = taskArr.filter(t => t.title.toLowerCase().includes(q));
    }

    // newest first
    taskArr.sort((a, b) => b.createdAt - a.createdAt);

    el.taskList.innerHTML = '';

    if (taskArr.length === 0) {
      el.emptyState.hidden = false;
      if (searchTerm.trim()) {
        el.emptyStateText.textContent = `No tasks match "${searchTerm.trim()}".`;
      } else if (currentFilter === 'completed') {
        el.emptyStateText.textContent = 'Nothing completed yet — check off a task to see it here.';
      } else if (currentFilter === 'pending') {
        el.emptyStateText.textContent = 'No pending tasks. Nicely done!';
      } else if (lists.length === 0 && activeListId === 'all') {
        el.emptyStateText.textContent = 'Create your first list to get started.';
      } else {
        el.emptyStateText.textContent = 'No tasks yet — add your first one above.';
      }
      return;
    }
    el.emptyState.hidden = true;

    taskArr.forEach(task => {
      el.taskList.appendChild(buildTaskItem(task));
    });
  }

  function buildTaskItem(task) {
    const li = document.createElement('li');
    li.className = 'task-item' + (task.completed ? ' is-completed' : '');
    li.dataset.taskId = task.id;

    const listInfo = activeListId === 'all' ? lists.find(l => l.id === task.listId) : null;
    const metaParts = [formatCreatedLabel(task.createdAt)];
    if (listInfo) metaParts.unshift(`${listInfo.emoji || ''} ${listInfo.name}`.trim());

    const solveCount = task.solveCount || 0;
    const badgeLabel = solveCount > 1
      ? `Solved ${solveCount}\u00D7 · last ${formatClock(task.completedAt)}`
      : `${formatCompletionLabel(task.createdAt, task.completedAt)}`;
    const tooltipBody = solveCount > 1
      ? formatHistoryTooltip(task.history)
      : `Completed on: ${formatFullDateTime(task.completedAt)}`;

    li.innerHTML = `
      <label class="task-checkbox">
        <input type="checkbox" ${task.completed ? 'checked' : ''} aria-label="Mark task complete" />
        <span class="box">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </span>
      </label>
      <div class="task-body">
        <span class="task-title">${escapeHtml(task.title)}</span>
        <span class="task-meta">${escapeHtml(metaParts.join(' · '))}</span>
      </div>
      ${task.completed ? `
        <span class="done-badge">
          ✔ ${badgeLabel}
          <span class="tooltip">${tooltipBody}</span>
        </span>
        <button class="task-revise" title="Log another revision" aria-label="Mark as solved again">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
        </button>
      ` : ''}
      <button class="task-delete" title="Delete task" aria-label="Delete task">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
      </button>
    `;

    const checkbox = li.querySelector('input[type="checkbox"]');
    checkbox.addEventListener('change', () => toggleTask(task.id));

    const reviseBtn = li.querySelector('.task-revise');
    if (reviseBtn) reviseBtn.addEventListener('click', () => reviseAgain(task.id));

    const delBtn = li.querySelector('.task-delete');
    delBtn.addEventListener('click', () => deleteTask(task.id));

    return li;
  }

  /* ---------------------------------------------------------
     RENDER ALL
  --------------------------------------------------------- */
  function renderAll() {
    renderStats();
    renderListPills();
    renderPanelHeader();
    renderTasks();
  }

  /* ---------------------------------------------------------
     ACTIONS: TASKS
  --------------------------------------------------------- */
  function addTask(title) {
    const titles = splitTaskTitles(title);
    if (titles.length === 0) return;

    let targetListId = activeListId;
    if (targetListId === 'all') {
      // adding from the "All Tasks" view: put it in the first list, or prompt to create one
      if (lists.length === 0) {
        openNewListModal();
        return;
      }
      targetListId = lists[0].id;
    }

    const now = Date.now();
    titles.forEach((taskTitle, index) => {
      tasks.push({
        id: uid('t'),
        listId: targetListId,
        title: taskTitle,
        completed: false,
        createdAt: now + index,
        completedAt: null,
        solveCount: 0,
        history: [],
      });
    });
    saveTasks();
    renderAll();
  }

  function toggleTask(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    if (!task.completed) {
      // marking complete: log this as a solve
      task.completed = true;
      task.completedAt = Date.now();
      task.history.push(task.completedAt);
      task.solveCount = task.history.length;
    } else {
      // unchecking: undo the most recent solve entry
      task.completed = false;
      task.history.pop();
      task.solveCount = task.history.length;
      task.completedAt = task.history.length ? task.history[task.history.length - 1] : null;
    }
    saveTasks();
    renderAll();
  }

  // Logs another revision of an already-completed task, without
  // unchecking it — this is how repeat practice (e.g. for revision
  // lists) gets counted.
  function reviseAgain(taskId) {
    const task = tasks.find(t => t.id === taskId);
    if (!task || !task.completed) return;
    task.completedAt = Date.now();
    task.history.push(task.completedAt);
    task.solveCount = task.history.length;
    saveTasks();
    renderAll();
  }

  function deleteTask(taskId) {
    tasks = tasks.filter(t => t.id !== taskId);
    saveTasks();
    renderAll();
  }

  /* ---------------------------------------------------------
     ACTIONS: LISTS
  --------------------------------------------------------- */
  function createList(name, emoji) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const list = { id: uid('list'), name: trimmed, emoji, createdAt: Date.now() };
    lists.push(list);
    saveLists();
    activeListId = list.id;
    saveActiveList();
    renderAll();
  }

  function deleteActiveList() {
    if (activeListId === 'all') return;
    const list = lists.find(l => l.id === activeListId);
    if (!list) return;
    const confirmed = confirm(`Delete "${list.name}" and all of its tasks? This can't be undone.`);
    if (!confirmed) return;

    lists = lists.filter(l => l.id !== activeListId);
    tasks = tasks.filter(t => t.listId !== activeListId);
    saveLists();
    saveTasks();
    activeListId = 'all';
    saveActiveList();
    renderAll();
  }

  /* ---------------------------------------------------------
     MODAL: NEW LIST
  --------------------------------------------------------- */
  function buildEmojiRow() {
    el.emojiRow.innerHTML = '';
    EMOJI_CHOICES.forEach((emoji, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-swatch' + (idx === 0 ? ' is-selected' : '');
      btn.textContent = emoji;
      btn.addEventListener('click', () => {
        selectedEmoji = emoji;
        el.emojiRow.querySelectorAll('.emoji-swatch').forEach(s => s.classList.remove('is-selected'));
        btn.classList.add('is-selected');
      });
      el.emojiRow.appendChild(btn);
    });
  }

  function openNewListModal() {
    selectedEmoji = EMOJI_CHOICES[0];
    el.newListInput.value = '';
    buildEmojiRow();
    el.modalOverlay.hidden = false;
    setTimeout(() => el.newListInput.focus(), 50);
  }

  function closeNewListModal() {
    el.modalOverlay.hidden = true;
  }

  /* ---------------------------------------------------------
     THEME
  --------------------------------------------------------- */
  function applyTheme(theme) {
    document.body.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(LS_THEME, theme);
  }

  function initTheme() {
    let theme = localStorage.getItem(LS_THEME);
    if (!theme) {
      theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    applyTheme(theme);
  }

  /* ---------------------------------------------------------
     EVENT WIRING
  --------------------------------------------------------- */
  function wireEvents() {
    el.addTaskForm.addEventListener('submit', e => {
      e.preventDefault();
      addTask(el.taskInput.value);
      el.taskInput.value = '';
      el.taskInput.focus();
    });

    el.addListBtn.addEventListener('click', openNewListModal);
    el.cancelListBtn.addEventListener('click', closeNewListModal);
    el.modalOverlay.addEventListener('click', e => {
      if (e.target === el.modalOverlay) closeNewListModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !el.modalOverlay.hidden) closeNewListModal();
    });

    el.newListForm.addEventListener('submit', e => {
      e.preventDefault();
      createList(el.newListInput.value, selectedEmoji);
      closeNewListModal();
    });

    el.deleteListBtn.addEventListener('click', deleteActiveList);

    el.filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        el.filterBtns.forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        currentFilter = btn.dataset.filter;
        renderTasks();
      });
    });

    el.searchInput.addEventListener('input', () => {
      searchTerm = el.searchInput.value;
      renderTasks();
    });

    el.themeToggle.addEventListener('click', () => {
      const isDark = document.body.classList.contains('dark');
      applyTheme(isDark ? 'light' : 'dark');
    });
  }

  /* ---------------------------------------------------------
     INIT
  --------------------------------------------------------- */
  function init() {
    initTheme();
    loadFromStorage();
    seedIfFirstRun();
    wireEvents();
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
