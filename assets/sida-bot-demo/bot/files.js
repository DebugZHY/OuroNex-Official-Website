/* Delivery files of the showcase and their read-only previews.
 * Each file has a card (type, name, description, thumbnail), an original to download and a preview
 * drawn by one of the viewers below. Paths are relative to ../media/. */
function showcaseUploads(React, names = []) {
  if (!names.length) return null;
  const chips = names.map(name => React.createElement('span', {
    key:name, className:'sc-upload-chip', 'data-type':name.split('.').pop().toUpperCase()
  },name));
  return React.createElement('div', {className:'sc-user-uploads', 'aria-label':'Attachments'}, chips);
}

const SHOWCASE_FILES = {
  'steel-model': {
    name: 'Steel-frame-model.json', path: 'Steel-frame-model.json', type: 'MODEL', window: true,
    description: '3D structural model · 90 nodes, 192 members',
    thumb: 'team/Frame-model.png',
    preview: { kind: 'frame', model: 'Steel-frame-model.json' },
  },
  'cad-drawing': {
    name: 'End-plate-connection.pdf', path: 'cad/drawing.pdf', type: 'PDF',
    description: 'Dimensioned A2 drawing',
    thumb: 'thumbs/cad-drawing.png',
    preview: { kind: 'pages', app: 'pdf', wide: true, pages: ['cad/drawing.png'] },
  },
  'cad-glb': {
    name: 'End-plate-connection.glb', path: 'cad/model.glb', type: '3D', window: true,
    description: '3D model · 2 parts',
    thumb: 'thumbs/cad-model.png',
    preview: { kind: 'solid', url: 'cad/model.glb', parts: { 'end plate': 'End plate 200 × 360 × 20', 'beam stub UB356x171x51': 'Beam stub UB 356×171×51' } },
  },
  'cad-step': {
    name: 'End-plate-connection.step', path: 'cad/model.step', type: 'STEP', window: true,
    description: 'CAD solid for fabrication',
    thumb: 'thumbs/cad-model.png',
    preview: { kind: 'solid', url: 'cad/model.glb', parts: { 'end plate': 'End plate 200 × 360 × 20', 'beam stub UB356x171x51': 'Beam stub UB 356×171×51' } },
  },

  'code-patch': {
    name: 'fix-export-timeout.patch', path: 'code/fix-export-timeout.patch', type: 'PATCH', window: true,
    description: 'The fix · 4 files, +100 −22',
    preview: { kind: 'code', format: 'diff' },
  },
  'code-benchmark': {
    name: 'benchmark.png', path: 'code/benchmark.png', type: 'PNG',
    description: 'Export time before and after',
    thumb: 'thumbs/code-benchmark.png',
    preview: { kind: 'image', image: 'code/benchmark.png', alt: 'Export time on 50,000 rows: 44.55 s before the fix, 0.13 s after' },
  },
  'code-summary': {
    name: 'change-summary.md', path: 'code/change-summary.md', type: 'MD',
    description: 'Cause, fix, evidence and rollback',
    preview: { kind: 'code' },
  },
  'code-tests': {
    name: 'test-report.txt', path: 'code/test-report.txt', type: 'TXT',
    description: 'Test runs before and after',
    preview: { kind: 'code' },
  },

  'web-site': {
    name: 'Open-day-site.zip', path: 'web/Open-day-site.zip', type: 'WEB', window: true,
    description: 'The live site · try the beam demo',
    thumb: 'thumbs/web-site.png',
    preview: { kind: 'site', url: 'web/site/index.html', address: 'structures-lab-open-day / index.html' },
  },
  'web-tests': {
    name: 'verification.txt', path: 'web/verification.txt', type: 'TXT',
    description: 'Browser test report · 143 checks',
    preview: { kind: 'code' },
  },

  'research-paper': {
    name: 'Concrete-strength-drivers.pdf', path: 'research/Concrete-strength-drivers.pdf', type: 'PDF',
    description: 'The paper · 3 pages',
    thumb: 'thumbs/research-paper.png',
    preview: { kind: 'pages', app: 'pdf', pages: [1, 2, 3].map(n => `research/paper-p${n}.png`) },
  },
  'research-figures': {
    name: 'figures.zip', path: 'research/figures.zip', type: 'ZIP',
    description: '4 vector figures',
    thumb: 'thumbs/research-figures.png',
    preview: { kind: 'pages', app: 'pdf', wide: true, pages: ['a', 'b', 'c', 'd'].map(n => `research/fig-${n}.png`) },
  },
  'research-code': {
    name: 'analysis.py', path: 'research/analysis.py', type: 'PY',
    description: 'The analysis, fixed seed',
    preview: { kind: 'code' },
  },
  'research-tex': {
    name: 'Concrete-strength-drivers.tex', path: 'research/Concrete-strength-drivers.tex', type: 'TEX',
    description: 'LaTeX source of the paper',
    preview: { kind: 'code' },
  },

  'slides-deck': {
    name: 'Column-buckling-lecture.pptx', path: 'slides/Column-buckling-lecture.pptx', type: 'PPTX', window: true,
    description: 'Editable deck · 12 slides with notes',
    thumb: 'thumbs/slides-deck.png',
    preview: { kind: 'slides', notes: 'slides/notes.json',
      slides: Array.from({ length: 12 }, (_, i) => `slides/slide-${String(i + 1).padStart(2, '0')}.png`) },
  },
  'slides-handout': {
    name: 'Column-buckling-handout.pdf', path: 'slides/Column-buckling-handout.pdf', type: 'PDF',
    description: 'Printable handout · 12 pages',
    thumb: 'thumbs/slides-handout.png',
    preview: { kind: 'pages', app: 'pdf', wide: true,
      pages: Array.from({ length: 12 }, (_, i) => `slides/handout-p${String(i + 1).padStart(2, '0')}.png`) },
  },

  'office-workbook': {
    name: 'Quotation-comparison.xlsx', path: 'office/Quotation-comparison.xlsx', type: 'XLSX', window: true,
    description: 'Comparison workbook · 4 sheets, 752 formulas',
    thumb: 'thumbs/office-workbook.png',
    preview: { kind: 'sheets', sheets: [
      { name: 'Summary', image: 'office/sheet-summary.png' },
      { name: 'Comparison', image: 'office/sheet-comparison.png' },
      { name: 'Exceptions', image: 'office/sheet-exceptions.png' },
      { name: 'Mapping', image: 'office/sheet-mapping-p1.png' },
    ] },
  },
  'office-memo': {
    name: 'Recommendation-memo.docx', path: 'office/Recommendation-memo.docx', type: 'DOCX',
    description: 'Memo to the commercial director · 1 page',
    thumb: 'thumbs/office-memo.png',
    preview: { kind: 'pages', app: 'word', pages: ['office/memo-p1.png'] },
  },

  'trial-actions': {name:'Trial-beam-actions.json', path:'team/Trial-beam-actions.json', type:'JSON', description:'Member 13 · coincident end forces', preview:{kind:'code'}},
  'trial-review': {name:'Trial-joint-review.json', path:'team/Trial-joint-review.json', type:'JSON', description:'Connection check · return for revision', preview:{kind:'code'}},

  'team-code': {
    name: 'HK-steel-code-digest.md', path: 'team/HK-steel-code-digest.md', type: 'MD',
    description: 'Code basis · clauses with page numbers',
    preview: { kind: 'code' },
  },
  'team-report': {
    name: 'Frame-design-summary.docx', path: 'team/Frame-design-summary.docx', type: 'DOCX',
    description: 'Frame and member design · 2 pages',
    thumb: 'thumbs/team-report.png',
    preview: { kind: 'pages', app: 'word', pages: ['team/report-p1.png', 'team/report-p2.png'] },
  },
  'team-joint-model': {
    name:'SF-J-001-P2.glb', path:'team/SF-J-001-P2.glb', type:'3D', window:true,
    description:'MB1 end plate · 20 M24 bolts between flanges', thumb:'team/SF-J-001-P2.png',
    preview:{kind:'solid',url:'team/SF-J-001-P2.glb',parts:{'S355 end plate':'S355 plate · 25 mm','Floor main beam':'UB 1016×305×222','Column':'UC 356×406×393','M24 bolt assemblies':'20 × M24 · grade 8.8'},explodeX:{'Floor main beam':-0.64,'S355 end plate':-0.32,'M24 bolt assemblies':-0.13,'Column':0.12}},
  },
  'team-dwg': {
    name: 'SF-J-001-P2.dwg', path: 'team/SF-J-001-P2.dwg', type: 'DWG',
    description: 'Editable connection drawing · preliminary',
    thumb: 'team/SF-J-001-P2.png',
    preview: { kind: 'pages', app: 'pdf', wide: true, pages: ['team/SF-J-001-P2.png'] },
  },
  'team-joint': {
    name: 'Joint-design.pdf', path: 'team/Joint-design.pdf', type: 'PDF',
    description: 'Joint drawing and SCI P398 check · 3 pages',
    thumb: 'team/SF-J-001-P2.png',
    preview: { kind: 'pages', app: 'pdf', wide: true, pages: [1, 2, 3].map(page => `team/joint-p${page}.png`) },
  },
  'team-estimate': {
    name: 'Steel-cost-estimate.xlsx', path: 'team/Steel-cost-estimate.xlsx', type: 'XLSX', window: true,
    description: 'Take-off and cost · 4 sheets',
    thumb: 'thumbs/team-estimate.png',
    preview: { kind: 'sheets', sheets: [
      { name: 'Summary', image: 'team/sheet-summary.png' },
      { name: 'Final design', image: 'team/sheet-final-design.png' },
      { name: 'Rates', image: 'team/sheet-rates.png' },
    ] },
  },
};

/* Badge colour per file type; types not listed use the neutral badge. */
const SHOWCASE_TYPE_COLOURS = {
  DOCX: '#185abd', XLSX: '#107c41', PPTX: '#c43e1c', PDF: '#d93025', MODEL: '#4d6bfe', '3D': '#4d6bfe', STEP: '#4d6bfe',
  PATCH: '#6e40c9', WEB: '#e4622b', PNG: '#0e7490', TEX: '#0e7490', PY: '#3572a5', ZIP: '#8a6d1f',
};

const showcaseMedia = path => `../media/${path}`;

let viewer3dLoad;
function loadViewer3D() {
  if (window.SidaViewer3D) return Promise.resolve(window.SidaViewer3D);
  if (!viewer3dLoad) {
    viewer3dLoad = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = './viewer3d.js';
      script.onload = () => {
        script.remove();
        if (window.SidaViewer3D) resolve(window.SidaViewer3D);
        else reject(new Error('The 3D viewer failed to initialise.'));
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('The 3D viewer could not be loaded.'));
      };
      document.head.append(script);
    }).catch(error => {
      viewer3dLoad = undefined;
      throw error;
    });
  }
  return viewer3dLoad;
}

/* Fills `container` with the preview of `file` and returns a function that releases it. */
function showcaseFilePreview(file, container) {
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (cls, label, text) => {
    const node = make('button', cls, text);
    node.type = 'button';
    node.setAttribute('aria-label', label);
    node.title = label;
    return node;
  };
  const preview = file.preview;
  let release = () => {};

  /* Pages on a grey desk with a status bar, as a document opens in Word or a PDF reader. */
  const pages = () => {
    const desk = make('div', 'sc-doc-desk');
    desk.tabIndex = 0;
    const status = make('div', 'sc-doc-status');
    const count = make('span', 'sc-doc-count');
    const zoomOut = button('sc-doc-zoom', 'Zoom out', '−');
    const zoomIn = button('sc-doc-zoom', 'Zoom in', '+');
    const level = make('span', 'sc-doc-level');
    const fit = button('sc-doc-fit', 'Fit page width', 'Fit width');
    let zoom = 1;
    const sheets = preview.pages.map((src, index) => {
      const sheet = make('img', 'sc-doc-page');
      sheet.src = showcaseMedia(src);
      sheet.alt = `${file.name}, page ${index + 1}`;
      sheet.draggable = false;
      desk.append(sheet);
      return sheet;
    });
    const apply = () => {
      desk.style.setProperty('--sc-zoom', zoom);
      level.textContent = `${Math.round(zoom * 100)}%`;
      zoomOut.disabled = zoom <= 0.5;
      zoomIn.disabled = zoom >= 3;
    };
    const step = delta => { zoom = Math.min(3, Math.max(0.5, Math.round((zoom + delta) * 4) / 4)); apply(); };
    zoomOut.addEventListener('click', () => step(-0.25));
    zoomIn.addEventListener('click', () => step(0.25));
    fit.addEventListener('click', () => { zoom = 1; apply(); });
    const track = () => {
      const middle = desk.scrollTop + desk.clientHeight / 2;
      const current = sheets.findIndex(sheet => sheet.offsetTop + sheet.offsetHeight >= middle);
      count.textContent = `Page ${(current < 0 ? sheets.length - 1 : current) + 1} of ${sheets.length}`;
    };
    desk.addEventListener('scroll', track, { passive: true });
    const group = make('span', 'sc-doc-zooms');
    group.append(zoomOut, level, zoomIn, fit);
    status.append(count, group);
    const wrap = make('div', `sc-doc sc-doc-${preview.app || 'pdf'}`);
    if (preview.wide) wrap.classList.add('sc-doc-wide');
    wrap.append(desk, status);
    container.append(wrap);
    apply();
    track();
  };

  /* One slide on stage with a filmstrip, as a deck opens in PowerPoint. */
  const slides = () => {
    const wrap = make('div', 'sc-deck');
    const strip = make('div', 'sc-deck-strip');
    const stage = make('div', 'sc-deck-stage');
    const slide = make('img', 'sc-deck-slide');
    slide.draggable = false;
    const notes = make('p', 'sc-deck-notes');
    const bar = make('div', 'sc-doc-status');
    const count = make('span', 'sc-doc-count');
    const prev = button('sc-doc-zoom', 'Previous slide', '‹');
    const next = button('sc-doc-zoom', 'Next slide', '›');
    let current = 0;
    let speakerNotes = [];
    fetch(showcaseMedia(preview.notes)).then(response => response.json()).then(list => {
      speakerNotes = list;
      show(current);
    }).catch(() => {});
    const thumbs = preview.slides.map((src, index) => {
      const thumb = button('sc-deck-thumb', `Slide ${index + 1}`);
      const image = make('img');
      image.src = showcaseMedia(src);
      image.alt = '';
      image.draggable = false;
      thumb.append(make('span', 'sc-deck-no', String(index + 1)), image);
      thumb.addEventListener('click', () => show(index));
      strip.append(thumb);
      return thumb;
    });
    const show = index => {
      current = (index + thumbs.length) % thumbs.length;
      slide.src = showcaseMedia(preview.slides[current]);
      slide.alt = `${file.name}, slide ${current + 1}`;
      thumbs.forEach((thumb, i) => thumb.setAttribute('aria-current', i === current ? 'true' : 'false'));
      thumbs[current].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      count.textContent = `Slide ${current + 1} of ${thumbs.length}`;
      const note = speakerNotes[current];
      notes.textContent = note || '';
      notes.hidden = !note;
    };
    prev.addEventListener('click', () => show(current - 1));
    next.addEventListener('click', () => show(current + 1));
    wrap.tabIndex = 0;
    wrap.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'PageDown') { event.preventDefault(); show(current + 1); }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'PageUp') { event.preventDefault(); show(current - 1); }
    });
    const group = make('span', 'sc-doc-zooms');
    group.append(prev, next);
    bar.append(count, group);
    stage.append(slide, notes);
    const main = make('div', 'sc-deck-main');
    main.append(strip, stage);
    wrap.append(main, bar);
    container.append(wrap);
    show(0);
  };

  /* Worksheets with their tabs along the bottom, as a workbook opens in Excel. */
  const sheets = () => {
    const wrap = make('div', 'sc-book');
    const view = make('div', 'sc-book-view');
    const image = make('img', 'sc-book-sheet');
    image.draggable = false;
    const tabs = make('div', 'sc-book-tabs');
    tabs.setAttribute('role', 'tablist');
    const buttons = preview.sheets.map((sheet, index) => {
      const tab = make('button', 'sc-book-tab', sheet.name);
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.addEventListener('click', () => show(index));
      tabs.append(tab);
      return tab;
    });
    const show = index => {
      image.src = showcaseMedia(preview.sheets[index].image);
      image.alt = `${file.name}, sheet ${preview.sheets[index].name}`;
      buttons.forEach((tab, i) => tab.setAttribute('aria-selected', i === index ? 'true' : 'false'));
      view.scrollTo(0, 0);
    };
    view.append(image);
    wrap.append(view, tabs);
    container.append(wrap);
    show(0);
  };

  /* The delivered site, live, inside a browser frame with three device widths. */
  const site = () => {
    const wrap = make('div', 'sc-web');
    const bar = make('div', 'sc-web-bar');
    const address = make('span', 'sc-web-address', preview.address);
    const devices = make('div', 'sc-seg');
    devices.setAttribute('role', 'tablist');
    const stage = make('div', 'sc-web-stage');
    const frame = make('iframe', 'sc-web-frame');
    frame.title = file.name;
    frame.setAttribute('sandbox', 'allow-scripts allow-forms');
    frame.src = showcaseMedia(preview.url);
    const sizes = [['Desktop', 1280], ['Tablet', 768], ['Phone', 390]];
    let width = sizes[0][1];
    const layout = () => {
      const scale = Math.min(1, stage.clientWidth / width);
      frame.style.width = `${width}px`;
      frame.style.height = `${stage.clientHeight / scale}px`;
      frame.style.transform = `scale(${scale})`;
      frame.style.left = `${(stage.clientWidth - width * scale) / 2}px`;
    };
    const tabs = sizes.map(([label, value]) => {
      const tab = make('button', 'sc-seg-btn', label);
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.addEventListener('click', () => {
        width = value;
        tabs.forEach(other => other.setAttribute('aria-selected', other === tab ? 'true' : 'false'));
        layout();
      });
      devices.append(tab);
      return tab;
    });
    tabs[0].setAttribute('aria-selected', 'true');
    const dots = make('span', 'sc-web-dots');
    bar.append(dots, address, devices);
    stage.append(frame);
    wrap.append(bar, stage);
    container.append(wrap);
    const observer = new ResizeObserver(layout);
    observer.observe(stage);
    release = () => observer.disconnect();
  };

  /* A unified diff with line numbers, or a plain text file. */
  const code = () => {
    const wrap = make('div', 'sc-code');
    const body = make('div', 'sc-code-body');
    body.tabIndex = 0;
    body.textContent = 'Loading…';
    wrap.append(body);
    container.append(wrap);
    fetch(showcaseMedia(preview.source || file.path)).then(response => {
      if (!response.ok) throw new Error(String(response.status));
      return response.text();
    }).then(text => {
      body.textContent = '';
      const lines = text.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
      if (preview.format !== 'diff') {
        lines.forEach((line, index) => {
          const row = make('div', 'sc-code-row');
          row.append(make('span', 'sc-code-no', String(index + 1)), make('span', 'sc-code-text', line || ' '));
          body.append(row);
        });
        return;
      }
      let oldNo = 0, newNo = 0, added = 0, removed = 0, files = 0;
      for (const line of lines) {
        if (/^(diff --git|index |new file|deleted file|similarity|rename |--- )/.test(line)) continue;
        const row = make('div', 'sc-code-row');
        if (line.startsWith('+++ ')) {
          files += 1;
          row.classList.add('sc-code-file');
          row.append(make('span', 'sc-code-text', line.slice(4).replace(/^b\//, '')));
        } else if (line.startsWith('@@')) {
          const m = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)/);
          oldNo = Number(m[1]);
          newNo = Number(m[2]);
          row.classList.add('sc-code-hunk');
          row.append(make('span', 'sc-code-no'), make('span', 'sc-code-no'), make('span', 'sc-code-text', line));
        } else if (line.startsWith('+')) {
          added += 1;
          row.classList.add('sc-code-add');
          row.append(make('span', 'sc-code-no'), make('span', 'sc-code-no', String(newNo++)), make('span', 'sc-code-text', line));
        } else if (line.startsWith('-')) {
          removed += 1;
          row.classList.add('sc-code-del');
          row.append(make('span', 'sc-code-no', String(oldNo++)), make('span', 'sc-code-no'), make('span', 'sc-code-text', line));
        } else if (line.startsWith('\\')) {
          continue;
        } else {
          row.append(make('span', 'sc-code-no', String(oldNo++)), make('span', 'sc-code-no', String(newNo++)), make('span', 'sc-code-text', line || ' '));
        }
        body.append(row);
      }
      const summary = make('div', 'sc-code-summary');
      summary.append(make('span', '', `${files} ${files === 1 ? 'file' : 'files'} changed`), make('span', 'sc-code-plus', `+${added}`), make('span', 'sc-code-minus', `−${removed}`));
      wrap.prepend(summary);
    }).catch(() => { body.textContent = 'This file could not be loaded.'; });
  };

  const image = () => {
    const wrap = make('div', 'sc-doc sc-doc-wide');
    const desk = make('div', 'sc-doc-desk');
    const picture = make('img', 'sc-doc-page');
    picture.src = showcaseMedia(preview.image);
    picture.alt = preview.alt || file.name;
    desk.append(picture);
    wrap.append(desk);
    container.append(wrap);
  };

  /* Interactive 3D: the structural frame from its model file, or a CAD solid from its GLB. */
  const model3d = () => {
    const host = make('div', 'sc-3d');
    container.append(host);
    const request = new AbortController();
    let viewer;
    release = () => {
      request.abort();
      viewer?.dispose();
    };
    const options = preview.kind === 'solid'
      ? { kind: 'solid', url: showcaseMedia(preview.url), parts: preview.parts, explodeX: preview.explodeX }
      : fetch(showcaseMedia(preview.model), { signal: request.signal }).then(response => {
          if (!response.ok) throw new Error('The model could not be loaded.');
          return response.json();
        }).then(model => ({ kind: 'frame', model, optimised: model.optimised }));
    Promise.all([loadViewer3D(), options]).then(([api, config]) => {
      if (!request.signal.aborted) viewer = api.mount(host, config);
    }).catch(() => {
      if (!request.signal.aborted) host.textContent = 'The model could not be loaded.';
    });
  };

  ({ pages, slides, sheets, site, code, image, frame: model3d, solid: model3d })[preview.kind]();
  return () => release();
}
