import { showToast } from './app.js';

// ── Modal helpers ─────────────────────────────────────────────────────────────

function openModal(html) {
  document.getElementById('modal-box').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.getElementById('modal-box').innerHTML = '';
}

document.getElementById('modal-overlay').addEventListener('click', e => {
  if (e.target === document.getElementById('modal-overlay')) closeModal();
});

// ── Slug helper ───────────────────────────────────────────────────────────────

function toSlug(str) {
  return str.toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'new';
}

// ── Chapter helpers ───────────────────────────────────────────────────────────

function bookIsLabStyle(book) {
  if (!book.chapters.length) return true;
  return 'labs' in book.chapters[0];
}

function extractChapterNum(chapterId) {
  const m = chapterId.match(/^(\d+)/);
  return m ? parseInt(m[1]) : 1;
}

function nextLabNum(labs) {
  if (!labs || !labs.length) return 1;
  const nums = labs.map(l => { const m = l.id.match(/lab(\d+)/); return m ? parseInt(m[1]) : 0; });
  return Math.max(...nums) + 1;
}

function nextChapterNum(chapters) {
  if (!chapters.length) return 1;
  const nums = chapters.map(c => { const m = c.id.match(/^(\d+)/); return m ? parseInt(m[1]) : 0; });
  return Math.max(...nums) + 1;
}

function padNum(n) {
  return String(n).padStart(2, '0');
}

// ── New Lab dialog ────────────────────────────────────────────────────────────

export function showNewLabDialog(state, onCreated) {
  const { books } = state;
  const labBooks = (books || []).filter(b => b.chapters.some(c => c.labs));
  if (!labBooks.length) {
    showToast('No books with lab-style chapters found', 'error'); return;
  }

  const firstBook    = labBooks[0];
  const labChapters  = firstBook.chapters.filter(c => c.labs);

  openModal(`
    <h2 class="text-base font-semibold text-gray-100 mb-4">New Lab</h2>
    <div class="space-y-4">
      <div>
        <label class="form-label">Book</label>
        <select id="dlg-book" class="form-input">
          ${labBooks.map(b => `<option value="${esc(b.id)}">${esc(b.title)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="form-label">Chapter</label>
        <select id="dlg-chapter" class="form-input">
          ${labChapters.map(c => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="form-label">Lab Title</label>
        <input id="dlg-lab-title" class="form-input" type="text" placeholder="e.g. Getting Started with Wi-Fi">
      </div>
      <div>
        <label class="form-label">Description <span class="normal-case font-normal text-gray-500 text-xs">(shown in lab list)</span></label>
        <textarea id="dlg-lab-desc" class="form-textarea" rows="2" placeholder="Brief summary…"></textarea>
      </div>
      <div id="dlg-id-preview" class="text-xs text-gray-500 font-mono"></div>
    </div>
    <div class="flex justify-end gap-2 mt-5">
      <button id="dlg-cancel" class="btn-sm btn-ghost">Cancel</button>
      <button id="dlg-create" class="btn-sm btn-primary">Create Lab</button>
    </div>
  `);

  const bookSel    = document.getElementById('dlg-book');
  const chapterSel = document.getElementById('dlg-chapter');
  const labTitleIn = document.getElementById('dlg-lab-title');
  const idPreview  = document.getElementById('dlg-id-preview');

  function getBook()    { return labBooks.find(b => b.id === bookSel.value); }
  function getChapter() { return getBook()?.chapters.find(c => c.id === chapterSel.value); }

  function updateChapters() {
    const chaps = getBook()?.chapters.filter(c => c.labs) ?? [];
    chapterSel.innerHTML = chaps.map(c => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('');
    updatePreview();
  }

  function updatePreview() {
    const book    = getBook();
    const chapter = getChapter();
    if (!book || !chapter) return;
    const chNum  = extractChapterNum(chapter.id);
    const labNum = nextLabNum(chapter.labs);
    const slug   = toSlug(labTitleIn.value || 'new_lab');
    const labId  = `ch${chNum}_lab${labNum}_${slug}`;
    idPreview.textContent = `Path: ${book.id}/${chapter.id}/${labId}`;
  }

  bookSel.addEventListener('change', updateChapters);
  chapterSel.addEventListener('change', updatePreview);
  labTitleIn.addEventListener('input', updatePreview);
  updatePreview();

  document.getElementById('dlg-cancel').addEventListener('click', closeModal);

  document.getElementById('dlg-create').addEventListener('click', async () => {
    const title = labTitleIn.value.trim();
    if (!title) { labTitleIn.focus(); return; }

    const book    = getBook();
    const chapter = getChapter();
    const chNum   = extractChapterNum(chapter.id);
    const labNum  = nextLabNum(chapter.labs);
    const labId   = `ch${chNum}_lab${labNum}_${toSlug(title)}`;
    const labPath = `${book.id}/${chapter.id}/${labId}`;

    if (chapter.labs?.find(l => l.id === labId)) {
      showToast(`Lab "${labId}" already exists`, 'error'); return;
    }

    const meta = {
      id: labId, title, concept: '', hardware: [],
      pages: ['description_p1.md'], edit_files: [], circuit_description: '',
    };
    const labEntry = {
      id: labId, title,
      desc: document.getElementById('dlg-lab-desc').value.trim(),
    };

    try {
      await window.api.createExercise(labPath, meta, labEntry);
      closeModal();
      showToast(`Created ${labPath}`, 'success');
      await onCreated(labPath);
    } catch (e) {
      showToast('Create failed: ' + e.message, 'error');
      console.error(e);
    }
  });
}

// ── New Chapter dialog ────────────────────────────────────────────────────────

export function showNewChapterDialog(state, onCreated) {
  const { books } = state;
  if (!books || !books.length) { showToast('No books loaded', 'error'); return; }

  const firstBook = books[0];

  openModal(`
    <h2 class="text-base font-semibold text-gray-100 mb-4">New Chapter</h2>
    <div class="space-y-4">
      <div>
        <label class="form-label">Book</label>
        <select id="dlg-book" class="form-input">
          ${books.map(b => `<option value="${esc(b.id)}">${esc(b.title)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="form-label">Chapter Title</label>
        <input id="dlg-ch-title" class="form-input" type="text" placeholder="e.g. Wireless Communication">
      </div>
      <div id="dlg-ch-desc-row">
        <label class="form-label">Description</label>
        <textarea id="dlg-ch-desc" class="form-textarea" rows="2" placeholder="Brief summary…"></textarea>
      </div>
      <div id="dlg-first-lab-row" class="${bookIsLabStyle(firstBook) ? '' : 'hidden'}">
        <hr class="border-gray-700">
        <p class="text-xs text-gray-400 mt-3 mb-3">A lab-style chapter needs at least one lab:</p>
        <label class="form-label">First Lab Title</label>
        <input id="dlg-lab-title" class="form-input" type="text" placeholder="e.g. Introduction">
        <label class="form-label mt-3">First Lab Description</label>
        <textarea id="dlg-lab-desc" class="form-textarea" rows="2" placeholder="Brief summary…"></textarea>
      </div>
      <div id="dlg-id-preview" class="text-xs text-gray-500 font-mono"></div>
    </div>
    <div class="flex justify-end gap-2 mt-5">
      <button id="dlg-cancel" class="btn-sm btn-ghost">Cancel</button>
      <button id="dlg-create" class="btn-sm btn-primary">Create</button>
    </div>
  `);

  const bookSel   = document.getElementById('dlg-book');
  const chTitleIn = document.getElementById('dlg-ch-title');
  const idPreview = document.getElementById('dlg-id-preview');

  function getBook()    { return books.find(b => b.id === bookSel.value); }
  function labStyle()   { return bookIsLabStyle(getBook() ?? firstBook); }

  function updateUI() {
    document.getElementById('dlg-first-lab-row').classList.toggle('hidden', !labStyle());
    updatePreview();
  }

  function updatePreview() {
    const book    = getBook();
    if (!book) return;
    const nextNum  = nextChapterNum(book.chapters);
    const chSlug   = toSlug(chTitleIn.value || 'new_chapter');
    const chapterId = `${padNum(nextNum)}-${chSlug}`;
    if (labStyle()) {
      const labSlug = toSlug(document.getElementById('dlg-lab-title')?.value || 'introduction');
      idPreview.textContent = `Chapter: ${book.id}/${chapterId} | First lab: ch${nextNum}_lab1_${labSlug}`;
    } else {
      idPreview.textContent = `Path: ${book.id}/${chapterId}`;
    }
  }

  bookSel.addEventListener('change', updateUI);
  chTitleIn.addEventListener('input', updatePreview);
  document.getElementById('dlg-lab-title')?.addEventListener('input', updatePreview);
  updatePreview();

  document.getElementById('dlg-cancel').addEventListener('click', closeModal);

  document.getElementById('dlg-create').addEventListener('click', async () => {
    const chTitle = chTitleIn.value.trim();
    if (!chTitle) { chTitleIn.focus(); return; }

    const book      = getBook();
    const isLabStyle = labStyle();
    const nextNum   = nextChapterNum(book.chapters);
    const chapterId = `${padNum(nextNum)}-${toSlug(chTitle)}`;

    try {
      if (isLabStyle) {
        const labTitleIn = document.getElementById('dlg-lab-title');
        const labTitle   = labTitleIn?.value.trim();
        if (!labTitle) { labTitleIn?.focus(); return; }

        const labId   = `ch${nextNum}_lab1_${toSlug(labTitle)}`;
        const labPath = `${book.id}/${chapterId}/${labId}`;
        const labMeta = {
          id: labId, title: labTitle, concept: '', hardware: [],
          pages: ['description_p1.md'], edit_files: [], circuit_description: '',
        };
        const labEntry = {
          id: labId, title: labTitle,
          desc: document.getElementById('dlg-lab-desc')?.value.trim() ?? '',
        };

        await window.api.createChapter(book.id, chapterId, chTitle, labPath, labMeta, labEntry);
        closeModal();
        showToast(`Created chapter ${chapterId}`, 'success');
        await onCreated(labPath);
      } else {
        const labPath = `${book.id}/${chapterId}`;
        const desc    = document.getElementById('dlg-ch-desc')?.value.trim() ?? '';
        const meta    = {
          id: chapterId, title: chTitle, concept: '', hardware: [],
          pages: ['description_p1.md'], edit_files: [], circuit_description: '',
        };
        const entry = { id: chapterId, title: chTitle, desc };

        await window.api.createExercise(labPath, meta, entry);
        closeModal();
        showToast(`Created ${labPath}`, 'success');
        await onCreated(labPath);
      }
    } catch (e) {
      showToast('Create failed: ' + e.message, 'error');
      console.error(e);
    }
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function esc(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
