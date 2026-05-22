let _markDirty = null;
let activeFile = 'start.py';

const files = {
  'start.py':    { content: null, cm: null, dirty: false },
  'solution.py': { content: null, cm: null, dirty: false },
};

// ── Load ──────────────────────────────────────────────────────────────────────

export async function loadCodeTab(id, meta, markDirty) {
  _markDirty = markDirty;
  activeFile = 'start.py';
  for (const f of Object.values(files)) { f.content = null; f.cm = null; f.dirty = false; }

  for (const filename of Object.keys(files)) {
    files[filename].content = await window.api.readFile(id, filename) ?? '';
  }

  renderCodeTab();
  window.addEventListener('tab-code-shown', () => {
    if (files[activeFile]?.cm) files[activeFile].cm.refresh();
  });
}

// ── Save ──────────────────────────────────────────────────────────────────────

export async function saveCode(id) {
  for (const [filename, state] of Object.entries(files)) {
    if (state.cm && state.dirty) {
      await window.api.writeFile(id, filename, state.cm.getValue());
      state.dirty = false;
    }
  }
}

// ── Render ────────────────────────────────────────────────────────────────────

function renderCodeTab() {
  const panel = document.getElementById('tab-code');
  panel.innerHTML = `
    <div class="code-subtab-bar">
      ${Object.keys(files).map(f =>
        `<button class="code-subtab-btn${f === activeFile ? ' active' : ''}" data-file="${f}">${f}</button>`
      ).join('')}
    </div>
    <div id="code-cm-host" class="cm-host flex-1"></div>
  `;

  panel.querySelectorAll('.code-subtab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeFile = btn.dataset.file;
      panel.querySelectorAll('.code-subtab-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.file === activeFile));
      switchCM();
    });
  });

  mountCM();
}

function cmOptions(value) {
  return {
    value,
    mode:              'python',
    theme:             'material-darker',
    lineNumbers:       true,
    matchBrackets:     true,
    autoCloseBrackets: true,
    indentUnit:        4,
    tabSize:           4,
    indentWithTabs:    false,
    extraKeys: {
      Tab: cm => {
        if (cm.somethingSelected()) cm.indentSelection('add');
        else cm.replaceSelection('    ', 'end');
      },
    },
  };
}

function mountCM() {
  const host = document.getElementById('code-cm-host');
  if (!host) return;
  const cm = CodeMirror(host, cmOptions(files[activeFile]?.content ?? ''));
  files[activeFile].cm = cm;
  cm.on('change', () => {
    if (!files[activeFile].dirty) { files[activeFile].dirty = true; _markDirty('code'); }
  });
  window.addEventListener('tab-code-shown', () => cm.refresh());
}

function switchCM() {
  // Flush current content
  const prev = Object.values(files).find(f => f.cm && f !== files[activeFile]);
  if (prev?.cm) prev.content = prev.cm.getValue();

  const host = document.getElementById('code-cm-host');
  if (!host) return;
  host.innerHTML = '';
  const cm = CodeMirror(host, cmOptions(files[activeFile]?.content ?? ''));
  files[activeFile].cm = cm;
  cm.on('change', () => {
    if (!files[activeFile].dirty) { files[activeFile].dirty = true; _markDirty('code'); }
  });
  cm.refresh();
}
