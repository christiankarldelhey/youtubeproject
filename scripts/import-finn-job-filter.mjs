import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode } from 'turbo-stream';
import he from 'he';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const CACHE_DIR = process.env.NORSK_CACHE_DIR || path.join(ROOT, '.cache/norsk-scraper');
fs.mkdirSync(CACHE_DIR, { recursive: true });
const JOBS_FILE = path.join(ROOT, 'src/data/job-postings.json');
const CACHE_FILE = path.join(CACHE_DIR, 'finn-job-details.jsonl');
const SEARCH_BASE = 'https://www.finn.no/job/search?industry=3&industry=27&industry=41&industry=56&industry=6&industry=53&industry=51&location=0.20001';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Norsk data import';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function htmlToText(html) {
  if (!html) return '';
  return he.decode(String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<\/p\s*>/gi, '\n\n')
    .replace(/<p[^>]*>/gi, '')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/li\s*>/gi, '\n')
    .replace(/<\/(ul|ol|div|section|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const norm = (value) => String(value || '').toLocaleLowerCase('no-NO').replace(/[\s-]+/g, ' ').trim();
const stripUndefined = (value) => {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, stripUndefined(v)]));
  }
  return value;
};
const isoFromMs = (ms) => {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return new Date(n).toISOString().slice(0, 10);
};

const postalRows = fs.readFileSync(path.join(SCRIPT_DIR, 'data/NO.txt'), 'utf8').split('\n').filter(Boolean).map((line) => {
  const f = line.split('\t');
  return { postalCode: f[1], place: f[2], county: f[3], municipality: f[5], latitude: Number(f[9]), longitude: Number(f[10]) };
}).filter((row) => Number.isFinite(row.latitude));
const postalByCode = new Map(postalRows.map((row) => [row.postalCode, row]));

function readCache() {
  const map = new Map();
  if (fs.existsSync(CACHE_FILE)) {
    for (const line of fs.readFileSync(CACHE_FILE, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try { const entry = JSON.parse(line); map.set(String(entry.key), entry.value); } catch {}
    }
  }
  return map;
}
const appendCache = (key, value) => fs.appendFileSync(CACHE_FILE, JSON.stringify({ key, value }) + '\n');

async function mapLimit(items, limit, worker, onProgress) {
  const results = new Array(items.length);
  let index = 0, completed = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      try { results[current] = await worker(items[current], current); }
      catch (error) { results[current] = { __error: error.message || String(error) }; }
      completed++;
      if (completed % 10 === 0 || completed === items.length) onProgress?.(completed, items.length);
    }
  }));
  return results;
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml' },
    signal: AbortSignal.timeout(40000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.text();
}

function extractSearchState(html, page) {
  const match = html.match(/<script type="application\/json" data-react-query-state>([\s\S]*?)<\/script>/);
  if (!match) throw new Error(`Missing react query state on page ${page}`);
  const state = JSON.parse(Buffer.from(match[1], 'base64').toString('utf8'));
  const query = state.queries.find((entry) => entry.state?.data && Array.isArray(entry.state.data.docs));
  if (!query?.state?.data) throw new Error(`Missing search docs on page ${page}`);
  return query.state.data;
}

async function fetchSearchPage(page) {
  const url = page === 1 ? SEARCH_BASE : `${SEARCH_BASE}&page=${page}`;
  const html = await fetchText(url);
  return extractSearchState(html, page);
}

async function decodeFinnJob(id) {
  const url = `https://www.finn.no/job/ad/${encodeURIComponent(id)}.data`;
  const response = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'application/json, text/x-script, */*' },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status} for ${url}`);
    error.status = response.status;
    throw error;
  }
  const decoded = await decode(response.body);
  await decoded.done;
  const data = decoded.value?.['routes/job.ad.$itemId._index']?.data?.jobAd;
  if (!data?.ad) throw new Error(`Missing jobAd for ${id}`);
  return data;
}

async function fetchJobWithRetry(id) {
  let lastError;
  for (let attempt = 0; attempt <= 4; attempt++) {
    try { return await decodeFinnJob(id); }
    catch (error) {
      if (error.status && ![403, 408, 425, 429, 500, 502, 503, 504].includes(error.status)) throw error;
      lastError = error;
      await sleep(650 * (attempt + 1) + Math.random() * 400);
    }
  }
  throw lastError;
}

const contractType = (value) => {
  const v = norm(value);
  if (!v) return undefined;
  if (v.includes('midlertidig') || v.includes('vikariat')) return 'temporary';
  if (v.includes('fast')) return 'permanent';
  if (v.includes('bemanningsbyrå') || v.includes('engasjement') || v.includes('kontrakt')) return 'contract';
  if (v.includes('frilan')) return 'freelance';
  return undefined;
};

function normalizeWorkLocation(workLocations) {
  const first = Array.isArray(workLocations?.[0]) ? workLocations[0] : [];
  const parts = first.filter((part) => typeof part === 'string' && part && part !== 'Norge');
  return {
    region: parts[0],
    municipality: parts.length > 1 ? parts[parts.length - 1] : undefined,
  };
}

function normalizeFinnJob(finnId, detail, searchDoc) {
  const ad = detail.ad;
  const description = htmlToText(ad.description);
  if (!description) throw new Error(`empty description for ${finnId}`);
  const postal = postalByCode.get(String(ad.location?.postalCode || ''));
  const detailLat = Number(ad.location?.geoPosition?.lat);
  const detailLon = Number(ad.location?.geoPosition?.lon ?? ad.location?.geoPosition?.lng);
  const searchLat = Number(searchDoc?.coordinates?.lat);
  const searchLon = Number(searchDoc?.coordinates?.lon);
  const hierarchy = normalizeWorkLocation(searchDoc?.work_locations);
  const latitude = Number.isFinite(detailLat) ? detailLat : Number.isFinite(searchLat) ? searchLat : postal?.latitude;
  const longitude = Number.isFinite(detailLon) ? detailLon : Number.isFinite(searchLon) ? searchLon : postal?.longitude;
  const city = ad.location?.postalName || postal?.place || hierarchy.municipality || searchDoc?.location;
  const location = stripUndefined({
    latitude,
    longitude,
    city,
    municipality: postal?.municipality || hierarchy.municipality || city,
    region: postal?.county || hierarchy.region,
    country: 'Norway',
    precision: ad.location?.streetAddress && !norm(ad.location.streetAddress).includes('norge') ? 'exact' : 'approximate',
  });
  if (!Number.isFinite(location.latitude) || !Number.isFinite(location.longitude)) throw new Error(`missing coordinates for ${finnId}`);
  const employer = ad.company?.name || searchDoc?.company_name;
  if (!employer) throw new Error(`missing employer for ${finnId}`);
  return stripUndefined({
    id: `finn-${finnId}`,
    category: 'employment',
    title: ad.heading || searchDoc?.heading || ad.jobTitle,
    employer,
    occupation: ad.structuredJobTitle || ad.occupations?.[0]?.value || ad.jobTitle || searchDoc?.job_title,
    employmentType: ad.jobType === 'FULLTIME' ? 'full_time' : ad.jobType === 'PARTTIME' ? 'part_time' : undefined,
    contractType: contractType(ad.duration?.value),
    description,
    location,
    source: 'finn',
    sourceUrl: `https://www.finn.no/job/ad/${finnId}`,
    publishedAt: detail.meta?.datePosted || isoFromMs(searchDoc?.published || searchDoc?.timestamp),
    expiresAt: ad.applicationDeadline?.date || isoFromMs(searchDoc?.deadline),
    imageUrl: ad.mainImage?.url || ad.additionalImages?.[0]?.url || ad.logo?.url || searchDoc?.image?.url || searchDoc?.logo?.url,
    industryLabels: Array.isArray(ad.industry) ? ad.industry.map((entry) => entry?.value).filter(Boolean) : undefined,
    keywords: Array.isArray(ad.keywords) && ad.keywords.length ? ad.keywords : undefined,
    numberOfPositions: Number.isFinite(Number(ad.noOfPositions)) ? Number(ad.noOfPositions) : undefined,
  });
}

console.log('[finn-filter] fetching first search page');
const first = await fetchSearchPage(1);
const lastPage = first.metadata?.paging?.last || 1;
console.log(`[finn-filter] search reports ${first.result_size?.group_count ?? first.result_size?.match_count} grouped results across ${lastPage} pages`);
const pages = [first];
for (let page = 2; page <= lastPage; page++) {
  pages.push(await fetchSearchPage(page));
  console.log(`[finn-filter] search page ${page}/${lastPage}`);
  await sleep(120 + Math.random() * 150);
}
const docsById = new Map();
for (const page of pages) for (const doc of page.docs || []) docsById.set(String(doc.id), doc);
const finnIds = [...docsById.keys()];
console.log(`[finn-filter] collected ${finnIds.length} unique FINN job ids`);

const cache = readCache();
const details = await mapLimit(finnIds, 8, async (finnId) => {
  if (cache.has(finnId)) return cache.get(finnId);
  const detail = await fetchJobWithRetry(finnId);
  const compact = { ad: detail.ad, meta: detail.meta };
  appendCache(finnId, compact);
  return compact;
}, (done, all) => console.log(`[finn-filter] details ${done}/${all}`));

const existingJobs = JSON.parse(fs.readFileSync(JOBS_FILE, 'utf8'));
const jobsById = new Map(existingJobs.map((job) => [job.id, job]));
let imported = 0;
let updated = 0;
let failures = 0;
const errors = [];
for (let i = 0; i < finnIds.length; i++) {
  const finnId = finnIds[i];
  const detail = details[i];
  if (!detail || detail.__error || !detail.ad) {
    failures++;
    errors.push({ finnId, error: detail?.__error || 'missing detail' });
    continue;
  }
  try {
    const normalized = normalizeFinnJob(finnId, detail, docsById.get(finnId));
    if (!normalized.title) throw new Error('missing title');
    if (jobsById.has(normalized.id)) updated++;
    else imported++;
    jobsById.set(normalized.id, normalized);
  } catch (error) {
    failures++;
    errors.push({ finnId, error: error.message || String(error) });
  }
}
const output = [...jobsById.values()];
fs.writeFileSync(JOBS_FILE, JSON.stringify(output) + '\n');
fs.writeFileSync(path.join(CACHE_DIR, 'finn-filter-import-report.json'), JSON.stringify({ imported, updated, failures, totalIds: finnIds.length, outputTotal: output.length, errors }, null, 2));
console.log(`[finn-filter] imported ${imported}, updated ${updated}, failed ${failures}; total jobs ${output.length}`);
