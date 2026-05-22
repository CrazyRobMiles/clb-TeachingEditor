let _exerciseId = null;

export async function loadImagesTab(id) {
  _exerciseId = id;
  await renderImagesTab();
}

async function renderImagesTab() {
  const panel = document.getElementById('tab-images');
  panel.innerHTML = `
    <div class="max-w-4xl">
      <div id="img-drop-zone" class="drop-zone mb-5">
        <div class="mb-1 text-gray-400 font-medium">Drop image files here</div>
        <div class="text-xs">or <button id="img-choose" class="text-blue-400 hover:text-blue-300 bg-transparent border-0 cursor-pointer underline">choose files</button></div>
      </div>
      <div id="img-grid" class="image-grid"></div>
      <p id="img-empty" class="text-sm text-gray-500 hidden mt-2">No images yet. Drop files above to add some.</p>
    </div>
  `;

  await refreshGrid();
  bindDropZone();
}

async function refreshGrid() {
  const images  = await window.api.listImages(_exerciseId);
  const grid    = document.getElementById('img-grid');
  const emptyEl = document.getElementById('img-empty');
  if (!grid) return;

  grid.innerHTML = '';
  if (images.length === 0) { emptyEl?.classList.remove('hidden'); return; }
  emptyEl?.classList.add('hidden');
  for (const img of images) grid.appendChild(buildTile(img));
}

function buildTile(img) {
  const tile    = document.createElement('div');
  tile.className = 'image-tile';
  const fileUrl = 'file:///' + img.absPath.replace(/\\/g, '/');

  tile.innerHTML = `
    <img src="${fileUrl}" alt="${esc(img.filename)}" loading="lazy"
      onerror="this.style.display='none'">
    <div class="image-tile-footer">
      <div class="image-tile-name" title="${esc(img.relPath)}">${esc(img.filename)}</div>
      <div class="image-tile-actions">
        <button class="btn-sm btn-copy" data-copy="${esc(img.relPath)}" title="Copy markdown link">Copy</button>
        <button class="btn-sm btn-danger" data-del="${esc(img.relPath)}" title="Delete image">Del</button>
      </div>
    </div>
  `;

  tile.querySelector('[data-copy]').addEventListener('click', e => {
    const md = `![${img.filename}](${img.relPath})`;
    navigator.clipboard.writeText(md).catch(() => {});
    e.target.textContent = '✓ Copied';
    setTimeout(() => { e.target.textContent = 'Copy'; }, 1500);
  });

  tile.querySelector('[data-del]').addEventListener('click', async e => {
    if (!confirm(`Delete "${img.filename}"?`)) return;
    await window.api.deleteImage(_exerciseId, e.target.dataset.del);
    tile.remove();
    if (!document.querySelectorAll('.image-tile').length) {
      document.getElementById('img-empty')?.classList.remove('hidden');
    }
  });

  return tile;
}

function bindDropZone() {
  const zone = document.getElementById('img-drop-zone');
  if (!zone) return;

  zone.addEventListener('dragover',  e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', async e => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const paths = [...e.dataTransfer.files].map(f => f.path).filter(Boolean);
    await uploadFiles(paths);
  });

  document.getElementById('img-choose')?.addEventListener('click', async () => {
    const result = await window.api.openFileDialog({
      title: 'Choose Images',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'svg', 'gif', 'webp', 'bmp'] }],
    });
    if (!result.canceled && result.filePaths.length) await uploadFiles(result.filePaths);
  });
}

async function uploadFiles(paths) {
  if (!paths.length) return;
  for (const srcPath of paths) await window.api.uploadImage(_exerciseId, srcPath);
  await refreshGrid();
}

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
