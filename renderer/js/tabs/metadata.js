let _meta      = null;
let _indexDesc = '';
let _markDirty = null;

// ── Load ──────────────────────────────────────────────────────────────────────

export function loadMetadataTab(meta, indexDesc, markDirty) {
  _meta       = structuredClone(meta);
  _indexDesc  = indexDesc ?? '';
  _markDirty  = markDirty;

  const panel = document.getElementById('tab-metadata');
  panel.innerHTML = buildForm();
  bindEvents(panel);
}

// ── Get data for save ─────────────────────────────────────────────────────────

export function getMetadataForSave() {
  if (!_meta) return { exerciseMeta: {}, indexDesc: '' };
  return {
    exerciseMeta: collectMeta(),
    indexDesc:    document.getElementById('meta-desc')?.value.trim() ?? _indexDesc,
  };
}

// ── Build form HTML ───────────────────────────────────────────────────────────

function buildForm() {
  const m = _meta;
  return `
    <div class="max-w-2xl space-y-5">

      <div class="grid grid-cols-2 gap-4">
        <div class="col-span-2">
          <label class="form-label">Title</label>
          <input id="meta-title" class="form-input" type="text" value="${esc(m.title || '')}">
        </div>
        <div class="col-span-2">
          <label class="form-label">Index Description <span class="normal-case font-normal text-gray-500 text-xs">(shown in exercise list)</span></label>
          <textarea id="meta-desc" class="form-textarea" rows="2">${esc(_indexDesc)}</textarea>
        </div>
        <div>
          <label class="form-label">Concept</label>
          <input id="meta-concept" class="form-input" type="text" value="${esc(m.concept || '')}">
        </div>
        <div>
          <label class="form-label">Phase</label>
          <input id="meta-phase" class="form-input" type="number" min="0" value="${m.phase ?? ''}">
        </div>
        <div class="col-span-2">
          <label class="form-label">Circuit Description</label>
          <textarea id="meta-circuit" class="form-textarea" rows="2">${esc(m.circuit_description || '')}</textarea>
        </div>
      </div>

      <div>
        <label class="form-label">Hardware</label>
        <div id="hw-tags" class="flex flex-wrap gap-1.5 mb-2 min-h-[1.5rem]">
          ${(m.hardware || []).map(h => hwTagHtml(h)).join('')}
        </div>
        <div class="flex gap-2">
          <input id="hw-input" class="form-input" type="text" placeholder="Add hardware tag…" style="max-width:240px">
          <button id="hw-add" class="btn-sm btn-ghost">Add</button>
        </div>
      </div>

      <div>
        <div class="flex items-center justify-between mb-2">
          <label class="form-label mb-0">Edit Files</label>
          <button id="ef-add" class="btn-sm btn-ghost" style="font-size:0.65rem">+ Add Row</button>
        </div>
        <table class="ef-table mb-1">
          <thead><tr><th>Label</th><th>Source File</th><th>Device Path</th><th></th></tr></thead>
          <tbody id="ef-body">
            ${(m.edit_files || []).map(f => efRowHtml(f)).join('')}
          </tbody>
        </table>
      </div>

      ${m.default_settings !== undefined ? `
      <div>
        <label class="form-label">Default Settings (JSON)</label>
        <textarea id="meta-default-settings" class="form-textarea text-xs" rows="10"
          style="font-family:ui-monospace,'Cascadia Code',monospace"
        >${esc(JSON.stringify(m.default_settings, null, 2))}</textarea>
      </div>` : ''}

      <div class="pt-2 border-t border-gray-700">
        <p class="text-xs text-gray-500">Exercise ID: <code class="text-gray-400">${esc(m.id || '')}</code></p>
      </div>

    </div>
  `;
}

function hwTagHtml(tag) {
  return `<span class="hw-tag">${esc(tag)}<button class="hw-tag-remove" data-tag="${esc(tag)}" title="Remove">×</button></span>`;
}

function efRowHtml(f) {
  return `<tr>
    <td><input class="ef-input" data-col="label"       value="${esc(f.label || '')}"></td>
    <td><input class="ef-input" data-col="source"      value="${esc(f.source || '')}"></td>
    <td><input class="ef-input" data-col="device_path" value="${esc(f.device_path || '')}"></td>
    <td><button class="btn-sm btn-danger ef-del" style="padding:0.15rem 0.4rem; font-size:0.65rem">×</button></td>
  </tr>`;
}

// ── Event binding ─────────────────────────────────────────────────────────────

function bindEvents(panel) {
  panel.querySelectorAll('input, textarea, select').forEach(el => {
    el.addEventListener('input',  () => _markDirty('metadata'));
    el.addEventListener('change', () => _markDirty('metadata'));
  });

  // Hardware tags: remove via event delegation
  panel.querySelector('#hw-tags')?.addEventListener('click', e => {
    if (e.target.classList.contains('hw-tag-remove')) {
      e.target.closest('.hw-tag').remove();
      _markDirty('metadata');
    }
  });

  // Hardware tags: add
  const hwInput  = panel.querySelector('#hw-input');
  const addHwTag = () => {
    const val = hwInput.value.trim();
    if (!val) return;
    panel.querySelector('#hw-tags').insertAdjacentHTML('beforeend', hwTagHtml(val));
    hwInput.value = '';
    _markDirty('metadata');
  };
  panel.querySelector('#hw-add')?.addEventListener('click', addHwTag);
  hwInput?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addHwTag(); } });

  // Edit files
  panel.querySelector('#ef-add')?.addEventListener('click', () => {
    panel.querySelector('#ef-body').insertAdjacentHTML('beforeend', efRowHtml({ label: '', source: '', device_path: '' }));
    bindEfEvents(panel);
    _markDirty('metadata');
  });
  bindEfEvents(panel);
}

function bindEfEvents(panel) {
  panel.querySelectorAll('.ef-del').forEach(btn => {
    btn.onclick = () => { btn.closest('tr').remove(); _markDirty('metadata'); };
  });
  panel.querySelectorAll('.ef-input').forEach(inp => {
    inp.oninput = () => _markDirty('metadata');
  });
}

// ── Collect form values ───────────────────────────────────────────────────────

function collectMeta() {
  const val  = id => document.getElementById(id)?.value ?? '';
  const meta = { ..._meta };

  meta.title             = val('meta-title').trim();
  meta.concept           = val('meta-concept').trim();
  meta.circuit_description = val('meta-circuit').trim();

  const phase = val('meta-phase');
  if (phase !== '') meta.phase = parseInt(phase);
  else delete meta.phase;

  meta.hardware = [...document.querySelectorAll('#hw-tags .hw-tag')]
    .map(el => el.childNodes[0].textContent.trim())
    .filter(Boolean);

  meta.edit_files = [];
  document.querySelectorAll('#ef-body tr').forEach(row => {
    const label       = row.querySelector('[data-col="label"]')?.value.trim()       ?? '';
    const source      = row.querySelector('[data-col="source"]')?.value.trim()      ?? '';
    const device_path = row.querySelector('[data-col="device_path"]')?.value.trim() ?? '';
    if (label || source) meta.edit_files.push({ label, source, device_path });
  });

  const dsArea = document.getElementById('meta-default-settings');
  if (dsArea) {
    try { meta.default_settings = JSON.parse(dsArea.value); } catch { /* keep original */ }
  }

  return meta;
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
