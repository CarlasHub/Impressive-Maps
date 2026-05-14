import { createMapExperience, markerTooltip, routeTooltip } from '../shared/experience-ui.js';
import { formatNumber, projectFlat, statusColour } from '../shared/map-utils.js';

export function mount(root) {
  let canvas;
  let ctx;
  let stage;
  let animation;
  let mode = 'flow';
  let speed = 1;
  let tick = 0;
  let currentData = null;
  let currentState = null;
  const markerScreens = new Map();
  const routeScreens = new Map();

  return createMapExperience(root, {
    modeId: 'hologram',
    eyebrow: 'Command radar',
    title: 'Animated candidate flow radar',
    description: 'Canvas command view for watching fake candidate flows between source and hiring markets, with route inspection and movement controls.',
    modeLabel: 'Canvas flow radar',
    stageClass: 'radar-stage',
    emptyTitle: 'Inspect movement and signal strength',
    emptyText: 'Select an animated route or city point to inspect source volume, conversion rate, demand, and related jobs.',
    stageControls: `
      <button type="button" class="pill-button" data-radar-mode="flow" aria-pressed="true">Flow</button>
      <button type="button" class="pill-button" data-radar-mode="risk" aria-pressed="false">Risk</button>
      <button type="button" class="pill-button" data-radar-mode="supply" aria-pressed="false">Supply</button>
      <button type="button" class="pill-button" data-radar-speed="slow" aria-pressed="false">Slow motion</button>
      <button type="button" class="pill-button" data-radar-speed="normal" aria-pressed="true">Normal speed</button>
    `,
    stageHTML: '<canvas class="map-canvas" aria-label="Animated candidate flow radar map"></canvas>',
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

      refs.stage.querySelectorAll('[data-radar-mode]').forEach(button => {
        button.addEventListener('click', () => {
          mode = button.dataset.radarMode;
          refs.stage.querySelectorAll('[data-radar-mode]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
          api.update();
        });
      });
      refs.stage.querySelectorAll('[data-radar-speed]').forEach(button => {
        button.addEventListener('click', () => {
          speed = button.dataset.radarSpeed === 'slow' ? 0.45 : 1;
          refs.stage.querySelectorAll('[data-radar-speed]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
        });
      });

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
      canvas.addEventListener('click', event => {
        const hit = hitTest(event);
        if (hit) api.selectItem(hit.type, hit.item);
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
    focusItem() {},
    resetCamera() {}
  });

  function draw() {
    if (!ctx || !currentData || !currentState) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    markerScreens.clear();
    routeScreens.clear();
    if (!currentState.paused && !currentState.reduceMotion) tick += 0.016 * speed;
    ctx.clearRect(0, 0, width, height);
    background(width, height);
    worldWire(width, height);
    drawFlows(width, height);
    drawMarkers(width, height);
    drawModePanel(width, height);
    drawEmpty(width, height);
  }

  function background(width, height) {
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.48, 20, width * 0.5, height * 0.5, Math.max(width, height) * 0.78);
    grad.addColorStop(0, 'rgba(248,251,255,0.98)');
    grad.addColorStop(0.45, 'rgba(224,236,255,0.9)');
    grad.addColorStop(1, 'rgba(197,216,244,0.84)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(64,88,128,0.12)';
    for (let x = -60; x < width + 80; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - 140, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 46) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  function worldWire(width, height) {
    ctx.save();
    ctx.translate(width * 0.5, height * 0.52);
    const scale = Math.min(width / 1100, height / 680);
    ctx.scale(scale, scale);
    const paths = [
      [[-470,-115],[-390,-210],[-220,-205],[-145,-118],[-215,-20],[-360,-35],[-500,-85]],
      [[-90,-120],[35,-220],[210,-170],[260,-48],[205,90],[15,65],[-105,-35]],
      [[270,-105],[395,-220],[520,-140],[500,30],[360,105],[260,15]],
      [[70,170],[180,150],[235,235],[145,300],[40,250]]
    ];
    ctx.strokeStyle = 'rgba(45,87,255,0.22)';
    ctx.lineWidth = 1.2;
    paths.forEach(points => {
      ctx.beginPath();
      points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.stroke();
    });
    ctx.restore();
  }

  function toCanvasPoint(item, width, height) {
    const point = projectFlat(item.lat, item.lng, 1100, 680);
    return { x: point.x / 1100 * width, y: point.y / 680 * height };
  }

  function drawFlows(width, height) {
    currentData.visibleRoutes.forEach((route, index) => {
      const from = toCanvasPoint({ lat: route.fromLat, lng: route.fromLng }, width, height);
      const to = toCanvasPoint({ lat: route.toLat, lng: route.toLng }, width, height);
      const selected = currentState.selectedType === 'route' && currentState.selectedId === route.id;
      const hovered = currentState.hoveredType === 'route' && currentState.hoveredId === route.id;
      const related = currentState.selectedType !== 'location' || currentState.selectedId === route.fromLocationId || currentState.selectedId === route.toLocationId;
      const alpha = selected || hovered ? 0.95 : related ? 0.48 : 0.14;
      const lift = 80 + Math.min(90, route.volume / 1.6);
      const c1 = { x: from.x, y: from.y - lift };
      const c2 = { x: to.x, y: to.y - lift };
      routeScreens.set(route.id, { route, from, to, c1, c2 });

      ctx.strokeStyle = mode === 'flow' ? `rgba(45,87,255,${alpha})` : `rgba(20,118,168,${alpha * 0.65})`;
      ctx.lineWidth = 1.2 + Math.min(6, route.volume / 42) + (selected ? 2 : 0);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, to.x, to.y);
      ctx.stroke();

      if (mode === 'flow' && !currentState.paused && !currentState.reduceMotion) {
        for (let pulse = 0; pulse < 2; pulse += 1) {
          const progress = (tick * 0.24 + index * 0.09 + pulse * 0.5) % 1;
          const point = cubicPoint(from, c1, c2, to, progress);
          ctx.fillStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.86)';
          ctx.beginPath();
          ctx.arc(point.x, point.y, selected ? 4.4 : 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  function drawMarkers(width, height) {
    currentData.visibleLocations.forEach(location => {
      const point = toCanvasPoint(location, width, height);
      markerScreens.set(location.id, { location, point });
      const selected = currentState.selectedType === 'location' && currentState.selectedId === location.id;
      const hovered = currentState.hoveredType === 'location' && currentState.hoveredId === location.id;
      const dimmed = currentState.selectedId && !selected && !isRelated(location);
      const value = mode === 'supply' ? location.supplyScore : mode === 'risk' ? location.demandScore - location.supplyScore + 55 : location.openRoles * 2;
      const radius = 12 + Math.min(38, Math.max(0, value) / 2.8);
      const colour = mode === 'supply' ? '#34d6a3' : mode === 'risk' ? statusColour(location.hiringDifficulty) : '#2d57ff';

      ctx.save();
      ctx.globalAlpha = dimmed ? 0.28 : 1;
      ctx.fillStyle = `${colour}22`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius + (selected ? 10 : hovered ? 6 : Math.sin(tick * 3 + radius) * 3), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffffff' : `${colour}aa`;
      ctx.lineWidth = selected ? 3 : 1.3;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = selected ? '#ffffff' : colour;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
      ctx.fill();
      if (selected || hovered || location.demandScore >= 86 || location.openRoles >= 10) {
        ctx.fillStyle = '#05092d';
        ctx.font = selected || hovered ? '900 13px Inter, sans-serif' : '800 11px Inter, sans-serif';
        ctx.fillText(`${location.city} ${mode === 'supply' ? location.supplyScore : mode === 'risk' ? location.demandScore : location.openRoles}`, point.x + 13, point.y - 12);
      }
      ctx.restore();
    });
  }

  function drawModePanel(width, height) {
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    roundRect(24, height - 136, 340, 108, 18);
    ctx.fill();
    ctx.fillStyle = '#05092d';
    ctx.font = '900 14px Inter, sans-serif';
    ctx.fillText(mode === 'flow' ? 'Candidate flow movement' : mode === 'risk' ? 'Demand minus supply pressure' : 'Available talent supply', 42, height - 102);
    ctx.fillStyle = '#34435a';
    ctx.font = '12px Inter, sans-serif';
    ctx.fillText('Line thickness = route volume. Moving points = flow direction.', 42, height - 76);
    ctx.fillText('Marker numbers update from filters and timeline period.', 42, height - 54);
  }

  function drawEmpty(width, height) {
    if (currentData.visibleLocations.length || currentData.visibleRoutes.length) return;
    ctx.fillStyle = 'rgba(255,255,255,0.84)';
    roundRect(width / 2 - 190, height / 2 - 48, 380, 96, 22);
    ctx.fill();
    ctx.fillStyle = '#05092d';
    ctx.font = '800 16px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No matching flows', width / 2, height / 2 - 10);
    ctx.fillStyle = '#34435a';
    ctx.font = '13px Inter, sans-serif';
    ctx.fillText('Adjust filters or reset the view.', width / 2, height / 2 + 16);
    ctx.textAlign = 'left';
  }

  function isRelated(location) {
    if (currentState.selectedType === 'route') {
      const route = currentData.visibleRoutes.find(item => item.id === currentState.selectedId);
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
    if (bestMarker && markerDistance < 32) return { type: 'location', item: bestMarker };

    let bestRoute = null;
    let routeDistance = Infinity;
    routeScreens.forEach(({ route, from, c1, c2, to }) => {
      for (let step = 0; step <= 1; step += 0.04) {
        const point = cubicPoint(from, c1, c2, to, step);
        const distance = Math.hypot(point.x - x, point.y - y);
        if (distance < routeDistance) {
          routeDistance = distance;
          bestRoute = route;
        }
      }
    });
    return bestRoute && routeDistance < 18 ? { type: 'route', item: bestRoute } : null;
  }

  function cubicPoint(a, b, c, d, t) {
    const mt = 1 - t;
    return {
      x: mt ** 3 * a.x + 3 * mt ** 2 * t * b.x + 3 * mt * t ** 2 * c.x + t ** 3 * d.x,
      y: mt ** 3 * a.y + 3 * mt ** 2 * t * b.y + 3 * mt * t ** 2 * c.y + t ** 3 * d.y
    };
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
