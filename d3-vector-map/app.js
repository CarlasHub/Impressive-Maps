import { createMapExperience, markerTooltip, riskTooltip } from '../shared/experience-ui.js';
import { regionalDemand } from '../shared/data.js';
import { demandClass, difficultyClass, escapeHTML, formatNumber, projectFlat, statusColour } from '../shared/map-utils.js';

export function mount(root) {
  let metric = 'demand';

  return createMapExperience(root, {
    modeId: 'vector',
    eyebrow: 'Vector heat map',
    title: 'Regional demand and hiring risk',
    description: 'SVG vector map view for comparing demand, supply, and hiring difficulty with keyboard-selectable markers and a visible risk legend.',
    modeLabel: 'SVG heat and risk map',
    stageClass: 'vector-stage',
    emptyTitle: 'Inspect regional demand',
    emptyText: 'Select a scored city marker or risk badge to inspect demand, supply, and the reason for pressure in the insight panel.',
    stageControls: `
      <button type="button" class="pill-button" data-vector-metric="demand" aria-pressed="true">Demand</button>
      <button type="button" class="pill-button" data-vector-metric="supply" aria-pressed="false">Supply</button>
      <button type="button" class="pill-button" data-vector-metric="difficulty" aria-pressed="false">Difficulty</button>
    `,
    stageHTML: '<svg class="map-svg" viewBox="0 0 1100 680" role="img" aria-label="Interactive vector heat map of fake recruitment demand"></svg>',
    init(refs, state, api) {
      refs.stage.querySelectorAll('[data-vector-metric]').forEach(button => {
        button.addEventListener('click', () => {
          metric = button.dataset.vectorMetric;
          refs.stage.querySelectorAll('[data-vector-metric]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
          api.update();
        });
      });
    },
    renderMap(refs, data, state, api) {
      const svg = refs.stage.querySelector('svg');
      svg.innerHTML = `
        <defs>
          <radialGradient id="vectorOcean" cx="50%" cy="45%" r="72%">
            <stop offset="0%" stop-color="rgba(248,251,255,0.98)" />
            <stop offset="58%" stop-color="rgba(224,236,255,0.92)" />
            <stop offset="100%" stop-color="rgba(203,221,249,0.86)" />
          </radialGradient>
          <filter id="vectorGlow"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <rect width="1100" height="680" fill="url(#vectorOcean)" />
        ${grid()}
        ${land()}
        ${data.visibleRisks.map(risk => heatRing(risk, state)).join('')}
        ${data.visibleLocations.map(location => locationMarker(location, state)).join('')}
        ${legend(metric)}
        ${data.visibleLocations.length ? '' : emptySvg()}
      `;

      svg.querySelectorAll('[data-location]').forEach(node => {
        const location = data.visibleLocations.find(item => item.id === node.dataset.location);
        bindSvgNode(node, 'location', location, markerTooltip(location), refs, api);
      });
      svg.querySelectorAll('[data-risk]').forEach(node => {
        const risk = data.visibleRisks.find(item => item.id === node.dataset.risk);
        bindSvgNode(node, 'risk', risk, riskTooltip(risk), refs, api);
      });
    },
    focusItem() {},
    resetCamera() {}
  });

  function bindSvgNode(node, type, item, tooltip, refs, api) {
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
    for (let x = 0; x <= 1100; x += 55) lines.push(`<line x1="${x}" y1="0" x2="${x - 120}" y2="680" stroke="rgba(64,88,128,0.12)" />`);
    for (let y = 0; y <= 680; y += 55) lines.push(`<line x1="0" y1="${y}" x2="1100" y2="${y}" stroke="rgba(64,88,128,0.1)" />`);
    return `<g aria-hidden="true">${lines.join('')}</g>`;
  }

  function land() {
    return `
      <g aria-hidden="true" class="land-layer">
        <path d="M84 236 C148 132 318 138 394 226 C459 301 362 412 215 392 C102 377 41 305 84 236Z" />
        <path d="M414 222 C520 121 722 163 760 286 C802 421 654 505 516 456 C384 409 322 306 414 222Z" />
        <path d="M757 225 C885 116 1043 207 1036 348 C1028 480 842 512 753 410 C693 340 704 270 757 225Z" />
        <path d="M590 496 C704 476 760 560 706 631 C642 692 516 638 526 558 C529 528 551 505 590 496Z" />
      </g>
    `;
  }

  function heatRing(risk, state) {
    const point = visualPoint(risk);
    const value = metric === 'supply' ? risk.supplyScore : metric === 'difficulty' ? difficultyValue(risk.difficulty) : risk.demandScore;
    const radius = 20 + value / 2.8;
    const colour = metric === 'supply' ? '#6ee7b7' : statusColour(metric === 'difficulty' ? risk.difficulty : risk.difficulty);
    const selected = state.selectedType === 'risk' && state.selectedId === risk.id;
    const hovered = state.hoveredType === 'risk' && state.hoveredId === risk.id;
    const opacity = selected || hovered ? 0.34 : 0.18;
    return `
      <g class="risk-node" data-risk="${risk.id}" tabindex="0" role="button" aria-label="${escapeHTML(risk.city)} risk ${risk.difficulty}, demand ${risk.demandScore}">
        <circle cx="${point.x}" cy="${point.y}" r="${radius}" fill="${colour}" opacity="${opacity}" filter="url(#vectorGlow)" />
        <circle cx="${point.x}" cy="${point.y}" r="${selected ? radius + 7 : radius}" fill="none" stroke="${selected ? '#2640d8' : colour}" stroke-width="${selected ? 3 : 1.4}" stroke-dasharray="8 8" />
        <rect x="${point.x - 24}" y="${point.y - 54}" width="48" height="28" rx="14" fill="rgba(255,255,255,0.88)" stroke="${colour}" pointer-events="all" />
        <text x="${point.x}" y="${point.y - 35}" text-anchor="middle" fill="#05092d" font-size="13" font-weight="900" pointer-events="none">${metric === 'supply' ? risk.supplyScore : metric === 'difficulty' ? risk.difficulty[0] : risk.demandScore}</text>
      </g>
    `;
  }

  function locationMarker(location, state) {
    const point = visualPoint(location);
    const selected = state.selectedType === 'location' && state.selectedId === location.id;
    const hovered = state.hoveredType === 'location' && state.hoveredId === location.id;
    const dimmed = state.selectedId && !selected && !isRelated(location, state);
    const showLabel = selected || hovered || location.demandScore >= 86 || location.openRoles >= 10;
    const colour = statusColour(location.hiringDifficulty);
    const size = 7 + Math.min(12, location.openRoles / 4);
    return `
      <g class="region-button ${selected ? 'is-selected-svg' : ''}" data-location="${location.id}" tabindex="0" role="button" opacity="${dimmed ? 0.32 : 1}" aria-label="${escapeHTML(location.city)}, ${location.openRoles} open roles, ${location.hiringDifficulty} difficulty">
        <circle cx="${point.x}" cy="${point.y}" r="${size + (selected ? 16 : hovered ? 10 : 6)}" fill="${colour}" opacity="${selected ? 0.26 : 0.14}" />
        <circle cx="${point.x}" cy="${point.y}" r="${size}" fill="${colour}" stroke="${selected ? '#2640d8' : 'rgba(255,255,255,0.9)'}" stroke-width="${selected ? 3 : 1.4}" />
        ${showLabel ? `
          <rect x="${point.x + 14}" y="${point.y - 25}" width="118" height="39" rx="10" fill="rgba(255,255,255,0.84)" stroke="rgba(38,64,216,0.18)" />
          <text x="${point.x + 24}" y="${point.y - 9}" fill="#05092d" font-size="12" font-weight="800">${escapeHTML(location.city)}</text>
          <text x="${point.x + 24}" y="${point.y + 7}" fill="#34435a" font-size="11">${formatNumber(location.openRoles)} roles · ${location.hiringDifficulty}</text>
        ` : ''}
      </g>
    `;
  }

  function legend(activeMetric) {
    return `
      <g transform="translate(24 500)" class="svg-legend" aria-hidden="true">
        <rect width="300" height="142" rx="18" fill="rgba(255,255,255,0.82)" stroke="rgba(38,64,216,0.18)" />
        <text x="18" y="30" fill="#05092d" font-size="14" font-weight="900">Heat metric: ${escapeHTML(activeMetric)}</text>
        ${['Critical', 'High', 'Medium', 'Low'].map((label, index) => `
          <circle cx="26" cy="${56 + index * 20}" r="6" fill="${statusColour(label)}" />
          <text x="42" y="${60 + index * 20}" fill="#05092d" font-size="12">${label}</text>
          <text x="130" y="${60 + index * 20}" fill="#34435a" font-size="12">${label === 'Critical' ? 'Immediate' : label === 'High' ? 'Attention' : label === 'Medium' ? 'Watch' : 'Opportunity'}</text>
        `).join('')}
      </g>
    `;
  }

  function difficultyValue(value) {
    const rank = { Critical: 96, High: 82, Medium: 66, Low: 44 };
    return rank[value] || 44;
  }

  function isRelated(location, state) {
    if (state.selectedType === 'risk') {
      const risk = regionalDemand.find(item => item.id === state.selectedId);
      return risk?.locationId === location.id;
    }
    return false;
  }

  function emptySvg() {
    return `
      <g transform="translate(356 292)">
        <rect width="388" height="96" rx="22" fill="rgba(255,255,255,0.84)" stroke="rgba(38,64,216,0.18)" />
        <text x="194" y="41" text-anchor="middle" fill="#05092d" font-size="17" font-weight="900">No matching risk regions</text>
        <text x="194" y="66" text-anchor="middle" fill="#34435a" font-size="13">Adjust filters or reset the view.</text>
      </g>
    `;
  }

  function visualPoint(item) {
    const point = projectFlat(item.lat, item.lng, 1100, 680);
    const offsets = {
      London: [-86, 30],
      Dublin: [-138, -34],
      Amsterdam: [32, -70],
      Paris: [-2, 76],
      Berlin: [104, 8],
      Munich: [124, 58],
      Warsaw: [150, -22],
      Lisbon: [-96, 78],
      Madrid: [-48, 112],
      Manchester: [-118, -76]
    };
    const [dx, dy] = offsets[item.city] || [0, 0];
    return { x: point.x + dx, y: point.y + dy };
  }
}
