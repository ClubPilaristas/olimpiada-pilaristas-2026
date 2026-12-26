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
  OFFICIAL_SEARCH_INDEX_URL:
    'https://olimpiadas.colegiosmarianistas.com/wp-content/uploads/olimpiadas-wpcode/016-buscador-datos.php?edicion=47&calendario=vigente',
  SCHOOL_CODE: 'MAD',
  EDITION: 47,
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
  CATEGORIES_MAP: {
    a: 'Alevín',
    c: 'Cadete',
    j: 'Juvenil',
  },
  GENDER_MAP: {
    m: 'Masculino',
    f: 'Femenino',
  },
  VENUES_INFO: {
    Colegio: {
      name: 'Santa María Ikastetxea - Marianistas',
      address: 'Calle Luis Heintz, 5, 01008 Vitoria-Gasteiz',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=Colegio+Santa+Maria+Marianistas+Calle+Luis+Heintz+5+Vitoria-Gasteiz',
    },
    Salburua: {
      name: 'Centro Cívico Salburua',
      address: 'Avda. de Bratislava, 2, 01003 Vitoria-Gasteiz',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=Centro+Civico+Salburua+Avenida+Bratislava+2+Vitoria-Gasteiz',
    },
    Landázuri: {
      name: 'Polideportivo Landázuri',
      address: 'Calle Joaquín José Landázuri, 11, 01008 Vitoria-Gasteiz',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=Polideportivo+Landazuri+Calle+Joaquin+Jose+Landazuri+11+Vitoria-Gasteiz',
    },
    Iparralde: {
      name: 'Centro Cívico Iparralde',
      address: 'Plaza Zuberoa, 1, 01002 Vitoria-Gasteiz',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=Centro+Civico+Iparralde+Plaza+Zuberoa+1+Vitoria-Gasteiz',
    },
    'La Vitoriana': {
      name: 'Campo de Fútbol de La Vitoriana',
      address: 'Calle Urkiola Mendatearen, 01010 Vitoria-Gasteiz',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=Campo+de+Futbol+La+Vitoriana+Vitoria-Gasteiz',
    },
  },
  CORS_PROXIES: [
    (url) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
    (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    (url) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
  ],
  STORAGE_KEYS: {
    GH_CONFIG: 'pilaristas_47_gh_config',
    ADMIN_SESSION: 'pilaristas_47_admin_unlocked',
    CORS_PREVIEW: 'pilaristas_47_cors_preview',
    FAVORITES: 'pilaristas_47_fav_teams',
  },
};

/* =========================================================================
 * ESTADO GLOBAL
 * ========================================================================= */
const state = {
  dataset: null,
  isPreviewData: false,
  favorites: loadFavorites(),
  spotlightOnlyFavs: false,
  filters: {
    sports: new Set(['bc', 'f7', 'vb']), // selección múltiple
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

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatMadridDateTime(dateObj) {
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(dateObj);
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
async function loadOfficialDataset({ ignorePreview = false } = {}) {
  if (!ignorePreview) {
    try {
      const saved = localStorage.getItem(CONFIG.STORAGE_KEYS.CORS_PREVIEW);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.matches) && parsed.matches.length > 0) {
          state.dataset = parsed;
          state.isPreviewData = true;
          return parsed;
        }
      }
    } catch {
      localStorage.removeItem(CONFIG.STORAGE_KEYS.CORS_PREVIEW);
    }
  }

  if (window.location.protocol !== 'file:') {
    try {
      const res = await fetch(`${CONFIG.DATA_URL}?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || !Array.isArray(data.matches)) {
        throw new Error('Formato de partidos.json no válido');
      }
      state.dataset = data;
      state.isPreviewData = false;
      return data;
    } catch (err) {
      console.warn('No se pudo cargar data/partidos.json:', err.message);
    }
  }

  if (window.__PILARISTAS_FALLBACK__ && Array.isArray(window.__PILARISTAS_FALLBACK__.matches)) {
    state.dataset = window.__PILARISTAS_FALLBACK__;
    state.isPreviewData = false;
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

  const previewBanner = document.getElementById('preview-banner');
  const previewText = document.getElementById('preview-banner-text');
  if (state.isPreviewData) {
    previewBanner.hidden = false;
    previewText.textContent = `Vista previa local actualizada el ${text} (guardada en este navegador).`;
  } else {
    previewBanner.hidden = true;
  }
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
  const { sports, onlyFavorites, teamId, cat, sex, day } = state.filters;

  return all.filter((m) => {
    if (!sports.has(m.dep)) return false;
    if (onlyFavorites && !state.favorites.has(m.teamId)) return false;
    if (teamId !== 'all' && m.teamId !== teamId) return false;
    if (cat !== 'all' && m.cat !== cat) return false;
    if (sex !== 'all' && m.sex !== sex) return false;
    if (!ignoreDay && day !== 'all' && m.day !== day) return false;
    return true;
  });
}

function updateDayCounts() {
  const baseMatches = getMatchesFiltered({ ignoreDay: true });
  document.getElementById('day-count-all').textContent = `${baseMatches.length} part.`;

  CONFIG.DAYS.forEach((day) => {
    const count = baseMatches.filter((m) => m.day === day).length;
    const node = document.getElementById(`day-count-${day}`);
    if (node) node.textContent = count > 0 ? `${count} part.` : '0';
  });
}

function syncFilterControlsUI() {
  document.querySelectorAll('.sport-chip').forEach((btn) => {
    const active = state.filters.sports.has(btn.dataset.sport);
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  document.getElementById('sports-all-btn').hidden = state.filters.sports.size === 3;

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
    state.filters.sports.size < 3 ||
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

  if (match.url && /^https?:\/\//i.test(match.url)) {
    const offLink = el('a', 'official-mini-link', 'Ficha ›');
    offLink.href = match.url;
    offLink.target = '_blank';
    offLink.rel = 'noopener noreferrer';
    venueRow.append(offLink);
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

function renderMatches() {
  const container = document.getElementById('matches-container');
  const summary = document.getElementById('results-summary');
  updateDayCounts();
  syncFilterControlsUI();

  const filtered = getMatchesFiltered();
  const total = (state.dataset && Array.isArray(state.dataset.matches)) ? state.dataset.matches.length : 0;

  if (state.filters.onlyFavorites && state.favorites.size === 0) {
    summary.textContent = 'Aún no tienes equipos favoritos';
    container.replaceChildren();
    const empty = el('div', 'empty-state');
    empty.append(el('h3', '', 'Guarda tus equipos con la estrella ★'));
    empty.append(el('p', '', 'Pulsa la estrella en cualquier partido o en «Clasificaciones de los 13 equipos» para ver aquí solo los tuyos con un toque.'));
    const btn = el('button', 'btn-primary', 'Ver todos los partidos');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      state.filters.onlyFavorites = false;
      renderMatches();
    });
    empty.append(btn);
    container.append(empty);
    return;
  }

  if (state.filters.sports.size === 0) {
    summary.textContent = 'Ningún deporte seleccionado';
    container.replaceChildren();
    const empty = el('div', 'empty-state');
    empty.append(el('h3', '', 'Selecciona al menos un deporte'));
    empty.append(el('p', '', 'Puedes marcar Baloncesto, Fútbol 7, Voleibol o combinar los tres a la vez.'));
    const btn = el('button', 'btn-primary', 'Mostrar los 3 deportes');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      state.filters.sports = new Set(['bc', 'f7', 'vb']);
      renderMatches();
    });
    empty.append(btn);
    container.append(empty);
    return;
  }

  summary.textContent =
    filtered.length === total
      ? `Mostrando ${filtered.length} partidos`
      : `Mostrando ${filtered.length} de ${total} partidos`;

  container.replaceChildren();

  if (filtered.length === 0) {
    const empty = el('div', 'empty-state');
    const isKnockoutDay = state.filters.day === '2026-12-29' || state.filters.day === '2026-12-30';
    empty.append(
      el(
        'h3',
        '',
        isKnockoutDay
          ? 'Cruces clasificatorios pendientes de publicación'
          : 'No hay partidos con estos filtros'
      )
    );
    empty.append(
      el(
        'p',
        '',
        isKnockoutDay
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
  filtered.forEach((m) => {
    const key = m.day || 'sin-fecha';
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(m);
  });

  const sortedDays = Array.from(grouped.keys()).sort();
  sortedDays.forEach((dayKey) => {
    const list = grouped.get(dayKey).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.id - b.id);
    const groupEl = el('div', 'day-group');

    const header = el('div', 'day-group-header');
    const titleText = CONFIG.DAY_LABELS[dayKey] || 'Fecha por confirmar';
    header.append(el('h2', 'day-group-title', titleText));
    header.append(el('span', 'day-group-count', `${list.length} ${list.length === 1 ? 'partido' : 'partidos'}`));

    const grid = el('div', 'matches-grid');
    list.forEach((match) => grid.append(renderMatchCard(match)));

    groupEl.append(header, grid);
    container.append(groupEl);
  });
}

function resetFilters() {
  state.filters.sports = new Set(['bc', 'f7', 'vb']);
  state.filters.onlyFavorites = false;
  state.filters.teamId = 'all';
  state.filters.cat = 'all';
  state.filters.sex = 'all';
  state.filters.day = 'all';
  renderMatches();
}

/* =========================================================================
 * PARSER COMPATIBLE CON scraper.js (para respaldo por proxy CORS en navegador)
 * ========================================================================= */
function extractPhaseLabel(keywords, fallbackGroupLabel, rawMatch) {
  const candidates = [
    rawMatch.phase,
    rawMatch.round,
    rawMatch.stage,
    rawMatch.group_label,
    rawMatch.group,
    keywords,
  ]
    .filter(Boolean)
    .map(String);

  for (const text of candidates) {
    const ko = text.match(
      /(cuartos(?:\s+de\s+final)?|semifinal(?:es)?|gran\s+final|\bfinal\b|octavos(?:\s+de\s+final)?|3[ºoª]\s*y\s*4[ºoª](?:\s+puesto)?|5[ºoª]\s*y\s*6[ºoª](?:\s+puesto)?|7[ºoª]\s*y\s*8[ºoª](?:\s+puesto)?|puesto\s+\d+|consolaci[oó]n|eliminatoria|cruce[s]?|fase\s+final|play-?off)/i
    );
    if (ko) {
      const low = normalizeText(ko[1]);
      if (low === 'cuartos') return 'Cuartos de final';
      if (low === 'octavos') return 'Octavos de final';
      if (low.startsWith('semi')) return 'Semifinal';
      if (low === 'final' || low === 'gran final') return 'Final';
      if (low.startsWith('3')) return '3.º y 4.º puesto';
      if (low.startsWith('5')) return '5.º y 6.º puesto';
      if (low.startsWith('7')) return '7.º y 8.º puesto';
      return ko[1].charAt(0).toUpperCase() + ko[1].slice(1);
    }
    const gr = text.match(/grupo\s+(?:[uú]nico|[a-z0-9]+)/i);
    if (gr) return gr[0].replace(/^grupo/i, 'Grupo').replace(/unico/i, 'Único');
  }
  if (fallbackGroupLabel) return fallbackGroupLabel;
  return String(rawMatch.date || '').slice(0, 10) >= '2026-12-29'
    ? 'Fase eliminatoria / Cruces'
    : 'Fase de grupos';
}

function getVenueMeta(place) {
  const raw = String(place || '').trim();
  const parts = raw.split(/\s*[·•-]\s*/).map((p) => p.trim()).filter(Boolean);
  const venueKey = parts[0] || 'Por confirmar';
  const court = parts.slice(1).join(' · ');
  const normKey = normalizeText(venueKey);
  const matched = Object.entries(CONFIG.VENUES_INFO).find(
    ([k]) => normalizeText(k) === normKey || normKey.includes(normalizeText(k))
  );
  if (matched) {
    return {
      venueKey: matched[0],
      venueName: matched[1].name,
      venueAddress: matched[1].address,
      court,
      mapsUrl: matched[1].mapsUrl,
    };
  }
  return {
    venueKey,
    venueName: venueKey,
    venueAddress: 'Vitoria-Gasteiz',
    court,
    mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueKey + ' Vitoria-Gasteiz')}`,
  };
}

function parseOfficialHtmlToDataset(html, indexById) {
  const match = html.match(/<script[^>]*id=["']olwp-portada-data["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match || !match[1]) {
    throw new Error('No se encontró el bloque JSON oficial en la respuesta.');
  }
  const raw = JSON.parse(match[1].trim());
  if (!raw || !Array.isArray(raw.matches) || !Array.isArray(raw.teams)) {
    throw new Error('Formato inesperado en la web oficial.');
  }

  const teamGroupMap = new Map();
  const teams = raw.teams
    .filter((t) => t.school === CONFIG.SCHOOL_CODE)
    .map((t) => {
      const id = `${t.dep}:${t.cat}:${t.sex}`;
      teamGroupMap.set(id, t.group_label || (t.group ? `Grupo ${t.group}` : ''));
      return {
        id,
        school: t.school,
        dep: t.dep,
        sport: CONFIG.SPORTS_MAP[t.dep] || t.dep,
        cat: t.cat,
        category: CONFIG.CATEGORIES_MAP[t.cat] || t.cat,
        sex: t.sex,
        gender: CONFIG.GENDER_MAP[t.sex] || t.sex,
        label: t.label,
        group: t.group || '',
        groupLabel: t.group_label || '',
        url: t.url || '',
      };
    });

  const madMatches = raw.matches.filter(
    (m) =>
      (Array.isArray(m.teams) && m.teams.includes(CONFIG.SCHOOL_CODE)) ||
      (Array.isArray(m.names) && m.names.some((n) => /el pilar/i.test(String(n))))
  );
  if (madMatches.length === 0) {
    throw new Error('La respuesta oficial no contiene partidos de El Pilar (MAD).');
  }

  const matches = madMatches
    .map((m) => {
      const teamId = `${m.dep}:${m.cat}:${m.sex}`;
      const indexed = indexById ? indexById.get(Number(m.id)) : null;
      const phase = extractPhaseLabel(
        indexed ? `${indexed.keywords} ${indexed.detail}` : '',
        teamGroupMap.get(teamId) || '',
        m
      );
      const dateStr = String(m.date || '');
      const day = dateStr.length >= 10 ? dateStr.slice(0, 10) : '';
      const time = dateStr.length >= 16 ? dateStr.slice(11, 16) : '';
      const venue = getVenueMeta(m.place);
      const madIndex = Array.isArray(m.teams) ? m.teams.indexOf(CONFIG.SCHOOL_CODE) : -1;
      const names = Array.isArray(m.names) ? m.names.map((n) => String(n || 'Por determinar')) : ['Por determinar', 'Por determinar'];
      const rival = madIndex === 0 ? names[1] : madIndex === 1 ? names[0] : names.join(' – ');
      const score =
        Array.isArray(m.score) && m.score.length === 2 && m.score[0] !== null && m.score[1] !== null
          ? [m.score[0], m.score[1]]
          : null;

      return {
        id: Number(m.id),
        teamId,
        teams: Array.isArray(m.teams) ? m.teams : [],
        names,
        rival,
        madIndex,
        dep: m.dep,
        sport: CONFIG.SPORTS_MAP[m.dep] || m.dep,
        cat: m.cat,
        category: CONFIG.CATEGORIES_MAP[m.cat] || m.cat,
        sex: m.sex,
        gender: CONFIG.GENDER_MAP[m.sex] || m.sex,
        teamLabel: m.label || '',
        phase,
        date: dateStr,
        day,
        time,
        timeLabel: m.time || (day && time ? `${day.slice(8, 10)}/${day.slice(5, 7)} ${time}` : 'Horario pendiente'),
        place: m.place || '',
        venueKey: venue.venueKey,
        venueName: venue.venueName,
        venueAddress: venue.venueAddress,
        court: venue.court,
        mapsUrl: venue.mapsUrl,
        status: m.status || (score ? 'final' : 'next'),
        score,
        url: m.url || CONFIG.OFFICIAL_URL,
      };
    })
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.id - b.id);

  const now = new Date();
  return {
    edition: Number(raw.edition) || CONFIG.EDITION,
    schoolCode: CONFIG.SCHOOL_CODE,
    schoolName: 'Colegio Nuestra Señora del Pilar (Madrid)',
    clubName: 'Club Pilaristas',
    sourceUrl: CONFIG.OFFICIAL_URL,
    lastUpdated: now.toISOString(),
    lastUpdatedText: formatMadridDateTime(now),
    schools: Array.isArray(raw.schools) ? raw.schools : [],
    venues: CONFIG.VENUES_INFO,
    teams,
    matches,
  };
}

async function fetchViaCorsProxies(targetUrl) {
  let lastError = null;
  for (const buildProxy of CONFIG.CORS_PROXIES) {
    const proxied = buildProxy(targetUrl);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16000);
      const res = await fetch(proxied, { signal: controller.signal, cache: 'no-store' });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (text && text.length > 200) return text;
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(
    `Ningún proxy CORS respondió (${lastError ? lastError.message : 'sin conexión'}). Usa GitHub Actions para actualizar sin CORS.`
  );
}

/* =========================================================================
 * PANEL DE ADMINISTRADOR (PIN + GitHub Actions workflow_dispatch + CORS)
 * ========================================================================= */
function setAdminStatus(message, type = 'info') {
  const box = document.getElementById('admin-status-box');
  box.hidden = false;
  box.textContent = message;
  box.className = 'admin-status';
  if (type === 'ok') box.classList.add('is-ok');
  if (type === 'error') box.classList.add('is-error');
}

function getGhConfig() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.GH_CONFIG);
    if (!raw) return { owner: '', repo: '', branch: 'main', workflow: 'actualizar.yml', token: '' };
    const parsed = JSON.parse(raw);
    return {
      owner: String(parsed.owner || '').trim(),
      repo: String(parsed.repo || '').trim(),
      branch: String(parsed.branch || 'main').trim() || 'main',
      workflow: String(parsed.workflow || 'actualizar.yml').trim() || 'actualizar.yml',
      token: String(parsed.token || '').trim(),
    };
  } catch {
    return { owner: '', repo: '', branch: 'main', workflow: 'actualizar.yml', token: '' };
  }
}

function populateGhForm() {
  const cfg = getGhConfig();
  document.getElementById('gh-owner').value = cfg.owner;
  document.getElementById('gh-repo').value = cfg.repo;
  document.getElementById('gh-branch').value = cfg.branch;
  document.getElementById('gh-workflow').value = cfg.workflow;
  document.getElementById('gh-token').value = cfg.token;
}

function openAdminFlow() {
  if (sessionStorage.getItem(CONFIG.STORAGE_KEYS.ADMIN_SESSION) === '1') {
    populateGhForm();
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

async function triggerGitHubWorkflow(cfg) {
  const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/workflows/${encodeURIComponent(cfg.workflow)}/dispatches`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cfg.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ref: cfg.branch }),
  });

  if (res.status !== 204) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody && errBody.message) detail = errBody.message;
    } catch {
      /* ignore */
    }
    throw new Error(`GitHub API rechazó el disparo (${detail}).`);
  }
}

async function runCorsProxyUpdate() {
  setAdminStatus('Consultando la web oficial mediante proxy CORS…', 'info');
  const html = await fetchViaCorsProxies(CONFIG.OFFICIAL_URL);

  let indexById = new Map();
  try {
    const idxText = await fetchViaCorsProxies(CONFIG.OFFICIAL_SEARCH_INDEX_URL);
    const idxJson = JSON.parse(idxText);
    const items = idxJson && idxJson.groups && Array.isArray(idxJson.groups.matches) ? idxJson.groups.matches : [];
    items.forEach((item) => {
      const idMatch = String(item.url || '').match(/[?&]id=(\d+)/);
      if (idMatch) {
        indexById.set(Number(idMatch[1]), {
          keywords: item.keywords || '',
          detail: item.detail || '',
        });
      }
    });
  } catch {
    indexById = new Map();
  }

  const nextDataset = parseOfficialHtmlToDataset(html, indexById);
  state.dataset = nextDataset;
  state.isPreviewData = true;
  localStorage.setItem(CONFIG.STORAGE_KEYS.CORS_PREVIEW, JSON.stringify(nextDataset));
  refreshAllViews();
  document.getElementById('btn-download-json').hidden = false;

  setAdminStatus(
    `Actualizado (${nextDataset.matches.length} partidos). Guardado en este navegador. Pulsa "Descargar partidos.json" si quieres subirlo al repositorio.`,
    'ok'
  );
}

async function handlePrimaryUpdate() {
  const btn = document.getElementById('btn-update-official');
  btn.disabled = true;
  try {
    const cfg = getGhConfig();
    if (cfg.owner && cfg.repo && cfg.token) {
      setAdminStatus('Lanzando actualización automática en GitHub Actions…', 'info');
      try {
        await triggerGitHubWorkflow(cfg);
        setAdminStatus(
          `Workflow "${cfg.workflow}" lanzado en ${cfg.owner}/${cfg.repo}. En ~30-60 s se actualizará data/partidos.json para todas las familias. Usa "Recargar datos publicados" para comprobarlo.`,
          'ok'
        );
        return;
      } catch (ghErr) {
        setAdminStatus(
          `${ghErr.message} Probando respaldo inmediato por proxy CORS…`,
          'error'
        );
      }
    }
    await runCorsProxyUpdate();
  } catch (err) {
    setAdminStatus(`No se pudo actualizar: ${err.message}`, 'error');
  } finally {
    btn.disabled = false;
  }
}

function downloadCurrentJson() {
  if (!state.dataset) return;
  const blob = new Blob([JSON.stringify(state.dataset, null, 2) + '\n'], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'partidos.json';
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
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
  // Deportes (selección múltiple)
  document.querySelectorAll('.sport-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dep = btn.dataset.sport;
      if (state.filters.sports.has(dep)) {
        state.filters.sports.delete(dep);
      } else {
        state.filters.sports.add(dep);
      }
      if (state.filters.teamId !== 'all') {
        const teamDep = state.filters.teamId.split(':')[0];
        if (!state.filters.sports.has(teamDep)) state.filters.teamId = 'all';
      }
      renderMatches();
    });
  });

  document.getElementById('sports-all-btn').addEventListener('click', () => {
    state.filters.sports = new Set(['bc', 'f7', 'vb']);
    renderMatches();
  });

  // Mis equipos (favoritos)
  document.getElementById('fav-filter-btn').addEventListener('click', () => {
    state.filters.onlyFavorites = !state.filters.onlyFavorites;
    if (state.filters.onlyFavorites) {
      state.filters.sports = new Set(['bc', 'f7', 'vb']);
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
      state.filters.sports = new Set([dep]);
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

  document.getElementById('preview-reset-btn').addEventListener('click', async () => {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.CORS_PREVIEW);
    await loadOfficialDataset({ ignorePreview: true });
    refreshAllViews();
  });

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
      populateGhForm();
      updateTimestamps();
      document.getElementById('admin-dialog').showModal();
    } else {
      err.hidden = false;
      input.select();
    }
  });

  document.getElementById('btn-update-official').addEventListener('click', handlePrimaryUpdate);

  document.getElementById('btn-cors-fallback').addEventListener('click', async () => {
    const btn = document.getElementById('btn-cors-fallback');
    btn.disabled = true;
    try {
      await runCorsProxyUpdate();
    } catch (err) {
      setAdminStatus(`Error en respaldo CORS: ${err.message}`, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('btn-download-json').addEventListener('click', downloadCurrentJson);

  document.getElementById('btn-reload-repo').addEventListener('click', async () => {
    try {
      localStorage.removeItem(CONFIG.STORAGE_KEYS.CORS_PREVIEW);
      await loadOfficialDataset({ ignorePreview: true });
      refreshAllViews();
      setAdminStatus(
        `Datos publicados recargados (${state.dataset.matches.length} partidos · ${state.dataset.lastUpdatedText}).`,
        'ok'
      );
    } catch (err) {
      setAdminStatus(`No se pudo recargar data/partidos.json: ${err.message}`, 'error');
    }
  });

  document.getElementById('gh-config-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cfg = {
      owner: document.getElementById('gh-owner').value.trim(),
      repo: document.getElementById('gh-repo').value.trim(),
      branch: document.getElementById('gh-branch').value.trim() || 'main',
      workflow: document.getElementById('gh-workflow').value.trim() || 'actualizar.yml',
      token: document.getElementById('gh-token').value.trim(),
    };
    localStorage.setItem(CONFIG.STORAGE_KEYS.GH_CONFIG, JSON.stringify(cfg));
    setAdminStatus('Configuración de GitHub guardada únicamente en este navegador.', 'ok');
  });

  document.getElementById('btn-clear-gh').addEventListener('click', () => {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.GH_CONFIG);
    populateGhForm();
    setAdminStatus('Configuración local de GitHub eliminada.', 'info');
  });

  document.getElementById('btn-admin-logout').addEventListener('click', () => {
    sessionStorage.removeItem(CONFIG.STORAGE_KEYS.ADMIN_SESSION);
    document.getElementById('admin-dialog').close();
  });
}

async function init() {
  bindEvents();
  try {
    await loadOfficialDataset();
    refreshAllViews();

    if (state.isPreviewData) {
      document.getElementById('btn-download-json').hidden = false;
    }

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
