(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, Shared } = App;
  const { PLAYER_COLORS } = Shared;

  let colorSendTimer = null;
  let weaponPreviewRaf = null;

  function randomInkHex() {
    const h = Math.floor(Math.random() * 360);
    const s = 68 + Math.random() * 26;
    const l = 34 + Math.random() * 20;
    const c = (1 - Math.abs((2 * l) / 100 - 1)) * (s / 100);
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l / 100 - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
      : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
  }

  function applySelectedColor(rawHex, opts = {}) {
    const { sendNow = true, syncInput = true } = opts;
    const normalized = Shared.normalizeHexColor(rawHex);
    if (!normalized) return;
    state.myColor = normalized;
    localStorage.setItem('pencil_color', normalized);
    renderColorSwatches(syncInput);
    if (!weaponPreviewRaf) {
      weaponPreviewRaf = requestAnimationFrame(() => {
        weaponPreviewRaf = null;
        if (App.renderWeaponCards) App.renderWeaponCards();
        if (App.renderRaceKarts) App.renderRaceKarts();
      });
    }
    if (sendNow) {
      clearTimeout(colorSendTimer);
      colorSendTimer = null;
      if (App.sendProfile) App.sendProfile();
    } else if (!colorSendTimer) {
      colorSendTimer = setTimeout(() => {
        colorSendTimer = null;
        if (App.sendProfile) App.sendProfile();
      }, 110);
    }
  }

  function renderColorSwatches(syncInput = true) {
    const box = $('colorSwatches');
    if (!box) return;
    box.replaceChildren();
    PLAYER_COLORS.forEach(c => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'color-dot' + (c === state.myColor ? ' selected' : '');
      dot.style.background = c;
      dot.title = c;
      dot.onclick = () => applySelectedColor(c, { sendNow: true, syncInput: true });
      box.appendChild(dot);
    });

    const isPreset = PLAYER_COLORS.includes(state.myColor);
    const customBtn = $('customColorBtn');
    const customPrev = $('customColorPreview');
    const customInput = $('inputCustomColor');
    const tag = $('colorCurrentTag');
    if (customBtn && customPrev) {
      customBtn.classList.toggle('selected', !isPreset);
      customPrev.style.background = isPreset ? 'rgba(255, 253, 244, 0.92)' : state.myColor;
      customPrev.textContent = isPreset ? '🎨' : '';
    }
    if (customInput && syncInput && customInput.value.toLowerCase() !== state.myColor) {
      customInput.value = state.myColor;
    }
    if (tag) {
      tag.textContent = state.myColor;
      tag.style.setProperty('--picked', state.myColor);
    }
  }

  Object.assign(App, { randomInkHex, applySelectedColor, renderColorSwatches });
})();
