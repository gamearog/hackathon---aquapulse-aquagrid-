import L from 'leaflet';
import type { FeatureCollection } from 'geojson';

let dataRequest: Promise<FeatureCollection> | undefined;

function loadBasemap() {
  dataRequest ??= fetch('/maps/jabalpur-basemap.geojson')
    .then(response => {
      if (!response.ok) throw new Error('Could not load the Jabalpur basemap');
      return response.json() as Promise<FeatureCollection>;
    })
    .catch(error => {
      dataRequest = undefined;
      throw error;
    });
  return dataRequest;
}

export function mountJabalpurBasemap(map: L.Map, container: HTMLElement, onReady: () => void, onError: () => void) {
  const pane = map.createPane('cityCartography');
  pane.style.zIndex = '240';
  pane.style.pointerEvents = 'none';
  const renderer = L.canvas({ pane: 'cityCartography', padding: .25 });
  const labelPane = map.createPane('cityLabels');
  labelPane.style.zIndex = '300';
  labelPane.style.pointerEvents = 'none';
  let active = true;
  let features: L.GeoJSON | undefined;

  function styles(): L.StyleFunction {
    const palette = getComputedStyle(container);
    const local = palette.getPropertyValue('--map-road-local').trim();
    const secondary = palette.getPropertyValue('--map-road-secondary').trim();
    const primary = palette.getPropertyValue('--map-road-primary').trim();
    const water = palette.getPropertyValue('--map-water').trim();
    return feature => {
      const kind = feature?.properties.kind;
      if (kind === 'water') return { color: water, fillColor: water, weight: 1, fillOpacity: .65 };
      if (kind === 'river') return { color: water, weight: 3.3, opacity: .95 };
      if (kind === 'main') return { color: primary, weight: 2, opacity: .98 };
      if (kind === 'secondary') return { color: secondary, weight: 1.4, opacity: .89 };
      return { color: local, weight: .75, opacity: .62 };
    };
  }
  const observeTheme = new MutationObserver(() => features?.setStyle(styles()));
  observeTheme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  void loadBasemap().then(data => {
    if (!active) return;
    const options: L.GeoJSONOptions & L.PolylineOptions & { renderer: L.Renderer } = {
      renderer, pane: 'cityCartography', interactive: false, smoothFactor: 1.4, style: styles(),
      pointToLayer: (feature, coordinates) => {
        const label = document.createElement('span');
        label.textContent = typeof feature.properties.label === 'string' ? feature.properties.label : '';
        return L.marker(coordinates, {
          interactive: false, keyboard: false, pane: 'cityLabels',
          icon: L.divIcon({ className: 'ap-city-label', html: label, iconSize: [0, 0] }),
        });
      },
    };
    features = L.geoJSON(data, options).addTo(map);
    onReady();
  }).catch(() => { if (active) onError(); });

  return () => {
    active = false;
    observeTheme.disconnect();
  };
}

