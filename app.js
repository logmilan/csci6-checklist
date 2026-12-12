'use strict';

/* =====================================================================
   Class Checklist
   A local-first checklist for tracking assignments across four classes.
   All data is persisted in the browser's localStorage — no server needed.
   ===================================================================== */

const STORAGE_KEY = 'classChecklist.v1';

const CLASS_COLORS = {
  blue:   { bg: '#E4EEF9', border: '#B9D3EC', accent: '#3E6E9E' },
  pink:   { bg: '#FAE3EC', border: '#EFC2D6', accent: '#A64A72' },
  green:  { bg: '#E1F3E6', border: '#BCE2CB', accent: '#3F7F57' },
  yellow: { bg: '#FBF3D7', border: '#EBDCA6', accent: '#8F7A33' },
  purple: { bg: '#EDE4F7', border: '#D5C4EC', accent: '#6B4E9E' },
  orange: { bg: '#FDEBDD', border: '#F3CBAA', accent: '#B06A33' },
  teal:   { bg: '#DDF2F1', border: '#B2DEDC', accent: '#3B807D' },
  gray:   { bg: '#EFEFF1', border: '#D4D5DA', accent: '#5B5E66' },
};

let state = null;
let expandedClassId = null;   // class shown in focused (+/−) mode
let lastRenderDay = null;
let assignModalClassId = null;
let detailCtx = null;

/* ---------------------------- helpers ---------------------------- */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function pad(n) { return String(n).padStart(2, '0'); }

function dayStr(d) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

function todayStr() { return dayStr(new Date()); }

function parseDay(s) {
  if (!s) return null;
  const parts = String(s).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

/* "Due today", "Due tomorrow", "Due May 12", "Overdue · May 12" */
function formatDue(s) {
  const d = parseDay(s);
  if (!d) return '';
  const t = parseDay(todayStr());
  const diff = Math.round((d - t) / 86400000);
  const opts = { month: 'short', day: 'numeric' };
  if (d.getFullYear() !== t.getFullYear()) opts.year = 'numeric';
  const base = d.toLocaleDateString('en-US', opts);
  if (diff < 0) return 'Overdue · ' + base;
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Due tomorrow';
  return 'Due ' + base;
}

function isOverdue(s) {
  const d = parseDay(s);
  const t = parseDay(todayStr());
  return !!(d && t && d < t);
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function findClass(classId) { return state.classes.find(c => c.id === classId); }

function findAssignment(classId, assignmentId) {
  const c = findClass(classId);
  return c ? c.assignments.find(a => a.id === assignmentId) : null;
}

/* Completed items stay struck-through for the rest of the day they were
   checked off, then disappear from the checklist the next day (they keep
   living in the Completed Assignments list). */
function isActive(a) {
  return !(a.completed && a.completedDate && a.completedDate < todayStr());
}

/* When every checkpoint of an assignment (and there is at least one) is
   done, the assignment itself is checked off automatically. */
function autoComplete(a) {
  const cps = a.checkpoints || [];
  if (cps.length > 0 && cps.every(cp => cp.completed) && !a.completed) {
    a.completed = true;
    a.completedDate = todayStr();
  }
}

/* ---------------------------- state ---------------------------- */

function defaultState() {
  const palette = ['blue', 'pink', 'green', 'yellow'];
  return {
    classes: palette.map((color, i) => ({
      id: 'class-' + i,
      title: '',
      color: color,
      assignments: [],
    })),
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.classes) && parsed.classes.length === 4) {
        parsed.classes.forEach((c, i) => {
          c.id = c.id || 'class-' + i;
          c.title = typeof c.title === 'string' ? c.title : '';
          c.color = CLASS_COLORS[c.color] ? c.color : 'blue';
          c.assignments = Array.isArray(c.assignments) ? c.assignments : [];
          c.assignments.forEach(a => {
            a.id = a.id || uid();
            a.checkpoints = Array.isArray(a.checkpoints) ? a.checkpoints : [];
            a.notes = typeof a.notes === 'string' ? a.notes : '';
            a.checkpoints.forEach(cp => { cp.id = cp.id || uid(); });
          });
        });
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Class Checklist: could not read saved data, starting fresh.', err);
  }
  return defaultState();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Class Checklist: could not save data.', err);
  }
}

/* ---------------------------- progress ---------------------------- */

/* Today's work = every assignment and checkpoint whose due date is today.
   Percent = how many of those boxes are checked. */
function todayStats() {
  const day = todayStr();
  let total = 0;
  let done = 0;
  state.classes.forEach(c => c.assignments.forEach(a => {
    if (a.dueDate === day) { total++; if (a.completed) done++; }
    (a.checkpoints || []).forEach(cp => {
      if (cp.dueDate === day) { total++; if (cp.completed) done++; }
    });
  }));
  return { total, done };
}

function renderProgress() {
  const { total, done } = todayStats();
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  document.getElementById('progressFill').style.width = pct + '%';
  document.getElementById('todayPercent').textContent = pct + '%';
  document.getElementById('todayCaption').textContent =
    total === 0 ? 'Nothing due today — enjoy the quiet.'
    : done === total ? "All of today's work is done! 🎉"
    : done + ' of ' + total + ' item' + (total === 1 ? '' : 's') + ' due today complete';

  const n = state.classes.reduce(
    (sum, c) => sum + c.assignments.filter(a => a.completed).length, 0);
  document.getElementById('completedCount').textContent = n > 0 ? String(n) : '';
}

/* ---------------------------- board ---------------------------- */

function renderBoard() {
  const board = document.getElementById('classBoard');
  board.innerHTML = '';
  const focused = expandedClassId;
  board.classList.toggle('focused', !!focused);
  state.classes.forEach(c => {
    if (focused && c.id !== focused) return; // focused mode: show only that class
    board.appendChild(buildClassBox(c));
  });
}

function buildClassBox(c) {
  const color = CLASS_COLORS[c.color] || CLASS_COLORS.blue;
  const visible = c.assignments.filter(isActive);

  const box = el('section', 'class-box');
  box.style.background = color.bg;
  box.style.borderColor = color.border;
  /* The 2 x 2 grid gives every class box an equal share of the page */

  /* header: editable title + focus (+/−) button */
  const header = el('div', 'class-header');

  const title = el('span', 'class-title', c.title);
  title.contentEditable = 'true';
  title.spellcheck = false;
  title.dataset.placeholder = 'Class title…';
  title.addEventListener('input', () => {
    c.title = title.textContent.trim();
    saveState();
  });
  title.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); title.blur(); }
  });
  title.addEventListener('dblclick', e => e.stopPropagation());

  /* box color picker */
  const colorBtn = el('button', 'color-btn');
  colorBtn.type = 'button';
  colorBtn.title = 'Change box color';
  const colorDot = el('span', 'color-dot');
  colorDot.style.background = color.bg;
  colorDot.style.borderColor = color.border;
  colorBtn.appendChild(colorDot);
  const colorMenu = el('div', 'color-menu');
  Object.keys(CLASS_COLORS).forEach(key => {
    const sw = el('button', 'color-swatch');
    sw.type = 'button';
    sw.title = key;
    sw.style.background = CLASS_COLORS[key].bg;
    sw.style.borderColor = CLASS_COLORS[key].border;
    sw.addEventListener('click', e => {
      e.stopPropagation();
      c.color = key;
      saveState();
      render();
    });
    colorMenu.appendChild(sw);
  });
  colorBtn.addEventListener('click', e => {
    e.stopPropagation();
    const wasOpen = colorMenu.classList.contains('open');
    document.querySelectorAll('.color-menu.open').forEach(m => m.classList.remove('open'));
    if (!wasOpen) colorMenu.classList.add('open');
  });
  colorBtn.appendChild(colorMenu);

  const expandBtn = el('button', 'expand-btn', c.id === expandedClassId ? '−' : '+');
  expandBtn.type = 'button';
  expandBtn.style.color = color.accent;
  expandBtn.style.borderColor = color.border;
  expandBtn.title = c.id === expandedClassId ? 'Back to all classes' : 'Focus on this class';
  expandBtn.addEventListener('click', () => {
    expandedClassId = c.id === expandedClassId ? null : c.id;
    render();
  });

  header.append(title, colorBtn, expandBtn);
  box.appendChild(header);

  /* assignments */
  const list = el('ul', 'assignment-list');
  if (visible.length === 0) list.appendChild(el('li', 'empty-hint', 'No assignments yet'));
  visible.forEach(a => list.appendChild(buildAssignmentItem(c, a)));
  box.appendChild(list);

  /* add button */
  const addBtn = el('button', 'add-assignment-btn', '＋ Add Assignment');
  addBtn.type = 'button';
  addBtn.style.color = color.accent;
  addBtn.addEventListener('click', () => openAssignModal(c.id));
  box.appendChild(addBtn);

  return box;
}

function buildAssignmentItem(c, a) {
  const li = el('li', 'assignment');
  li.title = 'Double-click to open details · Checking all checkpoints completes the assignment';
  if (a.completed) li.classList.add('done');

  const row = el('div', 'assignment-main');

  const check = el('input', 'assign-check');
  check.type = 'checkbox';
  check.checked = !!a.completed;
  check.addEventListener('change', () => {
    a.completed = check.checked;
    a.completedDate = check.checked ? todayStr() : null;
    saveState();
    render();
  });

  const title = el('span', 'assignment-title', a.title);

  const due = el('span', 'assignment-due', a.dueDate ? formatDue(a.dueDate) : 'No due date');
  if (a.dueDate && isOverdue(a.dueDate) && !a.completed) due.classList.add('overdue');

  const del = el('button', 'assign-delete', '×');
  del.type = 'button';
  del.title = 'Delete assignment';
  del.addEventListener('click', e => {
    e.stopPropagation();
    if (confirm('Delete "' + a.title + '"?')) {
      c.assignments = c.assignments.filter(x => x.id !== a.id);
      saveState();
      render();
    }
  });

  row.append(check, title, due, del);
  li.appendChild(row);

  li.addEventListener('dblclick', e => {
    if (e.target.closest('input, button')) return;
    openDetailModal(c.id, a.id);
  });

  /* checkpoints as sub-bullets */
  const cps = a.checkpoints || [];
  if (cps.length > 0) {
    const ul = el('ul', 'checkpoints');
    cps.forEach(cp => {
      const cli = el('li', 'checkpoint');
      if (cp.completed) cli.classList.add('done');

      const ccb = el('input', 'cp-check');
      ccb.type = 'checkbox';
      ccb.checked = !!cp.completed;
      ccb.addEventListener('change', () => {
        cp.completed = ccb.checked;
        autoComplete(a); // all checkpoints done → assignment auto-completes
        saveState();
        render();
      });

      const clabel = el('span', 'checkpoint-label', cp.label);
      const cdue = el('span', 'checkpoint-due', cp.dueDate ? formatDue(cp.dueDate) : '');
      if (cp.dueDate && isOverdue(cp.dueDate) && !cp.completed) cdue.classList.add('overdue');

      cli.append(ccb, clabel, cdue);
      ul.appendChild(cli);
    });
    li.appendChild(ul);
  }

  return li;
}

function render() {
  lastRenderDay = todayStr();
  renderProgress();
  renderBoard();
}

/* ---------------------------- modals ---------------------------- */

const overlays = {
  assign: document.getElementById('assignModal'),
  detail: document.getElementById('detailModal'),
  completed: document.getElementById('completedModal'),
};

function openOverlay(key) { overlays[key].hidden = false; }
function closeOverlay(key) { overlays[key].hidden = true; }

Object.entries(overlays).forEach(([key, ov]) => {
  ov.addEventListener('click', e => { if (e.target === ov) closeOverlay(key); });
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') Object.keys(overlays).forEach(closeOverlay);
});

/* ---- add-assignment modal ---- */

function openAssignModal(classId) {
  assignModalClassId = classId;
  const c = findClass(classId);
  document.getElementById('assignModalTitle').textContent =
    c.title ? 'Add Assignment — ' + c.title : 'Add Assignment';
  const titleInput = document.getElementById('assignTitle');
  titleInput.value = '';
  document.getElementById('assignDue').value = todayStr();
  const rows = document.getElementById('assignCheckpointRows');
  rows.innerHTML = '';
  addCheckpointRow(rows, null, false);
  openOverlay('assign');
  setTimeout(() => titleInput.focus(), 60);
}

/* One checkpoint row: [optional checkbox] label input · date input · × */
function addCheckpointRow(container, data, withCheck) {
  const row = el('div', 'checkpoint-row');
  if (withCheck) {
    const cb = el('input', 'cp-check');
    cb.type = 'checkbox';
    cb.checked = !!(data && data.completed);
    cb.title = 'Checkpoint done';
    row.appendChild(cb);
  }
  const label = el('input', 'cp-label');
  label.type = 'text';
  label.placeholder = 'Checkpoint (e.g. First draft)';
  if (data) label.value = data.label || '';
  const date = el('input', 'cp-date');
  date.type = 'date';
  if (data) date.value = data.dueDate || '';
  const rm = el('button', 'cp-remove', '×');
  rm.type = 'button';
  rm.title = 'Remove checkpoint';
  rm.addEventListener('click', () => row.remove());
  row.append(label, date, rm);
  container.appendChild(row);
}

function collectCheckpointRows(container) {
  const result = [];
  container.querySelectorAll('.checkpoint-row').forEach(row => {
    const label = row.querySelector('.cp-label').value.trim();
    if (!label) return;
    const cb = row.querySelector('.cp-check');
    result.push({
      id: uid(),
      label: label,
      dueDate: row.querySelector('.cp-date').value || '',
      completed: cb ? cb.checked : false,
    });
  });
  return result;
}

function saveAssign() {
  const c = findClass(assignModalClassId);
  if (!c) return;
  const title = document.getElementById('assignTitle').value.trim();
  if (!title) { alert('Please enter a title for the assignment.'); return; }
  c.assignments.push({
    id: uid(),
    title: title,
    dueDate: document.getElementById('assignDue').value || '',
    notes: '',
    completed: false,
    completedDate: null,
    checkpoints: collectCheckpointRows(document.getElementById('assignCheckpointRows')),
  });
  saveState();
  closeOverlay('assign');
  render();
}

/* ---- detail modal (opened by double-clicking an assignment) ---- */

function openDetailModal(classId, assignmentId) {
  const c = findClass(classId);
  const a = c ? c.assignments.find(x => x.id === assignmentId) : null;
  if (!c || !a) return;
  detailCtx = { classId, assignmentId };
  document.getElementById('detailClass').textContent =
    (c.title || 'Untitled class') + ' · ' + (a.dueDate ? formatDue(a.dueDate) : 'No due date');
  document.getElementById('detailTitle').value = a.title;
  document.getElementById('detailDue').value = a.dueDate || '';
  document.getElementById('detailNotes').value = a.notes || '';
  const rows = document.getElementById('detailCheckpointRows');
  rows.innerHTML = '';
  (a.checkpoints || []).forEach(cp => addCheckpointRow(rows, cp, true));
  openOverlay('detail');
}

function saveDetail() {
  if (!detailCtx) return;
  const a = findAssignment(detailCtx.classId, detailCtx.assignmentId);
  if (!a) return;
  const title = document.getElementById('detailTitle').value.trim();
  if (!title) { alert('The assignment needs a title.'); return; }
  a.title = title;
  a.dueDate = document.getElementById('detailDue').value || '';
  a.notes = document.getElementById('detailNotes').value;
  a.checkpoints = collectCheckpointRows(document.getElementById('detailCheckpointRows'));
  autoComplete(a);
  saveState();
  closeOverlay('detail');
  render();
}

function deleteDetail() {
  if (!detailCtx) return;
  const a = findAssignment(detailCtx.classId, detailCtx.assignmentId);
  if (!a) return;
  if (!confirm('Delete "' + a.title + '" permanently?')) return;
  const c = findClass(detailCtx.classId);
  c.assignments = c.assignments.filter(x => x.id !== a.id);
  saveState();
  closeOverlay('detail');
  render();
}

/* ---- completed assignments modal ---- */

function openCompletedModal() {
  const list = document.getElementById('completedList');
  list.innerHTML = '';

  const items = [];
  state.classes.forEach(c => c.assignments.forEach(a => {
    if (a.completed) items.push({ c, a });
  }));
  items.sort((x, y) =>
    String(y.a.completedDate || '').localeCompare(String(x.a.completedDate || '')));

  if (items.length === 0) {
    list.appendChild(el('p', 'empty-hint',
      'Nothing completed yet. Check off an assignment and it will show up here.'));
  }

  items.forEach(({ c, a }) => {
    const color = CLASS_COLORS[c.color] || CLASS_COLORS.blue;
    const entry = el('div', 'completed-entry');

    const line1 = el('div', 'completed-line1');
    const dot = el('span', 'class-dot');
    dot.style.background = color.accent;
    line1.append(
      dot,
      el('span', 'completed-class', c.title || 'Untitled class'),
      el('span', 'completed-title', a.title),
    );
    entry.appendChild(line1);

    const completedOn = a.completedDate
      ? parseDay(a.completedDate).toLocaleDateString('en-US',
          { month: 'short', day: 'numeric', year: 'numeric' })
      : 'today';
    entry.appendChild(el('div', 'completed-line2',
      (a.dueDate ? formatDue(a.dueDate) : 'No due date') + ' · Completed ' + completedOn));

    if (a.notes && a.notes.trim()) entry.appendChild(el('p', 'completed-notes', a.notes.trim()));

    const rm = el('button', 'completed-remove', 'Remove from list');
    rm.type = 'button';
    rm.addEventListener('click', () => {
      c.assignments = c.assignments.filter(x => x.id !== a.id);
      saveState();
      openCompletedModal(); // refresh the list in place
      render();
    });
    entry.appendChild(rm);

    list.appendChild(entry);
  });

  openOverlay('completed');
}

/* ---------------------------- init ---------------------------- */

function wireEvents() {
  document.getElementById('assignSave').addEventListener('click', saveAssign);
  document.getElementById('assignCancel').addEventListener('click', () => closeOverlay('assign'));
  document.getElementById('addCheckpointRowBtn').addEventListener('click', () =>
    addCheckpointRow(document.getElementById('assignCheckpointRows'), null, false));
  document.getElementById('assignTitle').addEventListener('keydown', e => {
    if (e.key === 'Enter') saveAssign();
  });

  document.getElementById('detailSave').addEventListener('click', saveDetail);
  document.getElementById('detailCancel').addEventListener('click', () => closeOverlay('detail'));
  document.getElementById('detailDelete').addEventListener('click', deleteDetail);
  document.getElementById('detailAddCheckpointBtn').addEventListener('click', () =>
    addCheckpointRow(document.getElementById('detailCheckpointRows'), null, true));

  document.getElementById('completedBtn').addEventListener('click', openCompletedModal);
  document.getElementById('completedClose').addEventListener('click', () => closeOverlay('completed'));

  // close any open color menus when clicking elsewhere
  document.addEventListener('click', () => {
    document.querySelectorAll('.color-menu.open').forEach(m => m.classList.remove('open'));
  });
}

function init() {
  state = loadState();
  saveState(); // normalize + persist
  wireEvents();
  render();

  // If the tab stays open past midnight, roll the day over automatically:
  // struck-through items disappear and "Today's Work" recalculates.
  setInterval(() => {
    if (todayStr() !== lastRenderDay) render();
  }, 30000);
}

init();
