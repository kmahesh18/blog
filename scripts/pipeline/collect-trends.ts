/**
 * collect-trends.ts
 * Pulls fresh signal from HN Algolia, DEV.to, and arXiv.
 * Each source is fetched in parallel; failures are isolated so one
 * bad source never kills the whole run.
 */
import type { TrendSignal } from './types.js';

const HN_API = 'https://hn.algolia.com/api/v1/search';
const DEVTO_API = 'https://dev.to/api/articles';
const ARXIV_API = 'https://export.arxiv.org/api/query';
const DEFAULT_TREND_WINDOW_HOURS = 72;

// Topics we care about — tuned to Mahesh's blog focus
const TOPIC_KEYWORDS = [
  'ai', 'llm', 'agent', 'agents', 'claude', 'openai', 'anthropic',
  'machine learning', 'deep learning', 'ml', 'rag', 'mcp',
  'evaluation', 'benchmark', 'inference', 'fine tuning', 'prompt engineering',
  'algorithm', 'dsa', 'leetcode', 'codeforces', 'competitive programming',
  'operating system', 'os', 'kernel', 'network', 'database', 'distributed system',
  'backend', 'api', 'microservice', 'system design',
  'typescript', 'javascript', 'node', 'react', 'next.js', 'webdev',
  'security', 'vulnerability', 'cve', 'supply chain', 'malware', 'exploit',
  'npm', 'axios', 'open source', 'rust', 'golang', 'programming  languauge', 'optimization', 'token optimization', 'scaling', 'parallel', 'distributed training', 'self-supervised learning', 'unsupervised learning', 'reinforcement learning', 'computer vision', 'cv', 'natural language processing', 'nlp', 'transformer', 'spike', 'retrieval', 'vector database', 'knowledge graph', 'sql', 'nosql', 'graph database', 'redis', 'postgresql', 'mongodb', 'docker', 'kubernetes', 'cloud', 'aws', 'azure', 'gcp', 'devops', 'ci/cd', 'site reliability engineering', 'sre', 'system administration', 'linux', 'ubuntu', 'debian', 'programming', 'software engineering', 'software development', 'computer science', 'technology', 'tech', 'research', 
];

// --- HN Algolia ---

interface HNHit {
  objectID: string;
  title: string;
  url?: string;
  points: number;
  created_at: string;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }
  return parsed;
}

const TREND_WINDOW_HOURS = parsePositiveInt(
  process.env.PIPELINE_TREND_WINDOW_HOURS,
  DEFAULT_TREND_WINDOW_HOURS,
);

async function fetchHackerNews(): Promise<TrendSignal[]> {
  const since = Math.floor((Date.now() - TREND_WINDOW_HOURS * 3600 * 1000) / 1000);
  const url =
    `${HN_API}?tags=story,front_page` +
    `&hitsPerPage=40` +
    `&numericFilters=created_at_i>${since},points>40`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`HN API ${res.status}`);
  const data = (await res.json()) as { hits: HNHit[] };

  return data.hits
    .filter(h => h.url) // skip Ask HN, Show HN without URLs
    .map(h => ({
      id: `hn-${h.objectID}`,
      title: h.title,
      url: h.url!,
      source: 'hackernews' as const,
      score: h.points,
      publishedAt: new Date(h.created_at),
      tags: inferTags(h.title),
    }));
}

// --- DEV.to ---

interface DevToArticle {
  id: number;
  title: string;
  url: string;
  published_at: string;
  tag_list: string[];
  description: string;
  positive_reactions_count: number;
  comments_count: number;
}

async function fetchDevTo(): Promise<TrendSignal[]> {
  const headers: HeadersInit = {
    'User-Agent': 'blog-pipeline/1.0',
  };
  if (process.env.DEVTO_API_KEY) {
    headers['api-key'] = process.env.DEVTO_API_KEY;
  }

  const res = await fetch(`${DEVTO_API}?top=1&per_page=20`, { headers });
  if (!res.ok) throw new Error(`DEV.to API ${res.status}`);
  const articles = (await res.json()) as DevToArticle[];

  return articles.map(a => ({
    tags: [...new Set([
      ...a.tag_list.map(normalizeTag),
      ...inferTags(a.title, a.description),
    ])].slice(0, 8),
    id: `devto-${a.id}`,
    title: a.title,
    url: a.url,
    source: 'devto' as const,
    // weight reactions more than comments
    score: a.positive_reactions_count + a.comments_count * 2,
    publishedAt: new Date(a.published_at),
    summary: a.description,
  }));
}

// --- arXiv RSS ---

async function fetchArxiv(): Promise<TrendSignal[]> {
  // cs.AI, cs.LG (machine learning), cs.SE (software engineering)
  const query = encodeURIComponent('cat:cs.AI OR cat:cs.LG OR cat:cs.SE');
  const url = `${ARXIV_API}?search_query=${query}&max_results=8&sortBy=submittedDate&sortOrder=descending`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`arXiv API ${res.status}`);
  const xml = await res.text();

  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  return entries.map((match, i) => {
    const body = match[1];
    const title = (body.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').trim().replace(/\s+/g, ' ');
    const summary = (body.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] ?? '').trim().slice(0, 220);
    const link = (body.match(/<id>([\s\S]*?)<\/id>/)?.[1] ?? '').trim();
    const published = (body.match(/<published>([\s\S]*?)<\/published>/)?.[1] ?? '').trim();

    return {
      id: `arxiv-${i}-${Date.now()}`,
      title,
      url: link,
      source: 'arxiv' as const,
      score: 10, // no native score; treated as low-priority unless high affinity
      publishedAt: new Date(published),
      tags: [...new Set([
        'research',
        'ai',
        'ml',
        ...inferTags(title, summary),
      ])].slice(0, 8),
      summary,
    };
  });
}

// --- Helpers ---

function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/\s+/g, '-');
}

function inferTags(...chunks: Array<string | undefined>): string[] {
  const lower = chunks.filter(Boolean).join(' ').toLowerCase();
  return TOPIC_KEYWORDS.filter(kw => lower.includes(kw));
}

// --- Main export ---

export async function collectTrends(): Promise<TrendSignal[]> {
  console.log('[collect] fetching from HN, DEV.to, arXiv...');

  const results = await Promise.allSettled([
    fetchHackerNews(),
    fetchDevTo(),
    fetchArxiv(),
  ]);

  const signals: TrendSignal[] = [];
  const sources = ['hackernews', 'devto', 'arxiv'];

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    if (result.status === 'fulfilled') {
      signals.push(...result.value);
      console.log(`[collect]   ${sources[i]}: ${result.value.length} signals`);
    } else {
      console.warn(`[collect]   ${sources[i]}: FAILED — ${result.reason}`);
    }
  }

  console.log(`[collect] total: ${signals.length} signals collected`);
  return signals;
}