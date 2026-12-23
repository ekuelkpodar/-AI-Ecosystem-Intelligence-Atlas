// Copies the MapLibre worker into /public so it is served same-origin (CSP worker-src 'self').
import fs from "node:fs";
const dest = "public/vendor/maplibre";
fs.mkdirSync(dest, { recursive: true });
fs.copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", `${dest}/maplibre-gl-worker.mjs`);
console.log("copied maplibre worker →", dest);
