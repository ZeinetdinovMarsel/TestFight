'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const srvDir = path.join(root, 'server');
const outPath = path.join(root, 'public', 'p2p-server-bundle.json');

function buildBundleData() {
  const files = fs.readdirSync(srvDir).filter(f => f.endsWith('.js')).sort();
  const modules = {};
  for (const f of files) {
    const key = './' + f.slice(0, -3);
    modules[key] = fs.readFileSync(path.join(srvDir, f), 'utf8').replace(/\r\n/g, '\n');
  }
  return { version: 1, count: files.length, modules };
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const nextJson = JSON.stringify(buildBundleData());
  if (checkOnly) {
    if (!fs.existsSync(outPath)) {
      console.error('Missing public/p2p-server-bundle.json');
      process.exit(1);
    }
    const cur = fs.readFileSync(outPath, 'utf8');
    if (cur !== nextJson) {
      console.error('public/p2p-server-bundle.json is out of sync with server/*.js');
      process.exit(1);
    }
    console.log('P2P server bundle is up to date.');
    return;
  }
  fs.writeFileSync(outPath, nextJson, 'utf8');
  console.log(`Built ${path.relative(root, outPath)} (${Math.round(Buffer.byteLength(nextJson) / 1024)} KB)`);
}

if (require.main === module) main();
module.exports = { buildBundleData };
