import { loadMetadataTab, getMetadataForSave } from './tabs/metadata.js';
import { loadPagesTab,   savePages, getPagesArray } from './tabs/pages.js';
import { loadCodeTab,    saveCode }                  from './tabs/code.js';
import { loadTutorTab,   saveTutor }                 from './tabs/tutor.js';
import { loadImagesTab }                             from './tabs/images.js';

let _onDirtyChange = null;
let _dirty         = false;
const dirtyTabs    = new Set();

// ── Init ──────────────────────────────────────────────────────────────────────

export function initEditor(onDirtyChange) {
  _onDirtyChange = onDirtyChange;
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
}

// ── Show exercise ─────────────────────────────────────────────────────────────

export async function showExercise(id, meta, indexDesc) {
  clearDirty();

  document.getElementById('empty-state').classList.add('hidden');
  document.getElementById('exercise-editor').classList.remove('hidden');

  loadMetadataTab(meta, indexDesc, markDirty);
  await loadPagesTab(id, meta, markDirty);
  await loadCodeTab(id, meta, markDirty);
  await loadTutorTab(id, meta, markDirty);
  await loadImagesTab(id);

  switchTab('metadata');
}

// ── Save all ──────────────────────────────────────────────────────────────────

export async function saveAll(labPath) {
  const { exerciseMeta, indexDesc } = getMetadataForSave();

  exerciseMeta.pages = getPagesArray();
  await window.api.writeExercise(labPath, exerciseMeta);

  await savePages(labPath);
  await saveCode(labPath);
  await saveTutor(labPath);

  await window.api.updateLabEntry(labPath, {
    title: exerciseMeta.title,
    desc:  indexDesc,
  });

  clearDirty();
  return { exerciseMeta };
}

export function getDirty() { return _dirty; }

// ── Dirty tracking ────────────────────────────────────────────────────────────

function markDirty(tab) {
  dirtyTabs.add(tab);
  _dirty = true;
  _onDirtyChange(true);
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('dirty', dirtyTabs.has(btn.dataset.tab));
  });
}

function clearDirty() {
  dirtyTabs.clear();
  _dirty = false;
  _onDirtyChange(false);
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('dirty'));
}

// ── Tab switching ─────────────────────────────────────────────────────────────

function switchTab(name) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === name);
  });
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.toggle('hidden', panel.id !== `tab-${name}`);
  });
  if (name === 'pages') window.dispatchEvent(new Event('tab-pages-shown'));
  if (name === 'code')  window.dispatchEvent(new Event('tab-code-shown'));
  if (name === 'tutor') window.dispatchEvent(new Event('tab-tutor-shown'));
}
