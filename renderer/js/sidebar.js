let _onSelect = null;
let _onDelete = null;

export function initSidebar(books, onSelect, onDelete) {
  _onSelect = onSelect;
  _onDelete = onDelete;
  renderTree(books);
}

export function refreshSidebar(books, onSelect, onDelete) {
  _onSelect = onSelect;
  _onDelete = onDelete;
  document.getElementById('sidebar-tree').innerHTML = '';
  renderTree(books);
}

export function updateLabTitle(path, title) {
  const el = document.querySelector(`.lab-item[data-path="${path}"]`);
  const span = el?.querySelector('span');
  if (span) span.textContent = title;
}

export function setActiveLab(path) {
  document.querySelectorAll('.lab-item').forEach(el => {
    el.classList.toggle('active', el.dataset.path === path);
  });
}

function renderTree(books) {
  const container = document.getElementById('sidebar-tree');
  for (const book of books) {
    container.appendChild(buildBookEl(book));
  }
}

function buildBookEl(book) {
  const wrapper = document.createElement('div');

  const header = document.createElement('div');
  header.className = 'book-header';
  header.innerHTML = `<span class="ch-arrow">▾</span> ${esc(book.title)}`;

  const body = document.createElement('div');
  for (const chapter of book.chapters) {
    body.appendChild(buildChapterEl(chapter));
  }

  header.addEventListener('click', () => {
    const collapsed = body.style.display === 'none';
    body.style.display = collapsed ? '' : 'none';
    header.querySelector('.ch-arrow').textContent = collapsed ? '▾' : '▸';
  });

  wrapper.appendChild(header);
  wrapper.appendChild(body);
  return wrapper;
}

function buildChapterEl(chapter) {
  if (chapter.labs) {
    const wrapper = document.createElement('div');

    const header = document.createElement('div');
    header.className = 'chapter-header';
    header.innerHTML = `<span class="ch-arrow" style="font-size:0.6rem">▾</span> <span class="ch-title" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(chapter.title)}</span>`;

    const delBtn = document.createElement('button');
    delBtn.className = 'sidebar-del-btn';
    delBtn.textContent = '×';
    delBtn.title = 'Delete chapter';
    delBtn.addEventListener('click', e => {
      e.stopPropagation();
      if (confirm(`Delete chapter "${chapter.title}" and all its labs? This cannot be undone.`)) {
        _onDelete(chapter.path);
      }
    });
    header.appendChild(delBtn);

    const body = document.createElement('div');
    for (const lab of chapter.labs) {
      body.appendChild(buildLabEl(lab.path, lab.title, 2));
    }

    header.addEventListener('click', () => {
      const collapsed = body.style.display === 'none';
      body.style.display = collapsed ? '' : 'none';
      header.querySelector('.ch-arrow').textContent = collapsed ? '▾' : '▸';
    });

    wrapper.appendChild(header);
    wrapper.appendChild(body);
    return wrapper;
  }

  // CLB-style: chapter IS the selectable exercise
  return buildLabEl(chapter.path, chapter.title, 1);
}

function buildLabEl(path, title, depth) {
  const el = document.createElement('div');
  el.className = 'lab-item';
  el.dataset.path = path;
  if (depth === 1) el.style.paddingLeft = '1.4rem';

  const nameSpan = document.createElement('span');
  nameSpan.textContent = title;
  nameSpan.title = path;
  nameSpan.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  nameSpan.addEventListener('click', () => _onSelect(path));

  const delBtn = document.createElement('button');
  delBtn.className = 'sidebar-del-btn';
  delBtn.textContent = '×';
  delBtn.title = 'Delete';
  delBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (confirm(`Delete "${title}"? This cannot be undone.`)) {
      _onDelete(path);
    }
  });

  el.appendChild(nameSpan);
  el.appendChild(delBtn);
  return el;
}

function esc(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
