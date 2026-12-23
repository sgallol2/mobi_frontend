/**
 * Copia el worker de MapLibre (build CSP) a public/vendor/ para servirlo sin pasar por Babel.
 * En iOS/Android el mapa corre en un componente DOM que Metro compila para Hermes: si MapLibre
 * arma su worker desde su propio codigo (build normal), ese codigo ya trae helpers de Babel que
 * no existen dentro del worker (`_wrapNativeSuper is not defined`). Corre en postinstall.
 */
const { copyFileSync, mkdirSync } = require('fs');
const { dirname, join } = require('path');

const pkg = dirname(require.resolve('maplibre-gl/package.json', { paths: [join(__dirname, '..')] }));
const target = join(__dirname, '..', 'public', 'vendor', 'maplibre-gl-csp-worker.js');
mkdirSync(dirname(target), { recursive: true });
copyFileSync(join(pkg, 'dist', 'maplibre-gl-csp-worker.js'), target);
console.log(`maplibre: worker copiado a ${target}`);
