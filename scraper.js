/**
 * scraper.js — Extractor oficial de la 47 Olimpiada Marianista (Vitoria-Gasteiz 2026)
 * Exclusivamente para los equipos del Colegio Nuestra Señora del Pilar de Madrid (MAD).
 *
 * No requiere Playwright ni dependencias externas: lee directamente el bloque JSON
 * embebido (#olwp-portada-data) en la web oficial de seguimiento y lo enriquece con
 * el índice público de fases/grupos (016-buscador-datos.php).
 *
 * Seguridad: si la web oficial falla o devuelve datos vacíos/inválidos, NO sobrescribe
 * data/partidos.json y termina con código de salida != 0.
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const EDITION = 47;
const SCHOOL_CODE = 'MAD';
const SOURCE_URL = `https://olimpiadas.colegiosmarianistas.com/resultados/?vista=seguimiento&olim=${EDITION}&calendario=vigente&favoritos=${SCHOOL_CODE}`;
const SEARCH_INDEX_URL = `https://olimpiadas.colegiosmarianistas.com/wp-content/uploads/olimpiadas-wpcode/016-buscador-datos.php?edicion=${EDITION}&calendario=vigente`;
const OUTPUT_PATH = path.join(__dirname, 'data', 'partidos.json');
const FETCH_TIMEOUT_MS = 25000;

const SPORTS_MAP = {
  bc: 'Baloncesto',
  f7: 'Fútbol 7',
  vb: 'Voleibol',
};

const CATEGORIES_MAP = {
  a: 'Alevín',
  c: 'Cadete',
  j: 'Juvenil',
};

const GENDER_MAP = {
  m: 'Masculino',
  f: 'Femenino',
};

const VENUES_INFO = {
  Colegio: {
    name: 'Santa María Ikastetxea - Marianistas',
    address: 'Calle Luis Heintz, 5, 01008 Vitoria-Gasteiz',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Colegio+Santa+Maria+Marianistas+Calle+Luis+Heintz+5+Vitoria-Gasteiz',
  },
  Salburua: {
    name: 'Centro Cívico Salburua',
    address: 'Avda. de Bratislava, 2, 01003 Vitoria-Gasteiz',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Centro+Civico+Salburua+Avenida+Bratislava+2+Vitoria-Gasteiz',
  },
  Landázuri: {
    name: 'Polideportivo Landázuri',
    address: 'Calle Joaquín José Landázuri, 11, 01008 Vitoria-Gasteiz',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Polideportivo+Landazuri+Calle+Joaquin+Jose+Landazuri+11+Vitoria-Gasteiz',
  },
  Iparralde: {
    name: 'Centro Cívico Iparralde',
    address: 'Plaza Zuberoa, 1, 01002 Vitoria-Gasteiz',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Centro+Civico+Iparralde+Plaza+Zuberoa+1+Vitoria-Gasteiz',
  },
  'La Vitoriana': {
    name: 'Campo de Fútbol de La Vitoriana',
    address: 'Calle Urkiola Mendatearen, 01010 Vitoria-Gasteiz',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Campo+de+Futbol+La+Vitoriana+Vitoria-Gasteiz',
  },
};

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getVenueMeta(place) {
  const raw = String(place || '').trim();
  if (!raw) {
    return {
      venueKey: 'Por confirmar',
      venueName: 'Sede por confirmar',
      venueAddress: 'Vitoria-Gasteiz',
      court: '',
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Vitoria-Gasteiz',
    };
  }

  const parts = raw.split(/\s*[·•-]\s*/).map((p) => p.trim()).filter(Boolean);
  const venueKey = parts[0] || raw;
  const court = parts.slice(1).join(' · ');

  const normKey = normalizeText(venueKey);
  const matchedEntry = Object.entries(VENUES_INFO).find(
    ([k]) => normalizeText(k) === normKey || normKey.includes(normalizeText(k))
  );

  if (matchedEntry) {
    return {
      venueKey: matchedEntry[0],
      venueName: matchedEntry[1].name,
      venueAddress: matchedEntry[1].address,
      court,
      mapsUrl: matchedEntry[1].mapsUrl,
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

function extractPhaseFromKeywords(keywords, fallbackGroupLabel, rawMatch) {
  const candidates = [
    rawMatch.phase,
    rawMatch.round,
    rawMatch.stage,
    rawMatch.group_label,
    rawMatch.group,
    keywords,
  ]
    .filter(Boolean)
    .map((v) => String(v));

  for (const text of candidates) {
    const knockoutMatch = text.match(
      /(cuartos(?:\s+de\s+final)?|semifinal(?:es)?|gran\s+final|\bfinal\b|octavos(?:\s+de\s+final)?|3[ºoª]\s*y\s*4[ºoª](?:\s+puesto)?|5[ºoª]\s*y\s*6[ºoª](?:\s+puesto)?|7[ºoª]\s*y\s*8[ºoª](?:\s+puesto)?|9[ºoª]\s*y\s*10[ºoª](?:\s+puesto)?|puesto\s+\d+|consolaci[oó]n|eliminatoria|cruce[s]?|fase\s+final|play-?off)/i
    );
    if (knockoutMatch) {
      return formatPhaseLabel(knockoutMatch[1]);
    }
    const groupMatch = text.match(/grupo\s+(?:[uú]nico|[a-z0-9]+)/i);
    if (groupMatch) {
      return groupMatch[0].replace(/^grupo/i, 'Grupo').replace(/unico/i, 'Único');
    }
  }

  if (fallbackGroupLabel) {
    return fallbackGroupLabel;
  }

  const day = String(rawMatch.date || '').slice(0, 10);
  if (day >= '2026-12-29') {
    return 'Fase eliminatoria / Cruces';
  }
  return 'Fase de grupos';
}

function formatPhaseLabel(label) {
  const trimmed = String(label || '').trim();
  if (!trimmed) return 'Por determinar';
  const low = normalizeText(trimmed);
  if (low === 'cuartos') return 'Cuartos de final';
  if (low === 'octavos') return 'Octavos de final';
  if (low === 'semifinal' || low === 'semifinales') return 'Semifinal';
  if (low === 'final' || low === 'gran final') return 'Final';
  if (/^3/.test(low)) return '3.º y 4.º puesto';
  if (/^5/.test(low)) return '5.º y 6.º puesto';
  if (/^7/.test(low)) return '7.º y 8.º puesto';
  if (/^9/.test(low)) return '9.º y 10.º puesto';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function extractMatchIdFromUrl(url) {
  const match = String(url || '').match(/[?&]id=(\d+)/);
  return match ? Number(match[1]) : null;
}

function isMadMatch(match) {
  if (Array.isArray(match.teams) && match.teams.includes(SCHOOL_CODE)) return true;
  if (Array.isArray(match.names) && match.names.some((n) => /el pilar/i.test(String(n)))) return true;
  return false;
}

async function fetchWithTimeout(url, accept = 'text/html,application/json;q=0.9,*/*;q=0.8') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'OlimpiadaPilaristas2026-Bot/1.0 (+https://olimpiadas.colegiosmarianistas.com)',
        Accept: accept,
        'Cache-Control': 'no-cache',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} al descargar ${url}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

function parseEmbeddedJson(html) {
  const re = /<script[^>]*id=["']olwp-portada-data["'][^>]*>([\s\S]*?)<\/script>/i;
  const match = html.match(re);
  if (!match || !match[1]) {
    throw new Error('No se encontró el bloque JSON #olwp-portada-data en la web oficial.');
  }
  let parsed;
  try {
    parsed = JSON.parse(match[1].trim());
  } catch (err) {
    throw new Error(`JSON embebido inválido: ${err.message}`);
  }
  if (!parsed || !Array.isArray(parsed.matches) || !Array.isArray(parsed.teams)) {
    throw new Error('Estructura inesperada en #olwp-portada-data (faltan matches o teams).');
  }
  return parsed;
}

async function fetchSearchIndexPhases() {
  const byId = new Map();
  try {
    const text = await fetchWithTimeout(SEARCH_INDEX_URL, 'application/json');
    const json = JSON.parse(text);
    const items = json && json.groups && Array.isArray(json.groups.matches) ? json.groups.matches : [];
    for (const item of items) {
      const id = extractMatchIdFromUrl(item.url);
      if (id !== null) {
        byId.set(id, {
          title: item.title || '',
          detail: item.detail || '',
          keywords: item.keywords || '',
        });
      }
    }
    console.log(`Índice de búsqueda leído: ${byId.size} partidos indexados.`);
  } catch (err) {
    console.warn(`Aviso: no se pudo leer el índice de fases (${err.message}). Se usará el grupo base de cada equipo.`);
  }
  return byId;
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

function readExistingDataset() {
  if (!fs.existsSync(OUTPUT_PATH)) return null;
  try {
    return JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function normalizeDataset(rawData, indexById) {
  const teamGroupMap = new Map();
  const normalizedTeams = rawData.teams
    .filter((t) => t.school === SCHOOL_CODE)
    .map((t) => {
      const key = `${t.dep}:${t.cat}:${t.sex}`;
      teamGroupMap.set(key, t.group_label || (t.group ? `Grupo ${t.group}` : ''));
      return {
        id: key,
        school: t.school,
        dep: t.dep,
        sport: SPORTS_MAP[t.dep] || t.dep,
        cat: t.cat,
        category: CATEGORIES_MAP[t.cat] || t.cat,
        sex: t.sex,
        gender: GENDER_MAP[t.sex] || t.sex,
        label: t.label,
        group: t.group || '',
        groupLabel: t.group_label || '',
        url: t.url || '',
      };
    });

  const madMatches = rawData.matches.filter(isMadMatch);
  if (madMatches.length === 0) {
    throw new Error('La web oficial no devolvió partidos para El Pilar (MAD). Se aborta para no borrar datos.');
  }

  const normalizedMatches = madMatches
    .map((m) => {
      const teamKey = `${m.dep}:${m.cat}:${m.sex}`;
      const indexed = indexById.get(Number(m.id));
      const groupFallback = teamGroupMap.get(teamKey) || '';
      const phase = extractPhaseFromKeywords(
        indexed ? `${indexed.keywords} ${indexed.detail}` : '',
        groupFallback,
        m
      );
      const dateStr = String(m.date || '');
      const day = dateStr.length >= 10 ? dateStr.slice(0, 10) : '';
      const time = dateStr.length >= 16 ? dateStr.slice(11, 16) : '';
      const venue = getVenueMeta(m.place);

      let score = null;
      if (Array.isArray(m.score) && m.score.length === 2 && m.score[0] !== null && m.score[1] !== null) {
        score = [m.score[0], m.score[1]];
      }

      const madIndex = Array.isArray(m.teams) ? m.teams.indexOf(SCHOOL_CODE) : -1;
      const names = Array.isArray(m.names) ? m.names.map((n) => String(n || 'Por determinar')) : ['Por determinar', 'Por determinar'];
      const rival = madIndex === 0 ? names[1] : madIndex === 1 ? names[0] : names.join(' – ');

      return {
        id: Number(m.id),
        teamId: teamKey,
        teams: Array.isArray(m.teams) ? m.teams : [],
        names,
        rival,
        madIndex,
        dep: m.dep,
        sport: SPORTS_MAP[m.dep] || m.dep,
        cat: m.cat,
        category: CATEGORIES_MAP[m.cat] || m.cat,
        sex: m.sex,
        gender: GENDER_MAP[m.sex] || m.sex,
        teamLabel: m.label || `${SPORTS_MAP[m.dep] || m.dep} · ${CATEGORIES_MAP[m.cat] || m.cat}`,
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
        url: m.url || SOURCE_URL,
      };
    })
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.id - b.id);

  const now = new Date();
  return {
    edition: Number(rawData.edition) || EDITION,
    schoolCode: SCHOOL_CODE,
    schoolName: 'Colegio Nuestra Señora del Pilar (Madrid)',
    clubName: 'Club Pilaristas',
    sourceUrl: SOURCE_URL,
    lastUpdated: now.toISOString(),
    lastUpdatedText: formatMadridDateTime(now),
    schools: Array.isArray(rawData.schools) ? rawData.schools : [],
    venues: VENUES_INFO,
    teams: normalizedTeams,
    matches: normalizedMatches,
  };
}

function writeAtomically(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, filePath);
}

async function main() {
  console.log(`Descargando datos oficiales de la ${EDITION} Olimpiada Marianista (${SCHOOL_CODE})...`);
  const existing = readExistingDataset();

  const [html, indexById] = await Promise.all([
    fetchWithTimeout(SOURCE_URL, 'text/html'),
    fetchSearchIndexPhases(),
  ]);

  const rawData = parseEmbeddedJson(html);
  const dataset = normalizeDataset(rawData, indexById);

  // Protección adicional: evitar sobrescribir accidentalmente si cae drásticamente el número de partidos
  const prevCount = existing && Array.isArray(existing.matches) ? existing.matches.length : 0;
  const force = process.env.FORCE_UPDATE === '1';
  if (!force && prevCount >= 10 && dataset.matches.length < Math.floor(prevCount * 0.5)) {
    throw new Error(
      `Protección activada: se recibieron solo ${dataset.matches.length} partidos frente a ${prevCount} guardados. ` +
      'No se sobrescribe data/partidos.json (usa FORCE_UPDATE=1 si el cambio es intencionado).'
    );
  }

  writeAtomically(OUTPUT_PATH, dataset);
  console.log(
    `OK: ${dataset.teams.length} equipos y ${dataset.matches.length} partidos guardados en data/partidos.json ` +
    `(actualizado: ${dataset.lastUpdatedText}).`
  );
}

main().catch((err) => {
  console.error(`ERROR al actualizar datos: ${err.message}`);
  console.error('data/partidos.json se mantiene sin cambios.');
  process.exit(1);
});
