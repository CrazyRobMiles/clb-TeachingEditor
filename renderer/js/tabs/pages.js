let _exerciseId      = null;
let _exerciseDirPath = '';
let _markDirty       = null;
let _pages           = [];   // [{ filename, content, dirty }]
let _selectedIdx     = -1;
let _cm              = null;
let _loading         = false;

// ── Load ──────────────────────────────────────────────────────────────────────

export async function loadPagesTab(id, meta, markDirty) {
  _exerciseId      = id;
  _markDirty       = markDirty;
  _exerciseDirPath = await window.api.getExerciseDir(id);
  _selectedIdx     = -1;
  _cm              = null;

  const pageNames = meta.pages?.length ? meta.pages : ['description_p1.md'];
  _pages = await Promise.all(pageNames.map(async filename => ({
    filename,
    content: await window.api.readFile(id, filename) ?? `# ${filename}\n\n`,
    dirty: false,
  })));

  renderPagesTab();
  if (_pages.length > 0) selectPage(0);

  window.addEventListener('tab-pages-shown', () => { if (_cm) _cm.refresh(); });
}

// ── Save ──────────────────────────────────────────────────────────────────────

export async function savePages(id) {
  if (_cm && _selectedIdx >= 0) _pages[_selectedIdx].content = _cm.getValue();
  for (const page of _pages) {
    if (page.dirty) {
      await window.api.writeFile(id, page.filename, page.content);
      page.dirty = false;
    }
  }
  return _pages.map(p => p.filename);
}

export function getPagesArray() {
  return _pages.map(p => p.filename);
}

// ── Render ────────────────────────────────────────────────────────────────────

function renderPagesTab() {
  const panel = document.getElementById('tab-pages');
  panel.innerHTML = `
    <div class="pages-list-col">
      <div class="pages-list-header">
        Pages
        <button id="pg-add" class="btn-sm btn-ghost" style="font-size:0.6rem; padding:0.15rem 0.45rem">+ Add</button>
      </div>
      <div class="pages-list-items" id="pg-list"></div>
    </div>
    <div class="editor-col">
      <div id="pg-cm-host" class="cm-host"></div>
    </div>
    <div class="preview-col">
      <div id="pg-preview" class="md-preview"></div>
    </div>
  `;

  rebuildPageList();
  initCM();
  document.getElementById('pg-add').addEventListener('click', addPage);
}

function rebuildPageList() {
  const list = document.getElementById('pg-list');
  if (!list) return;
  list.innerHTML = '';
  _pages.forEach((page, idx) => {
    const el = document.createElement('div');
    el.className = `page-item${idx === _selectedIdx ? ' active' : ''}`;
    el.dataset.idx = idx;
    el.innerHTML = `
      <span class="page-name" title="${esc(page.filename)}">${esc(page.filename)}</span>
      <span class="page-btns">
        <button class="page-btn" data-action="up"  title="Move up">↑</button>
        <button class="page-btn" data-action="down" title="Move down">↓</button>
        <button class="page-btn del" data-action="del" title="Delete">×</button>
      </span>
    `;
    el.addEventListener('click', e => {
      if (!e.target.closest('.page-btn')) selectPage(idx);
    });
    el.querySelectorAll('.page-btn').forEach(btn => {
      btn.addEventListener('click', e => { e.stopPropagation(); handlePageAction(idx, btn.dataset.action); });
    });
    list.appendChild(el);
  });
}

// ── CodeMirror ────────────────────────────────────────────────────────────────

function initCM() {
  const host = document.getElementById('pg-cm-host');
  if (!host) return;
  _cm = CodeMirror(host, {
    value:        '',
    mode:         'markdown',
    theme:        'material-darker',
    lineNumbers:  true,
    lineWrapping: true,
    indentUnit:   2,
    tabSize:      2,
  });
  _cm.on('change', () => {
    if (_loading || _selectedIdx < 0) return;
    _pages[_selectedIdx].dirty = true;
    _markDirty('pages');
    updatePreview();
  });
}

// ── Page selection ────────────────────────────────────────────────────────────

function selectPage(idx) {
  if (_cm && _selectedIdx >= 0 && _selectedIdx < _pages.length) {
    _pages[_selectedIdx].content = _cm.getValue();
  }
  _selectedIdx = idx;
  if (_cm && idx >= 0 && idx < _pages.length) {
    _loading = true;
    _cm.setValue(_pages[idx].content ?? '');
    _cm.clearHistory();
    _loading = false;
    _cm.refresh();
    updatePreview();
  }
  rebuildPageList();
}

// ── Preview ───────────────────────────────────────────────────────────────────

function updatePreview() {
  const preview = document.getElementById('pg-preview');
  if (!preview || !_cm) return;

  let html;
  try { html = marked.parse(_cm.getValue()); }
  catch { html = `<pre>${esc(_cm.getValue())}</pre>`; }

  const baseUrl = 'file:///' + _exerciseDirPath.replace(/\\/g, '/');
  html = html.replace(
    /(<img[^>]+src=["'])(?!https?:\/\/|file:\/\/\/|data:)([^"']+)(["'])/g,
    (_, pre, src, post) => `${pre}${baseUrl}/${src}${post}`
  );

  preview.innerHTML = html;
}

// ── Page actions ──────────────────────────────────────────────────────────────

function handlePageAction(idx, action) {
  if (action === 'up' && idx > 0) {
    [_pages[idx - 1], _pages[idx]] = [_pages[idx], _pages[idx - 1]];
    _selectedIdx = idx - 1;
    _markDirty('pages');
    rebuildPageList();
  } else if (action === 'down' && idx < _pages.length - 1) {
    [_pages[idx], _pages[idx + 1]] = [_pages[idx + 1], _pages[idx]];
    _selectedIdx = idx + 1;
    _markDirty('pages');
    rebuildPageList();
  } else if (action === 'del') {
    if (_pages.length === 1) { alert('An exercise must have at least one page.'); return; }
    if (!confirm(`Delete page "${_pages[idx].filename}"?`)) return;
    _pages.splice(idx, 1);
    _selectedIdx = Math.min(_selectedIdx, _pages.length - 1);
    _markDirty('pages');
    rebuildPageList();
    if (_pages.length > 0) selectPage(_selectedIdx);
  }
}

function addPage() {
  const existing = new Set(_pages.map(p => p.filename));
  let n = _pages.length + 1;
  while (existing.has(`description_p${n}.md`)) n++;
  const filename = `description_p${n}.md`;
  _pages.push({ filename, content: `# Page ${n}\n\n`, dirty: true });
  _markDirty('pages');
  rebuildPageList();
  selectPage(_pages.length - 1);
}

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
