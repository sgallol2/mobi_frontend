// El build CSP expone la misma API que el paquete; solo cambia como carga su worker.
declare module 'maplibre-gl/dist/maplibre-gl-csp.js' {
  import maplibregl from 'maplibre-gl';
  export default maplibregl;
}
