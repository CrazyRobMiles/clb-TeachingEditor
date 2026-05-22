'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('get-settings'),
  changeExercisesDir: () => ipcRenderer.invoke('change-exercises-dir'),

  readBooks: () => ipcRenderer.invoke('read-books'),
  updateLabEntry: (labPath, updates) => ipcRenderer.invoke('update-lab-entry', labPath, updates),

  readExercise: (labPath) => ipcRenderer.invoke('read-exercise', labPath),
  writeExercise: (labPath, data) => ipcRenderer.invoke('write-exercise', labPath, data),

  readFile: (labPath, filename) => ipcRenderer.invoke('read-file', labPath, filename),
  writeFile: (labPath, fn, content) => ipcRenderer.invoke('write-file', labPath, fn, content),
  deleteFile: (labPath, filename) => ipcRenderer.invoke('delete-file', labPath, filename),
  listFiles: (labPath) => ipcRenderer.invoke('list-files', labPath),

  listImages: (labPath) => ipcRenderer.invoke('list-images', labPath),
  uploadImage: (labPath, srcPath) => ipcRenderer.invoke('upload-image', labPath, srcPath),
  deleteImage: (labPath, relPath) => ipcRenderer.invoke('delete-image', labPath, relPath),

  createExercise: (labPath, meta, entry) => ipcRenderer.invoke('create-exercise', labPath, meta, entry),
  createChapter: (bookId, chId, chTitle, labPath, labMeta, labEntry) => ipcRenderer.invoke('create-chapter', bookId, chId, chTitle, labPath, labMeta, labEntry),
  deleteExercise: (labPath) => ipcRenderer.invoke('delete-exercise', labPath),

  openFileDialog: (options) => ipcRenderer.invoke('open-file-dialog', options),

  getExerciseDir: (labPath) => ipcRenderer.invoke('get-exercise-dir', labPath),
  getExercisesDir: () => ipcRenderer.invoke('get-exercises-dir'),
});
