const modules = {
  globe: () => import('./globe-three/app.js'),
  vector: () => import('./d3-vector-map/app.js'),
  atlas: () => import('./maplibre-style/app.js'),
  hologram: () => import('./canvas-command-map/app.js')
};

let destroyCurrent = null;
const root = document.querySelector('#mapRoot');
const select = document.querySelector('#experienceSelect');

async function loadExperience(name) {
  if (destroyCurrent) destroyCurrent();
  destroyCurrent = null;
  root.innerHTML = '<div class="loading-card" role="status">Loading map experience...</div>';
  try {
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
loadExperience(select.value);
