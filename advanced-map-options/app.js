import {
  createMapExperience,
  hubTooltip,
  markerTooltip,
  riskTooltip,
  routeTooltip
} from '../shared/experience-ui.js';
import {
  flowRoutes,
  hubs,
  jobCategories,
  jobLocations,
  regionalDemand,
  remoteTypes
} from '../shared/data.js';
import {
  average,
  clamp,
  difficultyClass,
  escapeHTML,
  formatMoney,
  formatNumber,
  parseTrend,
  projectFlat,
  statusColour
} from '../shared/map-utils.js';

const WIDTH = 1100;
const HEIGHT = 680;

const MAP_DEFS = {
  bubble: {
    modeId: 'bubble',
    eyebrow: 'Clustered demand map',
    title: 'Clustered job bubble map',
    description: 'A zoom-free bubble view that groups fake job markets by operating region and sizes each city by open roles.',
    modeLabel: 'Clustered job bubbles',
    emptyTitle: 'Inspect clustered job markets',
    emptyText: 'Select a bubble or table row to review the job market behind that location.',
    kind: 'bubble'
  },
  choropleth: {
    modeId: 'choropleth',
    eyebrow: 'Regional demand map',
    title: 'Choropleth demand map',
    description: 'A simplified local-data choropleth that compares country demand, supply, roles, and hiring pressure without external map services.',
    modeLabel: 'Local choropleth',
    emptyTitle: 'Compare regional demand',
    emptyText: 'Select a country tile or table row to inspect its strongest visible market.',
    kind: 'choropleth'
  },
  hexbin: {
    modeId: 'hexbin',
    eyebrow: 'Density map',
    title: 'Hexbin talent density map',
    description: 'A hexagonal demand layer that turns visible fake job markets into density cells for fast hotspot scanning.',
    modeLabel: 'Hexbin demand',
    emptyTitle: 'Find demand hotspots',
    emptyText: 'Select a hex cell to inspect the underlying location and matching jobs.',
    kind: 'hexbin'
  },
  sankey: {
    modeId: 'sankey',
    eyebrow: 'Talent flow map',
    title: 'Talent flow Sankey map',
    description: 'A source-to-hiring flow map that shows candidate movement volume and conversion between fake markets.',
    modeLabel: 'Sankey talent flow',
    emptyTitle: 'Inspect candidate movement',
    emptyText: 'Select a flow band to inspect origin, destination, conversion, and route insight.',
    kind: 'sankey'
  },
  timelapse: {
    modeId: 'timelapse',
    eyebrow: 'Timeline map',
    title: 'Time-lapse market change map',
    description: 'A period-aware map that uses the timeline slider to show market changes in demand, roles, and applicant movement.',
    modeLabel: 'Timeline change',
    emptyTitle: 'Review market movement',
    emptyText: 'Move or play the timeline, then select a market to inspect its period-adjusted detail.',
    kind: 'timelapse'
  },
  comparison: {
    modeId: 'comparison',
    eyebrow: 'Comparison map',
    title: 'Market comparison map',
    description: 'A ranked comparison view for evaluating city demand, supply gaps, open roles, and applicant pressure side by side.',
    modeLabel: 'Market comparison',
    emptyTitle: 'Compare top markets',
    emptyText: 'Select a comparison card or table row to inspect the market profile.',
    kind: 'comparison'
  },
  riskCommand: {
    modeId: 'risk-command',
    eyebrow: 'Risk operations map',
    title: 'Risk command map',
    description: 'A prioritised command view that turns hiring pressure into an operational risk queue with recommended focus markets.',
    modeLabel: 'Risk command',
    emptyTitle: 'Work the risk queue',
    emptyText: 'Select a risk card or demand marker to inspect why that region needs attention.',
    kind: 'riskCommand'
  },
  hubSpoke: {
    modeId: 'hub-spoke',
    eyebrow: 'Network map',
    title: 'Hub-and-spoke network map',
    description: 'A hub network map that emphasizes source pools, connected cities, active roles, and hub reliability.',
    modeLabel: 'Hub and spoke',
    emptyTitle: 'Inspect source networks',
    emptyText: 'Select a hub or connected city to inspect related hiring and source data.',
    kind: 'hubSpoke'
  },
  smallMultiples: {
    modeId: 'small-multiples',
    eyebrow: 'Category maps',
    title: 'Role category small multiples',
    description: 'A compact set of category maps that compares where different job families are concentrated.',
    modeLabel: 'Category small multiples',
    emptyTitle: 'Compare role categories',
    emptyText: 'Select any market point inside a category tile to inspect that location.',
    kind: 'smallMultiples'
  },
  salary: {
    modeId: 'salary',
    eyebrow: 'Compensation map',
    title: 'Salary competitiveness map',
    description: 'A salary pressure view combining average salary, demand, supply gap, and hiring difficulty by market.',
    modeLabel: 'Salary competitiveness',
    emptyTitle: 'Review salary pressure',
    emptyText: 'Select a salary marker to inspect market salary, demand, and related jobs.',
    kind: 'salary'
  },
  remote: {
    modeId: 'remote',
    eyebrow: 'Remote coverage map',
    title: 'Remote hiring coverage map',
    description: 'A coverage map that separates remote, hybrid, and on-site fake hiring demand into clear operating lanes.',
    modeLabel: 'Remote coverage',
    emptyTitle: 'Review work-mode coverage',
    emptyText: 'Select a market in a lane to inspect roles matching the active filters.',
    kind: 'remote'
  },
  funnel: {
    modeId: 'funnel',
    eyebrow: 'Conversion map',
    title: 'Funnel conversion route map',
    description: 'A route map focused on candidate volume, conversion rate, trend, and sourcing funnel quality.',
    modeLabel: 'Funnel routes',
    emptyTitle: 'Inspect funnel routes',
    emptyText: 'Select a route to inspect conversion, volume, trend, and sourcing insight.',
    kind: 'funnel'
  }
};

export function mountBubble(root) {
  return mountOption(root, MAP_DEFS.bubble);
}

export function mountChoropleth(root) {
  return mountOption(root, MAP_DEFS.choropleth);
}

export function mountHexbin(root) {
  return mountOption(root, MAP_DEFS.hexbin);
}

export function mountSankey(root) {
  return mountOption(root, MAP_DEFS.sankey);
}

export function mountTimelapse(root) {
  return mountOption(root, MAP_DEFS.timelapse);
}

export function mountComparison(root) {
  return mountOption(root, MAP_DEFS.comparison);
}

export function mountRiskCommand(root) {
  return mountOption(root, MAP_DEFS.riskCommand);
}

export function mountHubSpoke(root) {
  return mountOption(root, MAP_DEFS.hubSpoke);
}

export function mountSmallMultiples(root) {
  return mountOption(root, MAP_DEFS.smallMultiples);
}

export function mountSalary(root) {
  return mountOption(root, MAP_DEFS.salary);
}

export function mountRemote(root) {
  return mountOption(root, MAP_DEFS.remote);
}

export function mountFunnel(root) {
  return mountOption(root, MAP_DEFS.funnel);
}

function mountOption(root, definition) {
  return createMapExperience(root, {
    ...definition,
    stageClass: `advanced-stage ${definition.modeId}-stage`,
    stageHTML: '<svg class="map-svg" viewBox="0 0 1100 680" role="img" aria-label="Interactive recruitment map option"></svg>',
    stageControls: controlsFor(definition.kind),
    renderMap(refs, data, state, api) {
      const svg = refs.stage.querySelector('svg');
      svg.innerHTML = renderByKind(definition.kind, data, state);
      bindSvgNodes(svg, data, api);
    },
    focusItem() {},
    resetCamera() {}
  });
}

function controlsFor(kind) {
  const labels = {
    bubble: 'Bubble size = open roles',
    choropleth: 'Country score tiles',
    hexbin: 'Hex intensity = demand',
    sankey: 'Band width = volume',
    timelapse: 'Use timeline slider',
    comparison: 'Ranked market cards',
    riskCommand: 'Priority risk queue',
    hubSpoke: 'Hub size = pool',
    smallMultiples: 'One map per category',
    salary: 'Ring size = salary pressure',
    remote: 'Lanes by work mode',
    funnel: 'Route width = conversion'
  };
  return `<span class="chip">${escapeHTML(labels[kind])}</span>`;
}

function renderByKind(kind, data, state) {
  const renderers = {
    bubble: renderBubbleMap,
    choropleth: renderChoroplethMap,
    hexbin: renderHexbinMap,
    sankey: renderSankeyMap,
    timelapse: renderTimelapseMap,
    comparison: renderComparisonMap,
    riskCommand: renderRiskCommandMap,
    hubSpoke: renderHubSpokeMap,
    smallMultiples: renderSmallMultiplesMap,
    salary: renderSalaryMap,
    remote: renderRemoteMap,
    funnel: renderFunnelMap
  };
  return (renderers[kind] || renderBubbleMap)(data, state);
}

function renderBubbleMap(data, state) {
  const regions = groupLocationsByRegion(data.visibleLocations);
  return `${baseSvg('bubble')}
    ${regionHaloLayer(regions)}
    ${data.visibleLocations.map(location => locationBubble(location, state)).join('')}
    ${mapLegend('Clustered job bubbles', [
      'Bubble area shows open roles',
      'Colour and label show hiring difficulty',
      'Cluster labels group nearby operating markets'
    ])}
    ${emptyNotice(data.visibleLocations, 'No matching bubbles')}
  `;
}

function renderChoroplethMap(data, state) {
  const countries = groupByCountry(data.visibleLocations);
  return `${baseSvg('choropleth')}
    ${countries.map(country => countryTile(country, state)).join('')}
    ${mapLegend('Local choropleth', [
      'Tile score is average demand',
      'Open roles and supply are shown as text',
      'Select a tile to inspect its strongest market'
    ])}
    ${emptyNotice(data.visibleLocations, 'No matching countries')}
  `;
}

function renderHexbinMap(data, state) {
  return `${baseSvg('hexbin')}
    <g aria-hidden="true" opacity="0.64">${data.visibleLocations.map(location => hexShadow(location)).join('')}</g>
    ${data.visibleLocations.map(location => hexCell(location, state)).join('')}
    ${mapLegend('Hexbin demand layer', [
      'Hex size reflects applicant volume',
      'Score label shows demand',
      'Pattern exposes city-level hotspots'
    ])}
    ${emptyNotice(data.visibleLocations, 'No matching hex cells')}
  `;
}

function renderSankeyMap(data, state) {
  const routes = topRoutes(data.visibleRoutes, 14);
  const sources = uniqueRouteLocations(routes, 'from');
  const targets = uniqueRouteLocations(routes, 'to');
  const sourceY = lanePositions(sources, 96, 560);
  const targetY = lanePositions(targets, 96, 560);
  return `${baseSvg('sankey')}
    <text x="88" y="60" fill="#05092d" font-size="16" font-weight="900">Source markets</text>
    <text x="844" y="60" fill="#05092d" font-size="16" font-weight="900">Hiring markets</text>
    ${routes.map(route => sankeyBand(route, sourceY, targetY, state)).join('')}
    ${sources.map(city => sankeyNode(city, 120, sourceY.get(city), 'source')).join('')}
    ${targets.map(city => sankeyNode(city, 880, targetY.get(city), 'target')).join('')}
    ${mapLegend('Talent flow Sankey', [
      'Band width shows candidate volume',
      'Label shows route conversion',
      'Click a band for route detail'
    ])}
    ${emptyNotice(routes, 'No matching routes')}
  `;
}

function renderTimelapseMap(data, state) {
  const changes = data.period.locationChanges || {};
  const ranked = [...data.visibleLocations].sort((a, b) => Math.abs(parseTrend(b.trend)) - Math.abs(parseTrend(a.trend))).slice(0, 18);
  return `${baseSvg('timelapse')}
    <g transform="translate(54 42)">
      <rect width="476" height="76" rx="18" fill="rgba(255,255,255,0.82)" stroke="rgba(38,64,216,0.2)" />
      <text x="20" y="31" fill="#05092d" font-size="18" font-weight="900">${escapeHTML(data.period.label)}</text>
      <text x="20" y="56" fill="#34435a" font-size="13">${escapeHTML(data.period.summary)}</text>
    </g>
    ${ranked.map(location => timelineMarker(location, changes[location.id], state)).join('')}
    ${mapLegend('Time-lapse change', [
      'Timeline controls update this layer',
      'Arrow direction comes from trend',
      'Role and applicant deltas are shown on marker cards'
    ])}
    ${emptyNotice(ranked, 'No matching timeline markets')}
  `;
}

function renderComparisonMap(data, state) {
  const ranked = [...data.visibleLocations]
    .sort((a, b) => marketScore(b) - marketScore(a))
    .slice(0, 10);
  return `${baseSvg('comparison')}
    <g transform="translate(56 52)">
      <text x="0" y="0" fill="#05092d" font-size="20" font-weight="900">Ranked market comparison</text>
      <text x="0" y="26" fill="#34435a" font-size="13">Composite score combines demand, roles, supply gap, and trend.</text>
    </g>
    ${ranked.map((location, index) => comparisonCard(location, index, state)).join('')}
    ${emptyNotice(ranked, 'No matching comparison markets')}
  `;
}

function renderRiskCommandMap(data, state) {
  const risks = [...data.visibleRisks].sort((a, b) => riskScore(b) - riskScore(a)).slice(0, 9);
  const relatedLocations = risks
    .map(risk => data.visibleLocations.find(location => location.id === risk.locationId))
    .filter(Boolean);
  return `${baseSvg('riskCommand')}
    <g transform="translate(54 42)">
      <text x="0" y="0" fill="#05092d" font-size="20" font-weight="900">Top hiring risk queue</text>
      <text x="0" y="26" fill="#34435a" font-size="13">Prioritised by difficulty, demand-supply gap, open roles, and urgency.</text>
    </g>
    ${relatedLocations.map(location => riskLocationMarker(location, state)).join('')}
    ${risks.map((risk, index) => riskQueueCard(risk, index, state)).join('')}
    ${emptyNotice(risks, 'No matching risk records')}
  `;
}

function renderHubSpokeMap(data, state) {
  const visibleHubs = data.visibleHubs.slice(0, 12);
  return `${baseSvg('hubSpoke')}
    ${visibleHubs.map((hub, index) => hubSpokeConnections(hub, index, data, state)).join('')}
    ${visibleHubs.map((hub, index) => hubSpokeNode(hub, index, state)).join('')}
    ${mapLegend('Hub-and-spoke network', [
      'Hub diamond size shows candidate pool',
      'Spokes show connected source or hiring markets',
      'Select a hub for related roles'
    ])}
    ${emptyNotice(visibleHubs, 'No matching hubs')}
  `;
}

function renderSmallMultiplesMap(data, state) {
  return `${baseSvg('smallMultiples', false)}
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#advancedTile)" />
    ${jobCategories.map((category, index) => categoryTile(category, index, data, state)).join('')}
    ${emptyNotice(data.visibleLocations, 'No matching category markets')}
  `;
}

function renderSalaryMap(data, state) {
  const maxSalary = Math.max(...data.visibleLocations.map(location => location.averageSalary), 1);
  return `${baseSvg('salary')}
    ${data.visibleLocations.map(location => salaryMarker(location, maxSalary, state)).join('')}
    ${mapLegend('Salary competitiveness', [
      'Ring size shows average salary',
      'Inner score shows demand',
      'Supply gap indicates salary pressure'
    ])}
    ${emptyNotice(data.visibleLocations, 'No matching salary markets')}
  `;
}

function renderRemoteMap(data, state) {
  const laneData = remoteTypes.map(remoteType => ({
    remoteType,
    items: groupRemoteLocations(data.visibleJobs, remoteType, data.visibleLocations)
  }));
  return `${baseSvg('remote', false)}
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#advancedTile)" />
    ${laneData.map((lane, index) => remoteLane(lane, index, state)).join('')}
    ${emptyNotice(data.visibleJobs, 'No matching work-mode roles')}
  `;
}

function renderFunnelMap(data, state) {
  const routes = topRoutes(data.visibleRoutes, 12).sort((a, b) => b.conversionRate - a.conversionRate);
  return `${baseSvg('funnel')}
    ${routes.map(route => funnelRoute(route, state)).join('')}
    ${routes.map((route, index) => funnelCard(route, index, state)).join('')}
    ${mapLegend('Funnel conversion routes', [
      'Route width combines volume and conversion',
      'Card bars show conversion rate',
      'Trend label flags growing or cooling lanes'
    ])}
    ${emptyNotice(routes, 'No matching funnel routes')}
  `;
}

function baseSvg(id, includeLand = true) {
  return `
    <defs>
      <linearGradient id="advancedTile" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0%" stop-color="rgba(248,251,255,0.98)" />
        <stop offset="58%" stop-color="rgba(224,236,255,0.92)" />
        <stop offset="100%" stop-color="rgba(204,222,249,0.9)" />
      </linearGradient>
      <filter id="advancedGlow"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#advancedTile)" />
    ${grid()}
    ${includeLand ? land(id) : ''}
  `;
}

function grid() {
  const lines = [];
  for (let x = 0; x <= WIDTH; x += 55) lines.push(`<line x1="${x}" y1="0" x2="${x - 120}" y2="${HEIGHT}" stroke="rgba(64,88,128,0.075)" />`);
  for (let y = 0; y <= HEIGHT; y += 55) lines.push(`<line x1="0" y1="${y}" x2="${WIDTH}" y2="${y}" stroke="rgba(64,88,128,0.065)" />`);
  return `<g aria-hidden="true">${lines.join('')}</g>`;
}

function land(id) {
  return `
    <g aria-hidden="true" class="atlas-land" opacity="${id === 'choropleth' ? 0.38 : 0.58}">
      <path d="M84 236 C148 132 318 138 394 226 C459 301 362 412 215 392 C102 377 41 305 84 236Z" />
      <path d="M414 222 C520 121 722 163 760 286 C802 421 654 505 516 456 C384 409 322 306 414 222Z" />
      <path d="M757 225 C885 116 1043 207 1036 348 C1028 480 842 512 753 410 C693 340 704 270 757 225Z" />
      <path d="M590 496 C704 476 760 560 706 631 C642 692 516 638 526 558 C529 528 551 505 590 496Z" />
    </g>
  `;
}

function bindSvgNodes(svg, data, api) {
  svg.querySelectorAll('[data-location]').forEach(node => {
    const location = data.visibleLocations.find(item => item.id === node.dataset.location) || jobLocations.find(item => item.id === node.dataset.location);
    bindSvgNode(node, 'location', location, location ? markerTooltip(location) : '', api);
  });
  svg.querySelectorAll('[data-route]').forEach(node => {
    const route = data.visibleRoutes.find(item => item.id === node.dataset.route) || flowRoutes.find(item => item.id === node.dataset.route);
    bindSvgNode(node, 'route', route, route ? routeTooltip(route) : '', api);
  });
  svg.querySelectorAll('[data-hub]').forEach(node => {
    const hub = data.visibleHubs.find(item => item.id === node.dataset.hub) || hubs.find(item => item.id === node.dataset.hub);
    bindSvgNode(node, 'hub', hub, hub ? hubTooltip(hub) : '', api);
  });
  svg.querySelectorAll('[data-risk]').forEach(node => {
    const risk = data.visibleRisks.find(item => item.id === node.dataset.risk) || regionalDemand.find(item => item.id === node.dataset.risk);
    bindSvgNode(node, 'risk', risk, risk ? riskTooltip(risk) : '', api);
  });
}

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

function visualPoint(item) {
  const point = projectFlat(item.lat, item.lng, WIDTH, HEIGHT);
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
    Manchester: [-68, -42],
    Vancouver: [-34, -28],
    Seattle: [-18, -10],
    Toronto: [20, -18],
    Chicago: [18, 12],
    'New York': [24, 18],
    Austin: [-8, 44],
    'Mexico City': [-30, 54],
    'Sao Paulo': [28, 28],
    Bengaluru: [36, 26],
    Singapore: [28, 42],
    Seoul: [52, -22],
    Tokyo: [72, 4],
    Sydney: [58, 34],
    Dubai: [22, 18],
    Nairobi: [18, 44],
    'Cape Town': [8, 20],
    Zurich: [40, 20],
    Stockholm: [76, -40],
    Helsinki: [96, -54]
  };
  const [dx, dy] = offsets[item.city] || [0, 0];
  return {
    x: clamp(point.x + dx, 46, WIDTH - 46),
    y: clamp(point.y + dy, 58, HEIGHT - 58)
  };
}

function groupLocationsByRegion(locations) {
  const groups = new Map();
  locations.forEach(location => {
    const region = operatingRegion(location);
    if (!groups.has(region)) groups.set(region, []);
    groups.get(region).push(location);
  });
  return [...groups.entries()].map(([label, items]) => ({ label, items }));
}

function operatingRegion(location) {
  if (['United States', 'Canada', 'Mexico'].includes(location.country)) return 'North America';
  if (['Brazil', 'Argentina'].includes(location.country)) return 'Latin America';
  if (['India', 'Singapore', 'Japan', 'South Korea', 'Australia'].includes(location.country)) return 'APAC';
  if (['South Africa', 'Kenya', 'United Arab Emirates'].includes(location.country)) return 'MEA';
  return 'Europe';
}

function regionHaloLayer(regions) {
  return regions.map(region => {
    const points = region.items.map(visualPoint);
    const x = average(points.map(point => point.x));
    const y = average(points.map(point => point.y));
    const roles = region.items.reduce((sum, item) => sum + item.openRoles, 0);
    const radius = clamp(34 + roles * 0.28, 62, 132);
    return `
      <g aria-hidden="true">
        <circle cx="${x}" cy="${y}" r="${radius}" fill="#2d57ff" opacity="0.055" />
        <circle cx="${x}" cy="${y}" r="${radius}" fill="none" stroke="rgba(38,64,216,0.16)" stroke-dasharray="8 9" />
        <text x="${x}" y="${y - radius - 12}" text-anchor="middle" fill="#34435a" font-size="12" font-weight="800">${escapeHTML(region.label)} · ${formatNumber(roles)} roles</text>
      </g>
    `;
  }).join('');
}

function locationBubble(location, state) {
  const point = visualPoint(location);
  const selected = state.selectedType === 'location' && state.selectedId === location.id;
  const dimmed = state.selectedId && !selected && state.selectedType === 'location';
  const radius = clamp(10 + location.openRoles * 0.45, 15, 38);
  const colour = statusColour(location.hiringDifficulty);
  return `
    <g class="region-button" data-location="${location.id}" tabindex="0" role="button" opacity="${dimmed ? 0.32 : 1}" aria-label="${escapeHTML(location.city)}, ${location.openRoles} open roles">
      <circle cx="${point.x}" cy="${point.y}" r="${radius + (selected ? 10 : 5)}" fill="${colour}" opacity="${selected ? 0.22 : 0.12}" filter="url(#advancedGlow)" />
      <circle cx="${point.x}" cy="${point.y}" r="${radius}" fill="${colour}" opacity="0.86" stroke="${selected ? '#2640d8' : 'rgba(255,255,255,0.86)'}" stroke-width="${selected ? 4 : 1.5}" />
      <text x="${point.x}" y="${point.y + 4}" text-anchor="middle" fill="#05092d" font-size="12" font-weight="900">${location.openRoles}</text>
      <text x="${point.x + radius + 10}" y="${point.y - 2}" fill="#05092d" font-size="12" font-weight="900">${escapeHTML(location.city)}</text>
      <text x="${point.x + radius + 10}" y="${point.y + 15}" fill="#34435a" font-size="11">${escapeHTML(location.hiringDifficulty)} · ${escapeHTML(location.trend)}</text>
    </g>
  `;
}

function groupByCountry(locations) {
  const groups = new Map();
  locations.forEach(location => {
    if (!groups.has(location.country)) groups.set(location.country, []);
    groups.get(location.country).push(location);
  });
  return [...groups.entries()].map(([country, items]) => {
    const strongest = [...items].sort((a, b) => b.demandScore - a.demandScore)[0];
    return {
      country,
      strongest,
      demand: Math.round(average(items.map(item => item.demandScore))),
      supply: Math.round(average(items.map(item => item.supplyScore))),
      roles: items.reduce((sum, item) => sum + item.openRoles, 0),
      locations: items.length
    };
  }).sort((a, b) => b.demand - a.demand);
}

function countryTile(country, state) {
  const point = visualPoint(country.strongest);
  const selected = state.selectedType === 'location' && state.selectedId === country.strongest.id;
  const fill = demandColour(country.demand);
  const width = clamp(92 + country.roles * 0.8, 116, 190);
  const height = 70;
  const x = clamp(point.x - width / 2, 24, WIDTH - width - 24);
  const y = clamp(point.y - 36, 38, HEIGHT - height - 38);
  return `
    <g data-location="${country.strongest.id}" tabindex="0" role="button" class="region-button" aria-label="${escapeHTML(country.country)}, demand ${country.demand}">
      <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="16" fill="${fill}" opacity="${selected ? 0.96 : 0.82}" stroke="${selected ? '#2640d8' : 'rgba(255,255,255,0.9)'}" stroke-width="${selected ? 4 : 1.4}" filter="url(#advancedGlow)" />
      <text x="${x + 16}" y="${y + 24}" fill="#05092d" font-size="13" font-weight="900">${escapeHTML(country.country)}</text>
      <text x="${x + 16}" y="${y + 44}" fill="#34435a" font-size="11">${country.locations} markets · ${formatNumber(country.roles)} roles</text>
      <text x="${x + width - 18}" y="${y + 43}" text-anchor="end" fill="#05092d" font-size="24" font-weight="900">${country.demand}</text>
      <text x="${x + width - 18}" y="${y + 58}" text-anchor="end" fill="#34435a" font-size="10">supply ${country.supply}</text>
    </g>
  `;
}

function hexShadow(location) {
  const point = visualPoint(location);
  return `<polygon points="${hexPoints(point.x + 7, point.y + 7, 22)}" fill="#11354d" opacity="0.06" />`;
}

function hexCell(location, state) {
  const point = visualPoint(location);
  const selected = state.selectedType === 'location' && state.selectedId === location.id;
  const size = clamp(17 + location.applicants / 90, 20, 34);
  const fill = demandColour(location.demandScore);
  return `
    <g class="region-button" data-location="${location.id}" tabindex="0" role="button" aria-label="${escapeHTML(location.city)} hexbin demand ${location.demandScore}">
      <polygon points="${hexPoints(point.x, point.y, size + (selected ? 8 : 0))}" fill="${fill}" opacity="${selected ? 0.96 : 0.82}" stroke="${selected ? '#2640d8' : 'rgba(255,255,255,0.86)'}" stroke-width="${selected ? 4 : 1.5}" filter="url(#advancedGlow)" />
      <text x="${point.x}" y="${point.y + 4}" text-anchor="middle" fill="#05092d" font-size="12" font-weight="900">${location.demandScore}</text>
      <text x="${point.x}" y="${point.y + size + 17}" text-anchor="middle" fill="#34435a" font-size="11" font-weight="800">${escapeHTML(location.city)}</text>
    </g>
  `;
}

function hexPoints(cx, cy, radius) {
  return Array.from({ length: 6 }, (_, index) => {
    const angle = Math.PI / 6 + index * Math.PI / 3;
    return `${cx + Math.cos(angle) * radius},${cy + Math.sin(angle) * radius}`;
  }).join(' ');
}

function topRoutes(routes, limit) {
  return [...routes].sort((a, b) => b.volume - a.volume).slice(0, limit);
}

function uniqueRouteLocations(routes, side) {
  const key = side === 'from' ? 'fromCity' : 'toCity';
  return [...new Set(routes.map(route => route[key]))];
}

function lanePositions(items, minY, maxY) {
  const map = new Map();
  const step = items.length > 1 ? (maxY - minY) / (items.length - 1) : 0;
  items.forEach((item, index) => map.set(item, minY + step * index));
  return map;
}

function sankeyBand(route, sourceY, targetY, state) {
  const y1 = sourceY.get(route.fromCity) || HEIGHT / 2;
  const y2 = targetY.get(route.toCity) || HEIGHT / 2;
  const selected = state.selectedType === 'route' && state.selectedId === route.id;
  const width = clamp(route.volume / 18, 3, 13);
  const path = `M190 ${y1} C390 ${y1}, 610 ${y2}, 850 ${y2}`;
  const labelX = 480;
  const labelY = (y1 + y2) / 2 - 24;
  return `
    <path aria-hidden="true"
      d="${path}"
      fill="none" stroke="${selected ? '#2640d8' : '#2d57ff'}" stroke-width="${selected ? width + 4 : width}" opacity="${selected ? 0.9 : 0.42}" stroke-linecap="round" />
    <g data-route="${route.id}" tabindex="0" role="button" class="flow-line" aria-label="${escapeHTML(route.fromCity)} to ${escapeHTML(route.toCity)}, ${route.conversionRate}% conversion">
      <rect x="${labelX}" y="${labelY}" width="128" height="28" rx="10" fill="${selected ? 'rgba(216,226,255,0.96)' : 'rgba(255,255,255,0.86)'}" stroke="${selected ? '#2640d8' : 'rgba(38,64,216,0.18)'}" stroke-width="${selected ? 3 : 1}" />
      <text x="${labelX + 64}" y="${labelY + 18}" text-anchor="middle" fill="#05092d" font-size="11" font-weight="900">${route.conversionRate}% · ${formatNumber(route.volume)}</text>
    </g>
  `;
}

function sankeyNode(city, x, y, side) {
  return `
    <g aria-hidden="true">
      <rect x="${x - 72}" y="${y - 18}" width="144" height="36" rx="12" fill="rgba(255,255,255,0.82)" stroke="rgba(38,64,216,0.18)" />
      <text x="${x}" y="${y + 4}" text-anchor="middle" fill="#05092d" font-size="12" font-weight="900">${escapeHTML(city)}</text>
      <circle cx="${side === 'source' ? x + 80 : x - 80}" cy="${y}" r="5" fill="#2d57ff" opacity="0.72" />
    </g>
  `;
}

function timelineMarker(location, change = {}, state) {
  const point = visualPoint(location);
  const selected = state.selectedType === 'location' && state.selectedId === location.id;
  const trendValue = parseTrend(change.trend || location.trend);
  const arrow = trendValue >= 0 ? 'up' : 'down';
  const colour = trendValue >= 10 ? '#34d6a3' : trendValue >= 0 ? '#2d57ff' : '#ff6f88';
  return `
    <g data-location="${location.id}" tabindex="0" role="button" class="region-button" aria-label="${escapeHTML(location.city)} ${escapeHTML(location.trend)} trend">
      <circle cx="${point.x}" cy="${point.y}" r="${selected ? 25 : 18}" fill="${colour}" opacity="0.18" filter="url(#advancedGlow)" />
      <circle cx="${point.x}" cy="${point.y}" r="10" fill="${colour}" stroke="${selected ? '#2640d8' : '#ffffff'}" stroke-width="${selected ? 4 : 1.5}" />
      <path d="${arrow === 'up' ? `M${point.x} ${point.y - 34} L${point.x - 8} ${point.y - 22} L${point.x + 8} ${point.y - 22} Z` : `M${point.x} ${point.y + 34} L${point.x - 8} ${point.y + 22} L${point.x + 8} ${point.y + 22} Z`}" fill="${colour}" />
      <rect x="${point.x + 16}" y="${point.y - 28}" width="132" height="50" rx="12" fill="rgba(255,255,255,0.82)" stroke="rgba(38,64,216,0.16)" />
      <text x="${point.x + 28}" y="${point.y - 9}" fill="#05092d" font-size="12" font-weight="900">${escapeHTML(location.city)} ${escapeHTML(change.trend || location.trend)}</text>
      <text x="${point.x + 28}" y="${point.y + 10}" fill="#34435a" font-size="11">${change.roleDelta || 0} roles · ${change.applicantDelta || 0} applicants</text>
    </g>
  `;
}

function comparisonCard(location, index, state) {
  const row = Math.floor(index / 2);
  const col = index % 2;
  const x = 62 + col * 500;
  const y = 96 + row * 104;
  const selected = state.selectedType === 'location' && state.selectedId === location.id;
  const gap = Math.max(0, location.demandScore - location.supplyScore);
  const score = Math.round(marketScore(location));
  return `
    <g data-location="${location.id}" tabindex="0" role="button" class="region-button" aria-label="${escapeHTML(location.city)} market comparison score ${score}">
      <rect x="${x}" y="${y}" width="458" height="82" rx="18" fill="${selected ? 'rgba(216,226,255,0.96)' : 'rgba(255,255,255,0.82)'}" stroke="${selected ? '#2640d8' : 'rgba(38,64,216,0.18)'}" stroke-width="${selected ? 3 : 1.2}" />
      <text x="${x + 18}" y="${y + 28}" fill="#05092d" font-size="14" font-weight="900">${index + 1}. ${escapeHTML(location.city)}, ${escapeHTML(location.country)}</text>
      <text x="${x + 18}" y="${y + 52}" fill="#34435a" font-size="12">${formatNumber(location.openRoles)} roles · ${gap} supply gap · ${escapeHTML(location.topCategory)}</text>
      <rect x="${x + 18}" y="${y + 63}" width="280" height="6" rx="3" fill="rgba(38,64,216,0.12)" />
      <rect x="${x + 18}" y="${y + 63}" width="${clamp(score * 1.6, 24, 280)}" height="6" rx="3" fill="#2d57ff" />
      <text x="${x + 422}" y="${y + 48}" text-anchor="end" fill="#05092d" font-size="28" font-weight="900">${score}</text>
    </g>
  `;
}

function riskLocationMarker(location, state) {
  const point = visualPoint(location);
  const selected = state.selectedType === 'location' && state.selectedId === location.id;
  return `
    <g data-location="${location.id}" tabindex="0" role="button" class="region-button" aria-label="${escapeHTML(location.city)} risk marker">
      <circle cx="${point.x}" cy="${point.y}" r="${selected ? 24 : 17}" fill="${statusColour(location.hiringDifficulty)}" opacity="0.18" filter="url(#advancedGlow)" />
      <circle cx="${point.x}" cy="${point.y}" r="8" fill="${statusColour(location.hiringDifficulty)}" stroke="${selected ? '#2640d8' : '#ffffff'}" stroke-width="${selected ? 4 : 1.4}" />
      <text x="${point.x + 14}" y="${point.y - 6}" fill="#05092d" font-size="12" font-weight="900">${escapeHTML(location.city)}</text>
      <text x="${point.x + 14}" y="${point.y + 11}" fill="#34435a" font-size="11">${escapeHTML(location.hiringDifficulty)} · ${location.demandScore}</text>
    </g>
  `;
}

function riskQueueCard(risk, index, state) {
  const x = 686;
  const y = 72 + index * 62;
  const selected = state.selectedType === 'risk' && state.selectedId === risk.id;
  return `
    <g data-risk="${risk.id}" tabindex="0" role="button" class="risk-node" aria-label="${escapeHTML(risk.city)} ${escapeHTML(risk.difficulty)} risk">
      <rect x="${x}" y="${y}" width="352" height="50" rx="14" fill="${selected ? 'rgba(216,226,255,0.96)' : 'rgba(255,255,255,0.84)'}" stroke="${selected ? '#2640d8' : 'rgba(38,64,216,0.18)'}" stroke-width="${selected ? 3 : 1.2}" />
      <circle cx="${x + 24}" cy="${y + 25}" r="10" fill="${statusColour(risk.difficulty)}" />
      <text x="${x + 44}" y="${y + 21}" fill="#05092d" font-size="13" font-weight="900">${index + 1}. ${escapeHTML(risk.city)} · ${risk.demandScore}</text>
      <text x="${x + 44}" y="${y + 38}" fill="#34435a" font-size="11">${escapeHTML(risk.severity)} · supply ${risk.supplyScore} · ${escapeHTML(risk.trend)}</text>
    </g>
  `;
}

function hubSpokeConnections(hub, index, data, state) {
  const hubPoint = hubRadialPoint(index);
  const selected = state.selectedType === 'hub' && state.selectedId === hub.id;
  return hub.connectedCities.map((city, cityIndex) => {
    const location = data.visibleLocations.find(item => item.city === city) || jobLocations.find(item => item.city === city);
    if (!location) return '';
    const angle = (cityIndex / Math.max(hub.connectedCities.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const radius = 48 + Math.min(42, hub.candidatePool / 45);
    const x = hubPoint.x + Math.cos(angle) * radius;
    const y = hubPoint.y + Math.sin(angle) * radius;
    return `
      <path d="M${hubPoint.x} ${hubPoint.y} L${x} ${y}" stroke="${selected ? '#2640d8' : '#2d57ff'}" stroke-width="${selected ? 2.5 : 1.2}" opacity="${selected ? 0.72 : 0.24}" />
      <g data-location="${location.id}" tabindex="0" role="button" class="region-button" aria-label="${escapeHTML(location.city)} connected to ${escapeHTML(hub.city)}">
        <circle cx="${x}" cy="${y}" r="7" fill="${statusColour(location.hiringDifficulty)}" stroke="#ffffff" stroke-width="1.2" />
      </g>
    `;
  }).join('');
}

function hubSpokeNode(hub, index, state) {
  const point = hubRadialPoint(index);
  const selected = state.selectedType === 'hub' && state.selectedId === hub.id;
  const size = clamp(15 + hub.candidatePool / 95, 18, 34);
  const colour = hub.hubType === 'High-demand hub' ? '#ff6f88' : hub.hubType === 'Hiring hub' ? '#ffd166' : hub.hubType === 'Remote hub' ? '#34d6a3' : '#67d7ff';
  const diamond = `${point.x},${point.y - size} ${point.x + size},${point.y} ${point.x},${point.y + size} ${point.x - size},${point.y}`;
  return `
    <g data-hub="${hub.id}" tabindex="0" role="button" class="hub-node" aria-label="${escapeHTML(hub.city)} hub">
      <circle cx="${point.x}" cy="${point.y}" r="${size + 20}" fill="${colour}" opacity="${selected ? 0.24 : 0.12}" filter="url(#advancedGlow)" />
      <polygon points="${diamond}" fill="${colour}" stroke="${selected ? '#2640d8' : '#ffffff'}" stroke-width="${selected ? 4 : 1.4}" />
      <text x="${point.x}" y="${point.y + size + 23}" text-anchor="middle" fill="#05092d" font-size="12" font-weight="900">${escapeHTML(hub.city)}</text>
      <text x="${point.x}" y="${point.y + size + 39}" text-anchor="middle" fill="#34435a" font-size="10">${formatNumber(hub.candidatePool)} pool</text>
    </g>
  `;
}

function hubRadialPoint(index) {
  const cols = 4;
  const col = index % cols;
  const row = Math.floor(index / cols);
  return {
    x: 160 + col * 260,
    y: 144 + row * 178
  };
}

function categoryTile(category, index, data, state) {
  const col = index % 4;
  const row = Math.floor(index / 4);
  const x = 38 + col * 264;
  const y = 44 + row * 292;
  const categoryJobs = data.visibleJobs.filter(job => job.category === category);
  const locationIds = new Set(categoryJobs.map(job => job.locationId));
  const locations = data.visibleLocations.filter(location => locationIds.has(location.id)).slice(0, 6);
  const roles = categoryJobs.reduce((sum, job) => sum + job.openRoles, 0);
  return `
    <g>
      <rect x="${x}" y="${y}" width="234" height="242" rx="18" fill="rgba(255,255,255,0.82)" stroke="rgba(38,64,216,0.16)" />
      <text x="${x + 16}" y="${y + 29}" fill="#05092d" font-size="13" font-weight="900">${escapeHTML(category)}</text>
      <text x="${x + 16}" y="${y + 48}" fill="#34435a" font-size="11">${formatNumber(roles)} open roles</text>
      <rect x="${x + 16}" y="${y + 66}" width="202" height="142" rx="12" fill="rgba(232,241,255,0.72)" />
      ${locations.map(location => categoryPoint(location, x, y, state)).join('')}
      ${locations.length ? '' : `<text x="${x + 117}" y="${y + 140}" text-anchor="middle" fill="#5f6e84" font-size="12">No matching roles</text>`}
    </g>
  `;
}

function categoryPoint(location, tileX, tileY, state) {
  const point = projectFlat(location.lat, location.lng, 202, 142);
  const x = tileX + 16 + clamp(point.x, 12, 190);
  const y = tileY + 66 + clamp(point.y, 12, 130);
  const selected = state.selectedType === 'location' && state.selectedId === location.id;
  return `
    <g data-location="${location.id}" tabindex="0" role="button" class="region-button" aria-label="${escapeHTML(location.city)} category market">
      <circle cx="${x}" cy="${y}" r="${selected ? 9 : 6}" fill="${statusColour(location.hiringDifficulty)}" stroke="${selected ? '#2640d8' : '#ffffff'}" stroke-width="${selected ? 3 : 1}" />
    </g>
  `;
}

function salaryMarker(location, maxSalary, state) {
  const point = visualPoint(location);
  const selected = state.selectedType === 'location' && state.selectedId === location.id;
  const gap = Math.max(0, location.demandScore - location.supplyScore);
  const radius = clamp(14 + location.averageSalary / maxSalary * 24, 18, 42);
  return `
    <g data-location="${location.id}" tabindex="0" role="button" class="region-button" aria-label="${escapeHTML(location.city)} salary ${formatMoney(location.averageSalary, location.currency)}">
      <circle cx="${point.x}" cy="${point.y}" r="${radius + (selected ? 9 : 0)}" fill="${statusColour(location.hiringDifficulty)}" opacity="${selected ? 0.22 : 0.13}" filter="url(#advancedGlow)" />
      <circle cx="${point.x}" cy="${point.y}" r="${radius}" fill="rgba(255,255,255,0.8)" stroke="${selected ? '#2640d8' : statusColour(location.hiringDifficulty)}" stroke-width="${selected ? 4 : 2.4}" />
      <text x="${point.x}" y="${point.y - 2}" text-anchor="middle" fill="#05092d" font-size="12" font-weight="900">${location.demandScore}</text>
      <text x="${point.x}" y="${point.y + 14}" text-anchor="middle" fill="#34435a" font-size="10">${gap} gap</text>
      <text x="${point.x + radius + 9}" y="${point.y - 4}" fill="#05092d" font-size="12" font-weight="900">${escapeHTML(location.city)}</text>
      <text x="${point.x + radius + 9}" y="${point.y + 13}" fill="#34435a" font-size="10">${formatMoney(location.averageSalary, location.currency)}</text>
    </g>
  `;
}

function groupRemoteLocations(visibleJobs, remoteType, visibleLocations) {
  const jobsForMode = visibleJobs.filter(job => job.remoteType === remoteType);
  const totals = new Map();
  jobsForMode.forEach(job => totals.set(job.locationId, (totals.get(job.locationId) || 0) + job.openRoles));
  return [...totals.entries()]
    .map(([locationId, roles]) => ({ location: visibleLocations.find(location => location.id === locationId), roles }))
    .filter(item => item.location)
    .sort((a, b) => b.roles - a.roles)
    .slice(0, 9);
}

function remoteLane(lane, index, state) {
  const x = 60 + index * 340;
  const maxRoles = Math.max(...lane.items.map(item => item.roles), 1);
  return `
    <g>
      <rect x="${x}" y="60" width="298" height="558" rx="24" fill="rgba(255,255,255,0.76)" stroke="rgba(38,64,216,0.16)" />
      <text x="${x + 24}" y="98" fill="#05092d" font-size="18" font-weight="900">${escapeHTML(lane.remoteType)}</text>
      <text x="${x + 24}" y="120" fill="#34435a" font-size="12">${lane.items.length} visible markets</text>
      ${lane.items.map((item, itemIndex) => remoteLaneItem(item, itemIndex, x, maxRoles, state)).join('')}
    </g>
  `;
}

function remoteLaneItem(item, index, laneX, maxRoles, state) {
  const y = 154 + index * 48;
  const selected = state.selectedType === 'location' && state.selectedId === item.location.id;
  const width = clamp(item.roles / maxRoles * 210, 28, 210);
  return `
    <g data-location="${item.location.id}" tabindex="0" role="button" class="region-button" aria-label="${escapeHTML(item.location.city)} ${item.roles} roles">
      <text x="${laneX + 24}" y="${y + 5}" fill="#05092d" font-size="12" font-weight="900">${escapeHTML(item.location.city)}</text>
      <rect x="${laneX + 24}" y="${y + 16}" width="226" height="9" rx="5" fill="rgba(38,64,216,0.12)" />
      <rect x="${laneX + 24}" y="${y + 16}" width="${width}" height="9" rx="5" fill="${selected ? '#2640d8' : statusColour(item.location.hiringDifficulty)}" />
      <text x="${laneX + 266}" y="${y + 25}" text-anchor="end" fill="#34435a" font-size="11">${item.roles}</text>
    </g>
  `;
}

function funnelRoute(route, state) {
  const from = visualPoint({ city: route.fromCity, lat: route.fromLat, lng: route.fromLng });
  const to = visualPoint({ city: route.toCity, lat: route.toLat, lng: route.toLng });
  const selected = state.selectedType === 'route' && state.selectedId === route.id;
  const width = clamp(route.volume / 36 + route.conversionRate / 5, 4, 16);
  const path = `M${from.x} ${from.y} Q${(from.x + to.x) / 2} ${Math.min(from.y, to.y) - 74} ${to.x} ${to.y}`;
  return `
    <path aria-hidden="true"
      d="${path}"
      fill="none" stroke="${selected ? '#2640d8' : '#2d57ff'}" stroke-width="${selected ? width + 4 : width}" opacity="${selected ? 0.88 : 0.38}" stroke-linecap="round" />
    <circle cx="${from.x}" cy="${from.y}" r="6" fill="#67d7ff" stroke="#ffffff" />
    <circle cx="${to.x}" cy="${to.y}" r="8" fill="#ffd166" stroke="#ffffff" />
  `;
}

function funnelCard(route, index, state) {
  const x = 738;
  const y = 62 + index * 45;
  const selected = state.selectedType === 'route' && state.selectedId === route.id;
  return `
    <g data-route="${route.id}" tabindex="0" role="button" class="flow-line" aria-label="${escapeHTML(route.fromCity)} to ${escapeHTML(route.toCity)} ${route.conversionRate}% conversion">
      <rect x="${x}" y="${y}" width="322" height="36" rx="12" fill="${selected ? 'rgba(216,226,255,0.96)' : 'rgba(255,255,255,0.82)'}" stroke="${selected ? '#2640d8' : 'rgba(38,64,216,0.16)'}" stroke-width="${selected ? 3 : 1}" />
      <text x="${x + 14}" y="${y + 15}" fill="#05092d" font-size="11" font-weight="900">${escapeHTML(route.fromCity)} to ${escapeHTML(route.toCity)}</text>
      <rect x="${x + 14}" y="${y + 22}" width="188" height="5" rx="3" fill="rgba(38,64,216,0.12)" />
      <rect x="${x + 14}" y="${y + 22}" width="${clamp(route.conversionRate * 6, 16, 188)}" height="5" rx="3" fill="#2d57ff" />
      <text x="${x + 304}" y="${y + 24}" text-anchor="end" fill="#34435a" font-size="11">${route.conversionRate}% · ${escapeHTML(route.trend)}</text>
    </g>
  `;
}

function marketScore(location) {
  return location.demandScore * 0.8 + location.openRoles * 0.9 + Math.max(0, location.demandScore - location.supplyScore) * 0.7 + parseTrend(location.trend);
}

function riskScore(risk) {
  const rank = { Critical: 4, High: 3, Medium: 2, Low: 1 };
  return (rank[risk.difficulty] || 0) * 35 + Math.max(0, risk.demandScore - risk.supplyScore) + risk.openRoles + parseTrend(risk.trend);
}

function demandColour(score) {
  if (score >= 88) return '#ff6f88';
  if (score >= 78) return '#ffd166';
  if (score >= 68) return '#67d7ff';
  return '#34d6a3';
}

function mapLegend(title, rows) {
  return `
    <g transform="translate(24 538)" class="svg-legend" aria-hidden="true">
      <rect width="350" height="116" rx="18" fill="rgba(255,255,255,0.84)" stroke="rgba(38,64,216,0.18)" />
      <text x="18" y="30" fill="#05092d" font-size="14" font-weight="900">${escapeHTML(title)}</text>
      ${rows.map((row, index) => `<text x="18" y="${56 + index * 19}" fill="#34435a" font-size="12">${escapeHTML(row)}</text>`).join('')}
    </g>
  `;
}

function emptyNotice(items, title) {
  if (items.length) return '';
  return `
    <g transform="translate(356 292)">
      <rect width="388" height="96" rx="22" fill="rgba(255,255,255,0.86)" stroke="rgba(38,64,216,0.18)" />
      <text x="194" y="41" text-anchor="middle" fill="#05092d" font-size="17" font-weight="900">${escapeHTML(title)}</text>
      <text x="194" y="66" text-anchor="middle" fill="#34435a" font-size="13">Adjust filters or reset the view.</text>
    </g>
  `;
}
