let _exerciseId = null;
let _markDirty  = null;
let _mode       = null;   // 'json' | 'py' | 'none'
let _tutorData  = null;
let _cm         = null;

const ARRAY_FIELDS = ['hints', 'off_limits', 'success_indicators', 'observation_checklist'];
const FIELD_LABELS = {
  hints:                 'Hints',
  off_limits:            'Off Limits',
  success_indicators:    'Success Indicators',
  observation_checklist: 'Observation Checklist',
};

// ── Load ──────────────────────────────────────────────────────────────────────

export async function loadTutorTab(id, meta, markDirty) {
  _exerciseId = id;
  _markDirty  = markDirty;
  _mode       = 'none';
  _tutorData  = null;
  _cm         = null;

  const tutorJson = await window.api.readFile(id, 'tutor.json');
  const tutorPy   = await window.api.readFile(id, 'tutor.py');

  if (tutorJson !== null) {
    try { _tutorData = JSON.parse(tutorJson.replace(/^﻿/, '')); _mode = 'json'; } catch { _mode = 'none'; }
  } else if (tutorPy !== null) {
    _mode = 'py';
  }

  renderTutorTab(tutorPy ? tutorPy.replace(/^﻿/, '') : null);
}

// ── Save ──────────────────────────────────────────────────────────────────────

export async function saveTutor(id) {
  if (_mode === 'json') {
    await window.api.writeFile(id, 'tutor.json', JSON.stringify(collectTutorData(), null, 2) + '\n');
  } else if (_mode === 'py' && _cm) {
    await window.api.writeFile(id, 'tutor.py', _cm.getValue());
  }
}

// ── Render ────────────────────────────────────────────────────────────────────

function renderTutorTab(tutorPyContent) {
  const panel = document.getElementById('tab-tutor');

  if (_mode === 'none') {
    panel.innerHTML = `
      <div class="max-w-xl">
        <p class="text-gray-400 text-sm mb-4">No tutor configuration for this exercise.</p>
        <div class="flex gap-3">
          <button id="tutor-create-json" class="btn-sm btn-primary">Create tutor.json</button>
          <button id="tutor-create-py"   class="btn-sm btn-ghost">Create tutor.py</button>
        </div>
      </div>
    `;
    panel.querySelector('#tutor-create-json').addEventListener('click', () => {
      _tutorData = { tutor_brief: '', objective: '', hints: [], off_limits: [], success_indicators: [], observation_checklist: [] };
      _mode = 'json';
      renderTutorTab(null);
      _markDirty('tutor');
    });
    panel.querySelector('#tutor-create-py').addEventListener('click', () => {
      _mode = 'py';
      renderTutorTab('# Tutor context\n');
      _markDirty('tutor');
    });
    return;
  }

  if (_mode === 'json') { renderJsonForm(panel); return; }
  if (_mode === 'py')   { renderPyEditor(panel, tutorPyContent ?? ''); }
}

// ── JSON form ─────────────────────────────────────────────────────────────────

function renderJsonForm(panel) {
  const d = _tutorData ?? {};
  panel.innerHTML = `
    <div class="max-w-2xl space-y-5">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-semibold text-gray-300">tutor.json</h3>
        <button id="tutor-delete" class="btn-sm btn-danger">Delete tutor.json</button>
      </div>
      <div>
        <label class="form-label">Tutor Brief</label>
        <textarea id="tutor-brief" class="form-textarea" rows="3">${esc(d.tutor_brief || '')}</textarea>
      </div>
      <div>
        <label class="form-label">Objective</label>
        <textarea id="tutor-objective" class="form-textarea" rows="2">${esc(d.objective || '')}</textarea>
      </div>
      ${ARRAY_FIELDS.map(field => `
        <div>
          <div class="flex items-center justify-between mb-2">
            <label class="form-label mb-0">${FIELD_LABELS[field]}</label>
            <button class="btn-sm btn-ghost arr-add" data-field="${field}" style="font-size:0.63rem; padding:0.15rem 0.45rem">+ Add</button>
          </div>
          <div id="arr-${field}" class="space-y-1">
            ${(d[field] || []).map(item => arrayItemHtml(field, item)).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  panel.querySelectorAll('input, textarea').forEach(el => {
    el.addEventListener('input', () => _markDirty('tutor'));
  });
  panel.querySelectorAll('.arr-add').forEach(btn => {
    btn.addEventListener('click', () => {
      const field = btn.dataset.field;
      document.getElementById(`arr-${field}`)
        .insertAdjacentHTML('beforeend', arrayItemHtml(field, ''));
      bindArrayItem(document.querySelector(`#arr-${field} .tutor-array-item:last-child`));
      _markDirty('tutor');
    });
  });
  panel.querySelectorAll('.tutor-array-item').forEach(bindArrayItem);
  panel.querySelector('#tutor-delete')?.addEventListener('click', async () => {
    if (!confirm('Delete tutor.json?')) return;
    await window.api.deleteFile(_exerciseId, 'tutor.json');
    _mode = 'none'; _tutorData = null;
    renderTutorTab(null);
  });
}

function arrayItemHtml(field, value) {
  return `
    <div class="tutor-array-item">
      <textarea class="form-textarea arr-item-text" data-field="${field}" rows="2">${esc(value)}</textarea>
      <button class="btn-sm btn-danger arr-del" title="Remove" style="margin-top:2px">×</button>
    </div>
  `;
}

function bindArrayItem(item) {
  item.querySelector('textarea')?.addEventListener('input', () => _markDirty('tutor'));
  item.querySelector('.arr-del')?.addEventListener('click', () => { item.remove(); _markDirty('tutor'); });
}

// ── Python editor ─────────────────────────────────────────────────────────────

function renderPyEditor(panel, content) {
  panel.innerHTML = `
    <div class="flex items-center justify-between mb-3 shrink-0">
      <h3 class="text-sm font-semibold text-gray-300">tutor.py</h3>
      <button id="tutor-delete-py" class="btn-sm btn-danger">Delete tutor.py</button>
    </div>
    <div id="tutor-py-host" class="cm-host" style="flex:1"></div>
  `;
  panel.style.display = 'flex';
  panel.style.flexDirection = 'column';

  const host = document.getElementById('tutor-py-host');
  _cm = CodeMirror(host, {
    value: content, mode: 'python', theme: 'material-darker',
    lineNumbers: true, lineWrapping: true, indentUnit: 4, tabSize: 4,
  });
  _cm.on('change', () => _markDirty('tutor'));

  panel.querySelector('#tutor-delete-py')?.addEventListener('click', async () => {
    if (!confirm('Delete tutor.py?')) return;
    await window.api.deleteFile(_exerciseId, 'tutor.py');
    _mode = 'none'; _cm = null;
    panel.style.display = '';
    renderTutorTab(null);
  });
}

// ── Collect JSON form data ────────────────────────────────────────────────────

function collectTutorData() {
  const data = {
    tutor_brief:  document.getElementById('tutor-brief')?.value.trim()     ?? '',
    objective:    document.getElementById('tutor-objective')?.value.trim() ?? '',
  };
  for (const field of ARRAY_FIELDS) {
    data[field] = [...document.querySelectorAll(`#arr-${field} .arr-item-text`)]
      .map(el => el.value.trim()).filter(Boolean);
  }
  return data;
}

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

window.addEventListener('tab-tutor-shown', () => { if (_cm) _cm.refresh(); });
