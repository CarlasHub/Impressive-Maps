const advancedModule = exportName => import('./advanced-map-options/app.js').then(module => ({ mount: module[exportName] }));

const modules = {
  globe: () => import('./globe-three/app.js'),
  vector: () => import('./d3-vector-map/app.js'),
  atlas: () => import('./maplibre-style/app.js'),
  hologram: () => import('./canvas-command-map/app.js'),
  bubble: () => advancedModule('mountBubble'),
  choropleth: () => advancedModule('mountChoropleth'),
  hexbin: () => advancedModule('mountHexbin'),
  sankey: () => advancedModule('mountSankey'),
  timelapse: () => advancedModule('mountTimelapse'),
  comparison: () => advancedModule('mountComparison'),
  riskCommand: () => advancedModule('mountRiskCommand'),
  hubSpoke: () => advancedModule('mountHubSpoke'),
  smallMultiples: () => advancedModule('mountSmallMultiples'),
  salary: () => advancedModule('mountSalary'),
  remote: () => advancedModule('mountRemote'),
  funnel: () => advancedModule('mountFunnel')
};

let destroyCurrent = null;
const root = document.querySelector('#mapRoot');
const select = document.querySelector('#experienceSelect');
const modeCards = document.querySelectorAll('[data-experience-card]');

async function loadExperience(name) {
  if (destroyCurrent) destroyCurrent();
  destroyCurrent = null;
  select.value = name;
  modeCards.forEach(card => {
    const active = card.dataset.experienceCard === name;
    card.classList.toggle('is-active', active);
    card.setAttribute('aria-pressed', String(active));
  });
  root.innerHTML = '<div class="loading-card" role="status">Loading map experience...</div>';
  try {
    if (!modules[name]) throw new Error(`Unknown map experience: ${name}`);
    const module = await modules[name]();
    destroyCurrent = module.mount(root) || null;
  } catch (error) {
    root.innerHTML = `
      <div class="loading-card" role="alert">
        <div>
          <strong>Map experience failed to load.</strong>
          <p>Refresh the page or choose another map mode.</p>
        </div>
      </div>
    `;
  }
}

select.addEventListener('change', event => loadExperience(event.target.value));
modeCards.forEach(card => {
  card.addEventListener('click', () => loadExperience(card.dataset.experienceCard));
});
loadExperience(select.value);
