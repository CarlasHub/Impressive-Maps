import { createMapExperience, hubTooltip, markerTooltip } from '../shared/experience-ui.js';
import { hubs, jobLocations } from '../shared/data.js';
import { escapeHTML, formatNumber, projectFlat, statusColour } from '../shared/map-utils.js';

export function mount(root) {
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let dragging = false;
  let dragStart = null;

  return createMapExperience(root, {
    modeId: 'atlas',
    eyebrow: 'Atlas hub map',
    title: 'Hiring hubs and source networks',
    description: 'Atlas-style map for inspecting hiring hubs, connected cities, source pools, and hub reliability without external tiles or paid APIs.',
    modeLabel: 'Atlas hub network',
    stageClass: 'atlas-stage',
    emptyTitle: 'Inspect hubs and connected markets',
    emptyText: 'Select a hub, connection, marker, or table row. Drag and zoom the atlas to explore the local fake hiring network.',
    stageControls: `
      <button type="button" class="pill-button" data-atlas-zoom="in">Zoom in</button>
      <button type="button" class="pill-button" data-atlas-zoom="out">Zoom out</button>
      <button type="button" class="pill-button" data-atlas-reset>Reset view</button>
    `,
    stageHTML: '<svg class="map-svg" viewBox="0 0 1100 680" role="img" aria-label="Interactive atlas map with hiring hubs and connections"></svg>',
    init(refs, state, api) {
      const svg = refs.stage.querySelector('svg');

      refs.stage.querySelector('[data-atlas-zoom="in"]').addEventListener('click', () => {
        scale = Math.min(2.4, scale + 0.18);
        api.update();
      });
      refs.stage.querySelector('[data-atlas-zoom="out"]').addEventListener('click', () => {
        scale = Math.max(0.72, scale - 0.18);
        api.update();
      });
      refs.stage.querySelector('[data-atlas-reset]').addEventListener('click', () => {
        scale = 1;
        offsetX = 0;
        offsetY = 0;
        api.update();
      });

      svg.addEventListener('pointerdown', event => {
        if (event.target.closest('[data-hub], [data-location], [data-connection]')) return;
        dragging = true;
        dragStart = { x: event.clientX, y: event.clientY, offsetX, offsetY };
        svg.setPointerCapture(event.pointerId);
      });
      svg.addEventListener('pointermove', event => {
        if (!dragging) return;
        offsetX = dragStart.offsetX + (event.clientX - dragStart.x) / scale;
        offsetY = dragStart.offsetY + (event.clientY - dragStart.y) / scale;
        api.update();
      });
      svg.addEventListener('pointerup', () => {
        dragging = false;
      });
    },
    renderMap(refs, data, state, api) {
      const svg = refs.stage.querySelector('svg');
      svg.innerHTML = `
        <defs>
          <linearGradient id="atlasTile" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stop-color="rgba(248,251,255,0.98)" />
            <stop offset="0.62" stop-color="rgba(225,237,255,0.92)" />
            <stop offset="1" stop-color="rgba(204,222,249,0.88)" />
          </linearGradient>
          <filter id="atlasGlow"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <rect width="1100" height="680" fill="url(#atlasTile)" />
        <g class="map-zoom-layer" transform="translate(${offsetX} ${offsetY}) scale(${scale})">
          ${grid()}
          ${land()}
          ${data.visibleHubs.map(hub => hubConnections(hub, data, state)).join('')}
          ${data.visibleLocations.map(location => locationMarker(location, state)).join('')}
          ${data.visibleHubs.map(hub => hubMarker(hub, state)).join('')}
        </g>
        ${legend()}
        ${data.visibleHubs.length || data.visibleLocations.length ? '' : emptySvg()}
      `;

      svg.querySelectorAll('[data-location]').forEach(node => {
        const location = data.visibleLocations.find(item => item.id === node.dataset.location);
        bindSvgNode(node, 'location', location, markerTooltip(location), api);
      });
      svg.querySelectorAll('[data-hub]').forEach(node => {
        const hub = data.visibleHubs.find(item => item.id === node.dataset.hub);
        bindSvgNode(node, 'hub', hub, hubTooltip(hub), api);
      });
      svg.querySelectorAll('[data-connection]').forEach(node => {
        const hub = data.visibleHubs.find(item => item.id === node.dataset.connection);
        bindSvgNode(node, 'hub', hub, hubTooltip(hub), api);
      });
    },
    focusItem(type, id, data) {
      const item = type === 'hub'
        ? data.visibleHubs.find(hub => hub.id === id)
        : data.visibleLocations.find(location => location.id === id);
      if (!item) return;
      const point = visualPoint(item);
      scale = Math.max(scale, 1.18);
      offsetX += (550 - (point.x * scale + offsetX)) * 0.65;
      offsetY += (340 - (point.y * scale + offsetY)) * 0.65;
    },
    resetCamera() {
      scale = 1;
      offsetX = 0;
      offsetY = 0;
    }
  });

  function bindSvgNode(node, type, item, tooltip, api) {
    if (!item) return;
    node.addEventListener('mouseenter', event => {
      api.setHover(type, item.id);
      api.showTooltip(tooltip, event);
    });
    node.addEventListener('mousemove', event => api.showTooltip(tooltip, event));
    node.addEventListener('mouseleave', api.clearHover);
    node.addEventListener('click', () => api.selectItem(type, item));
    node.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        api.selectItem(type, item);
      }
    });
  }

  function grid() {
    const lines = [];
    for (let x = 0; x <= 1100; x += 44) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="680" stroke="rgba(64,88,128,0.1)" />`);
    for (let y = 0; y <= 680; y += 44) lines.push(`<line x1="0" y1="${y}" x2="1100" y2="${y}" stroke="rgba(64,88,128,0.09)" />`);
    return `<g aria-hidden="true">${lines.join('')}</g>`;
  }

  function land() {
    return `
      <g aria-hidden="true" class="atlas-land">
        <path d="M84 236 C148 132 318 138 394 226 C459 301 362 412 215 392 C102 377 41 305 84 236Z" />
        <path d="M414 222 C520 121 722 163 760 286 C802 421 654 505 516 456 C384 409 322 306 414 222Z" />
        <path d="M757 225 C885 116 1043 207 1036 348 C1028 480 842 512 753 410 C693 340 704 270 757 225Z" />
        <path d="M590 496 C704 476 760 560 706 631 C642 692 516 638 526 558 C529 528 551 505 590 496Z" />
      </g>
    `;
  }

  function hubConnections(hub, data, state) {
    const hubPoint = visualPoint(hub);
    return hub.connectedCities.map(city => {
      const location = data.visibleLocations.find(item => item.city === city) || jobLocations.find(item => item.city === city);
      if (!location) return '';
      const point = visualPoint(location);
      const selected = state.selectedType === 'hub' && state.selectedId === hub.id;
      const dimmed = state.selectedId && !selected && state.selectedType === 'hub';
      const width = selected ? 3.4 : 1.5;
      return `
        <path data-connection="${hub.id}" tabindex="0" role="button" aria-label="${escapeHTML(hub.city)} connection to ${escapeHTML(city)}"
          d="M${hubPoint.x} ${hubPoint.y} Q${(hubPoint.x + point.x) / 2} ${Math.min(hubPoint.y, point.y) - 55} ${point.x} ${point.y}"
          fill="none" stroke="${selected ? '#2640d8' : '#2d57ff'}" stroke-width="${width}" opacity="${dimmed ? 0.16 : selected ? 0.82 : 0.38}" stroke-linecap="round" />
      `;
    }).join('');
  }

  function hubMarker(hub, state) {
    const point = visualPoint(hub);
    const selected = state.selectedType === 'hub' && state.selectedId === hub.id;
    const hovered = state.hoveredType === 'hub' && state.hoveredId === hub.id;
    const dimmed = state.selectedId && !selected && state.selectedType === 'hub';
    const size = 13 + Math.min(18, hub.candidatePool / 90);
    const colour = hub.hubType === 'High-demand hub' ? '#fb7185' : hub.hubType === 'Hiring hub' ? '#fcd34d' : hub.hubType === 'Remote hub' ? '#6ee7b7' : '#7dd3fc';
    const points = `${point.x},${point.y - size} ${point.x + size},${point.y} ${point.x},${point.y + size} ${point.x - size},${point.y}`;
    return `
      <g class="hub-node" data-hub="${hub.id}" tabindex="0" role="button" opacity="${dimmed ? 0.32 : 1}" aria-label="${escapeHTML(hub.city)} ${escapeHTML(hub.hubType)}, ${hub.activeRoles} active roles">
        <circle cx="${point.x}" cy="${point.y}" r="${size + (selected ? 22 : hovered ? 16 : 10)}" fill="${colour}" opacity="${selected ? 0.24 : 0.14}" filter="url(#atlasGlow)" />
        <polygon points="${points}" fill="${colour}" stroke="${selected ? '#2640d8' : 'rgba(255,255,255,0.9)'}" stroke-width="${selected ? 3 : 1.3}" />
        <rect x="${point.x + size + 8}" y="${point.y - 25}" width="142" height="40" rx="10" fill="rgba(255,255,255,0.78)" stroke="rgba(38,64,216,0.14)" />
        <text x="${point.x + size + 18}" y="${point.y - 8}" fill="#05092d" font-size="12" font-weight="900">${escapeHTML(hub.city)}</text>
        <text x="${point.x + size + 18}" y="${point.y + 10}" fill="#34435a" font-size="11">${escapeHTML(hub.hubType)} · ${formatNumber(hub.candidatePool)}</text>
      </g>
    `;
  }

  function locationMarker(location, state) {
    const point = visualPoint(location);
    const selected = state.selectedType === 'location' && state.selectedId === location.id;
    const colour = statusColour(location.hiringDifficulty);
    return `
      <g class="region-button" data-location="${location.id}" tabindex="0" role="button" opacity="${state.selectedId && !selected ? 0.52 : 1}" aria-label="${escapeHTML(location.city)}, ${location.openRoles} roles">
        <circle cx="${point.x}" cy="${point.y}" r="${selected ? 18 : 11}" fill="${colour}" opacity="0.18" />
        <circle cx="${point.x}" cy="${point.y}" r="6" fill="${colour}" stroke="${selected ? '#2640d8' : 'rgba(255,255,255,0.9)'}" stroke-width="${selected ? 2.5 : 1}" />
      </g>
    `;
  }

  function legend() {
    return `
      <g transform="translate(24 560)" class="svg-legend" aria-hidden="true">
        <rect width="326" height="92" rx="18" fill="rgba(255,255,255,0.82)" stroke="rgba(38,64,216,0.18)" />
        <text x="18" y="30" fill="#05092d" font-size="14" font-weight="900">Hub size = candidate pool</text>
        <text x="18" y="56" fill="#34435a" font-size="12">Diamonds are hubs. Lines are connected markets.</text>
        <text x="18" y="76" fill="#34435a" font-size="12">Use hub type filter to isolate network types.</text>
      </g>
    `;
  }

  function emptySvg() {
    return `
      <g transform="translate(356 292)">
        <rect width="388" height="96" rx="22" fill="rgba(255,255,255,0.84)" stroke="rgba(38,64,216,0.18)" />
        <text x="194" y="41" text-anchor="middle" fill="#05092d" font-size="17" font-weight="900">No matching hubs</text>
        <text x="194" y="66" text-anchor="middle" fill="#34435a" font-size="13">Adjust filters or reset the view.</text>
      </g>
    `;
  }

  function visualPoint(item) {
    const point = projectFlat(item.lat, item.lng, 1100, 680);
    const offsets = {
      London: [-38, 12],
      Dublin: [-62, -16],
      Amsterdam: [24, -28],
      Paris: [10, 34],
      Berlin: [52, 12],
      Munich: [74, 46],
      Warsaw: [92, -6],
      Lisbon: [-58, 52],
      Madrid: [-34, 68],
      Manchester: [-68, -42]
    };
    const [dx, dy] = offsets[item.city] || [0, 0];
    return { x: point.x + dx, y: point.y + dy };
  }
}
