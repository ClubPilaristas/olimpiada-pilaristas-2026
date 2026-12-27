/**
 * Club Pilaristas · 47 Olimpiada Marianista (Vitoria-Gasteiz 2026)
 * Aplicación web responsive para familias y entrenadores.
 */

'use strict';

/* =========================================================================
 * CONFIGURACIÓN RÁPIDA (cambia el PIN de administrador aquí si lo deseas)
 * ========================================================================= */
const CONFIG = {
  ADMIN_PIN: '2026',
  DATA_URL: './data/partidos.json',
  OFFICIAL_URL:
    'https://olimpiadas.colegiosmarianistas.com/resultados/?vista=seguimiento&olim=47&calendario=vigente&favoritos=MAD',
  SCHOOL_CODE: 'MAD',
  DAYS: ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30'],
  DAY_LABELS: {
    '2026-12-27': 'Domingo 27 de diciembre',
    '2026-12-28': 'Lunes 28 de diciembre',
    '2026-12-29': 'Martes 29 de diciembre',
    '2026-12-30': 'Miércoles 30 de diciembre',
  },
  DAY_SHORT: {
    '2026-12-27': 'Dom 27',
    '2026-12-28': 'Lun 28',
    '2026-12-29': 'Mar 29',
    '2026-12-30': 'Mié 30',
  },
  SPORTS_MAP: {
    bc: 'Baloncesto',
    f7: 'Fútbol 7',
    vb: 'Voleibol',
  },
  STORAGE_KEYS: {
    ADMIN_SESSION: 'pilaristas_47_admin_unlocked',
    FAVORITES: 'pilaristas_47_fav_teams',
  },
};

/* =========================================================================
 * ESTADO GLOBAL
 * ========================================================================= */
const state = {
  dataset: null,
  cruces: Array.isArray(window.ENCUENTROS_CRUCE_MAD) ? window.ENCUENTROS_CRUCE_MAD : [],
  activeTab: 'calendario', // 'calendario' | 'cruces'
  favorites: loadFavorites(),
  spotlightOnlyFavs: false,
  filters: {
    sport: 'all', // 'all' | 'bc' | 'f7' | 'vb'
    onlyFavorites: false,
    teamId: 'all',
    cat: 'all',
    sex: 'all',
    day: 'all',
  },
};

let toastTimer = null;

/* =========================================================================
 * FAVORITOS («Mis equipos» en localStorage)
 * ========================================================================= */
function loadFavorites() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.FAVORITES);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.filter((v) => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEYS.FAVORITES, JSON.stringify(Array.from(state.favorites)));
  } catch {
    /* ignore storage quota errors */
  }
}

function toggleFavoriteTeam(teamId, teamLabel) {
  if (!teamId) return;
  if (state.favorites.has(teamId)) {
    state.favorites.delete(teamId);
    showToast(`Quitado de Mis equipos${teamLabel ? `: ${teamLabel}` : ''}`);
    if (state.favorites.size === 0) {
      state.filters.onlyFavorites = false;
      state.spotlightOnlyFavs = false;
    }
  } else {
    state.favorites.add(teamId);
    showToast(`Añadido a Mis equipos${teamLabel ? `: ${teamLabel}` : ''}`);
  }
  saveFavorites();
  renderStandings();
  renderSpotlight();
  renderMatches();
}

/* =========================================================================
 * UTILIDADES
 * ========================================================================= */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2400);
}

function isKnockoutPhase(phase) {
  return /(cuartos|semifinal|final|octavos|puesto|eliminatoria|cruce|consolaci)/i.test(
    String(phase || '')
  );
}

function getStatusPresentation(match) {
  const hasScore =
    Array.isArray(match.score) &&
    match.score.length === 2 &&
    match.score[0] !== null &&
    match.score[1] !== null &&
    match.score[0] !== '' &&
    match.score[1] !== '';

  if (match.status === 'live') {
    return { label: 'En directo', cls: 'status-live', scoreText: hasScore ? `${match.score[0]} - ${match.score[1]}` : '' };
  }
  if (match.status === 'scheduled_live') {
    return { label: 'En juego', cls: 'status-live', scoreText: hasScore ? `${match.score[0]} - ${match.score[1]}` : '' };
  }
  if (match.status === 'review') {
    return { label: 'Validando', cls: 'status-live', scoreText: hasScore ? `${match.score[0]} - ${match.score[1]}` : '' };
  }
  if (match.status === 'final' || hasScore) {
    if (!hasScore) {
      return { label: 'Finalizado', cls: 'status-final', scoreText: '' };
    }
    const s0 = Number(match.score[0]);
    const s1 = Number(match.score[1]);
    const scoreText = `${match.score[0]} - ${match.score[1]}`;
    if (Number.isFinite(s0) && Number.isFinite(s1) && (match.madIndex === 0 || match.madIndex === 1)) {
      const myScore = match.madIndex === 0 ? s0 : s1;
      const oppScore = match.madIndex === 0 ? s1 : s0;
      if (myScore > oppScore) return { label: 'Victoria', cls: 'status-win', scoreText };
      if (myScore < oppScore) return { label: 'Final', cls: 'status-loss', scoreText };
      return { label: 'Empate', cls: 'status-draw', scoreText };
    }
    return { label: 'Final', cls: 'status-final', scoreText };
  }
  if (match.status === 'unscheduled') {
    return { label: 'Sin horario', cls: 'status-pending', scoreText: '' };
  }
  return { label: 'Pendiente', cls: 'status-pending', scoreText: '' };
}

function makeSvgIcon(pathDefs, className) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.classList.add(className);
  pathDefs.forEach((def) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', def.tag);
    Object.entries(def.attrs).forEach(([k, v]) => node.setAttribute(k, v));
    svg.append(node);
  });
  return svg;
}

function makeVenuePinSvg() {
  return makeSvgIcon(
    [
      { tag: 'path', attrs: { d: 'M12 21s-7-6.1-7-11.2A7 7 0 0 1 19 9.8C19 14.9 12 21 12 21Z', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' } },
      { tag: 'circle', attrs: { cx: '12', cy: '9.8', r: '2.5', fill: 'currentColor' } },
    ],
    'venue-pin'
  );
}

function makeCalendarSvg() {
  return makeSvgIcon([
    { tag: 'rect', attrs: { x: '3.5', y: '5', width: '17', height: '15.5', rx: '2', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' } },
    { tag: 'path', attrs: { d: 'M8 3v4M16 3v4M3.5 10h17', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' } },
  ]);
}

function makeShareSvg() {
  return makeSvgIcon([
    { tag: 'circle', attrs: { cx: '18', cy: '5.5', r: '2.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' } },
    { tag: 'circle', attrs: { cx: '6', cy: '12', r: '2.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' } },
    { tag: 'circle', attrs: { cx: '18', cy: '18.5', r: '2.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' } },
    { tag: 'path', attrs: { d: 'M8.2 10.8l7.5-4.1M8.2 13.2l7.5 4.1', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' } },
  ]);
}

function makeMapsNavSvg() {
  return makeSvgIcon([
    { tag: 'path', attrs: { d: 'M12 21s-6.5-5.8-6.5-10.8a6.5 6.5 0 0 1 13 0C18.5 15.2 12 21 12 21Z', fill: 'none', stroke: 'currentColor', 'stroke-width': '2' } },
    { tag: 'circle', attrs: { cx: '12', cy: '10.2', r: '2.2', fill: 'currentColor' } },
  ]);
}

/* =========================================================================
 * ACCIONES DE TARJETA: CALENDARIO (.ics) Y COMPARTIR (WhatsApp / nativo)
 * ========================================================================= */
function icsEscape(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function madridLocalToUtcIcs(dateStr, addMinutes = 0) {
  // En diciembre en Madrid (CET) el desfase es UTC+1.
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m;
  const utcMs = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h) - 1, Number(mi) + addMinutes, 0);
  return new Date(utcMs).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function downloadMatchIcs(match) {
  const start = madridLocalToUtcIcs(match.date, 0);
  const end = madridLocalToUtcIcs(match.date, 60);
  if (!start || !end) {
    showToast('Este partido aún no tiene horario confirmado.');
    return;
  }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const names = Array.isArray(match.names) ? match.names.join(' – ') : `El Pilar vs ${match.rival || ''}`;
  const summary = `${names} · ${match.sport} ${match.category} ${match.sex === 'f' ? 'Fem.' : 'Masc.'}`;
  const location = [match.place, match.venueAddress].filter(Boolean).join(' - ');
  const description = [
    `47 Olimpiada Marianista (Vitoria-Gasteiz 2026)`,
    `${match.sport} · ${match.category} · ${match.gender}${match.phase ? ' · ' + match.phase : ''}`,
    match.mapsUrl ? `Mapa: ${match.mapsUrl}` : '',
    match.url ? `Ficha oficial: ${match.url}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Club Pilaristas//47 Olimpiada Marianista 2026//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:pilaristas-olim47-${match.id}@clubpilaristas`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${icsEscape(summary)}`,
    `LOCATION:${icsEscape(location)}`,
    `DESCRIPTION:${icsEscape(description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pilaristas-${match.dep}-${match.cat}${match.sex}-${match.id}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('Evento descargado para tu calendario.');
}

function downloadCruceIcs(cruce) {
  const start = madridLocalToUtcIcs(cruce.date, 0);
  const end = madridLocalToUtcIcs(cruce.date, 60);
  if (!start || !end) return;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const partnersText = cruce.partners.map((p) => `${p.school} (${p.team})`).join(' y ');
  const summary = `Encuentro cruce · ${cruce.teamShort} (${cruce.room})`;
  const location = `${cruce.venueName} - ${cruce.room}, ${cruce.venueAddress}`;
  const description = [
    '47 Olimpiada Marianista (Vitoria-Gasteiz 2026)',
    `Encuentro cruce · ${cruce.room}`,
    `Equipo: El Pilar (Madrid) · ${cruce.teamShort}`,
    `Os juntáis con: ${partnersText}`,
    `Mapa: ${cruce.mapsUrl}`,
  ].join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Club Pilaristas//47 Olimpiada Marianista 2026//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:pilaristas-olim47-${cruce.id}@clubpilaristas`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${icsEscape(summary)}`,
    `LOCATION:${icsEscape(location)}`,
    `DESCRIPTION:${icsEscape(description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pilaristas-${cruce.id}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('Encuentro cruce descargado para tu calendario.');
}

async function shareCruce(cruce) {
  const dayShort = CONFIG.DAY_SHORT[cruce.day] || cruce.day;
  const partnersText = cruce.partners.map((p) => `• ${p.school} (${p.team})`).join('\n');
  const text = [
    `🤝 Encuentro cruce · 47 Olimpiada Marianista`,
    `${dayShort} ${cruce.time} · ${cruce.room} (Colegio Santa María)`,
    `Nuestro equipo: ${cruce.teamShort}`,
    `Os juntáis con:`,
    partnersText,
    `📍 ${cruce.mapsUrl}`,
  ].join('\n');

  if (navigator.share) {
    try {
      await navigator.share({
        title: `Encuentro cruce · ${cruce.teamShort}`,
        text,
      });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast('Encuentro cruce copiado para WhatsApp.');
  } catch {
    showToast('No se pudo copiar automáticamente.');
  }
}

async function shareMatch(match) {
  const statusInfo = getStatusPresentation(match);
  const names = Array.isArray(match.names) ? match.names.join(' – ') : `El Pilar vs ${match.rival}`;
  const dayShort = CONFIG.DAY_SHORT[match.day] || match.day || '';
  const scoreLine = statusInfo.scoreText ? `Resultado: ${statusInfo.scoreText} (${statusInfo.label})` : `Estado: ${statusInfo.label}`;
  const text = [
    `🏀⚽🏐 47 Olimpiada Marianista · Club Pilaristas`,
    `${match.sport} · ${match.category} ${match.gender}${match.phase ? ' (' + match.phase + ')' : ''}`,
    `${names}`,
    `${dayShort} ${match.time || ''} · ${match.place || match.venueName || ''}`,
    scoreLine,
    match.mapsUrl ? `📍 Mapa: ${match.mapsUrl}` : '',
    match.url ? `🔗 ${match.url}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  if (navigator.share) {
    try {
      await navigator.share({
        title: `${names} · Club Pilaristas`,
        text,
      });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  try {
    await navigator.clipboard.writeText(text);
    showToast('Partido copiado. ¡Listo para pegar en WhatsApp!');
  } catch {
    showToast('No se pudo copiar automáticamente.');
  }
}

/* =========================================================================
 * CARGA DE DATOS
 * ========================================================================= */
async function loadOfficialDataset() {
  if (window.location.protocol !== 'file:') {
    try {
      const res = await fetch(`${CONFIG.DATA_URL}?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || !Array.isArray(data.matches)) {
        throw new Error('Formato de partidos.json no válido');
      }
      state.dataset = data;
      return data;
    } catch (err) {
      console.warn('No se pudo cargar data/partidos.json:', err.message);
    }
  }

  if (window.__PILARISTAS_FALLBACK__ && Array.isArray(window.__PILARISTAS_FALLBACK__.matches)) {
    state.dataset = window.__PILARISTAS_FALLBACK__;
    return state.dataset;
  }

  throw new Error('No se pudieron cargar los datos de partidos.');
}

/* =========================================================================
 * RENDERIZADO: CABECERA, SPOTLIGHT, CLASIFICACIONES, FILTROS Y TARJETAS
 * ========================================================================= */
function updateTimestamps() {
  const text =
    (state.dataset && (state.dataset.lastUpdatedText || state.dataset.lastUpdated)) || 'Sin datos';
  document.getElementById('last-updated-text').textContent = text;
  document.getElementById('footer-updated-text').textContent = text;
  const adminTs = document.getElementById('admin-updated-text');
  if (adminTs) adminTs.textContent = text;
}

function renderSpotlight() {
  const section = document.getElementById('next-slot-section');
  const track = document.getElementById('spotlight-track');
  const titleEl = document.getElementById('spotlight-title');
  const badgeEl = document.getElementById('spotlight-badge');
  const pulseEl = document.getElementById('spotlight-pulse');
  const favToggle = document.getElementById('spotlight-fav-toggle');
  const favToggleLabel = document.getElementById('spotlight-fav-toggle-label');

  const allMatches = (state.dataset && Array.isArray(state.dataset.matches)) ? state.dataset.matches : [];
  if (!allMatches.length) {
    section.hidden = true;
    return;
  }

  // Botón rápido para filtrar solo favoritos en la franja superior si existen
  if (state.favorites.size > 0) {
    favToggle.hidden = false;
    favToggle.classList.toggle('is-active', state.spotlightOnlyFavs);
    favToggle.setAttribute('aria-pressed', String(state.spotlightOnlyFavs));
    favToggleLabel.textContent = state.spotlightOnlyFavs ? 'Viendo mis equipos' : `Solo mis equipos (${state.favorites.size})`;
  } else {
    favToggle.hidden = true;
    state.spotlightOnlyFavs = false;
  }

  const pool = state.spotlightOnlyFavs
    ? allMatches.filter((m) => state.favorites.has(m.teamId))
    : allMatches;

  const live = pool
    .filter((m) => m.status === 'live' || m.status === 'scheduled_live' || m.status === 'review')
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.id - b.id);

  const upcoming = pool
    .filter((m) => m.status === 'next' && m.date && m.date.length >= 16)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);

  // Siempre incluimos la próxima franja horaria completa (sin cortar partidos simultáneos)
  let nextSlotMatches = [];
  let nextSlotLabel = '';
  if (upcoming.length > 0) {
    const slotKey = upcoming[0].date.slice(0, 16);
    nextSlotMatches = upcoming.filter((m) => m.date.slice(0, 16) === slotKey);
    const dayShort = CONFIG.DAY_SHORT[upcoming[0].day] || upcoming[0].day;
    nextSlotLabel = `${dayShort} · ${upcoming[0].time}`;
  }

  let items = [];
  let isLiveMode = false;
  if (live.length > 0) {
    isLiveMode = true;
    const seen = new Set(live.map((m) => m.id));
    items = [...live, ...nextSlotMatches.filter((m) => !seen.has(m.id))];
    titleEl.textContent = nextSlotMatches.length > 0 ? 'En juego y siguiente turno' : 'En juego ahora';
    badgeEl.textContent = `${live.length} en juego${nextSlotMatches.length ? ` · +${nextSlotMatches.length} a las ${upcoming[0].time}` : ''}`;
  } else if (nextSlotMatches.length > 0) {
    items = nextSlotMatches;
    titleEl.textContent = 'Próximos partidos';
    badgeEl.textContent = `${nextSlotLabel} · ${nextSlotMatches.length} ${nextSlotMatches.length === 1 ? 'partido' : 'partidos'}`;
  } else {
    // Torneo terminado o sin pendientes: mostrar los últimos resultados
    const finals = pool
      .filter((m) => m.status === 'final' || Array.isArray(m.score))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id)
      .slice(0, 4);
    items = finals;
    titleEl.textContent = 'Últimos resultados';
    badgeEl.textContent = `${finals.length} ${finals.length === 1 ? 'partido' : 'partidos'}`;
  }

  if (!items.length) {
    section.hidden = true;
    return;
  }

  pulseEl.classList.toggle('is-live', isLiveMode);
  track.replaceChildren();

  items.forEach((m) => {
    const card = el('article', 'spotlight-card');
    card.setAttribute('role', 'listitem');
    card.dataset.sport = m.dep;

    const top = el('div', 'spotlight-card-top');
    const shortTeam = `${m.sport} · ${m.category} ${m.sex === 'f' ? 'F' : 'M'}`;
    top.append(el('span', 'spotlight-sport', shortTeam));
    const isMatchLive = m.status === 'live' || m.status === 'scheduled_live' || m.status === 'review';
    const timeLabel = isMatchLive ? 'EN JUEGO' : `${CONFIG.DAY_SHORT[m.day] || ''} ${m.time || ''}`.trim();
    top.append(el('span', 'spotlight-time', timeLabel));

    const names = Array.isArray(m.names) ? m.names.join(' – ') : `El Pilar – ${m.rival}`;
    const matchup = el('div', 'spotlight-matchup', names);

    const bottom = el('div', 'spotlight-score-line');
    const venueLink = el('a', 'spotlight-venue', `📍 ${m.place || m.venueName || 'Ver mapa'}`);
    venueLink.href = m.mapsUrl || '#';
    venueLink.target = '_blank';
    venueLink.rel = 'noopener noreferrer';
    bottom.append(venueLink);

    const st = getStatusPresentation(m);
    if (st.scoreText) {
      bottom.append(el('span', 'spotlight-score', st.scoreText));
    }

    card.append(top, matchup, bottom);
    track.append(card);
  });

  section.hidden = false;
}

function renderStandings() {
  const container = document.getElementById('standings-list');
  if (!container) return;
  container.replaceChildren();

  const teams = (state.dataset && Array.isArray(state.dataset.teams)) ? state.dataset.teams : [];
  ['bc', 'f7', 'vb'].forEach((dep) => {
    const groupTeams = teams
      .filter((t) => t.dep === dep)
      .sort((a, b) => a.cat.localeCompare(b.cat) || a.sex.localeCompare(b.sex));
    if (!groupTeams.length) return;

    const block = el('div', 'standings-group-block');
    const heading = el('h4', 'standings-group-title');
    heading.append(el('span', `sport-dot dot-${dep}`));
    heading.append(el('span', '', `${CONFIG.SPORTS_MAP[dep]} (${groupTeams.length})`));

    const list = el('div', 'standings-list');
    groupTeams.forEach((t) => {
      const row = el('div', 'standing-item');
      const isFav = state.favorites.has(t.id);
      const starBtn = el('button', `star-btn${isFav ? ' is-fav' : ''}`, isFav ? '★' : '☆');
      starBtn.type = 'button';
      starBtn.setAttribute('aria-pressed', String(isFav));
      starBtn.setAttribute('aria-label', isFav ? `Quitar ${t.label} de Mis equipos` : `Añadir ${t.label} a Mis equipos`);
      starBtn.addEventListener('click', () => toggleFavoriteTeam(t.id, `${t.sport} ${t.category} ${t.sex === 'f' ? 'F' : 'M'}`));

      const link = el('a', 'standing-link', `${t.category} · ${t.gender}`);
      link.href = t.url || CONFIG.OFFICIAL_URL;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.title = `Abrir clasificación oficial: ${t.label}`;

      const tag = el('span', 'standing-group-tag', t.groupLabel || 'Oficial ›');
      row.append(starBtn, link, tag);
      list.append(row);
    });

    block.append(heading, list);
    container.append(block);
  });
}

function populateTeamSelect() {
  const select = document.getElementById('team-select');
  const previous = state.filters.teamId;
  select.replaceChildren();

  const teams = (state.dataset && Array.isArray(state.dataset.teams) ? state.dataset.teams : []).slice();
  const allOpt = el('option', '', `Todos los equipos de El Pilar (${teams.length})`);
  allOpt.value = 'all';
  select.append(allOpt);

  const counts = { bc: 0, f7: 0, vb: 0 };
  teams.forEach((t) => {
    if (counts[t.dep] !== undefined) counts[t.dep]++;
  });
  Object.entries(counts).forEach(([dep, n]) => {
    const badge = document.getElementById(`count-${dep}`);
    if (badge) badge.textContent = String(n);
  });

  ['bc', 'f7', 'vb'].forEach((dep) => {
    const groupTeams = teams
      .filter((t) => t.dep === dep)
      .sort((a, b) => a.cat.localeCompare(b.cat) || a.sex.localeCompare(b.sex));
    if (!groupTeams.length) return;
    const og = document.createElement('optgroup');
    og.label = CONFIG.SPORTS_MAP[dep] || dep;
    groupTeams.forEach((t) => {
      const groupInfo = t.groupLabel ? ` · ${t.groupLabel}` : '';
      const opt = el('option', '', `${t.category} ${t.gender}${groupInfo}`);
      opt.value = t.id;
      og.append(opt);
    });
    select.append(og);
  });

  if (previous !== 'all' && teams.some((t) => t.id === previous)) {
    select.value = previous;
  } else {
    select.value = 'all';
    state.filters.teamId = 'all';
  }
}

function getMatchesFiltered({ ignoreDay = false } = {}) {
  const all = (state.dataset && Array.isArray(state.dataset.matches)) ? state.dataset.matches : [];
  const { sport, onlyFavorites, teamId, cat, sex, day } = state.filters;

  return all.filter((m) => {
    if (sport !== 'all' && m.dep !== sport) return false;
    if (onlyFavorites && !state.favorites.has(m.teamId)) return false;
    if (teamId !== 'all' && m.teamId !== teamId) return false;
    if (cat !== 'all' && m.cat !== cat) return false;
    if (sex !== 'all' && m.sex !== sex) return false;
    if (!ignoreDay && day !== 'all' && m.day !== day) return false;
    return true;
  });
}

function getCrucesFiltered({ ignoreDay = false } = {}) {
  const { sport, onlyFavorites, teamId, cat, sex, day } = state.filters;
  return state.cruces.filter((c) => {
    if (sport !== 'all' && c.dep !== sport) return false;
    if (onlyFavorites && !state.favorites.has(c.teamId)) return false;
    if (teamId !== 'all' && c.teamId !== teamId) return false;
    if (cat !== 'all' && c.cat !== cat) return false;
    if (sex !== 'all' && c.sex !== sex) return false;
    if (!ignoreDay && day !== 'all' && c.day !== day) return false;
    return true;
  });
}

function updateDayCounts() {
  const baseMatches = getMatchesFiltered({ ignoreDay: true });
  const baseCruces = getCrucesFiltered({ ignoreDay: true });

  const totalMatches = (state.dataset && Array.isArray(state.dataset.matches)) ? state.dataset.matches.length : 0;
  document.getElementById('tab-count-calendario').textContent = String(totalMatches + state.cruces.length);
  document.getElementById('tab-count-cruces').textContent = String(state.cruces.length);

  if (state.activeTab === 'cruces') {
    document.getElementById('day-count-all').textContent = `${baseCruces.length} cruce${baseCruces.length === 1 ? '' : 's'}`;
    CONFIG.DAYS.forEach((day) => {
      const cCount = baseCruces.filter((c) => c.day === day).length;
      const node = document.getElementById(`day-count-${day}`);
      if (node) node.textContent = cCount > 0 ? `${cCount}` : '0';
    });
    return;
  }

  const allTotal = baseMatches.length + baseCruces.length;
  document.getElementById('day-count-all').textContent = `${allTotal} total`;

  CONFIG.DAYS.forEach((day) => {
    const mCount = baseMatches.filter((m) => m.day === day).length;
    const cCount = baseCruces.filter((c) => c.day === day).length;
    const node = document.getElementById(`day-count-${day}`);
    if (!node) return;
    if (mCount > 0 && cCount > 0) node.textContent = `${mCount}p · ${cCount}c`;
    else if (mCount > 0) node.textContent = `${mCount} part.`;
    else if (cCount > 0) node.textContent = `${cCount} cruce`;
    else node.textContent = '0';
  });
}

function syncFilterControlsUI() {
  document.querySelectorAll('.view-tab').forEach((btn) => {
    const active = state.activeTab === btn.dataset.tab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  document.querySelectorAll('[data-sport]').forEach((btn) => {
    const active = state.filters.sport === btn.dataset.sport;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  // Favoritos
  document.getElementById('count-fav').textContent = String(state.favorites.size);
  const favBtn = document.getElementById('fav-filter-btn');
  favBtn.classList.toggle('is-active', state.filters.onlyFavorites);
  favBtn.setAttribute('aria-pressed', String(state.filters.onlyFavorites));

  document.querySelectorAll('[data-cat]').forEach((btn) => {
    const active = state.filters.cat === btn.dataset.cat;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  document.querySelectorAll('[data-sex]').forEach((btn) => {
    const active = state.filters.sex === btn.dataset.sex;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  document.querySelectorAll('[data-day]').forEach((btn) => {
    const active = state.filters.day === btn.dataset.day;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  document.getElementById('team-select').value = state.filters.teamId;

  const hasCustomFilter =
    state.filters.sport !== 'all' ||
    state.filters.onlyFavorites ||
    state.filters.teamId !== 'all' ||
    state.filters.cat !== 'all' ||
    state.filters.sex !== 'all' ||
    state.filters.day !== 'all';
  document.getElementById('reset-filters-btn').hidden = !hasCustomFilter;
}

function renderMatchCard(match) {
  const isFav = state.favorites.has(match.teamId);
  const card = el('article', `match-card${isFav ? ' is-favorite' : ''}`);
  card.dataset.sport = match.dep;

  // Top row: sport + team + phase | time + star
  const top = el('div', 'match-card-top');
  const badges = el('div', 'match-badges');
  badges.append(el('span', 'badge-sport', match.sport));

  const teamShort = `${match.category} · ${match.sex === 'f' ? 'Fem.' : 'Masc.'}`;
  badges.append(el('span', 'badge-team', teamShort));

  if (match.phase) {
    const phaseCls = isKnockoutPhase(match.phase) ? 'badge-phase is-knockout' : 'badge-phase';
    badges.append(el('span', phaseCls, match.phase));
  }

  const topRight = el('div', 'match-top-right');
  const timeBox = el('div', 'match-time-box');
  timeBox.append(el('div', 'match-time', match.time || '—:—'));
  if (match.day && CONFIG.DAY_SHORT[match.day]) {
    timeBox.append(el('div', 'match-date-mini', CONFIG.DAY_SHORT[match.day]));
  }

  const starBtn = el('button', `star-btn${isFav ? ' is-fav' : ''}`, isFav ? '★' : '☆');
  starBtn.type = 'button';
  starBtn.title = isFav ? 'Quitar equipo de Mis equipos' : 'Guardar equipo en Mis equipos';
  starBtn.setAttribute('aria-pressed', String(isFav));
  starBtn.setAttribute('aria-label', starBtn.title);
  starBtn.addEventListener('click', () =>
    toggleFavoriteTeam(match.teamId, `${match.sport} ${match.category} ${match.sex === 'f' ? 'F' : 'M'}`)
  );

  topRight.append(timeBox, starBtn);
  top.append(badges, topRight);

  // Body: teams & score/status
  const body = el('div', 'match-body');
  const teamsWrap = el('div', 'match-teams');
  const names = Array.isArray(match.names) && match.names.length === 2
    ? match.names
    : ['El Pilar (Madrid)', match.rival || 'Por determinar'];

  names.forEach((name, idx) => {
    const isPilar = match.madIndex === idx || /el pilar/i.test(String(name));
    const row = el('div', `team-row ${isPilar ? 'is-pilar' : 'is-rival'}`);
    row.append(el('span', isPilar ? 'pilar-marker' : 'rival-marker'));
    row.append(el('span', 'team-name', name || 'Por determinar'));
    teamsWrap.append(row);
  });

  const statusInfo = getStatusPresentation(match);
  const scoreBox = el('div', 'score-box');
  if (statusInfo.scoreText) {
    scoreBox.append(el('div', 'score-value', statusInfo.scoreText));
  }
  scoreBox.append(el('span', `status-pill ${statusInfo.cls}`, statusInfo.label));
  body.append(teamsWrap, scoreBox);

  // Venue row
  const venueRow = el('div', 'match-venue-row');
  const venueLabel = el('span', 'venue-label');
  venueLabel.append(makeVenuePinSvg());
  venueLabel.append(el('span', 'venue-text', match.place || match.venueName || 'Sede por confirmar'));
  venueRow.append(venueLabel);

  const venueLinks = el('div', 'venue-links-group');
  if (match.venueKey === 'Colegio' || /^colegio/i.test(String(match.place || ''))) {
    const mapBtn = el('button', 'mini-map-btn', 'Plano ›');
    mapBtn.type = 'button';
    mapBtn.title = 'Ver plano de las instalaciones del colegio';
    mapBtn.addEventListener('click', openSchoolMap);
    venueLinks.append(mapBtn);
  }
  if (match.url && /^https?:\/\//i.test(match.url)) {
    const offLink = el('a', 'official-mini-link', 'Ficha ›');
    offLink.href = match.url;
    offLink.target = '_blank';
    offLink.rel = 'noopener noreferrer';
    venueLinks.append(offLink);
  }
  if (venueLinks.childElementCount > 0) {
    venueRow.append(venueLinks);
  }

  // Action bar: Cómo llegar | Calendario | Compartir
  const actions = el('div', 'match-actions');
  const mapsHref =
    match.mapsUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((match.venueName || match.place || '') + ' Vitoria-Gasteiz')}`;

  const mapsBtn = el('a', 'action-btn action-btn-maps');
  mapsBtn.href = mapsHref;
  mapsBtn.target = '_blank';
  mapsBtn.rel = 'noopener noreferrer';
  mapsBtn.title = match.venueAddress ? `Cómo llegar: ${match.venueAddress}` : 'Abrir sede en Google Maps';
  mapsBtn.append(makeMapsNavSvg(), el('span', '', 'Cómo llegar'));

  const calBtn = el('button', 'action-btn');
  calBtn.type = 'button';
  calBtn.title = 'Descargar evento para añadir al calendario del móvil';
  calBtn.append(makeCalendarSvg(), el('span', '', 'Calendario'));
  calBtn.addEventListener('click', () => downloadMatchIcs(match));

  const shareBtn = el('button', 'action-btn');
  shareBtn.type = 'button';
  shareBtn.title = 'Compartir partido por WhatsApp u otra app';
  shareBtn.append(makeShareSvg(), el('span', '', 'Compartir'));
  shareBtn.addEventListener('click', () => shareMatch(match));

  actions.append(mapsBtn, calBtn, shareBtn);

  card.append(top, body, venueRow, actions);
  return card;
}

function renderCruceCard(cruce) {
  const isFav = state.favorites.has(cruce.teamId);
  const card = el('article', `cruce-card${isFav ? ' is-favorite' : ''}`);
  card.dataset.sport = cruce.dep;

  const top = el('div', 'match-card-top');
  const badges = el('div', 'match-badges');
  badges.append(el('span', 'badge-cruce', 'Encuentro cruce'));
  badges.append(el('span', 'badge-room', cruce.room));

  const topRight = el('div', 'match-top-right');
  const timeBox = el('div', 'match-time-box');
  timeBox.append(el('div', 'match-time', cruce.time));
  if (cruce.day && CONFIG.DAY_SHORT[cruce.day]) {
    timeBox.append(el('div', 'match-date-mini', CONFIG.DAY_SHORT[cruce.day]));
  }

  const starBtn = el('button', `star-btn${isFav ? ' is-fav' : ''}`, isFav ? '★' : '☆');
  starBtn.type = 'button';
  starBtn.title = isFav ? 'Quitar equipo de Mis equipos' : 'Guardar equipo en Mis equipos';
  starBtn.setAttribute('aria-pressed', String(isFav));
  starBtn.setAttribute('aria-label', starBtn.title);
  starBtn.addEventListener('click', () =>
    toggleFavoriteTeam(cruce.teamId, `${cruce.sport} ${cruce.category} ${cruce.sex === 'f' ? 'F' : 'M'}`)
  );

  topRight.append(timeBox, starBtn);
  top.append(badges, topRight);

  const body = el('div', 'cruce-body');
  const oursWrap = el('div', 'cruce-team-ours');
  oursWrap.append(el('span', 'cruce-kicker', 'Vuestro equipo'));
  oursWrap.append(el('span', 'cruce-ours-name', `El Pilar · ${cruce.teamShort}`));

  const partnersWrap = el('div', 'cruce-partners');
  partnersWrap.append(el('span', 'cruce-kicker', 'Os juntáis con'));
  cruce.partners.forEach((p) => {
    const row = el('div', 'cruce-partner-row');
    row.append(el('span', 'cruce-partner-school', p.school));
    row.append(el('span', 'cruce-partner-team', p.team));
    partnersWrap.append(row);
  });

  body.append(oursWrap, partnersWrap);

  const venueRow = el('div', 'match-venue-row');
  const venueLabel = el('span', 'venue-label');
  venueLabel.append(makeVenuePinSvg());
  venueLabel.append(el('span', 'venue-text', `${cruce.venueName} · ${cruce.room}`));
  venueRow.append(venueLabel);
  const cruceMapBtn = el('button', 'mini-map-btn', 'Plano ›');
  cruceMapBtn.type = 'button';
  cruceMapBtn.title = 'Ver plano de las instalaciones del colegio';
  cruceMapBtn.addEventListener('click', openSchoolMap);
  venueRow.append(cruceMapBtn);

  const actions = el('div', 'match-actions');
  const mapsBtn = el('a', 'action-btn action-btn-maps');
  mapsBtn.href = cruce.mapsUrl;
  mapsBtn.target = '_blank';
  mapsBtn.rel = 'noopener noreferrer';
  mapsBtn.title = `Cómo llegar: ${cruce.venueAddress}`;
  mapsBtn.append(makeMapsNavSvg(), el('span', '', 'Cómo llegar'));

  const calBtn = el('button', 'action-btn');
  calBtn.type = 'button';
  calBtn.title = 'Descargar encuentro cruce para tu calendario';
  calBtn.append(makeCalendarSvg(), el('span', '', 'Calendario'));
  calBtn.addEventListener('click', () => downloadCruceIcs(cruce));

  const shareBtn = el('button', 'action-btn');
  shareBtn.type = 'button';
  shareBtn.title = 'Compartir encuentro cruce';
  shareBtn.append(makeShareSvg(), el('span', '', 'Compartir'));
  shareBtn.addEventListener('click', () => shareCruce(cruce));

  actions.append(mapsBtn, calBtn, shareBtn);
  card.append(top, body, venueRow, actions);
  return card;
}

function renderBalance() {
  const strip = document.getElementById('balance-strip');
  if (!strip) return;

  const allMatches = (state.dataset && Array.isArray(state.dataset.matches)) ? state.dataset.matches : [];
  if (!allMatches.length) {
    strip.hidden = true;
    return;
  }

  const list = getMatchesFiltered();
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let pending = 0;

  list.forEach((m) => {
    const hasScore =
      Array.isArray(m.score) &&
      m.score.length === 2 &&
      m.score[0] !== null &&
      m.score[1] !== null &&
      m.score[0] !== '' &&
      m.score[1] !== '';

    if (m.status === 'final') {
      if (hasScore && (m.madIndex === 0 || m.madIndex === 1)) {
        const s0 = Number(m.score[0]);
        const s1 = Number(m.score[1]);
        if (Number.isFinite(s0) && Number.isFinite(s1)) {
          const myScore = m.madIndex === 0 ? s0 : s1;
          const oppScore = m.madIndex === 0 ? s1 : s0;
          if (myScore > oppScore) wins++;
          else if (myScore < oppScore) losses++;
          else draws++;
        }
      }
    } else {
      pending++;
    }
  });

  document.getElementById('balance-wins').textContent = String(wins);
  document.getElementById('balance-draws').textContent = String(draws);
  document.getElementById('balance-losses').textContent = String(losses);
  document.getElementById('balance-pending').textContent = String(pending);

  const scopeEl = document.getElementById('balance-scope');
  const { sport, onlyFavorites, teamId, cat, sex, day } = state.filters;
  if (onlyFavorites) {
    scopeEl.textContent = `Mis equipos (${state.favorites.size})`;
  } else if (teamId !== 'all') {
    const t = (state.dataset.teams || []).find((item) => item.id === teamId);
    scopeEl.textContent = t ? `${t.sport} ${t.category[0]}${t.sex.toUpperCase()}` : 'Equipo';
  } else if (sport !== 'all' || cat !== 'all' || sex !== 'all' || day !== 'all') {
    scopeEl.textContent = 'Según filtros';
  } else {
    scopeEl.textContent = `El Pilar (${(state.dataset.teams || []).length || 13} eq.)`;
  }

  strip.hidden = false;
}

function renderMatches() {
  const container = document.getElementById('matches-container');
  const summary = document.getElementById('results-summary');
  updateDayCounts();
  syncFilterControlsUI();
  renderBalance();

  const isCrucesTab = state.activeTab === 'cruces';
  const filteredMatches = isCrucesTab ? [] : getMatchesFiltered();
  const filteredCruces = getCrucesFiltered();
  const totalMatches = (state.dataset && Array.isArray(state.dataset.matches)) ? state.dataset.matches.length : 0;

  if (state.filters.onlyFavorites && state.favorites.size === 0) {
    summary.textContent = 'Aún no tienes equipos favoritos';
    container.replaceChildren();
    const empty = el('div', 'empty-state');
    empty.append(el('h3', '', 'Guarda tus equipos con la estrella ★'));
    empty.append(el('p', '', 'Pulsa la estrella en cualquier partido, encuentro cruce o en «Clasificaciones de los 13 equipos» para ver aquí solo los tuyos con un toque.'));
    const btn = el('button', 'btn-primary', 'Ver todo');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      state.filters.onlyFavorites = false;
      renderMatches();
    });
    empty.append(btn);
    container.append(empty);
    return;
  }

  const combined = [
    ...filteredMatches.map((m) => ({ kind: 'match', data: m, day: m.day, date: m.date || '9999', sortId: m.id })),
    ...filteredCruces.map((c) => ({ kind: 'cruce', data: c, day: c.day, date: c.date || '9999', sortId: 900000 + Number(c.id.replace(/\D/g, '')) })),
  ];

  if (isCrucesTab) {
    summary.textContent =
      filteredCruces.length === state.cruces.length
        ? `Mostrando ${filteredCruces.length} encuentros cruce de El Pilar (Madrid)`
        : `Mostrando ${filteredCruces.length} de ${state.cruces.length} encuentros cruce`;
  } else {
    const parts = [];
    parts.push(`${filteredMatches.length} ${filteredMatches.length === 1 ? 'partido' : 'partidos'}`);
    if (filteredCruces.length > 0) {
      parts.push(`${filteredCruces.length} ${filteredCruces.length === 1 ? 'encuentro cruce' : 'encuentros cruce'}`);
    }
    const isFiltered = filteredMatches.length !== totalMatches || filteredCruces.length !== state.cruces.length;
    summary.textContent = `Mostrando ${parts.join(' + ')}${isFiltered ? ' (filtrado)' : ''}`;
  }

  container.replaceChildren();

  if (isCrucesTab) {
    const note = el('div', 'cruce-note');
    note.append(
      document.createTextNode('Todos los '),
      el('strong', '', 'encuentros cruce'),
      document.createTextNode(' de El Pilar (Madrid) se celebran en el colegio anfitrión ('),
      el('strong', '', 'Santa María Ikastetxea - Marianistas'),
      document.createTextNode(', C/ Luis Heintz, 5) en la clase indicada. También aparecen integrados en el calendario diario.')
    );
    container.append(note);
  }

  if (combined.length === 0) {
    const empty = el('div', 'empty-state');
    const isKnockoutDay = !isCrucesTab && (state.filters.day === '2026-12-29' || state.filters.day === '2026-12-30');
    empty.append(
      el(
        'h3',
        '',
        isCrucesTab
          ? 'No hay encuentros cruce con estos filtros'
          : isKnockoutDay
          ? 'Cruces clasificatorios pendientes de publicación'
          : 'No hay actividades con estos filtros'
      )
    );
    empty.append(
      el(
        'p',
        '',
        isCrucesTab
          ? 'Los equipos Juvenil no tienen encuentro cruce en el documento oficial; prueba a seleccionar Alevín, Cadete o limpiar los filtros.'
          : isKnockoutDay
          ? 'Los partidos de esta jornada dependen de los resultados de la fase de grupos y aparecerán en cuanto se publiquen.'
          : 'Prueba a cambiar el día, seleccionar más deportes o limpiar los filtros.'
      )
    );
    const btn = el('button', 'btn-secondary', 'Limpiar filtros');
    btn.type = 'button';
    btn.addEventListener('click', resetFilters);
    empty.append(btn);
    container.append(empty);
    return;
  }

  const grouped = new Map();
  combined.forEach((entry) => {
    const key = entry.day || 'sin-fecha';
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(entry);
  });

  const sortedDays = Array.from(grouped.keys()).sort();
  sortedDays.forEach((dayKey) => {
    const list = grouped.get(dayKey).sort((a, b) => a.date.localeCompare(b.date) || a.sortId - b.sortId);
    const groupEl = el('div', 'day-group');

    const header = el('div', 'day-group-header');
    const titleText = CONFIG.DAY_LABELS[dayKey] || 'Fecha por confirmar';
    header.append(el('h2', 'day-group-title', titleText));

    const mCnt = list.filter((e) => e.kind === 'match').length;
    const cCnt = list.filter((e) => e.kind === 'cruce').length;
    let badgeTxt = '';
    if (isCrucesTab) badgeTxt = `${cCnt} ${cCnt === 1 ? 'cruce' : 'cruces'}`;
    else if (mCnt > 0 && cCnt > 0) badgeTxt = `${mCnt} part. · ${cCnt} cruce${cCnt === 1 ? '' : 's'}`;
    else if (mCnt > 0) badgeTxt = `${mCnt} ${mCnt === 1 ? 'partido' : 'partidos'}`;
    else badgeTxt = `${cCnt} ${cCnt === 1 ? 'cruce' : 'cruces'}`;

    header.append(el('span', 'day-group-count', badgeTxt));

    const grid = el('div', 'matches-grid');
    list.forEach((entry) => {
      grid.append(entry.kind === 'cruce' ? renderCruceCard(entry.data) : renderMatchCard(entry.data));
    });

    groupEl.append(header, grid);
    container.append(groupEl);
  });
}

function resetFilters() {
  state.filters.sport = 'all';
  state.filters.onlyFavorites = false;
  state.filters.teamId = 'all';
  state.filters.cat = 'all';
  state.filters.sex = 'all';
  state.filters.day = 'all';
  renderMatches();
}

/* =========================================================================
 * PANEL DE ADMINISTRADOR (PIN + acceso directo GitHub Actions)
 * ========================================================================= */
function setAdminStatus(message, type = 'info') {
  const box = document.getElementById('admin-status-box');
  box.hidden = false;
  box.textContent = message;
  box.className = 'admin-status';
  if (type === 'ok') box.classList.add('is-ok');
  if (type === 'error') box.classList.add('is-error');
}

function openAdminFlow() {
  if (sessionStorage.getItem(CONFIG.STORAGE_KEYS.ADMIN_SESSION) === '1') {
    updateTimestamps();
    document.getElementById('admin-dialog').showModal();
    return;
  }
  const pinInput = document.getElementById('admin-pin-input');
  pinInput.value = '';
  document.getElementById('pin-error').hidden = true;
  document.getElementById('pin-dialog').showModal();
  setTimeout(() => pinInput.focus(), 60);
}

function refreshAllViews() {
  populateTeamSelect();
  renderStandings();
  updateTimestamps();
  renderSpotlight();
  renderMatches();
}

/* =========================================================================
 * EVENTOS E INICIALIZACIÓN
 * ========================================================================= */
function bindEvents() {
  // Pestañas principales: Calendario diario | Encuentros cruce
  document.querySelectorAll('.view-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      renderMatches();
    });
  });

  // Deportes (Todos + selección específica)
  document.querySelectorAll('[data-sport]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const selected = btn.dataset.sport;
      if (selected === 'all' || state.filters.sport === selected) {
        state.filters.sport = 'all';
      } else {
        state.filters.sport = selected;
      }
      state.filters.teamId = 'all';
      renderMatches();
    });
  });

  // Mis equipos (favoritos)
  document.getElementById('fav-filter-btn').addEventListener('click', () => {
    state.filters.onlyFavorites = !state.filters.onlyFavorites;
    if (state.filters.onlyFavorites) {
      state.filters.sport = 'all';
      state.filters.teamId = 'all';
      state.filters.cat = 'all';
      state.filters.sex = 'all';
    }
    renderMatches();
  });

  document.getElementById('spotlight-fav-toggle').addEventListener('click', () => {
    state.spotlightOnlyFavs = !state.spotlightOnlyFavs;
    renderSpotlight();
  });

  // Desplegable equipo exacto
  document.getElementById('team-select').addEventListener('change', (e) => {
    const val = e.target.value;
    state.filters.teamId = val;
    if (val !== 'all') {
      const [dep, cat, sex] = val.split(':');
      state.filters.sport = dep;
      state.filters.onlyFavorites = false;
      state.filters.cat = cat;
      state.filters.sex = sex;
    }
    renderMatches();
  });

  // Categoría
  document.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.cat = btn.dataset.cat;
      state.filters.teamId = 'all';
      renderMatches();
    });
  });

  // Género
  document.querySelectorAll('[data-sex]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.sex = btn.dataset.sex;
      state.filters.teamId = 'all';
      renderMatches();
    });
  });

  // Día
  document.querySelectorAll('[data-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filters.day = btn.dataset.day;
      renderMatches();
    });
  });

  document.getElementById('reset-filters-btn').addEventListener('click', resetFilters);

  document.getElementById('admin-trigger-btn').addEventListener('click', openAdminFlow);

  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.dataset.closeDialog);
      if (dlg && dlg.open) dlg.close();
    });
  });

  document.getElementById('pin-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('admin-pin-input');
    const err = document.getElementById('pin-error');
    if (String(input.value).trim() === String(CONFIG.ADMIN_PIN)) {
      sessionStorage.setItem(CONFIG.STORAGE_KEYS.ADMIN_SESSION, '1');
      document.getElementById('pin-dialog').close();
      updateTimestamps();
      document.getElementById('admin-dialog').showModal();
    } else {
      err.hidden = false;
      input.select();
    }
  });

  document.getElementById('btn-reload-repo').addEventListener('click', async () => {
    const btn = document.getElementById('btn-reload-repo');
    btn.disabled = true;
    try {
      await loadOfficialDataset();
      refreshAllViews();
      setAdminStatus(
        `Datos actualizados (${state.dataset.matches.length} partidos · ${state.dataset.lastUpdatedText}).`,
        'ok'
      );
    } catch (err) {
      setAdminStatus(`No se pudo recargar data/partidos.json: ${err.message}`, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('btn-admin-logout').addEventListener('click', () => {
    sessionStorage.removeItem(CONFIG.STORAGE_KEYS.ADMIN_SESSION);
    document.getElementById('admin-dialog').close();
  });
}

/* =========================================================================
 * PWA: INSTALACIÓN EN MÓVIL (Android/Chrome + guía iPhone Safari) + SERVICE WORKER
 * ========================================================================= */
let deferredInstallPrompt = null;

function isRunningStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isIosDevice() {
  const ua = window.navigator.userAgent || '';
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
  );
}

function setupPwaInstall() {
  // Registrar Service Worker para caché offline con prioridad de red (también en modo app instalada)
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker no registrado:', err.message);
      });
    });
  }

  const btn = document.getElementById('install-app-btn');
  if (!btn) return;

  // Si ya está instalada como app, ocultar el botón
  if (isRunningStandalone()) {
    btn.hidden = true;
    return;
  }

  // Mostrar botón discreto para móviles/navegadores cuando no está instalada
  btn.hidden = false;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    btn.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    btn.hidden = true;
    const dlg = document.getElementById('install-dialog');
    if (dlg && dlg.open) dlg.close();
    showToast('¡App NS Pilar - 47 OM instalada!');
  });

  btn.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      try {
        const result = await deferredInstallPrompt.userChoice;
        if (result && result.outcome === 'accepted') {
          btn.hidden = true;
        }
      } finally {
        deferredInstallPrompt = null;
      }
      return;
    }

    const iosGuide = document.getElementById('install-guide-ios');
    const genericGuide = document.getElementById('install-guide-generic');
    const ios = isIosDevice();
    iosGuide.hidden = !ios;
    genericGuide.hidden = ios;
    document.getElementById('install-dialog').showModal();
  });
}

const APP_PUBLIC_URL = 'https://clubpilaristas.github.io/olimpiada-pilaristas-2026/';
const APP_SHARE_TEXT =
  'Horarios, sedes, encuentros cruce y resultados de El Pilar (Club Pilaristas) en la 47 Olimpiada Marianista (Vitoria-Gasteiz 2026):';

function setupShareApp() {
  const openBtn = document.getElementById('share-app-btn');
  const dialog = document.getElementById('share-app-dialog');
  const copyBtn = document.getElementById('btn-copy-app-link');
  const nativeBtn = document.getElementById('btn-share-native');
  if (!openBtn || !dialog) return;

  openBtn.addEventListener('click', () => {
    dialog.showModal();
  });

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(APP_PUBLIC_URL);
        showToast('Enlace copiado. ¡Listo para pegar en WhatsApp!');
      } catch {
        showToast(APP_PUBLIC_URL);
      }
    });
  }

  if (nativeBtn) {
    if (!navigator.share) {
      nativeBtn.hidden = true;
      nativeBtn.parentElement.style.gridTemplateColumns = '1fr';
    }
    nativeBtn.addEventListener('click', async () => {
      try {
        await navigator.share({
          title: 'NS Pilar - 47 Olimpiada Marianista',
          text: APP_SHARE_TEXT,
          url: APP_PUBLIC_URL,
        });
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          showToast('No se pudo abrir el menú de compartir.');
        }
      }
    });
  }
}

function openSchoolMap() {
  const dlg = document.getElementById('map-dialog');
  if (dlg && !dlg.open) dlg.showModal();
}

function setupSchoolMap() {
  const dlg = document.getElementById('map-dialog');
  document.querySelectorAll('[data-open-school-map]').forEach((btn) => {
    btn.addEventListener('click', openSchoolMap);
  });
  if (dlg) {
    // Cerrar al tocar fuera de la tarjeta
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  }
}

function setupMedicalDialog() {
  const dlg = document.getElementById('medical-dialog');
  if (!dlg) return;
  document.querySelectorAll('[data-open-medical]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!dlg.open) dlg.showModal();
    });
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
}

let lastAutoRefreshMs = 0;

async function refreshPublishedData({ silent = false } = {}) {
  const btn = document.getElementById('topbar-refresh-btn');
  if (btn) {
    btn.disabled = true;
    btn.classList.add('is-spinning');
  }
  try {
    const prevUpdated = state.dataset ? state.dataset.lastUpdated : '';
    const data = await loadOfficialDataset();
    lastAutoRefreshMs = Date.now();
    refreshAllViews();
    if (!silent) {
      if (data.lastUpdated && data.lastUpdated !== prevUpdated) {
        showToast(`¡Nuevos datos cargados! (${data.lastUpdatedText})`);
      } else {
        showToast(`Al día (${data.lastUpdatedText || 'sin cambios'})`);
      }
    }
  } catch (err) {
    if (!silent) showToast('Sin conexión: mostrando datos guardados.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.classList.remove('is-spinning');
    }
  }
}

function setupAutoRefresh() {
  const btn = document.getElementById('topbar-refresh-btn');
  if (btn) {
    btn.addEventListener('click', () => refreshPublishedData({ silent: false }));
  }
  // Al volver a abrir la app desde segundo plano, comprobar si hay resultados nuevos
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastAutoRefreshMs > 60000) {
      refreshPublishedData({ silent: true });
    }
  });
}

async function init() {
  setupPwaInstall();
  setupShareApp();
  setupSchoolMap();
  setupMedicalDialog();
  setupAutoRefresh();
  bindEvents();
  try {
    await loadOfficialDataset();
    lastAutoRefreshMs = Date.now();
    refreshAllViews();

    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1') {
      openAdminFlow();
    }
  } catch (err) {
    const container = document.getElementById('matches-container');
    container.replaceChildren();
    const box = el('div', 'empty-state');
    box.append(el('h3', '', 'No se pudieron cargar los partidos'));
    box.append(el('p', '', err.message));
    const link = el('a', 'btn-official', 'Ver web oficial de seguimiento');
    link.href = CONFIG.OFFICIAL_URL;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    box.append(link);
    container.append(box);
  }
}

document.addEventListener('DOMContentLoaded', init);
