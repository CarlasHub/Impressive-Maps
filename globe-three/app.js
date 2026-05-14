import { colourForDifficulty, createMapExperience, markerTooltip, routeTooltip } from '../shared/experience-ui.js';
import { flowRoutes } from '../shared/data.js';
import { latLngToSphere } from '../shared/map-utils.js';

export function mount(root) {
  let canvas;
  let ctx;
  let stage;
  let animation;
  let rotation = 210;
  let targetRotation = 210;
  let autoRotate = true;
  let speed = 0.045;
  let currentData = null;
  let currentState = null;
  const markerScreens = new Map();
  const routeScreens = new Map();

  const destroy = createMapExperience(root, {
    modeId: 'globe',
    eyebrow: 'Immersive globe',
    title: '3D global hiring demand',
    description: 'Rotating globe view for comparing job markets, hiring pressure, and candidate flow routes across global fake job data.',
    modeLabel: 'Canvas 3D globe',
    stageClass: 'globe-stage',
    emptyTitle: 'Inspect a global market',
    emptyText: 'Select a marker or animated route to lock details. Use filters to narrow the visible jobs, then use the table as the accessible alternative.',
    stageControls: `
      <button type="button" class="pill-button" data-globe-auto aria-pressed="true">Auto rotate</button>
      <button type="button" class="pill-button" data-globe-speed="slow" aria-pressed="true">Slow</button>
      <button type="button" class="pill-button" data-globe-speed="fast" aria-pressed="false">Fast</button>
    `,
    stageHTML: '<canvas class="map-canvas" aria-label="Interactive rotating global recruitment map"></canvas>',
    init(refs, state, api) {
      canvas = refs.stage.querySelector('canvas');
      ctx = canvas.getContext('2d');
      stage = refs.stage;
      currentState = state;

      function resize() {
        const rect = stage.getBoundingClientRect();
        const ratio = window.devicePixelRatio || 1;
        canvas.width = rect.width * ratio;
        canvas.height = rect.height * ratio;
        canvas.style.width = `${rect.width}px`;
        canvas.style.height = `${rect.height}px`;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        draw(api);
      }

      canvas.addEventListener('pointermove', event => {
        const hit = hitTest(event);
        if (!hit) {
          api.clearHover();
          canvas.style.cursor = 'default';
          return;
        }
        canvas.style.cursor = 'pointer';
        api.setHover(hit.type, hit.item.id);
        api.showTooltip(hit.type === 'route' ? routeTooltip(hit.item) : markerTooltip(hit.item), event);
      });

      canvas.addEventListener('pointerleave', () => {
        api.clearHover();
        canvas.style.cursor = 'default';
      });

      canvas.addEventListener('pointerdown', () => {
        autoRotate = false;
        refs.stage.querySelector('[data-globe-auto]')?.setAttribute('aria-pressed', 'false');
      });

      canvas.addEventListener('click', event => {
        const hit = hitTest(event);
        if (!hit) return;
        autoRotate = false;
        api.selectItem(hit.type, hit.item);
      });

      refs.stage.querySelector('[data-globe-auto]').addEventListener('click', event => {
        autoRotate = !autoRotate;
        event.currentTarget.setAttribute('aria-pressed', String(autoRotate));
      });

      refs.stage.querySelectorAll('[data-globe-speed]').forEach(button => {
        button.addEventListener('click', () => {
          speed = button.dataset.globeSpeed === 'fast' ? 0.16 : 0.045;
          refs.stage.querySelectorAll('[data-globe-speed]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
        });
      });

      window.addEventListener('resize', resize);
      resize();

      function loop() {
        draw(api);
        animation = requestAnimationFrame(loop);
      }
      loop();

      return () => {
        cancelAnimationFrame(animation);
        window.removeEventListener('resize', resize);
      };
    },
    renderMap(refs, data, state, api) {
      currentData = data;
      currentState = state;
      draw(api);
    },
    focusItem(type, id, data) {
      const item = type === 'route'
        ? data.visibleRoutes.find(route => route.id === id)
        : data.visibleLocations.find(location => location.id === id);
      if (!item) return;
      const lng = type === 'route' ? (item.fromLng + item.toLng) / 2 : item.lng;
      targetRotation = 90 - lng;
    },
    resetCamera() {
      targetRotation = 210;
      rotation = 210;
      autoRotate = true;
    }
  });

  return destroy;

  function draw(api) {
    if (!ctx || !currentData || !currentState) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const radius = Math.min(width, height) * 0.31;
    const cx = width * 0.5;
    const cy = height * 0.52;
    markerScreens.clear();
    routeScreens.clear();

    if (!currentState.paused && !currentState.reduceMotion) {
      if (autoRotate) targetRotation += speed;
      rotation += (targetRotation - rotation) * 0.045;
    }

    ctx.clearRect(0, 0, width, height);
    drawBackground(width, height);
    drawAura(cx, cy, radius);
    drawGlobe(cx, cy, radius);
    drawRoutes(cx, cy, radius);
    drawMarkers(cx, cy, radius);
    drawLegend(width, height);
    drawEmptyState(width, height);
  }

  function drawBackground(width, height) {
    const gradient = ctx.createRadialGradient(width * 0.5, height * 0.5, 40, width * 0.5, height * 0.5, Math.max(width, height));
    gradient.addColorStop(0, 'rgba(248,251,255,0.98)');
    gradient.addColorStop(0.55, 'rgba(224,236,255,0.88)');
    gradient.addColorStop(1, 'rgba(196,214,242,0.78)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < 120; i += 1) {
      const x = (i * 89 + rotation * 1.8) % width;
      const y = (i * 47) % height;
      ctx.fillStyle = `rgba(38,64,216,${0.04 + (i % 5) * 0.012})`;
      ctx.fillRect(x, y, 1.2, 1.2);
    }
    ctx.restore();
  }

  function drawAura(cx, cy, radius) {
    const gradient = ctx.createRadialGradient(cx, cy, radius * 0.3, cx, cy, radius * 1.9);
    gradient.addColorStop(0, 'rgba(56,189,248,0.2)');
    gradient.addColorStop(0.5, 'rgba(120,155,255,0.14)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGlobe(cx, cy, radius) {
    const gradient = ctx.createRadialGradient(cx - radius * 0.35, cy - radius * 0.44, radius * 0.08, cx, cy, radius);
    gradient.addColorStop(0, 'rgba(224,242,254,0.95)');
    gradient.addColorStop(0.18, 'rgba(56,189,248,0.58)');
    gradient.addColorStop(0.6, 'rgba(37,99,235,0.25)');
    gradient.addColorStop(1, 'rgba(15,23,42,0.96)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(186,230,253,0.62)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(226,232,240,0.13)';
    ctx.lineWidth = 1;
    for (let lat = -60; lat <= 60; lat += 20) {
      ctx.beginPath();
      for (let lng = -180; lng <= 180; lng += 4) {
        const point = project(lat, lng, cx, cy, radius);
        if (lng === -180) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      }
      ctx.stroke();
    }
    for (let lng = -180; lng <= 180; lng += 30) {
      ctx.beginPath();
      for (let lat = -80; lat <= 80; lat += 4) {
        const point = project(lat, lng, cx, cy, radius);
        if (lat === -80) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function project(lat, lng, cx, cy, radius) {
    const p = latLngToSphere(lat, lng, radius, rotation);
    return { x: cx + p.x, y: cy - p.y, z: p.z };
  }

  function isVisible(point) {
    return point.z > -radiusVisibility();
  }

  function radiusVisibility() {
    return 18;
  }

  function drawRoutes(cx, cy, radius) {
    currentData.visibleRoutes.forEach((route, index) => {
      const from = project(route.fromLat, route.fromLng, cx, cy, radius);
      const to = project(route.toLat, route.toLng, cx, cy, radius);
      if (!isVisible(from) || !isVisible(to)) return;
      const selected = currentState.selectedType === 'route' && currentState.selectedId === route.id;
      const related = currentState.selectedType !== 'location' ||
        currentState.selectedId === route.fromLocationId ||
        currentState.selectedId === route.toLocationId;
      const hovered = currentState.hoveredType === 'route' && currentState.hoveredId === route.id;
      const width = 1.2 + Math.min(5.4, route.volume / 42) + (selected ? 2 : 0);
      const alpha = selected || hovered ? 0.95 : related ? 0.5 : 0.15;
      const lift = Math.min(132, 42 + route.volume / 1.8);
      const midX = (from.x + to.x) / 2;
      const midY = (from.y + to.y) / 2 - lift;
      routeScreens.set(route.id, { route, from, to, mid: { x: midX, y: midY } });

      ctx.strokeStyle = `rgba(125,211,252,${alpha})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(midX, midY, to.x, to.y);
      ctx.stroke();

      if (!currentState.paused && !currentState.reduceMotion) {
        const progress = ((rotation * 0.004 + index * 0.17) % 1 + 1) % 1;
        const x = quadratic(from.x, midX, to.x, progress);
        const y = quadratic(from.y, midY, to.y, progress);
        ctx.fillStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.82)';
        ctx.beginPath();
        ctx.arc(x, y, selected ? 4.2 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function drawMarkers(cx, cy, radius) {
    currentData.visibleLocations.forEach(location => {
      const point = project(location.lat, location.lng, cx, cy, radius);
      if (!isVisible(point)) return;
      markerScreens.set(location.id, { location, point });
      const selected = currentState.selectedType === 'location' && currentState.selectedId === location.id;
      const hovered = currentState.hoveredType === 'location' && currentState.hoveredId === location.id;
      const filteredSelection = currentState.selectedType && !selected && !isRelatedToSelection(location);
      const colour = colourForDifficulty(location.hiringDifficulty);
      const size = 8 + Math.min(16, location.openRoles / 3.4);
      const alpha = filteredSelection ? 0.28 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `${colour}33`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, size * (selected ? 3.4 : hovered ? 3 : 2.3), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colour;
      ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.62)';
      ctx.lineWidth = selected ? 3 : 1.2;
      ctx.beginPath();
      ctx.arc(point.x, point.y, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#020617';
      ctx.font = '800 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(location.openRoles), point.x, point.y);
      if (selected || hovered) {
        drawLabel(location, point, colour);
      }
      ctx.restore();
    });
  }

  function drawLabel(location, point, colour) {
    const label = `${location.city} · ${location.demandScore}`;
    ctx.font = '800 13px Inter, sans-serif';
    const width = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.strokeStyle = colour;
    roundRect(point.x + 16, point.y - 34, width, 28, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#05092d';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, point.x + 27, point.y - 20);
  }

  function drawLegend(width, height) {
    const x = 24;
    const y = height - 130;
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    roundRect(x, y, 250, 104, 18);
    ctx.fill();
    ctx.fillStyle = '#05092d';
    ctx.font = '800 13px Inter, sans-serif';
    ctx.fillText('Marker size = open roles', x + 16, y + 28);
    ['Critical', 'High', 'Medium', 'Low'].forEach((label, index) => {
      ctx.fillStyle = colourForDifficulty(label);
      ctx.beginPath();
      ctx.arc(x + 22, y + 52 + index * 15, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#34435a';
      ctx.font = '700 11px Inter, sans-serif';
      ctx.fillText(label, x + 36, y + 56 + index * 15);
    });
  }

  function drawEmptyState(width, height) {
    if (currentData.visibleLocations.length) return;
    ctx.fillStyle = 'rgba(255,255,255,0.84)';
    roundRect(width / 2 - 190, height / 2 - 48, 380, 96, 22);
    ctx.fill();
    ctx.fillStyle = '#05092d';
    ctx.font = '800 16px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No matching job locations', width / 2, height / 2 - 10);
    ctx.fillStyle = '#34435a';
    ctx.font = '13px Inter, sans-serif';
    ctx.fillText('Adjust filters or reset the view.', width / 2, height / 2 + 16);
  }

  function isRelatedToSelection(location) {
    if (!currentState.selectedId) return true;
    if (currentState.selectedType === 'route') {
      const route = flowRoutes.find(item => item.id === currentState.selectedId);
      return route && (route.fromLocationId === location.id || route.toLocationId === location.id);
    }
    if (currentState.selectedType === 'location') return currentState.selectedId === location.id;
    return true;
  }

  function hitTest(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    let bestMarker = null;
    let markerDistance = Infinity;
    markerScreens.forEach(({ location, point }) => {
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance < markerDistance) {
        markerDistance = distance;
        bestMarker = location;
      }
    });
    if (bestMarker && markerDistance < 34) return { type: 'location', item: bestMarker };

    let bestRoute = null;
    let routeDistance = Infinity;
    routeScreens.forEach(({ route, from, to, mid }) => {
      for (let step = 0; step <= 1; step += 0.05) {
        const px = quadratic(from.x, mid.x, to.x, step);
        const py = quadratic(from.y, mid.y, to.y, step);
        const distance = Math.hypot(px - x, py - y);
        if (distance < routeDistance) {
          routeDistance = distance;
          bestRoute = route;
        }
      }
    });
    return bestRoute && routeDistance < 18 ? { type: 'route', item: bestRoute } : null;
  }

  function quadratic(a, b, c, t) {
    return (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
  }

  function roundRect(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }
}
