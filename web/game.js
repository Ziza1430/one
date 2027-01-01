(() => {
  const assets = window.GAME_ASSETS || { characters: [], sounds: [] };
  const CHAR_DIR = "../assets/character/";
  const SOUND_DIR = "../assets/sound/";

  const state = {
    gold: 500,
    wave: 1,
    muted: false,
    auto: false,
    autoTimer: null,
    busy: false,
    owned: [],
    squad: [],
    playerUnits: [],
    enemyUnits: [],
    activeIndex: 0,
  };

  const els = {
    gold: document.getElementById("gold-display"),
    wave: document.getElementById("wave-display"),
    waveBanner: document.getElementById("wave-banner"),
    squadCount: document.getElementById("squad-count"),
    charCount: document.getElementById("char-count"),
    totalChars: document.getElementById("total-chars"),
    playerSide: document.getElementById("player-side"),
    enemySide: document.getElementById("enemy-side"),
    fxLayer: document.getElementById("fx-layer"),
    turnInfo: document.getElementById("turn-info"),
    log: document.getElementById("battle-log"),
    resultOverlay: document.getElementById("result-overlay"),
    resultTitle: document.getElementById("result-title"),
    resultDesc: document.getElementById("result-desc"),
    nextWaveBtn: document.getElementById("next-wave-btn"),
    btnAttack: document.getElementById("btn-attack"),
    btnSkill: document.getElementById("btn-skill"),
    btnHeal: document.getElementById("btn-heal"),
    btnAuto: document.getElementById("btn-auto"),
    btnReset: document.getElementById("btn-reset"),
    muteBtn: document.getElementById("mute-btn"),
    squadSlots: document.getElementById("squad-slots"),
    ownedGrid: document.getElementById("owned-grid"),
    galleryGrid: document.getElementById("gallery-grid"),
    gallerySearch: document.getElementById("gallery-search"),
    summon1: document.getElementById("btn-summon-1"),
    summon5: document.getElementById("btn-summon-5"),
    summonResult: document.getElementById("summon-result"),
  };

  function hashCode(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function makeUnitStats(file, waveScale = 1) {
    const h = hashCode(file);
    const maxHp = Math.round((240 + (h % 140)) * waveScale);
    const atk = Math.round((42 + (h % 28)) * waveScale);
    return {
      file,
      name: file.replace(".png", "").toUpperCase(),
      maxHp,
      hp: maxHp,
      atk,
      rage: 30,
      alive: true,
    };
  }

  function playSound(indexOffset = 0) {
    if (state.muted || !assets.sounds.length) return;
    const file = assets.sounds[indexOffset % assets.sounds.length];
    const audio = new Audio(SOUND_DIR + file);
    audio.volume = 0.25;
    audio.play().catch(() => {});
  }

  function addLog(msg) {
    const div = document.createElement("div");
    div.textContent = msg;
    els.log.prepend(div);
    while (els.log.children.length > 40) els.log.lastChild.remove();
  }

  function popText(sideEl, unitIdx, text, kind = "hit") {
    const card = sideEl.children[unitIdx];
    if (!card) return;
    const arenaRect = document.getElementById("arena").getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const pop = document.createElement("div");
    pop.className = `dmg-pop ${kind}`;
    pop.textContent = text;
    pop.style.left = `${cardRect.left - arenaRect.left + cardRect.width / 2 - 20}px`;
    pop.style.top = `${cardRect.top - arenaRect.top + 8}px`;
    els.fxLayer.appendChild(pop);
    setTimeout(() => pop.remove(), 920);
  }

  function animateUnit(sideEl, unitIdx, cls) {
    const card = sideEl.children[unitIdx];
    if (!card) return;
    card.classList.remove(cls);
    void card.offsetWidth;
    card.classList.add(cls);
    setTimeout(() => card.classList.remove(cls), 350);
  }

  function save() {
    try {
      localStorage.setItem(
        "pirate_legends_web_v1",
        JSON.stringify({ gold: state.gold, wave: state.wave, owned: state.owned, squad: state.squad })
      );
    } catch {}
  }

  function load() {
    try {
      const raw = localStorage.getItem("pirate_legends_web_v1");
      if (raw) {
        const d = JSON.parse(raw);
        if (typeof d.gold === "number") state.gold = d.gold;
        if (typeof d.wave === "number") state.wave = d.wave;
        if (Array.isArray(d.owned)) state.owned = d.owned.filter((f) => assets.characters.includes(f));
        if (Array.isArray(d.squad)) state.squad = d.squad.filter((f) => assets.characters.includes(f));
      }
    } catch {}
    if (!state.owned.length) {
      state.owned = assets.characters.slice(0, 6);
    }
    if (!state.squad.length) {
      state.squad = state.owned.slice(0, 3);
    }
  }

  function renderHud() {
    els.gold.textContent = state.gold;
    els.wave.textContent = state.wave;
    els.waveBanner.textContent = `ด่าน ${state.wave}${state.wave % 3 === 0 ? " • BOSS" : ""}`;
    els.squadCount.textContent = state.squad.length;
    els.charCount.textContent = assets.characters.length;
    els.totalChars.textContent = assets.characters.length;
    els.muteBtn.textContent = state.muted ? "🔇 ปิดเสียง" : "🔊 เสียง";
    els.btnAuto.textContent = `🤖 ออโต้: ${state.auto ? "เปิด" : "ปิด"}`;
    els.btnAuto.classList.toggle("on", state.auto);
  }

  function renderSide(container, units, isEnemy, activeIdx = -1) {
    container.innerHTML = "";
    units.forEach((u, idx) => {
      const div = document.createElement("div");
      div.className = `unit${u.alive ? "" : " dead"}${idx === activeIdx ? " active-turn" : ""}`;
      const hpPct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
      const ragePct = Math.max(0, Math.min(100, u.rage));
      div.innerHTML = `
        <img src="${CHAR_DIR}${u.file}" alt="${u.name}" loading="lazy" />
        <div class="unit-info">
          <div class="unit-name">${u.name}</div>
          <div class="bar hp ${isEnemy ? "enemy" : ""}"><span style="width:${hpPct}%"></span></div>
          <div class="bar rage"><span style="width:${ragePct}%"></span></div>
          <div class="unit-stats">HP ${u.hp}/${u.maxHp} • ATK ${u.atk} • Rage ${u.rage}</div>
        </div>
      `;
      container.appendChild(div);
    });
  }

  function getActiveUnit() {
    const aliveIdxs = state.playerUnits.map((u, i) => (u.alive ? i : -1)).filter((i) => i >= 0);
    if (!aliveIdxs.length) return -1;
    if (!state.playerUnits[state.activeIndex]?.alive) {
      state.activeIndex = aliveIdxs[0];
    }
    return state.activeIndex;
  }

  function renderBattle() {
    const act = getActiveUnit();
    renderSide(els.playerSide, state.playerUnits, false, act);
    renderSide(els.enemySide, state.enemyUnits, true, -1);
    const u = state.playerUnits[act];
    if (u && !state.busy) {
      els.turnInfo.textContent = `เทิร์นของ ${u.name} (Rage: ${u.rage})`;
      els.btnAttack.disabled = false;
      els.btnSkill.disabled = u.rage < 50;
      els.btnHeal.disabled = u.rage < 40;
    } else {
      els.btnAttack.disabled = true;
      els.btnSkill.disabled = true;
      els.btnHeal.disabled = true;
    }
  }

  function startWave() {
    state.busy = false;
    state.activeIndex = 0;
    els.resultOverlay.classList.add("hidden");
    state.playerUnits = state.squad.map((f) => makeUnitStats(f, 1 + (state.wave - 1) * 0.08));
    const enemyScale = 0.72 + (state.wave - 1) * 0.14;
    const isBoss = state.wave % 3 === 0;
    const pool = assets.characters.filter((f) => !state.squad.includes(f));
    const pick = () => pool[Math.floor(Math.random() * pool.length)] || assets.characters[0];
    state.enemyUnits = isBoss
      ? [makeUnitStats(pick(), enemyScale * 1.1), makeUnitStats(pick(), enemyScale * 1.6)]
      : [makeUnitStats(pick(), enemyScale), makeUnitStats(pick(), enemyScale), makeUnitStats(pick(), enemyScale)];
    els.log.innerHTML = "";
    addLog(`เริ่มด่าน ${state.wave}! พบศัตรู ${state.enemyUnits.length} ตัว`);
    renderHud();
    renderBattle();
  }

  function checkEnd() {
    const enemiesAlive = state.enemyUnits.some((u) => u.alive);
    const playersAlive = state.playerUnits.some((u) => u.alive);
    if (!enemiesAlive) {
      const reward = 100 + state.wave * 50;
      state.gold += reward;
      state.wave += 1;
      save();
      renderHud();
      els.resultTitle.textContent = "🎉 ชัยชนะ!";
      els.resultDesc.textContent = `ได้รับ +${reward} 🪙 เหรียญ • ปลดล็อกด่าน ${state.wave}`;
      els.nextWaveBtn.textContent = `ไปด่าน ${state.wave}`;
      els.resultOverlay.classList.remove("hidden");
      stopAuto();
      playSound(12);
      return true;
    }
    if (!playersAlive) {
      els.resultTitle.textContent = "💀 พ่ายแพ้";
      els.resultDesc.textContent = "ลองจัดทีมใหม่ หรือสุ่มตัวละครเพิ่มแล้วลุยอีกครั้ง!";
      els.nextWaveBtn.textContent = "เล่นด่านนี้ใหม่";
      els.resultOverlay.classList.remove("hidden");
      stopAuto();
      playSound(7);
      return true;
    }
    return false;
  }

  function advanceTurn() {
    const n = state.playerUnits.length;
    for (let k = 1; k <= n; k++) {
      const idx = (state.activeIndex + k) % n;
      if (state.playerUnits[idx].alive) {
        state.activeIndex = idx;
        break;
      }
    }
  }

  function enemyCounter() {
    const aliveEnemies = state.enemyUnits.map((u, i) => (u.alive ? i : -1)).filter((i) => i >= 0);
    const alivePlayers = state.playerUnits.map((u, i) => (u.alive ? i : -1)).filter((i) => i >= 0);
    if (!aliveEnemies.length || !alivePlayers.length) {
      state.busy = false;
      checkEnd();
      return;
    }
    const eIdx = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
    const pIdx = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
    const e = state.enemyUnits[eIdx];
    const p = state.playerUnits[pIdx];
    const dmg = Math.max(12, Math.round(e.atk * (0.85 + Math.random() * 0.35)));
    p.hp = Math.max(0, p.hp - dmg);
    p.rage = Math.min(100, p.rage + 15);
    if (p.hp === 0) p.alive = false;
    animateUnit(els.enemySide, eIdx, "lunge-left");
    animateUnit(els.playerSide, pIdx, "shake");
    popText(els.playerSide, pIdx, `-${dmg}`, "hit");
    addLog(`ศัตรู ${e.name} โจมตี ${p.name} -${dmg} HP`);
    playSound(3);
    renderBattle();
    if (!checkEnd()) {
      advanceTurn();
      state.busy = false;
      renderBattle();
      if (state.auto) {
        state.autoTimer = setTimeout(doAutoAction, 550);
      }
    }
  }

  function playerAction(type) {
    if (state.busy) return;
    const pIdx = getActiveUnit();
    if (pIdx < 0) return;
    const p = state.playerUnits[pIdx];
    const aliveEnemies = state.enemyUnits.map((u, i) => (u.alive ? i : -1)).filter((i) => i >= 0);
    if (!aliveEnemies.length) return;

    state.busy = true;
    renderBattle();

    if (type === "heal") {
      if (p.rage < 40) { state.busy = false; renderBattle(); return; }
      p.rage -= 40;
      state.playerUnits.forEach((u, i) => {
        if (!u.alive) return;
        const healAmt = Math.round(u.maxHp * 0.28);
        u.hp = Math.min(u.maxHp, u.hp + healAmt);
        popText(els.playerSide, i, `+${healAmt}`, "heal");
      });
      addLog(`${p.name} ใช้ฟื้นฟูทีม!`);
      playSound(10);
    } else if (type === "skill") {
      if (p.rage < 50) { state.busy = false; renderBattle(); return; }
      p.rage -= 50;
      animateUnit(els.playerSide, pIdx, "lunge-right");
      aliveEnemies.forEach((eIdx) => {
        const e = state.enemyUnits[eIdx];
        const dmg = Math.round(p.atk * (1.35 + Math.random() * 0.35));
        e.hp = Math.max(0, e.hp - dmg);
        if (e.hp === 0) e.alive = false;
        animateUnit(els.enemySide, eIdx, "shake");
        popText(els.enemySide, eIdx, `-${dmg}!`, "crit");
      });
      addLog(`🔥 ${p.name} ปล่อยท่าไม้ตายใส่ศัตรูทั้งทีม!`);
      playSound(5);
    } else {
      const eIdx = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
      const e = state.enemyUnits[eIdx];
      const crit = Math.random() < 0.22;
      const dmg = Math.round(p.atk * (crit ? 1.65 : 0.9 + Math.random() * 0.25));
      e.hp = Math.max(0, e.hp - dmg);
      if (e.hp === 0) e.alive = false;
      p.rage = Math.min(100, p.rage + 25);
      animateUnit(els.playerSide, pIdx, "lunge-right");
      animateUnit(els.enemySide, eIdx, "shake");
      popText(els.enemySide, eIdx, crit ? `CRIT -${dmg}` : `-${dmg}`, crit ? "crit" : "hit");
      addLog(`${p.name} โจมตี ${e.name} -${dmg} HP`);
      playSound(1);
    }

    renderBattle();
    if (!checkEnd()) {
      setTimeout(enemyCounter, 520);
    }
  }

  function doAutoAction() {
    if (!state.auto || state.busy) return;
    const pIdx = getActiveUnit();
    if (pIdx < 0) return;
    const p = state.playerUnits[pIdx];
    const lowHp = state.playerUnits.some((u) => u.alive && u.hp < u.maxHp * 0.45);
    if (lowHp && p.rage >= 40) playerAction("heal");
    else if (p.rage >= 50) playerAction("skill");
    else playerAction("attack");
  }

  function stopAuto() {
    state.auto = false;
    clearTimeout(state.autoTimer);
    renderHud();
  }

  function renderSquad() {
    els.squadSlots.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const file = state.squad[i];
      const div = document.createElement("div");
      div.className = "char-card selected";
      if (file) {
        div.innerHTML = `<img src="${CHAR_DIR}${file}" /><div class="cname">${file.replace(".png","").toUpperCase()}</div><div class="cmeta">ช่องที่ ${i + 1}</div>`;
      } else {
        div.innerHTML = `<div style="height:84px;display:grid;place-items:center;color:#92b2d4">ว่าง</div><div class="cname">ช่องที่ ${i + 1}</div>`;
      }
      els.squadSlots.appendChild(div);
    }

    els.ownedGrid.innerHTML = "";
    state.owned.forEach((file) => {
      const inSquad = state.squad.includes(file);
      const card = document.createElement("div");
      card.className = `char-card${inSquad ? " selected" : ""}`;
      card.innerHTML = `<img src="${CHAR_DIR}${file}" loading="lazy" /><div class="cname">${file.replace(".png","").toUpperCase()}</div><div class="cmeta">${inSquad ? "อยู่ในทีม" : "คลิกเพื่อเลือก"}</div>`;
      card.onclick = () => {
        if (inSquad) {
          if (state.squad.length > 1) state.squad = state.squad.filter((f) => f !== file);
        } else if (state.squad.length < 3) {
          state.squad.push(file);
        } else {
          state.squad[2] = file;
        }
        save();
        renderHud();
        renderSquad();
        startWave();
      };
      els.ownedGrid.appendChild(card);
    });
  }

  function summon(count, cost) {
    if (state.gold < cost) {
      els.summonResult.innerHTML = `<div style="color:#ff6b7a;font-weight:700">เหรียญไม่พอ! (ต้องการ ${cost} 🪙)</div>`;
      return;
    }
    state.gold -= cost;
    const locked = assets.characters.filter((f) => !state.owned.includes(f));
    els.summonResult.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const pool = locked.length ? locked : assets.characters;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const isNew = !state.owned.includes(pick);
      if (isNew) {
        state.owned.push(pick);
        const li = locked.indexOf(pick);
        if (li >= 0) locked.splice(li, 1);
      }
      const card = document.createElement("div");
      card.className = `char-card${isNew ? " selected" : ""}`;
      card.innerHTML = `<img src="${CHAR_DIR}${pick}" /><div class="cname">${pick.replace(".png","").toUpperCase()}</div><div class="cmeta">${isNew ? "✨ ใหม่!" : "ซ้ำ"}</div>`;
      els.summonResult.appendChild(card);
    }
    playSound(15);
    save();
    renderHud();
    renderSquad();
  }

  function renderGallery(filter = "") {
    const q = filter.trim().toLowerCase();
    const list = assets.characters.filter((f) => !q || f.toLowerCase().includes(q)).slice(0, 120);
    els.galleryGrid.innerHTML = "";
    list.forEach((file) => {
      const owned = state.owned.includes(file);
      const card = document.createElement("div");
      card.className = `char-card${owned ? "" : " locked"}`;
      card.innerHTML = `<img src="${CHAR_DIR}${file}" loading="lazy" /><div class="cname">${file.replace(".png","").toUpperCase()}</div><div class="cmeta">${owned ? "มีแล้ว" : "ยังไม่ปลดล็อก"}</div>`;
      els.galleryGrid.appendChild(card);
    });
  }

  // Tabs
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
    };
  });

  // Events
  els.btnAttack.onclick = () => playerAction("attack");
  els.btnSkill.onclick = () => playerAction("skill");
  els.btnHeal.onclick = () => playerAction("heal");
  els.btnReset.onclick = startWave;
  els.nextWaveBtn.onclick = startWave;
  els.muteBtn.onclick = () => { state.muted = !state.muted; renderHud(); };
  els.btnAuto.onclick = () => {
    state.auto = !state.auto;
    renderHud();
    if (state.auto && !state.busy) doAutoAction();
    else clearTimeout(state.autoTimer);
  };
  els.summon1.onclick = () => summon(1, 100);
  els.summon5.onclick = () => summon(5, 450);
  els.gallerySearch.oninput = (e) => renderGallery(e.target.value);

  // Boot
  load();
  renderHud();
  renderSquad();
  renderGallery();
  startWave();
})();
