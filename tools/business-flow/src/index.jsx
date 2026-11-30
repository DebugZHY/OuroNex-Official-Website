import { createElement, memo, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  SmoothStepEdge,
  useInternalNode,
  useReactFlow,
  useStore,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import './styles.css';

const FALLBACK = {
  'home.flow-entry-1-kicker': 'No clear picture yet',
  'home.flow-entry-1-title': 'On-site consultation',
  'home.flow-entry-1-copy': 'Inspect your workflow for potential automation.',
  'home.flow-entry-2-kicker': 'Scope already defined',
  'home.flow-entry-2-title': 'Plan refinement',
  'home.flow-entry-2-copy': 'Align your need with our delivery.',
  'home.flow-entry-3-kicker': 'Want to see it working',
  'home.flow-entry-3-title': 'Pilot first',
  'home.flow-entry-3-copy': 'One real project runs on SIDA, so the result speaks before the invoice.',
  'home.flow-band-title': 'Match to what you need',
  'home.flow-band-note': 'Agreed in one conversation',
  'home.flow-lane-1-kicker': 'Ready to run',
  'home.flow-lane-1-title': 'Use SIDA directly',
  'home.flow-lane-1-copy': 'Use built-in tools for free, with your own AI models.',
  'home.flow-lane-2-kicker': 'Your process, not ours',
  'home.flow-lane-2-title': 'Workflow automation',
  'home.flow-lane-2-copy':
    'We model your workflow as a SIDA flowchart — specialist bots, checkpoints and review gates you approve.',
  'home.flow-lane-3-kicker': 'Nothing off the shelf fits',
  'home.flow-lane-3-title': 'Customized SaaS',
  'home.flow-lane-3-copy':
    'Tools for your need, integrated into SIDA.',
  'home.flow-final-title': 'All needs land on the same platform - SIDA',
  'home.flow-hint': 'Drag to explore',
  'home.flow-reset': 'Fit to view',
  'home.flow-zoom-in': 'Zoom in',
  'home.flow-zoom-out': 'Zoom out',
};

function currentLanguage() {
  return (window.OuroNexLanguage && window.OuroNexLanguage.current) || 'en';
}

function translator(language) {
  const dictionary = window.OuroNexI18n || {};
  return (key) => {
    const entry = dictionary[key];
    if (!entry) return FALLBACK[key] || key;
    return entry[language] || entry.en || FALLBACK[key] || key;
  };
}

const FlowCard = memo(function FlowCard({ data }) {
  // The mark sits to the left of the words on the closing card, so the words get
  // their own column; every other card keeps the same stack, just wrapped once.
  const body = createElement(
    'div',
    { className: 'bf-card__body' },
    createElement('span', { className: 'bf-card__kicker' }, data.kicker),
    createElement('h3', { className: 'bf-card__title' }, data.title),
    data.copy ? createElement('p', { className: 'bf-card__copy' }, data.copy) : null,
  );
  return (
    createElement(
      'div',
      { className: `bf-card bf-card--${data.tone}` },
      data.index ? createElement('span', { className: 'bf-card__index' }, data.index) : null,
      data.logo
        ? createElement('img', {
            alt: '',
            className: 'bf-card__logo',
            decoding: 'async',
            height: 56,
            src: 'assets/illustrations/sida-logo.png',
            width: 56,
          })
        : null,
      body,
      createElement(Handle, {
        type: 'target',
        position: data.vertical ? Position.Top : Position.Left,
        className: 'bf-handle',
        isConnectable: false,
      }),
      createElement(Handle, {
        type: 'source',
        position: data.vertical ? Position.Bottom : Position.Right,
        className: 'bf-handle',
        isConnectable: false,
      }),
    )
  );
});

const nodeTypes = { card: FlowCard };

function FlowEdge(props) {
  const source = useInternalNode(props.source);
  const target = useInternalNode(props.target);
  if (!source?.measured.width || !target?.measured.height) return null;

  // Use canvas coordinates because the outer scale also affects DOM handle bounds.
  const start = source.internals.positionAbsolute;
  const end = target.internals.positionAbsolute;
  const vertical = props.data.vertical;
  return createElement(SmoothStepEdge, {
    ...props,
    sourceX: start.x + source.measured.width * (vertical ? 0.5 : 1),
    sourceY: start.y + source.measured.height * (vertical ? 1 : 0.5),
    targetX: end.x + (vertical ? target.measured.width / 2 : 0),
    targetY: end.y + (vertical ? 0 : target.measured.height / 2),
    sourcePosition: vertical ? Position.Bottom : Position.Right,
    targetPosition: vertical ? Position.Top : Position.Left,
  });
}

const edgeTypes = { flow: FlowEdge };

function buildGraph(t, vertical) {
  function label(key) {
    const variants = Object.entries(window.OuroNexI18n?.[key] || {});
    return createElement('span', { className: 'home-copy-grid' },
      createElement('span', null, t(key)),
      variants.map(([lang, sample]) => createElement('span', {
        key: lang, lang, 'aria-hidden': true, 'data-layout-text': sample,
      })),
    );
  }
  const entries = [1, 2, 3].map((n) => ({
    id: `entry-${n}`,
    tone: 'entry',
    kicker: label(`home.flow-entry-${n}-kicker`),
    title: label(`home.flow-entry-${n}-title`),
    copy: label(`home.flow-entry-${n}-copy`),
  }));

  const lanes = [1, 2, 3].map((n) => ({
    id: `lane-${n}`,
    tone: 'lane',
    index: `0${n}`,
    kicker: label(`home.flow-lane-${n}-kicker`),
    title: label(`home.flow-lane-${n}-title`),
    copy: label(`home.flow-lane-${n}-copy`),
  }));

  const decision = {
    id: 'decision',
    tone: 'gate',
    kicker: 'Match',
    title: label('home.flow-band-title'),
    copy: label('home.flow-band-note'),
  };

  const delivery = {
    id: 'delivery',
    tone: 'delivery',
    kicker: 'Deliverables',
    title: label('home.flow-final-title'),
    logo: true,
  };

  const sizes = vertical ? VERTICAL_SIZE : HORIZONTAL_SIZE;
  const positions = vertical ? verticalLayout() : horizontalLayout();
  const nodes = [...entries, decision, ...lanes, delivery].map((node) => ({
    id: node.id,
    type: 'card',
    position: positions[node.id],
    data: { ...node, vertical },
    style: {
      width: sizes[node.tone][0],
      height: !vertical && node.tone === 'delivery' ? 'auto' : sizes[node.tone][1],
    },
    draggable: true,
    selectable: false,
  }));

  const link = (id, source, target) => ({
    id,
    source,
    target,
    type: 'flow',
    data: { vertical },
    pathOptions: vertical ? { borderRadius: 8, offset: 12 } : { borderRadius: 18, offset: 26 },
    animated: true,
    markerEnd: { type: MarkerType.ArrowClosed, width: 10, height: 10, color: 'rgba(150,186,255,.85)' },
  });

  const edges = [
    link('e-1', 'entry-1', 'decision'),
    link('e-2', 'entry-2', 'decision'),
    link('e-3', 'entry-3', 'decision'),
    link('l-1', 'decision', 'lane-1'),
    link('l-2', 'decision', 'lane-2'),
    link('l-3', 'decision', 'lane-3'),
    link('d-1', 'lane-1', 'delivery'),
    link('d-2', 'lane-2', 'delivery'),
    link('d-3', 'lane-3', 'delivery'),
  ];

  return { nodes, edges };
}

const HORIZONTAL_SIZE = {
  entry: [228, 126],
  gate: [240, 126],
  lane: [274, 150],
  delivery: [290, 112],
};

const VERTICAL_SIZE = {
  entry: [106, 156],
  gate: [208, 76],
  lane: [106, 208],
  delivery: [260, 84],
};

function verticalLayout() {
  const [columnWidth, entryHeight] = VERTICAL_SIZE.entry;
  const gutter = 14;
  const rowGap = 38;
  const rowWidth = columnWidth * 3 + gutter * 2;
  const gateY = entryHeight + rowGap;
  const laneY = gateY + VERTICAL_SIZE.gate[1] + rowGap;
  const deliveryY = laneY + VERTICAL_SIZE.lane[1] + rowGap;
  const centered = (width, y) => ({ x: (rowWidth - width) / 2, y });
  const column = (index, y) => ({ x: index * (columnWidth + gutter), y });

  return {
    'entry-1': column(0, 0),
    'entry-2': column(1, 0),
    'entry-3': column(2, 0),
    decision: centered(VERTICAL_SIZE.gate[0], gateY),
    'lane-1': column(0, laneY),
    'lane-2': column(1, laneY),
    'lane-3': column(2, laneY),
    delivery: centered(VERTICAL_SIZE.delivery[0], deliveryY),
  };
}

function horizontalLayout() {
  const [entryW, entryH] = HORIZONTAL_SIZE.entry;
  const [gateW, gateH] = HORIZONTAL_SIZE.gate;
  const [laneW, laneH] = HORIZONTAL_SIZE.lane;
  const [, delH] = HORIZONTAL_SIZE.delivery;

  const entryTop = 0;
  const entryStep = 156; // 126 tall + 30 gutter
  const laneTop = 0;
  const laneStep = 170; // 150 tall + 20 gutter

  const entryColumn = entryTop + entryStep * 2 + entryH;
  const laneColumn = laneTop + laneStep * 2 + laneH;
  // Both stacks have different card heights; offset the right one so the
  // middle card of each stack shares the same centre line as the gate.
  const laneOffset = Math.round((entryColumn - laneColumn) / 2);

  const gateX = entryW + 78;
  const laneX = gateX + gateW + 78;
  const deliveryX = laneX + laneW + 62;

  return {
    'entry-1': { x: 0, y: entryTop },
    'entry-2': { x: 0, y: entryTop + entryStep },
    'entry-3': { x: 0, y: entryTop + entryStep * 2 },
    decision: { x: gateX, y: Math.round((entryColumn - gateH) / 2) },
    'lane-1': { x: laneX, y: laneTop + laneOffset },
    'lane-2': { x: laneX, y: laneTop + laneStep + laneOffset },
    'lane-3': { x: laneX, y: laneTop + laneStep * 2 + laneOffset },
    delivery: { x: deliveryX, y: laneOffset + Math.round((laneColumn - delH) / 2) },
  };
}

function Controls({ label }) {
  const flow = useReactFlow();
  return createElement(
    'div',
    { className: 'bf-controls' },
    createElement(
      'button',
      { type: 'button', 'aria-label': label.zoomOut, onClick: () => flow.zoomOut({ duration: 260 }) },
      createElement('span', { 'aria-hidden': 'true' }, '−'),
    ),
    createElement(
      'button',
      { type: 'button', 'aria-label': label.reset, onClick: () => flow.fitView({ padding: 0.12, duration: 320 }) },
      createElement('span', { 'aria-hidden': 'true', className: 'bf-controls__fit' }),
    ),
    createElement(
      'button',
      { type: 'button', 'aria-label': label.zoomIn, onClick: () => flow.zoomIn({ duration: 260 }) },
      createElement('span', { 'aria-hidden': 'true' }, '+'),
    ),
  );
}

function Canvas({ vertical }) {
  const [language, setLanguage] = useState(currentLanguage);
  const flow = useReactFlow();
  const width = useStore((state) => state.width);
  const height = useStore((state) => state.height);
  const litRef = useRef({ id: null, root: null });

  useEffect(() => {
    if (width > 0 && height > 0 && flow.viewportInitialized) flow.fitView({ padding: 0.09 });
  }, [width, height, flow]);

  useEffect(() => {
    const onLanguage = (event) => setLanguage(event.detail.language);
    document.addEventListener('ouronex:languagechange', onLanguage);
    return () => document.removeEventListener('ouronex:languagechange', onLanguage);
  }, []);

  const t = useMemo(() => translator(language), [language]);
  const graph = useMemo(() => buildGraph(t, vertical), [t, vertical]);


  const clearLit = () => {
    const state = litRef.current;
    if (!state.root) return;
    state.root.querySelectorAll('.is-lit').forEach((element) => element.classList.remove('is-lit'));
    state.id = null;
  };

  // The trace is painted by touching class names on the DOM that is already
  // there. Routing it through component state re-rendered the canvas on every
  // pointer move, and a re-render repaints the panel, which left the diagram
  // blank for a frame — the flash that showed up while the pointer swept.
  const onPointerMove = (event) => {
    const root = event.currentTarget;
    const hint = root.querySelector('.bf-hint');
    if (hint && !hint.classList.contains('is-hidden')) hint.classList.add('is-hidden');

    const node = event.target.closest ? event.target.closest('.react-flow__node') : null;
    if (!node) return;
    const id = node.getAttribute('data-id');
    if (!id) return;
    if (id === litRef.current.id) return;

    clearLit();
    node.classList.add('is-lit');
    graph.edges.forEach((edge) => {
      if (edge.source !== id && edge.target !== id) return;
      const element = root.querySelector(`.react-flow__edge[data-id="${edge.id}"]`);
      if (element) element.classList.add('is-lit');
    });
    litRef.current = { id, root };
  };

  const onPointerLeave = () => clearLit();

  return createElement(
    ReactFlow,
    {
      nodes: graph.nodes,
      edges: graph.edges,
      nodeTypes,
      edgeTypes,
      fitView: true,
      fitViewOptions: { padding: 0.09, duration: 0 },
      minZoom: 0.5,
      maxZoom: 1.6,
      colorMode: 'dark',
      nodesConnectable: false,
      elementsSelectable: false,
      zoomOnScroll: false,
      zoomOnDoubleClick: false,
      zoomOnPinch: true,
      panOnScroll: false,
      preventScrolling: false,
      nodesDraggable: false,
      onPointerMove,
      onPointerLeave,
      proOptions: { hideAttribution: true },
    },
    createElement(Controls, {
      label: { zoomIn: t('home.flow-zoom-in'), zoomOut: t('home.flow-zoom-out'), reset: t('home.flow-reset') },
    }),
    createElement(
      'div',
      { className: 'bf-hint' },
      createElement('span', { className: 'bf-hint__dot', 'aria-hidden': 'true' }),
      createElement('span', null, t('home.flow-hint')),
    ),
  );
}

function mount(container) {
  const root = createRoot(container);
  const narrow = window.matchMedia('(max-width: 760px)');
  const render = () => {
    const vertical = narrow.matches;
    root.render(createElement(ReactFlowProvider, { key: vertical ? 'vertical' : 'horizontal' },
      createElement(Canvas, { vertical })));
  };
  narrow.addEventListener('change', render);
  render();
  return root;
}

function observeFlowMotion(root, container) {
  if (!('IntersectionObserver' in window)) {
    container.dataset.flowMotion = 'on';
    return;
  }
  // Pause the edge dash while the section is offscreen; the graph stays mounted.
  const observer = new IntersectionObserver((entries) => {
    container.dataset.flowMotion = entries.some((entry) => entry.isIntersecting) ? 'on' : 'paused';
  }, { rootMargin: '120px 0px' });
  observer.observe(root);
}

function boot() {
  const container = document.querySelector('[data-flow-canvas]');
  if (!container) return;
  const root = container.closest('[data-flow-root]') || container;
  const start = () => {
    if (container.dataset.flowMounted === 'true') return;
    container.dataset.flowMounted = 'true';

    // React Flow measures its container on mount, so the canvas has to be laid out
    // first; the static stack stays visible until the frame after that.
    root.dataset.flowLive = 'true';
    container.dataset.flowMotion = 'on';
    observeFlowMotion(root, container);
    requestAnimationFrame(() => {
      try {
        mount(container);
        document.documentElement.setAttribute('data-flow', 'live');
      } catch (error) {
        delete root.dataset.flowLive;
        document.documentElement.removeAttribute('data-flow');
        container.dataset.flowMounted = 'false';
        if (window.console) console.error('[business-flow]', error);
      }
    });
  };

  // The canvas is a 320 kB bundle: only pay for it when the section is near.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          start();
        }
      },
      { rootMargin: '60% 0px' },
    );
    // The canvas itself is display:none until it mounts, so watch the visible shell.
    observer.observe(root);
  } else {
    start();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

window.OuroNexBusinessFlow = { mount };
