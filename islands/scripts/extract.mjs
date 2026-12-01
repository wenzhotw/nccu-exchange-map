import fs from 'node:fs';
import { feature } from 'topojson-client';
const topo = JSON.parse(fs.readFileSync(new URL('../node_modules/world-atlas/countries-50m.json', import.meta.url)));
const fc = feature(topo, topo.objects.countries);
// every country / region that has an NCCU partner school in the list, plus Taiwan
const DEFAULT = ['Taiwan', 'Japan', 'South Korea', 'Hong Kong', 'Vietnam', 'Thailand', 'Malaysia', 'Singapore', 'Indonesia',
  'Philippines', 'India', 'Turkey', 'United Kingdom', 'Ireland', 'France', 'Spain', 'Belgium', 'Netherlands', 'Germany',
  'Denmark', 'Norway', 'Sweden', 'Finland', 'Lithuania', 'Poland', 'Czechia', 'Austria', 'Hungary', 'Switzerland',
  'Liechtenstein', 'Italy', 'United States of America', 'Canada', 'Mexico', 'Peru', 'Chile'];
const want = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT;
if (want[0] === '--list') { console.log(fc.features.map(f => `${f.id}|${f.properties.name}`).join('\n')); process.exit(0); }
const out = { type: 'FeatureCollection', features: fc.features.filter(f => want.includes(f.properties.name)) };
fs.writeFileSync(new URL('../data/countries.geojson', import.meta.url), JSON.stringify(out));
console.log('wrote', out.features.length, 'of', want.length, out.features.map(f => f.properties.name).join(', '));
