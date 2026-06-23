// ─── State ─────────────────────────────────────────────────────────────────────
const STORAGE_KEY = 'taskflow_tasks_v2';
let tasks = [];
let currentFilter = 'all';

// ─── Persistence ───────────────────────────────────────────────────────────────
function load() {
  try {
    tasks = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    tasks = [];
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function isOverdue(due) {
  if (!due) return false;
  return new Date(due + 'T23:59:59') < new Date();
}

function formatDate(due) {
  if (!due) return '';
  const d = new Date(due + 'T00:00:00');
  const opts = { month: 'short', day: 'numeric' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('en-US', opts);
}

function filteredTasks() {
  return tasks.filter(t => {
    if (currentFilter === 'all')       return true;
    if (currentFilter === 'active')    return !t.done;
    if (currentFilter === 'completed') return t.done;
    if (['high', 'medium', 'low'].includes(currentFilter)) return t.priority === currentFilter;
    return true;
  });
}

function escHtml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Create ────────────────────────────────────────────────────────────────────
function addTask() {
  const text = document.getElementById('taskInput').value.trim();
  if (!text) { pulseInput(); return; }

  const priority = document.getElementById('prioritySelect').value;
  const due      = document.getElementById('dueDateInput').value;

  tasks.unshift({ id: uid(), text, done: false, priority, due, created: Date.now() });
  save();

  document.getElementById('taskInput').value         = '';
  document.getElementById('prioritySelect').value    = 'none';
  document.getElementById('dueDateInput').value      = '';
  render();
}

function pulseInput() {
  const inp = document.getElementById('taskInput');
  inp.style.borderColor = '#ef4444';
  inp.style.boxShadow   = '0 0 0 4px rgba(239,68,68,0.18)';
  inp.placeholder       = 'Please type a task first!';
  setTimeout(() => {
    inp.style.borderColor = '';
    inp.style.boxShadow   = '';
    inp.placeholder       = 'What do you want to accomplish?';
  }, 1400);
}

// ─── Toggle Done ───────────────────────────────────────────────────────────────
function toggleDone(id) {
  const t = tasks.find(t => t.id === id);
  if (t) { t.done = !t.done; save(); render(); }
}

// ─── Edit ──────────────────────────────────────────────────────────────────────
function startEdit(id) {
  const item = document.querySelector(`[data-id="${id}"]`);
  if (!item) return;

  const t      = tasks.find(t => t.id === id);
  const textEl = item.querySelector('.task-text');
  const inp    = document.createElement('input');

  inp.className = 'task-edit-input';
  inp.value     = t.text;
  textEl.replaceWith(inp);
  inp.focus();

  // Swap Edit → Save button
  const editBtn     = item.querySelector('.edit-btn');
  editBtn.textContent = '💾';
  editBtn.className   = 'action-btn save-btn';
  editBtn.onclick     = () => saveEdit(id);

  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter')  saveEdit(id);
    if (e.key === 'Escape') render();
  });
}

function saveEdit(id) {
  const item = document.querySelector(`[data-id="${id}"]`);
  if (!item) return;

  const inp = item.querySelector('.task-edit-input');
  const val = inp ? inp.value.trim() : '';
  if (!val) return;

  const t = tasks.find(t => t.id === id);
  if (t) { t.text = val; save(); render(); }
}

// ─── Delete ────────────────────────────────────────────────────────────────────
function deleteTask(id) {
  const item = document.querySelector(`[data-id="${id}"]`);
  if (item) {
    item.classList.add('removing');
    item.addEventListener('animationend', () => {
      tasks = tasks.filter(t => t.id !== id);
      save();
      render();
    }, { once: true });
  }
}

// ─── Clear Done ────────────────────────────────────────────────────────────────
function clearDone() {
  tasks = tasks.filter(t => !t.done);
  save();
  render();
}

// ─── Render ────────────────────────────────────────────────────────────────────
function render() {
  const list    = document.getElementById('taskList');
  const visible = filteredTasks();

  if (visible.length === 0) {
    const msgs = {
      all:       ['🌟', 'Nothing here yet!',        'Add your first task above'],
      active:    ['🎉', 'All done!',                'Nothing left to do'],
      completed: ['📭', 'No completed tasks',       'Check off some tasks to see them here'],
      high:      ['🔴', 'No high priority tasks',   ''],
      medium:    ['🟠', 'No medium priority tasks', ''],
      low:       ['🟢', 'No low priority tasks',    ''],
    };
    const m = msgs[currentFilter] || msgs.all;
    list.innerHTML = `
      <li class="empty-state">
        <span class="empty-icon">${m[0]}</span>
        <p>${m[1]}</p>
        <span>${m[2]}</span>
      </li>`;
  } else {
    list.innerHTML = '';
    visible.forEach(t => {
      const li = document.createElement('li');
      li.className  = `task-item${t.done ? ' done' : ''} priority-${t.priority || 'none'}`;
      li.dataset.id = t.id;

      const overdue       = !t.done && isOverdue(t.due);
      const badgeClass    = `badge-${t.priority || 'none'}`;
      const priorityLabel = { high: 'High', medium: 'Medium', low: 'Low', none: 'No Priority' }[t.priority || 'none'];

      li.innerHTML = `
        <input type="checkbox" class="task-checkbox" ${t.done ? 'checked' : ''} data-id="${t.id}" aria-label="Mark done" />
        <div class="task-body">
          <span class="task-text">${escHtml(t.text)}</span>
          <div class="task-meta">
            <span class="priority-badge ${badgeClass}">${priorityLabel}</span>
            ${t.due ? `<span class="task-due${overdue ? ' overdue' : ''}">${overdue ? '⚠ ' : '📅 '}${formatDate(t.due)}</span>` : ''}
          </div>
        </div>
        <div class="task-actions">
          <button class="action-btn edit-btn"   data-id="${t.id}" title="Edit">✏️</button>
          <button class="action-btn delete-btn" data-id="${t.id}" title="Delete">🗑️</button>
        </div>`;

      list.appendChild(li);
    });
  }

  updateStats();
}

// ─── Stats ─────────────────────────────────────────────────────────────────────
function updateStats() {
  const total  = tasks.length;
  const done   = tasks.filter(t => t.done).length;
  const active = total - done;
  const pct    = total ? Math.round((done / total) * 100) : 0;

  document.getElementById('totalCount').textContent  = `${total} total`;
  document.getElementById('activeCount').textContent = `${active} active`;
  document.getElementById('doneCount').textContent   = `${done} done`;
  document.getElementById('progressPct').textContent = `${pct}%`;
  document.getElementById('progressFill').style.width = pct + '%';
}

// ─── Event Delegation ──────────────────────────────────────────────────────────
document.getElementById('taskList').addEventListener('click', e => {
  const btn = e.target.closest('[data-id]');
  if (!btn) return;

  const id = btn.dataset.id;

  if (btn.classList.contains('task-checkbox')) {
    toggleDone(id);
    return;
  }
  if (btn.classList.contains('edit-btn') || btn.classList.contains('save-btn')) {
    const item = document.querySelector(`[data-id="${id}"].task-item`);
    if (item && item.querySelector('.task-edit-input')) saveEdit(id);
    else startEdit(id);
    return;
  }
  if (btn.classList.contains('delete-btn')) {
    deleteTask(id);
    return;
  }
});

document.getElementById('addBtn').addEventListener('click', addTask);
document.getElementById('taskInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') addTask();
});
document.getElementById('clearDoneBtn').addEventListener('click', clearDone);

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    render();
  });
});

// ─── Footer Date ───────────────────────────────────────────────────────────────
document.getElementById('footerDate').textContent = new Date().toLocaleDateString('en-US', {
  weekday: 'long',
  month:   'long',
  day:     'numeric',
});

// ─── Init ──────────────────────────────────────────────────────────────────────
load();
render();
