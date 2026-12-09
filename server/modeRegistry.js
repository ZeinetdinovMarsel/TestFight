'use strict';

const serverModes = new Map();

function registerServerMode(id, adapter) {
  serverModes.set(id, adapter);
}

function getServerMode(id) {
  return serverModes.get(id) || serverModes.get('arena') || null;
}

module.exports = { registerServerMode, getServerMode };
