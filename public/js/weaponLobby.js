(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, Shared } = App;
  const { WEAPONS } = Shared;

  function selectWeapon(weaponId, opts = {}) {
    if (state.isSpectator) return false;
    const w = WEAPONS.find(x => x.id === weaponId);
    if (!w) return false;
    state.myWeaponId = w.id;
    localStorage.setItem('pencil_weapon', w.id);
    renderWeaponCards();
    if (App.sendProfile) App.sendProfile();
    if (opts.scrollSelected) {
      const box = $('weaponsContainer');
      const activeCard = box && box.querySelector ? box.querySelector('.weapon-card.selected') : null;
      if (activeCard && typeof activeCard.scrollIntoView === 'function') {
        activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
    return true;
  }

  function renderWeaponCards() {
    const container = $('weaponsContainer');
    if (!container) return;
    container.replaceChildren();
    WEAPONS.forEach(w => {
      const card = document.createElement('div');
      card.className = 'weapon-card' + (w.id === state.myWeaponId ? ' selected' : '');
      card.title = w.specialDesc || '';
      card.innerHTML = `
        <canvas width="60" height="60" class="weapon-preview"></canvas>
        <div class="weapon-info">
          <span class="weapon-badge">${w.icon} ${w.badge}</span>
          <h4 class="weapon-name">${w.name}</h4>
          <div class="weapon-desc">${w.desc}</div>
          <div class="weapon-special">[!] [E] ${w.specialName}: <span style="font-weight:normal; color:#555;">${w.specialDesc}</span></div>
        </div>
      `;
      card.onclick = () => selectWeapon(w.id);
      container.appendChild(card);
      App.drawWeaponPreview(card.querySelector('canvas'), w.id, state.myColor);
    });
  }

  App.selectWeapon = selectWeapon;
  App.renderWeaponCards = renderWeaponCards;
})();
