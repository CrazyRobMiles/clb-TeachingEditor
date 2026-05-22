# CLB Teaching Editor

A desktop editor for [CLB-Teaching](https://github.com/CrazyRobMiles/CLB-Teaching) course content. Browse and edit books, chapters, and labs in place — no manual JSON editing required.

## Requirements

- [Node.js](https://nodejs.org/) (v18 or later)
- A local clone of the [CLB-Teaching](https://github.com/CrazyRobMiles/CLB-Teaching) repository

## Getting started

```bash
npm install
npm start
```

On first launch you will be asked to choose a folder. Point it at the `web/books` folder inside your CLB-Teaching repository.

To change the folder later, click the **⚙** button in the top-right corner.

## Features

**Sidebar** — collapsible tree of all books, chapters, and labs. Hover over any item to reveal a delete (×) button.

**Metadata tab** — edit title, concept, phase, circuit description, hardware tags, and the edit-files table.

**Pages tab** — add, reorder, and edit Markdown pages with a live preview pane.

**Code tab** — edit `start.py` and `solution.py` with syntax highlighting.

**Tutor tab** — edit `tutor.json` (structured form) or `tutor.py` (code editor) tutor configuration.

**Images tab** — upload and manage images for the current lab.

**Navigation** — use **◀ Prev** / **Next ▶** in the tab bar to step through labs in order, or click any item in the sidebar. Unsaved changes are flagged before switching.

**Keyboard shortcut** — `Ctrl+S` saves the current lab.

## Creating content

| Button | Action |
|--------|--------|
| **+ New Chapter** | Creates a new chapter (and first lab for lab-style books) |
| **+ New Lab** | Creates a new lab inside an existing chapter |

## Building for distribution

```bash
npm run build
```

Produces a Windows installer in the `dist/` folder. Users will be prompted to select their `web/books` folder on first launch.
