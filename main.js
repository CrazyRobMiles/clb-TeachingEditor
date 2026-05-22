'use strict';

const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs   = require('fs');

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.svg', '.gif', '.webp', '.bmp']);

// ── Settings (persisted in userData) ─────────────────────────────────────────

const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');

function loadSettings() {
  try { return JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')); } catch { return {}; }
}

function saveSettings(data) {
  fs.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true });
  fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(data, null, 2), 'utf8');
}

let settings = {};

// ── Helpers ───────────────────────────────────────────────────────────────────

function booksDir()              { return settings.exercisesDir ?? ''; }
function booksIndexFile()        { return path.join(booksDir(), 'index.json'); }
function bookIndexFile(bookId)   { return path.join(booksDir(), bookId, 'index.json'); }
function exDir(labPath)          { return path.join(booksDir(), labPath); }

function readJSON(file)        { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); }
function writeJSON(file, data) { fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8'); }

function isValidBooksDir(dir) {
  const idxPath = path.join(dir, 'index.json');
  if (!fs.existsSync(idxPath)) return false;
  try {
    const data = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
    return Array.isArray(data.books);
  } catch { return false; }
}

// ── Window creation ───────────────────────────────────────────────────────────

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#111827',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // win.webContents.openDevTools();
  return win;
}

// ── App lifecycle ─────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  settings = loadSettings();
  registerIPC();

  if (!settings.exercisesDir || !isValidBooksDir(settings.exercisesDir)) {
    const result = await dialog.showOpenDialog({
      title: 'Select the CLB-Teaching books folder',
      message: 'Choose the web/books folder inside your CLB-Teaching repository',
      properties: ['openDirectory'],
      buttonLabel: 'Use this folder',
    });
    if (result.canceled || !result.filePaths.length) { app.quit(); return; }
    const dir = result.filePaths[0];
    if (!isValidBooksDir(dir)) {
      dialog.showErrorBox('Invalid folder', 'No valid books index.json found. Please select the web/books folder.');
      app.quit(); return;
    }
    settings.exercisesDir = dir;
    saveSettings(settings);
  }

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ── IPC handlers ──────────────────────────────────────────────────────────────

function registerIPC() {

  // ── Settings ───────────────────────────────────────────────────────────────
  ipcMain.handle('get-settings', () => settings);

  ipcMain.handle('change-exercises-dir', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(win, {
      title: 'Select books folder',
      properties: ['openDirectory'],
      defaultPath: settings.exercisesDir,
    });
    if (result.canceled || !result.filePaths.length) return null;
    const dir = result.filePaths[0];
    if (!isValidBooksDir(dir)) {
      dialog.showErrorBox('Invalid folder', 'No valid books index.json found. Please select the web/books folder.');
      return null;
    }
    settings.exercisesDir = dir;
    saveSettings(settings);
    return dir;
  });

  // ── Books hierarchy ────────────────────────────────────────────────────────
  ipcMain.handle('read-books', () => {
    const master = readJSON(booksIndexFile());
    return master.books.map(bookEntry => {
      const bookIndex = readJSON(bookIndexFile(bookEntry.id));
      const chapters = bookIndex.chapters.map(chapter => {
        if (chapter.labs) {
          return {
            id:    chapter.id,
            title: chapter.title,
            path:  `${bookEntry.id}/${chapter.id}`,
            labs:  chapter.labs.map(lab => ({
              path:  `${bookEntry.id}/${chapter.id}/${lab.id}`,
              id:    lab.id,
              title: lab.title,
              desc:  lab.desc ?? '',
            })),
          };
        }
        return {
          id:    chapter.id,
          title: chapter.title,
          desc:  chapter.desc ?? '',
          path:  `${bookEntry.id}/${chapter.id}`,
        };
      });
      return { id: bookEntry.id, title: bookIndex.title, chapters };
    });
  });

  // ── Update a lab/chapter entry in its book index ───────────────────────────
  ipcMain.handle('update-lab-entry', (_, labPath, updates) => {
    const parts   = labPath.split('/');
    const bookId  = parts[0];
    const bookIndex = readJSON(bookIndexFile(bookId));

    if (parts.length === 3) {
      const [, chapterId, labId] = parts;
      const ch  = bookIndex.chapters.find(c => c.id === chapterId);
      const lab = ch?.labs?.find(l => l.id === labId);
      if (lab) {
        if (updates.title !== undefined) lab.title = updates.title;
        if (updates.desc  !== undefined) lab.desc  = updates.desc;
      }
    } else if (parts.length === 2) {
      const [, chapterId] = parts;
      const ch = bookIndex.chapters.find(c => c.id === chapterId);
      if (ch) {
        if (updates.title !== undefined) ch.title = updates.title;
        if (updates.desc  !== undefined) ch.desc  = updates.desc;
      }
    }

    writeJSON(bookIndexFile(bookId), bookIndex);
  });

  // ── Exercise metadata ──────────────────────────────────────────────────────
  ipcMain.handle('read-exercise',  (_, labPath)         => readJSON(path.join(exDir(labPath), 'exercise.json')));
  ipcMain.handle('write-exercise', (_, labPath, data)   => writeJSON(path.join(exDir(labPath), 'exercise.json'), data));

  // ── Files ──────────────────────────────────────────────────────────────────
  ipcMain.handle('read-file', (_, labPath, filename) => {
    const f = path.join(exDir(labPath), filename);
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  });

  ipcMain.handle('write-file', (_, labPath, filename, content) => {
    const f = path.join(exDir(labPath), filename);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, content, 'utf8');
  });

  ipcMain.handle('delete-file', (_, labPath, filename) => {
    const f = path.join(exDir(labPath), filename);
    if (fs.existsSync(f)) fs.unlinkSync(f);
  });

  ipcMain.handle('list-files', (_, labPath) => {
    const dir = exDir(labPath);
    return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  });

  // ── Images ─────────────────────────────────────────────────────────────────
  ipcMain.handle('list-images', (_, labPath) => {
    const dir = exDir(labPath);
    const out = [];
    if (fs.existsSync(dir)) {
      for (const f of fs.readdirSync(dir)) {
        if (IMAGE_EXTS.has(path.extname(f).toLowerCase()))
          out.push({ filename: f, relPath: f, absPath: path.join(dir, f) });
      }
    }
    const imgDir = path.join(dir, 'images');
    if (fs.existsSync(imgDir)) {
      for (const f of fs.readdirSync(imgDir)) {
        if (IMAGE_EXTS.has(path.extname(f).toLowerCase()))
          out.push({ filename: f, relPath: 'images/' + f, absPath: path.join(imgDir, f) });
      }
    }
    return out;
  });

  ipcMain.handle('upload-image', (_, labPath, srcPath) => {
    const imgDir = path.join(exDir(labPath), 'images');
    fs.mkdirSync(imgDir, { recursive: true });
    const dest = path.join(imgDir, path.basename(srcPath));
    fs.copyFileSync(srcPath, dest);
    return { relPath: 'images/' + path.basename(srcPath), absPath: dest };
  });

  ipcMain.handle('delete-image', (_, labPath, relPath) => {
    const f = path.join(exDir(labPath), relPath);
    if (fs.existsSync(f)) fs.unlinkSync(f);
  });

  // ── Create exercise (lab or CLB-style chapter) ─────────────────────────────
  // labPath = 'bookId/chapterId/labId'  (lab inside chapter)
  // labPath = 'bookId/chapterId'        (CLB-style: chapter IS the exercise)
  // labEntry = { id, title, desc }
  ipcMain.handle('create-exercise', (_, labPath, meta, labEntry) => {
    const parts  = labPath.split('/');
    const bookId = parts[0];

    const dir = exDir(labPath);
    fs.mkdirSync(dir, { recursive: true });
    writeJSON(path.join(dir, 'exercise.json'), meta);
    fs.writeFileSync(path.join(dir, 'description_p1.md'), `# ${meta.title}\n\n`, 'utf8');

    const bookIndex = readJSON(bookIndexFile(bookId));

    if (parts.length === 3) {
      const [, chapterId] = parts;
      const ch = bookIndex.chapters.find(c => c.id === chapterId);
      if (ch) {
        if (!ch.labs) ch.labs = [];
        ch.labs.push(labEntry);
      }
    } else {
      bookIndex.chapters.push(labEntry);
    }

    writeJSON(bookIndexFile(bookId), bookIndex);
  });

  // ── Create chapter with first lab (lab-style books) ────────────────────────
  // Creates the chapter directory structure + first lab, then updates book index
  ipcMain.handle('create-chapter', (_, bookId, chapterId, chapterTitle, labPath, labMeta, labEntry) => {
    const labDir = exDir(labPath);
    fs.mkdirSync(labDir, { recursive: true });
    writeJSON(path.join(labDir, 'exercise.json'), labMeta);
    fs.writeFileSync(path.join(labDir, 'description_p1.md'), `# ${labMeta.title}\n\n`, 'utf8');

    const bookIndex = readJSON(bookIndexFile(bookId));
    bookIndex.chapters.push({ id: chapterId, title: chapterTitle, labs: [labEntry] });
    writeJSON(bookIndexFile(bookId), bookIndex);
  });

  // ── Delete exercise ────────────────────────────────────────────────────────
  ipcMain.handle('delete-exercise', (_, labPath) => {
    const parts  = labPath.split('/');
    const bookId = parts[0];

    const dir = exDir(labPath);
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });

    const bookIndex = readJSON(bookIndexFile(bookId));

    if (parts.length === 3) {
      const [, chapterId, labId] = parts;
      const ch = bookIndex.chapters.find(c => c.id === chapterId);
      if (ch?.labs) ch.labs = ch.labs.filter(l => l.id !== labId);
    } else if (parts.length === 2) {
      const [, chapterId] = parts;
      bookIndex.chapters = bookIndex.chapters.filter(c => c.id !== chapterId);
    }

    writeJSON(bookIndexFile(bookId), bookIndex);
  });

  // ── Dialogs ────────────────────────────────────────────────────────────────
  ipcMain.handle('open-file-dialog', async (event, options) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return dialog.showOpenDialog(win, options);
  });

  // ── Utilities ──────────────────────────────────────────────────────────────
  ipcMain.handle('get-exercise-dir',  (_, labPath) => exDir(labPath));
  ipcMain.handle('get-exercises-dir', ()           => booksDir());
}
