import { initSidebar, refreshSidebar, setActiveLab, updateLabTitle } from './sidebar.js';
import { initEditor, showExercise, saveAll, getDirty } from './editor.js';
import { showNewLabDialog, showNewChapterDialog } from './dialogs.js';

export const state = { books: null, currentPath: null };

// ── Toast ─────────────────────────────────────────────────────────────────────

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 200);
  }, 2500);
}

// ── Lab selection ─────────────────────────────────────────────────────────────

export async function onSelectExercise(labPath) {
  if (getDirty()) {
    const save = confirm('You have unsaved changes. Save before switching?');
    if (save) {
      try { await doSave(); } catch { return; }
    }
  }
  state.currentPath = labPath;
  setActiveLab(labPath);
  updateNavButtons();
  try {
    const meta = await window.api.readExercise(labPath);
    const desc = findLabDesc(state.books, labPath);
    await showExercise(labPath, meta, desc);
  } catch (e) {
    showToast('Failed to load exercise: ' + e.message, 'error');
    console.error(e);
  }
}

function findLabDesc(books, labPath) {
  const parts = labPath.split('/');
  if (parts.length === 3) {
    const [bookId, chapterId, labId] = parts;
    const book = books?.find(b => b.id === bookId);
    const ch   = book?.chapters.find(c => c.id === chapterId);
    return ch?.labs?.find(l => l.id === labId)?.desc ?? '';
  }
  if (parts.length === 2) {
    const [bookId, chapterId] = parts;
    const book = books?.find(b => b.id === bookId);
    return book?.chapters.find(c => c.id === chapterId)?.desc ?? '';
  }
  return '';
}

// ── Save ──────────────────────────────────────────────────────────────────────

async function doSave() {
  if (!state.currentPath) return;
  try {
    const { exerciseMeta } = await saveAll(state.currentPath);
    state.books = await window.api.readBooks();
    updateLabTitle(state.currentPath, exerciseMeta.title);
    setActiveLab(state.currentPath);
    showToast('Saved', 'success');
  } catch (e) {
    showToast('Save failed: ' + e.message, 'error');
    console.error(e);
    throw e;
  }
}

// ── New exercise callback ─────────────────────────────────────────────────────

export async function onNewExercise(labPath) {
  state.books = await window.api.readBooks();
  refreshSidebar(state.books, onSelectExercise, onDeleteExercise);
  await onSelectExercise(labPath);
}

async function onDeleteExercise(labPath) {
  try {
    await window.api.deleteExercise(labPath);
    state.books = await window.api.readBooks();
    refreshSidebar(state.books, onSelectExercise, onDeleteExercise);
    if (state.currentPath === labPath || state.currentPath?.startsWith(labPath + '/')) {
      state.currentPath = null;
      document.getElementById('exercise-editor').classList.add('hidden');
      document.getElementById('empty-state').classList.remove('hidden');
    }
    showToast('Deleted', 'success');
  } catch (e) {
    showToast('Delete failed: ' + e.message, 'error');
    console.error(e);
  }
}

// ── Flat lab list for prev/next navigation ────────────────────────────────────

function flatLabList() {
  const list = [];
  for (const book of state.books ?? []) {
    for (const chapter of book.chapters) {
      if (chapter.labs) {
        for (const lab of chapter.labs) list.push(lab.path);
      } else {
        list.push(chapter.path);
      }
    }
  }
  return list;
}

function updateNavButtons() {
  const list = flatLabList();
  const idx  = list.indexOf(state.currentPath);
  document.getElementById('btn-prev').disabled = idx <= 0;
  document.getElementById('btn-next').disabled = idx < 0 || idx >= list.length - 1;
}

// ── Dirty change handler ──────────────────────────────────────────────────────

function onDirtyChange(isDirty) {
  const btn = document.getElementById('btn-save');
  btn.disabled = !isDirty;
  btn.textContent = isDirty ? '● Save' : 'Save';
}

// ── Settings ──────────────────────────────────────────────────────────────────

async function handleSettingsClick() {
  const newDir = await window.api.changeExercisesDir();
  if (!newDir) return;
  showToast('Books folder updated — reloading…', 'info');
  setTimeout(() => location.reload(), 1200);
}

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
  document.getElementById('btn-settings').addEventListener('click', handleSettingsClick);

  state.books = await window.api.readBooks();
  initSidebar(state.books, onSelectExercise, onDeleteExercise);
  initEditor(onDirtyChange);

  document.getElementById('btn-new-lab').addEventListener('click',
    () => showNewLabDialog(state, onNewExercise));
  document.getElementById('btn-new-chapter').addEventListener('click',
    () => showNewChapterDialog(state, onNewExercise));
  document.getElementById('btn-save').addEventListener('click', doSave);

  document.getElementById('btn-prev').addEventListener('click', () => {
    const list = flatLabList();
    const idx  = list.indexOf(state.currentPath);
    if (idx > 0) onSelectExercise(list[idx - 1]);
  });
  document.getElementById('btn-next').addEventListener('click', () => {
    const list = flatLabList();
    const idx  = list.indexOf(state.currentPath);
    if (idx >= 0 && idx < list.length - 1) onSelectExercise(list[idx + 1]);
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      doSave();
    }
  });
}

init().catch(e => {
  console.error('Init failed:', e);
  document.getElementById('empty-state').innerHTML =
    `<div class="text-red-400 text-center p-8">
      <p class="text-lg font-semibold mb-2">Failed to load books</p>
      <p class="text-sm font-mono">${e.message}</p>
      <p class="text-xs text-gray-500 mt-3">Check that your books folder is set correctly (⚙ button).</p>
    </div>`;
});
