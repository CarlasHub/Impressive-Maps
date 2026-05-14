import {
  difficulties,
  flowRoutes,
  hubTypes,
  hubs,
  jobCategories,
  jobLocations,
  jobs,
  regionalDemand,
  remoteTypes,
  seniorities,
  statuses,
  timelinePeriods,
  urgencies
} from './data.js';
import {
  average,
  clamp,
  difficultyClass,
  escapeHTML,
  formatMoney,
  formatNumber,
  formatSalaryRange,
  parseTrend,
  statusColour,
  toSearchText
} from './map-utils.js';

const salarySteps = [0, 50000, 75000, 100000, 125000, 150000];
const filterPresets = [
  {
    id: 'critical-demand',
    label: 'Critical demand',
    description: 'High urgency markets with the toughest hiring pressure.',
    filters: { difficulty: 'Critical', urgency: 'Critical' }
  },
  {
    id: 'remote-supply',
    label: 'Remote supply',
    description: 'Remote-friendly roles with broader candidate reach.',
    filters: { remoteType: 'Remote' }
  },
  {
    id: 'security-hotspots',
    label: 'Security hotspots',
    description: 'Cybersecurity jobs and related market pressure.',
    filters: { category: 'Cybersecurity' }
  },
  {
    id: 'support-ops',
    label: 'Support and ops',
    description: 'Operational hiring lanes with scalable supply.',
    filters: { category: 'Operations' }
  }
];

function optionList(values, selected, allLabel = 'All') {
  return [`<option value="all">${allLabel}</option>`]
    .concat(values.map(value => `<option value="${escapeHTML(value)}"${selected === value ? ' selected' : ''}>${escapeHTML(value)}</option>`))
    .join('');
}

function getDefaultFilters() {
  return {
    search: '',
    category: 'all',
    seniority: 'all',
    remoteType: 'all',
    difficulty: 'all',
    urgency: 'all',
    status: 'all',
    hubType: 'all',
    salaryMin: 0
  };
}

function adjustLocationForPeriod(location, periodId, matchingJobs) {
  const period = timelinePeriods.find(item => item.id === periodId) || timelinePeriods[0];
  const change = period.locationChanges[location.id] || {};
  const roleBase = matchingJobs.length ? matchingJobs.reduce((sum, job) => sum + job.openRoles, 0) : location.openRoles;
  const applicantBase = matchingJobs.length ? matchingJobs.reduce((sum, job) => sum + job.applicants, 0) : location.applicants;
  const demandBase = matchingJobs.length ? average(matchingJobs.map(job => job.demandScore)) : location.demandScore;
  const supplyBase = matchingJobs.length ? average(matchingJobs.map(job => job.supplyScore)) : location.supplyScore;
  const topCategory = getTopCategory(matchingJobs) || location.topCategory;
  const status = matchingJobs[0]?.status || location.status;
  const urgency = matchingJobs.some(job => job.urgency === 'Critical') ? 'Critical' : matchingJobs[0]?.urgency || location.urgency;
  const difficulty = matchingJobs.some(job => job.hiringDifficulty === 'Critical') ? 'Critical' : matchingJobs[0]?.hiringDifficulty || location.hiringDifficulty;

  return {
    ...location,
    openRoles: Math.max(0, roleBase + (change.roleDelta || 0)),
    applicants: Math.max(0, applicantBase + (change.applicantDelta || 0)),
    demandScore: clamp(Math.round(demandBase + (change.demandDelta || 0)), 0, 100),
    supplyScore: clamp(Math.round(supplyBase + (change.supplyDelta || 0)), 0, 100),
    trend: change.trend || location.trend,
    topCategory,
    status,
    urgency,
    hiringDifficulty: difficulty,
    matchingJobs
  };
}

function getTopCategory(items) {
  const counts = new Map();
  items.forEach(item => counts.set(item.category, (counts.get(item.category) || 0) + item.openRoles));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

function matchesFilters(job, filters) {
  if (filters.category !== 'all' && job.category !== filters.category) return false;
  if (filters.seniority !== 'all' && job.seniority !== filters.seniority) return false;
  if (filters.remoteType !== 'all' && job.remoteType !== filters.remoteType) return false;
  if (filters.difficulty !== 'all' && job.hiringDifficulty !== filters.difficulty) return false;
  if (filters.urgency !== 'all' && job.urgency !== filters.urgency) return false;
  if (filters.status !== 'all' && job.status !== filters.status) return false;
  if (Number(filters.salaryMin) > 0 && job.salaryMax < Number(filters.salaryMin)) return false;
  if (!filters.search) return true;
  return toSearchText(job).includes(filters.search.toLowerCase());
}

function matchesSearch(item, filters) {
  return !filters.search || toSearchText(item).includes(filters.search.toLowerCase());
}

function getVisibleData(filters, periodId) {
  const visibleJobs = jobs.filter(job => matchesFilters(job, filters));
  const visibleLocations = jobLocations
    .map(location => {
      const matchingJobs = visibleJobs.filter(job => job.locationId === location.id);
      return matchingJobs.length ? adjustLocationForPeriod(location, periodId, matchingJobs) : null;
    })
    .filter(Boolean);
  const visibleLocationIds = new Set(visibleLocations.map(location => location.id));
  const visibleRoutes = flowRoutes.filter(route => {
    if (filters.category !== 'all' && route.category !== filters.category) return false;
    if (!matchesSearch(route, filters)) return false;
    return visibleLocationIds.has(route.fromLocationId) || visibleLocationIds.has(route.toLocationId);
  });
  const visibleRisks = regionalDemand.filter(risk => {
    if (filters.difficulty !== 'all' && risk.difficulty !== filters.difficulty) return false;
    return matchesSearch(risk, filters) && visibleLocationIds.has(risk.locationId);
  });
  const visibleHubs = hubs.filter(hub => {
    if (filters.hubType !== 'all' && hub.hubType !== filters.hubType) return false;
    return matchesSearch(hub, filters) && (visibleLocationIds.has(hub.locationId) || hub.connectedCities.some(city => visibleLocations.some(location => location.city === city)));
  });

  return {
    visibleJobs,
    visibleLocations,
    visibleRoutes,
    visibleRisks,
    visibleHubs,
    period: timelinePeriods.find(item => item.id === periodId) || timelinePeriods[0]
  };
}

function getSummary(data) {
  const roles = data.visibleLocations.reduce((sum, location) => sum + location.openRoles, 0);
  const topDemand = [...data.visibleLocations].sort((a, b) => b.demandScore - a.demandScore)[0];
  const hardestJob = [...data.visibleJobs].sort((a, b) => {
    const difficultyRank = { Critical: 4, High: 3, Medium: 2, Low: 1 };
    return (difficultyRank[b.hiringDifficulty] || 0) - (difficultyRank[a.hiringDifficulty] || 0) || b.demandScore - a.demandScore;
  })[0];
  const fastest = [...data.visibleLocations].sort((a, b) => parseTrend(b.trend) - parseTrend(a.trend))[0];
  const openRoles = data.visibleJobs.reduce((sum, job) => sum + job.openRoles, 0);
  const applicants = data.visibleJobs.reduce((sum, job) => sum + job.applicants, 0);

  return {
    totalOpenRoles: roles,
    activeLocations: data.visibleLocations.length,
    highestDemandCity: topDemand ? `${topDemand.city} ${topDemand.demandScore}` : 'None',
    hardestRole: hardestJob ? hardestJob.title : 'None',
    fastestMarket: fastest ? `${fastest.city} ${fastest.trend}` : 'None',
    averageApplicantsPerRole: openRoles ? Math.round(applicants / openRoles) : 0
  };
}

function selectedItemFromState(data, state) {
  if (!state.selectedId || !state.selectedType) return null;
  if (state.selectedType === 'location') return data.visibleLocations.find(item => item.id === state.selectedId) || jobLocations.find(item => item.id === state.selectedId) || null;
  if (state.selectedType === 'route') return data.visibleRoutes.find(item => item.id === state.selectedId) || flowRoutes.find(item => item.id === state.selectedId) || null;
  if (state.selectedType === 'hub') return data.visibleHubs.find(item => item.id === state.selectedId) || hubs.find(item => item.id === state.selectedId) || null;
  if (state.selectedType === 'risk') return data.visibleRisks.find(item => item.id === state.selectedId) || regionalDemand.find(item => item.id === state.selectedId) || null;
  return null;
}

function createSidebarScrollIndicator(sidebar) {
  if (!sidebar) {
    return {
      update() {},
      destroy() {}
    };
  }

  const trackInset = 14;
  const minimumThumbHeight = 46;
  let frame = 0;

  const update = () => {
    if (frame) window.cancelAnimationFrame(frame);
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      const trackHeight = Math.max(0, sidebar.clientHeight - trackInset * 2);
      const scrollRange = Math.max(0, sidebar.scrollHeight - sidebar.clientHeight);
      const visibleRatio = sidebar.scrollHeight ? sidebar.clientHeight / sidebar.scrollHeight : 1;
      const thumbHeight = scrollRange > 1
        ? Math.max(minimumThumbHeight, Math.min(trackHeight, Math.round(trackHeight * visibleRatio)))
        : Math.min(trackHeight, 84);
      const thumbTravel = Math.max(0, trackHeight - thumbHeight);
      const thumbY = trackInset + (scrollRange > 1 ? Math.round((sidebar.scrollTop / scrollRange) * thumbTravel) : 0);

      sidebar.style.setProperty('--sidebar-scroll-thumb-y', `${thumbY}px`);
      sidebar.style.setProperty('--sidebar-scroll-thumb-height', `${thumbHeight}px`);
      sidebar.classList.toggle('has-overflow', scrollRange > 1);
    });
  };

  sidebar.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);

  let observer = null;
  if ('ResizeObserver' in window) {
    observer = new ResizeObserver(update);
    observer.observe(sidebar);
    Array.from(sidebar.children).forEach(child => observer.observe(child));
  }

  update();

  return {
    update,
    destroy() {
      if (frame) window.cancelAnimationFrame(frame);
      sidebar.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      if (observer) observer.disconnect();
    }
  };
}

export function createMapExperience(root, config) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = {
    filters: getDefaultFilters(),
    selectedType: null,
    selectedId: null,
    hoveredType: null,
    hoveredId: null,
    sortKey: 'openRoles',
    sortDir: 'desc',
    periodId: timelinePeriods[0].id,
    paused: reduceMotion,
    reduceMotion,
    timelinePlaying: false,
    compareA: null,
    compareB: null
  };
  let currentData = null;
  let cleanup = null;
  let sidebarScroller = null;
  let timelineTimer = null;

  root.innerHTML = `
    <div class="experience enhanced-experience" data-mode="${escapeHTML(config.modeId)}">
      <div class="experience-grid">
        <div class="stage ${escapeHTML(config.stageClass || '')}">
          <div class="toolbar">
            <div class="toolbar-group">${config.stageControls || ''}</div>
            <span class="chip">${escapeHTML(config.modeLabel)}</span>
          </div>
          ${config.stageHTML}
          <div class="tooltip" hidden></div>
        </div>
        <aside class="control-sidebar" aria-label="Map data controls">
          <div class="experience-topline">
            <div>
              <p class="eyebrow">${escapeHTML(config.eyebrow)}</p>
              <h2>${escapeHTML(config.title)}</h2>
              <p>${escapeHTML(config.description)}</p>
            </div>
            <div class="experience-actions" aria-label="Map actions">
              <button type="button" class="pill-button" data-action="reset-camera">Reset camera</button>
              <button type="button" class="pill-button" data-action="clear-selection">Clear selection</button>
              <button type="button" class="pill-button" data-action="pause-motion" aria-pressed="${state.paused}">${state.paused ? 'Resume motion' : 'Pause motion'}</button>
              <label class="toggle-control">
                <input type="checkbox" data-action="reduce-motion"${state.reduceMotion ? ' checked' : ''}>
                <span>Reduced motion</span>
              </label>
              <button type="button" class="pill-button" data-action="export-report">Export report</button>
            </div>
          </div>
          <section class="summary-grid" aria-label="Filtered summary"></section>
          <form class="filter-panel" aria-label="Job data filters">
            <div class="field field-search">
              <label for="${config.modeId}-search">Search</label>
              <input id="${config.modeId}-search" type="search" data-filter="search" placeholder="City, country, role, company" autocomplete="off">
            </div>
            <div class="field">
              <label for="${config.modeId}-category">Category</label>
              <select id="${config.modeId}-category" data-filter="category">${optionList(jobCategories, state.filters.category, 'All categories')}</select>
            </div>
            <div class="field">
              <label for="${config.modeId}-seniority">Seniority</label>
              <select id="${config.modeId}-seniority" data-filter="seniority">${optionList(seniorities, state.filters.seniority, 'All seniority')}</select>
            </div>
            <div class="field">
              <label for="${config.modeId}-remote">Remote type</label>
              <select id="${config.modeId}-remote" data-filter="remoteType">${optionList(remoteTypes, state.filters.remoteType, 'All work modes')}</select>
            </div>
            <div class="field">
              <label for="${config.modeId}-difficulty">Difficulty</label>
              <select id="${config.modeId}-difficulty" data-filter="difficulty">${optionList(difficulties, state.filters.difficulty, 'All difficulty')}</select>
            </div>
            <div class="field">
              <label for="${config.modeId}-urgency">Urgency</label>
              <select id="${config.modeId}-urgency" data-filter="urgency">${optionList(urgencies, state.filters.urgency, 'All urgency')}</select>
            </div>
            <div class="field">
              <label for="${config.modeId}-status">Status</label>
              <select id="${config.modeId}-status" data-filter="status">${optionList(statuses, state.filters.status, 'All statuses')}</select>
            </div>
            <div class="field">
              <label for="${config.modeId}-hub">Hub type</label>
              <select id="${config.modeId}-hub" data-filter="hubType">${optionList(hubTypes, state.filters.hubType, 'All hub types')}</select>
            </div>
            <div class="field">
              <label for="${config.modeId}-salary">Minimum salary</label>
              <select id="${config.modeId}-salary" data-filter="salaryMin">
                ${salarySteps.map(value => `<option value="${value}">${value ? `${formatNumber(value)}+` : 'Any salary'}</option>`).join('')}
              </select>
            </div>
            <button type="reset" class="pill-button">Reset filters</button>
          </form>
          <div class="timeline-panel">
            <div>
              <label for="${config.modeId}-timeline">Timeline</label>
              <input id="${config.modeId}-timeline" type="range" min="0" max="${timelinePeriods.length - 1}" value="0" data-action="timeline">
            </div>
            <button type="button" class="pill-button" data-action="play-timeline" aria-pressed="false">Play timeline</button>
            <p class="timeline-summary"></p>
          </div>
          <aside class="side-panel" aria-live="polite"></aside>
          <section class="decision-grid" aria-label="Decision support tools"></section>
        </aside>
      </div>
      <section class="data-section" aria-label="Visible location data">
        <div class="data-section-header">
          <div>
            <p class="eyebrow">Accessible data table</p>
            <h3>Visible job locations</h3>
          </div>
          <div class="data-section-actions">
            <p>Map visuals are supported by this keyboard-accessible table.</p>
            <button type="button" class="pill-button" data-action="export-shortlist">Export current shortlist</button>
          </div>
        </div>
        <div class="table-wrap"></div>
      </section>
    </div>
  `;

  const refs = {
    experience: root.querySelector('.experience'),
    summary: root.querySelector('.summary-grid'),
    filters: root.querySelector('.filter-panel'),
    timeline: root.querySelector('[data-action="timeline"]'),
    timelineSummary: root.querySelector('.timeline-summary'),
    decisions: root.querySelector('.decision-grid'),
    stage: root.querySelector('.stage'),
    tooltip: root.querySelector('.tooltip'),
    sidebar: root.querySelector('.control-sidebar'),
    panel: root.querySelector('.side-panel'),
    table: root.querySelector('.table-wrap')
  };

  const api = {
    get state() {
      return state;
    },
    get data() {
      return currentData;
    },
    selectItem(type, itemOrId, options = {}) {
      const id = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
      if (!id) return;
      state.selectedType = type;
      state.selectedId = id;
      state.timelinePlaying = false;
      stopTimeline();
      update();
      if (options.focus !== false && config.focusItem) config.focusItem(type, id, currentData, state);
    },
    clearSelection() {
      state.selectedType = null;
      state.selectedId = null;
      update();
      if (config.resetCamera) config.resetCamera(currentData, state);
    },
    setHover(type, id) {
      state.hoveredType = type;
      state.hoveredId = id;
      if (config.renderMap) config.renderMap(refs, currentData, state, api);
    },
    clearHover() {
      state.hoveredType = null;
      state.hoveredId = null;
      hideTooltip(refs);
      if (config.renderMap) config.renderMap(refs, currentData, state, api);
    },
    showTooltip(html, event) {
      showTooltip(refs, html, event);
    },
    hideTooltip() {
      hideTooltip(refs);
    },
    update
  };

  sidebarScroller = createSidebarScrollIndicator(refs.sidebar);
  bindCommonControls(root, refs, state, api, config);
  if (config.init) cleanup = config.init(refs, state, api);
  update();

  return () => {
    stopTimeline();
    if (sidebarScroller) sidebarScroller.destroy();
    if (cleanup) cleanup();
  };

  function update() {
    currentData = getVisibleData(state.filters, state.periodId);
    const selected = selectedItemFromState(currentData, state);
    if (!selected) {
      state.selectedId = null;
      state.selectedType = null;
    }
    renderSummary(refs.summary, getSummary(currentData));
    renderTimeline(refs, state, currentData);
    renderDecisionTools(refs.decisions, currentData, state);
    renderPanel(refs.panel, currentData, state, selectedItemFromState(currentData, state), config);
    renderTable(refs.table, currentData, state, api);
    updateFilterValues(refs.filters, state.filters);
    const pauseButton = root.querySelector('[data-action="pause-motion"]');
    pauseButton.textContent = state.paused ? 'Resume motion' : 'Pause motion';
    pauseButton.setAttribute('aria-pressed', String(state.paused));
    const playButton = root.querySelector('[data-action="play-timeline"]');
    playButton.textContent = state.timelinePlaying ? 'Pause timeline' : 'Play timeline';
    playButton.setAttribute('aria-pressed', String(state.timelinePlaying));
    bindDecisionTools(refs.decisions, currentData, state, api);
    bindDataActions(root, currentData, state, config);
    if (config.renderMap) config.renderMap(refs, currentData, state, api);
    if (sidebarScroller) sidebarScroller.update();
  }

  function stopTimeline() {
    if (timelineTimer) window.clearInterval(timelineTimer);
    timelineTimer = null;
    state.timelinePlaying = false;
  }

  function startTimeline() {
    stopTimeline();
    if (state.reduceMotion) return;
    state.timelinePlaying = true;
    timelineTimer = window.setInterval(() => {
      const currentIndex = timelinePeriods.findIndex(period => period.id === state.periodId);
      const next = (currentIndex + 1) % timelinePeriods.length;
      state.periodId = timelinePeriods[next].id;
      refs.timeline.value = String(next);
      update();
    }, 1800);
  }

  function bindCommonControls(container, refsForControls, stateForControls, apiForControls, configForControls) {
    refsForControls.filters.addEventListener('input', event => {
      const control = event.target.closest('[data-filter]');
      if (!control) return;
      stateForControls.filters[control.dataset.filter] = control.value;
      stateForControls.selectedId = null;
      stateForControls.selectedType = null;
      update();
    });
    refsForControls.filters.addEventListener('change', event => {
      const control = event.target.closest('[data-filter]');
      if (!control) return;
      stateForControls.filters[control.dataset.filter] = control.value;
      stateForControls.selectedId = null;
      stateForControls.selectedType = null;
      update();
    });
    refsForControls.filters.addEventListener('reset', event => {
      event.preventDefault();
      stateForControls.filters = getDefaultFilters();
      stateForControls.selectedId = null;
      stateForControls.selectedType = null;
      stateForControls.compareA = null;
      stateForControls.compareB = null;
      update();
    });
    container.querySelector('[data-action="reset-camera"]').addEventListener('click', () => {
      if (configForControls.resetCamera) configForControls.resetCamera(currentData, stateForControls);
      update();
    });
    container.querySelector('[data-action="clear-selection"]').addEventListener('click', apiForControls.clearSelection);
    container.querySelector('[data-action="pause-motion"]').addEventListener('click', () => {
      stateForControls.paused = !stateForControls.paused;
      update();
    });
    container.querySelector('[data-action="reduce-motion"]').addEventListener('change', event => {
      stateForControls.reduceMotion = event.target.checked;
      if (stateForControls.reduceMotion) {
        stateForControls.paused = true;
        stopTimeline();
      }
      update();
    });
    container.querySelector('[data-action="export-report"]').addEventListener('click', () => exportReport(configForControls, currentData, stateForControls));
    refsForControls.timeline.addEventListener('input', event => {
      stopTimeline();
      stateForControls.periodId = timelinePeriods[Number(event.target.value)]?.id || timelinePeriods[0].id;
      update();
    });
    container.querySelector('[data-action="play-timeline"]').addEventListener('click', () => {
      if (stateForControls.timelinePlaying) {
        stopTimeline();
        update();
      } else {
        startTimeline();
        update();
      }
    });
  }
}

function updateFilterValues(form, filters) {
  Object.entries(filters).forEach(([key, value]) => {
    const control = form.querySelector(`[data-filter="${key}"]`);
    if (control && control.value !== String(value)) control.value = String(value);
  });
}

function renderSummary(container, summary) {
  const cards = [
    ['Total open roles', formatNumber(summary.totalOpenRoles)],
    ['Active job locations', formatNumber(summary.activeLocations)],
    ['Highest demand city', summary.highestDemandCity],
    ['Hardest role to fill', summary.hardestRole],
    ['Fastest growing market', summary.fastestMarket],
    ['Avg applicants per role', formatNumber(summary.averageApplicantsPerRole)]
  ];
  container.innerHTML = cards.map(([label, value]) => `
    <article class="summary-card">
      <span>${escapeHTML(label)}</span>
      <strong>${escapeHTML(value)}</strong>
    </article>
  `).join('');
}

function renderTimeline(refs, state, data) {
  const index = timelinePeriods.findIndex(period => period.id === state.periodId);
  refs.timeline.value = String(Math.max(0, index));
  refs.timelineSummary.textContent = `${data.period.label}: ${data.period.summary}`;
}

function renderDecisionTools(container, data, state) {
  const ranked = getRankedMarkets(data);
  const riskQueue = getRiskQueue(data);
  const recommendations = getRecommendedActions(data);
  const locationOptions = data.visibleLocations
    .map(location => `<option value="${location.id}">${escapeHTML(location.city)}, ${escapeHTML(location.country)}</option>`)
    .join('');
  const compareA = data.visibleLocations.find(location => location.id === state.compareA) || data.visibleLocations[0] || null;
  const compareB = data.visibleLocations.find(location => location.id === state.compareB) || data.visibleLocations[1] || data.visibleLocations[0] || null;
  if (compareA) state.compareA = compareA.id;
  if (compareB) state.compareB = compareB.id;

  container.innerHTML = `
    <article class="decision-card decision-card-wide">
      <div class="decision-card-header">
        <div>
          <p class="eyebrow">Saved views</p>
          <h3>Filter presets</h3>
        </div>
        <span class="decision-note">Local demo presets</span>
      </div>
      <div class="preset-grid">
        ${filterPresets.map(preset => `
          <button type="button" class="preset-button" data-preset="${preset.id}">
            <strong>${escapeHTML(preset.label)}</strong>
            <span>${escapeHTML(preset.description)}</span>
          </button>
        `).join('')}
      </div>
    </article>

    <article class="decision-card">
      <div class="decision-card-header">
        <div>
          <p class="eyebrow">Compare</p>
          <h3>Two-market view</h3>
        </div>
      </div>
      ${data.visibleLocations.length ? `
        <div class="compare-controls">
          <label>Market A<select data-compare="a">${locationOptions}</select></label>
          <label>Market B<select data-compare="b">${locationOptions}</select></label>
        </div>
        <div class="compare-grid">
          ${compareA ? compareMarket(compareA) : ''}
          ${compareB ? compareMarket(compareB) : ''}
        </div>
      ` : '<p>No markets match the active filters.</p>'}
    </article>

    <article class="decision-card">
      <div class="decision-card-header">
        <div>
          <p class="eyebrow">Recommended actions</p>
          <h3>Next best moves</h3>
        </div>
      </div>
      <div class="action-list">
        ${recommendations.length ? recommendations.map(action => `
          <button type="button" class="action-card" data-location-action="${action.location.id}">
            <strong>${escapeHTML(action.title)}</strong>
            <span>${escapeHTML(action.reason)}</span>
          </button>
        `).join('') : '<p>No action cards match the active filters.</p>'}
      </div>
    </article>

    <article class="decision-card">
      <div class="decision-card-header">
        <div>
          <p class="eyebrow">Top hiring risks</p>
          <h3>Risk queue</h3>
        </div>
      </div>
      <div class="ranking-list">
        ${riskQueue.length ? riskQueue.map((location, index) => rankingRow(location, index, 'risk')).join('') : '<p>No risk queue items match the active filters.</p>'}
      </div>
    </article>

    <article class="decision-card decision-card-wide">
      <div class="decision-card-header">
        <div>
          <p class="eyebrow">Market ranking</p>
          <h3>Visible market leaderboard</h3>
        </div>
        <span class="decision-note">Demand, roles, supply gap</span>
      </div>
      <div class="ranking-list ranking-list-horizontal">
        ${ranked.length ? ranked.slice(0, 6).map((location, index) => rankingRow(location, index, 'market')).join('') : '<p>No ranked markets match the active filters.</p>'}
      </div>
    </article>
  `;

  container.querySelector('[data-compare="a"]')?.setAttribute('value', state.compareA || '');
  container.querySelector('[data-compare="b"]')?.setAttribute('value', state.compareB || '');
  const selectA = container.querySelector('[data-compare="a"]');
  const selectB = container.querySelector('[data-compare="b"]');
  if (selectA && state.compareA) selectA.value = state.compareA;
  if (selectB && state.compareB) selectB.value = state.compareB;
}

function bindDecisionTools(container, data, state, api) {
  container.querySelectorAll('[data-preset]').forEach(button => {
    button.addEventListener('click', () => {
      const preset = filterPresets.find(item => item.id === button.dataset.preset);
      if (!preset) return;
      state.filters = { ...getDefaultFilters(), ...preset.filters };
      state.selectedId = null;
      state.selectedType = null;
      state.compareA = null;
      state.compareB = null;
      api.update();
    });
  });
  container.querySelectorAll('[data-compare]').forEach(select => {
    select.addEventListener('change', () => {
      if (select.dataset.compare === 'a') state.compareA = select.value;
      else state.compareB = select.value;
      api.update();
    });
  });
  container.querySelectorAll('[data-location-action]').forEach(button => {
    button.addEventListener('click', () => api.selectItem('location', button.dataset.locationAction));
  });
}

function bindDataActions(root, data, state, config) {
  const button = root.querySelector('[data-action="export-shortlist"]');
  if (button) button.onclick = () => exportShortlist(config, data, state);
}

function compareMarket(location) {
  const supplyGap = Math.max(0, location.demandScore - location.supplyScore);
  return `
    <div class="compare-market">
      <strong>${escapeHTML(location.city)}</strong>
      <span>${escapeHTML(location.country)}</span>
      <dl>
        <div><dt>Demand</dt><dd>${location.demandScore}</dd></div>
        <div><dt>Supply gap</dt><dd>${supplyGap}</dd></div>
        <div><dt>Open roles</dt><dd>${formatNumber(location.openRoles)}</dd></div>
      </dl>
    </div>
  `;
}

function getRankedMarkets(data) {
  return [...data.visibleLocations].sort((a, b) => {
    const scoreA = a.demandScore * 1.4 + a.openRoles * 1.2 + Math.max(0, a.demandScore - a.supplyScore);
    const scoreB = b.demandScore * 1.4 + b.openRoles * 1.2 + Math.max(0, b.demandScore - b.supplyScore);
    return scoreB - scoreA;
  });
}

function getRiskQueue(data) {
  const difficultyRank = { Critical: 4, High: 3, Medium: 2, Low: 1 };
  return [...data.visibleLocations]
    .sort((a, b) => {
      const pressureA = (difficultyRank[a.hiringDifficulty] || 0) * 30 + Math.max(0, a.demandScore - a.supplyScore) + a.openRoles;
      const pressureB = (difficultyRank[b.hiringDifficulty] || 0) * 30 + Math.max(0, b.demandScore - b.supplyScore) + b.openRoles;
      return pressureB - pressureA;
    })
    .slice(0, 5);
}

function getRecommendedActions(data) {
  return getRiskQueue(data).slice(0, 3).map(location => {
    const supplyGap = Math.max(0, location.demandScore - location.supplyScore);
    const title = location.hiringDifficulty === 'Critical'
      ? `Prioritise ${location.city}`
      : `Improve ${location.city} funnel`;
    const reason = supplyGap > 25
      ? `${supplyGap}-point supply gap with ${formatNumber(location.openRoles)} open roles.`
      : `${formatNumber(location.openRoles)} open roles and ${location.trend} market movement.`;
    return { location, title, reason };
  });
}

function rankingRow(location, index, type) {
  const supplyGap = Math.max(0, location.demandScore - location.supplyScore);
  return `
    <button type="button" class="ranking-row" data-location-action="${location.id}">
      <span class="rank-number">${index + 1}</span>
      <span class="rank-copy">
        <strong>${escapeHTML(location.city)}</strong>
        <small>${escapeHTML(location.topCategory)} · ${type === 'risk' ? `${supplyGap} supply gap` : `${location.demandScore} demand`}</small>
      </span>
      <span class="rank-metric">${type === 'risk' ? escapeHTML(location.hiringDifficulty) : formatNumber(location.openRoles)}</span>
    </button>
  `;
}

function renderPanel(panel, data, state, selected, config) {
  if (!selected) {
    panel.innerHTML = `
      <div class="panel-card panel-card-accent">
        <p class="eyebrow">${escapeHTML(config.emptyEyebrow || 'Nothing selected')}</p>
        <h3>${escapeHTML(config.emptyTitle || 'Inspect the map')}</h3>
        <p>${escapeHTML(config.emptyText || 'Select a marker, route, hub, risk region, or table row to inspect details.')}</p>
      </div>
      <div class="panel-card">
        <h3>Current view</h3>
        <p>${escapeHTML(config.description)}</p>
      </div>
      <div class="panel-card">
        <h3>Visible data</h3>
        <div class="metric-grid">
          <div class="metric"><span>Locations</span><strong>${data.visibleLocations.length}</strong></div>
          <div class="metric"><span>Jobs</span><strong>${data.visibleJobs.length}</strong></div>
          <div class="metric"><span>Routes</span><strong>${data.visibleRoutes.length}</strong></div>
          <div class="metric"><span>Hubs</span><strong>${data.visibleHubs.length}</strong></div>
        </div>
      </div>
    `;
    return;
  }

  if (state.selectedType === 'route') {
    panel.innerHTML = routePanel(selected);
    return;
  }

  if (state.selectedType === 'hub') {
    panel.innerHTML = hubPanel(selected, data);
    return;
  }

  if (state.selectedType === 'risk') {
    panel.innerHTML = riskPanel(selected);
    return;
  }

  panel.innerHTML = locationPanel(selected, data);
}

function locationPanel(location, data) {
  const relatedJobs = data.visibleJobs.filter(job => job.locationId === location.id).slice(0, 5);
  const categories = [...new Set(relatedJobs.map(job => job.category))];
  return `
    <div class="panel-card panel-card-accent">
      <p class="eyebrow">Selected location</p>
      <h3>${escapeHTML(location.city)}, ${escapeHTML(location.country)}</h3>
      <p>${escapeHTML(location.insight)}</p>
      <div class="metric-grid">
        <div class="metric"><span>Demand</span><strong>${location.demandScore}</strong></div>
        <div class="metric"><span>Supply</span><strong>${location.supplyScore}</strong></div>
        <div class="metric"><span>Open roles</span><strong>${formatNumber(location.openRoles)}</strong></div>
        <div class="metric"><span>Applicants</span><strong>${formatNumber(location.applicants)}</strong></div>
      </div>
      <div class="chip-row">
        <span class="chip chip-${difficultyClass(location.hiringDifficulty)}">${escapeHTML(location.hiringDifficulty)} difficulty</span>
        <span class="chip">${escapeHTML(location.trend)} trend</span>
        <span class="chip">${formatMoney(location.averageSalary, location.currency)} avg salary</span>
      </div>
    </div>
    <div class="panel-card">
      <h3>Top categories</h3>
      <div class="chip-row">${(categories.length ? categories : [location.topCategory]).map(category => `<span class="chip">${escapeHTML(category)}</span>`).join('')}</div>
    </div>
    <div class="panel-card">
      <h3>Related jobs</h3>
      ${relatedJobs.length ? `<div class="job-list">${relatedJobs.map(job => jobListItem(job)).join('')}</div>` : '<p>No jobs in this region match the current filters.</p>'}
    </div>
  `;
}

function routePanel(route) {
  return `
    <div class="panel-card panel-card-accent">
      <p class="eyebrow">Selected route</p>
      <h3>${escapeHTML(route.fromCity)} to ${escapeHTML(route.toCity)}</h3>
      <p>${escapeHTML(route.insight)}</p>
      <div class="metric-grid">
        <div class="metric"><span>Category</span><strong>${escapeHTML(route.category)}</strong></div>
        <div class="metric"><span>Volume</span><strong>${formatNumber(route.volume)}</strong></div>
        <div class="metric"><span>Conversion</span><strong>${route.conversionRate}%</strong></div>
        <div class="metric"><span>Trend</span><strong>${escapeHTML(route.trend)}</strong></div>
      </div>
      <div class="chip-row">
        <span class="chip">${escapeHTML(route.status)}</span>
        <span class="chip">${escapeHTML(route.fromCountry)} origin</span>
        <span class="chip">${escapeHTML(route.toCountry)} destination</span>
      </div>
    </div>
  `;
}

function hubPanel(hub, data) {
  const relatedJobs = data.visibleJobs.filter(job => hub.connectedCities.includes(job.city) || job.city === hub.city).slice(0, 5);
  return `
    <div class="panel-card panel-card-accent">
      <p class="eyebrow">Selected hub</p>
      <h3>${escapeHTML(hub.city)}, ${escapeHTML(hub.country)}</h3>
      <p>${escapeHTML(hub.insight)}</p>
      <div class="metric-grid">
        <div class="metric"><span>Hub type</span><strong>${escapeHTML(hub.hubType)}</strong></div>
        <div class="metric"><span>Active roles</span><strong>${formatNumber(hub.activeRoles)}</strong></div>
        <div class="metric"><span>Candidate pool</span><strong>${formatNumber(hub.candidatePool)}</strong></div>
        <div class="metric"><span>Reliability</span><strong>${hub.reliabilityScore}</strong></div>
      </div>
      <div class="chip-row">${hub.connectedCities.map(city => `<span class="chip">${escapeHTML(city)}</span>`).join('')}</div>
    </div>
    <div class="panel-card">
      <h3>Related jobs</h3>
      ${relatedJobs.length ? `<div class="job-list">${relatedJobs.map(job => jobListItem(job)).join('')}</div>` : '<p>No hub jobs match the current filters.</p>'}
    </div>
  `;
}

function riskPanel(risk) {
  return `
    <div class="panel-card panel-card-accent">
      <p class="eyebrow">Selected demand record</p>
      <h3>${escapeHTML(risk.city)}, ${escapeHTML(risk.country)}</h3>
      <p>${escapeHTML(risk.reason)}</p>
      <div class="metric-grid">
        <div class="metric"><span>Demand</span><strong>${risk.demandScore}</strong></div>
        <div class="metric"><span>Supply</span><strong>${risk.supplyScore}</strong></div>
        <div class="metric"><span>Open roles</span><strong>${formatNumber(risk.openRoles)}</strong></div>
        <div class="metric"><span>Applicants</span><strong>${formatNumber(risk.applicants)}</strong></div>
      </div>
      <div class="chip-row">
        <span class="chip chip-${difficultyClass(risk.difficulty)}">${escapeHTML(risk.difficulty)}</span>
        <span class="chip">${escapeHTML(risk.severity)}</span>
        <span class="chip">${escapeHTML(risk.trend)}</span>
      </div>
    </div>
  `;
}

function jobListItem(job) {
  return `
    <article class="job-item">
      <strong>${escapeHTML(job.title)}</strong>
      <span>${escapeHTML(job.company)} · ${escapeHTML(job.category)}</span>
      <span>${formatSalaryRange(job)} · ${job.openRoles} roles · ${job.applicants} applicants</span>
    </article>
  `;
}

function renderTable(container, data, state, api) {
  const rows = [...data.visibleLocations].sort((a, b) => compareRows(a, b, state.sortKey, state.sortDir));
  if (!rows.length) {
    container.innerHTML = '<div class="empty-state">No matching job locations. Adjust filters or reset the view.</div>';
    return;
  }

  const headings = [
    ['city', 'City'],
    ['country', 'Country'],
    ['topCategory', 'Top category'],
    ['openRoles', 'Open roles'],
    ['applicants', 'Applicants'],
    ['demandScore', 'Demand'],
    ['supplyScore', 'Supply'],
    ['hiringDifficulty', 'Difficulty'],
    ['trend', 'Trend'],
    ['status', 'Status']
  ];

  container.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>${headings.map(([key, label]) => `<th scope="col"><button type="button" data-sort="${key}">${escapeHTML(label)}${state.sortKey === key ? ` <span aria-hidden="true">${state.sortDir === 'asc' ? 'up' : 'down'}</span>` : ''}</button></th>`).join('')}</tr>
      </thead>
      <tbody>
        ${rows.map(location => `
          <tr data-location="${location.id}" class="${state.selectedType === 'location' && state.selectedId === location.id ? 'is-selected' : ''}">
            <td><button type="button" class="table-city-button" data-location="${location.id}">${escapeHTML(location.city)}</button></td>
            <td>${escapeHTML(location.country)}</td>
            <td>${escapeHTML(location.topCategory)}</td>
            <td>${formatNumber(location.openRoles)}</td>
            <td>${formatNumber(location.applicants)}</td>
            <td><span class="score-badge">${location.demandScore}</span></td>
            <td><span class="score-badge">${location.supplyScore}</span></td>
            <td><span class="status-badge status-${difficultyClass(location.hiringDifficulty)}">${escapeHTML(location.hiringDifficulty)}</span></td>
            <td>${escapeHTML(location.trend)}</td>
            <td>${escapeHTML(location.status)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;

  container.querySelectorAll('[data-sort]').forEach(button => {
    button.addEventListener('click', () => {
      if (state.sortKey === button.dataset.sort) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      else {
        state.sortKey = button.dataset.sort;
        state.sortDir = 'desc';
      }
      api.update();
    });
  });

  container.querySelectorAll('tbody tr').forEach(row => {
    row.addEventListener('click', () => api.selectItem('location', row.dataset.location));
  });
  container.querySelectorAll('.table-city-button').forEach(button => {
    button.addEventListener('click', event => {
      event.stopPropagation();
      api.selectItem('location', button.dataset.location);
    });
  });
}

function compareRows(a, b, key, dir) {
  const left = a[key];
  const right = b[key];
  let result = 0;
  if (typeof left === 'number' && typeof right === 'number') result = left - right;
  else result = String(left).localeCompare(String(right));
  return dir === 'asc' ? result : -result;
}

function showTooltip(refs, html, event) {
  const rect = refs.stage.getBoundingClientRect();
  const x = clamp(event.clientX - rect.left, 156, rect.width - 156);
  const y = clamp(event.clientY - rect.top, 70, rect.height - 18);
  refs.tooltip.hidden = false;
  refs.tooltip.innerHTML = html;
  refs.tooltip.style.left = `${x}px`;
  refs.tooltip.style.top = `${y}px`;
}

function hideTooltip(refs) {
  refs.tooltip.hidden = true;
}

function exportReport(config, data, state) {
  const selected = selectedItemFromState(data, state);
  const report = {
    mode: config.title,
    activeFilters: state.filters,
    selectedItem: selected ? { type: state.selectedType, ...selected } : null,
    summaryMetrics: getSummary(data),
    visibleJobs: data.visibleJobs,
    visibleRoutes: data.visibleRoutes,
    timestamp: new Date().toISOString(),
    disclaimer: 'Sample report generated from local fake demo data. It is not production data and should not be used for real hiring decisions.'
  };
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `recruitment-map-report-${config.modeId}-${Date.now()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function exportShortlist(config, data, state) {
  const shortlist = {
    mode: config.title,
    activeFilters: state.filters,
    visibleLocationCount: data.visibleLocations.length,
    locations: data.visibleLocations.map(location => ({
      id: location.id,
      city: location.city,
      country: location.country,
      topCategory: location.topCategory,
      openRoles: location.openRoles,
      applicants: location.applicants,
      demandScore: location.demandScore,
      supplyScore: location.supplyScore,
      hiringDifficulty: location.hiringDifficulty,
      urgency: location.urgency,
      trend: location.trend,
      status: location.status,
      insight: location.insight
    })),
    timestamp: new Date().toISOString(),
    disclaimer: 'Sample shortlist generated from local fake demo data. It is not production data and should not be used for real hiring decisions.'
  };
  const blob = new Blob([JSON.stringify(shortlist, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `recruitment-shortlist-${config.modeId}-${Date.now()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function markerTooltip(location) {
  return `
    <strong>${escapeHTML(location.city)}, ${escapeHTML(location.country)}</strong>
    <span>Top category: ${escapeHTML(location.topCategory)}</span>
    <span>Open roles: ${formatNumber(location.openRoles)} · Applicants: ${formatNumber(location.applicants)}</span>
    <span>Demand ${location.demandScore} · Supply ${location.supplyScore}</span>
    <span>Difficulty: ${escapeHTML(location.hiringDifficulty)} · Trend ${escapeHTML(location.trend)}</span>
  `;
}

export function routeTooltip(route) {
  return `
    <strong>${escapeHTML(route.fromCity)} to ${escapeHTML(route.toCity)}</strong>
    <span>${escapeHTML(route.category)} · ${formatNumber(route.volume)} candidates</span>
    <span>${route.conversionRate}% conversion · ${escapeHTML(route.trend)}</span>
    <span>${escapeHTML(route.status)}</span>
  `;
}

export function hubTooltip(hub) {
  return `
    <strong>${escapeHTML(hub.city)} ${escapeHTML(hub.hubType)}</strong>
    <span>${formatNumber(hub.activeRoles)} active roles · ${formatNumber(hub.candidatePool)} candidates</span>
    <span>Reliability ${hub.reliabilityScore} · ${escapeHTML(hub.status)}</span>
  `;
}

export function riskTooltip(risk) {
  return `
    <strong>${escapeHTML(risk.city)}, ${escapeHTML(risk.country)}</strong>
    <span>${escapeHTML(risk.severity)} · ${escapeHTML(risk.difficulty)}</span>
    <span>Demand ${risk.demandScore} · Supply ${risk.supplyScore}</span>
    <span>${escapeHTML(risk.trend)}</span>
  `;
}

export function colourForDifficulty(value) {
  return statusColour(value);
}
