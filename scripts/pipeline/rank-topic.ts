/**
 * rank-topic.ts
 * Scores each trend signal and picks the best topic that is:
 * - relevant to Mahesh's CSE/tech focus
 * - currently popular enough
 * - sufficiently novel versus existing posts
 */
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import type { TrendSignal, RankedTopic } from './types.js';

const CONTENT_DIR = path.join(process.cwd(), 'content');

function envNumber(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function envBool(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (!raw) return fallback;
  return !['0', 'false', 'no', 'off'].includes(raw.trim().toLowerCase());
}

const AFFINITY_MAP: Record<string, number> = {
  // AI models and agents
  claude: 2.1,
  anthropic: 1.95,
  openai: 1.95,
  'gpt-5': 2.0,
  'gpt-4': 1.85,
  llm: 2.0,
  'large language model': 2.0,
  agent: 1.9,
  agents: 1.9,
  'ai agent': 2.0,
  mcp: 1.8,
  'model context protocol': 1.9,

  // ML engineering and research
  'machine learning': 1.85,
  'deep learning': 1.8,
  ml: 1.8,
  rag: 1.95,
  inference: 1.75,
  'fine tuning': 1.7,
  evaluation: 1.7,
  benchmark: 1.65,

  // DSA / algorithms
  dsa: 1.9,
  algorithm: 1.85,
  'dynamic programming': 1.75,
  'competitive programming': 1.9,
  codeforces: 1.8,
  leetcode: 1.8,

  // Core systems / CE
  'operating system': 1.85,
  kernel: 1.8,
  'distributed system': 1.8,
  'systems design': 1.75,
  database: 1.7,
  network: 1.7,
  compiler: 1.6,

  // Web / backend engineering
  backend: 1.7,
  api: 1.6,
  microservice: 1.65,
  node: 1.6,
  typescript: 1.65,
  javascript: 1.55,
  react: 1.4,
  'next.js': 1.4,

  // Incident and ecosystem trend terms (still tech)
  security: 1.7,
  vulnerability: 1.9,
  cve: 2.1,
  exploit: 2.0,
  malware: 1.95,
  'supply chain': 2.05,
  breach: 1.9,
  outage: 1.7,
  npm: 1.85,
  axios: 1.8,
};

const INCIDENT_KEYWORDS = [
  'cve',
  'vulnerability',
  'exploit',
  'malware',
  'supply chain',
  'incident',
  'outage',
  'breach',
  'npm',
  'axios',
  'package',
  'dependency',
  'leak',
  'zero-day',
];

const TECH_HINT_KEYWORDS = [
  'ai',
  'ml',
  'llm',
  'agent',
  'algorithm',
  'dsa',
  'system',
  'backend',
  'database',
  'network',
  'os',
  'kernel',
  'node',
  'typescript',
  'javascript',
  'security',
  'cloud',
  'infrastructure',
  'distributed',
];

const NON_TECH_KEYWORDS = [
  'celebrity',
  'movie',
  'music',
  'fashion',
  'recipe',
  'travel',
  'wedding',
  'astrology',
  'football',
  'soccer',
  'cricket',
  'basketball',
  'politics',
  'election',
  'gossip',
];

const ENGAGEMENT_CAP: Record<TrendSignal['source'], number> = {
  hackernews: 650,
  devto: 280,
  arxiv: 30,
};

const SCORE_PROFILES = {
  'relevance-first': { freshness: 0.18, engagement: 0.22, affinity: 0.50, novelty: 0.10 },
  balanced: { freshness: 0.24, engagement: 0.27, affinity: 0.39, novelty: 0.10 },
  'popularity-first': { freshness: 0.30, engagement: 0.35, affinity: 0.25, novelty: 0.10 },
} as const;

const PROFILE_KEY = (process.env.PIPELINE_TOPIC_PROFILE ?? 'relevance-first').trim().toLowerCase();
const WEIGHTS = SCORE_PROFILES[PROFILE_KEY as keyof typeof SCORE_PROFILES] ?? SCORE_PROFILES['relevance-first'];
const MIN_ACCEPTABLE_SCORE = envNumber('PIPELINE_MIN_TOPIC_SCORE', 0.34, 0.05, 0.95);
const MIN_AFFINITY_SCORE = envNumber('PIPELINE_MIN_AFFINITY_SCORE', 0.42, 0.05, 0.95);
const INCIDENT_BOOST_ENABLED = envBool('PIPELINE_ENABLE_INCIDENT_BOOST', true);

interface ExistingPostFingerprint {
  slug: string;
  title: string;
  excerpt: string;
  tags: string[];
}

interface AffinityResult {
  score: number;
  matchedKeywords: string[];
  incidentBoost: number;
  excludedByDomain: boolean;
}

interface ScoredTopic extends RankedTopic {
  freshness: number;
  engagement: number;
  affinity: number;
  novelty: number;
  incidentBoost: number;
  matchedKeywords: string[];
}

function scoreFreshness(publishedAt: Date): number {
  const ageHours = (Date.now() - publishedAt.getTime()) / 3_600_000;
  if (ageHours < 6) return 1.0;
  if (ageHours < 24) return 0.9;
  if (ageHours < 48) return 0.75;
  if (ageHours < 96) return 0.55;
  return 0.3;
}

function scoreEngagement(signal: TrendSignal): number {
  const cap = ENGAGEMENT_CAP[signal.source];
  return Math.min(signal.score / cap, 1.0);
}

function containsAny(text: string, keywords: string[]): boolean {
  for (const keyword of keywords) {
    if (text.includes(keyword)) return true;
  }
  return false;
}

function scoreAffinity(signal: TrendSignal): AffinityResult {
  const text = `${signal.title} ${signal.tags.join(' ')} ${signal.summary ?? ''}`.toLowerCase();
  const matched = new Set<string>();

  let bestWeight = 0.18;
  for (const [kw, weight] of Object.entries(AFFINITY_MAP)) {
    if (text.includes(kw)) {
      matched.add(kw);
      bestWeight = Math.max(bestWeight, weight);
    }
  }

  for (const hint of TECH_HINT_KEYWORDS) {
    if (text.includes(hint)) {
      matched.add(hint);
    }
  }

  const hasTechSignal = matched.size > 0;
  const hasNonTechSignal = containsAny(text, NON_TECH_KEYWORDS);

  if (!hasTechSignal && hasNonTechSignal) {
    return {
      score: 0,
      matchedKeywords: [],
      incidentBoost: 0,
      excludedByDomain: true,
    };
  }

  const breadthBoost = Math.min(matched.size * 0.035, 0.18);
  let score = Math.min(bestWeight / 2.1 + breadthBoost, 1);

  if (signal.source === 'arxiv') {
    score = Math.min(score + 0.06, 1);
  }

  const hasIncident = INCIDENT_BOOST_ENABLED && containsAny(text, INCIDENT_KEYWORDS) && hasTechSignal;
  const incidentBoost = hasIncident ? 0.07 : 0;

  return {
    score,
    matchedKeywords: [...matched].slice(0, 8),
    incidentBoost,
    excludedByDomain: false,
  };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function tokenise(value: string): Set<string> {
  return new Set(
    value
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length >= 3)
  );
}

function jaccardSimilarity(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 || right.size === 0) {
    return 0;
  }

  const intersection = [...left].filter((token) => right.has(token)).length;
  const union = new Set([...left, ...right]).size;
  return union === 0 ? 0 : intersection / union;
}

function scoreNovelty(signal: TrendSignal, existingPosts: ExistingPostFingerprint[]): number {
  const candidateSlug = slugify(signal.title);
  const candidateTokens = tokenise(`${signal.title} ${signal.summary ?? ''} ${signal.tags.join(' ')}`);
  let maxSimilarity = 0;

  for (const existing of existingPosts) {
    if (existing.slug === candidateSlug) {
      console.log(`[rank]   skipping "${signal.title.slice(0, 65)}" - slug already exists`);
      return 0;
    }

    const baseline = `${existing.title} ${existing.excerpt} ${existing.tags.join(' ')}`;
    const similarity = jaccardSimilarity(candidateTokens, tokenise(baseline));
    maxSimilarity = Math.max(maxSimilarity, similarity);

    if (similarity >= 0.68) {
      console.log(
        `[rank]   skipping "${signal.title.slice(0, 65)}" - too similar (${similarity.toFixed(2)})`
      );
      return 0;
    }
  }

  if (maxSimilarity >= 0.52) return 0.35;
  if (maxSimilarity >= 0.38) return 0.65;
  return 1;
}

function getExistingPosts(): ExistingPostFingerprint[] {
  if (!fs.existsSync(CONTENT_DIR)) return [];

  return fs.readdirSync(CONTENT_DIR)
    .filter((fileName) => fileName.endsWith('.md'))
    .map((fileName) => {
      const fullPath = path.join(CONTENT_DIR, fileName);
      const markdown = fs.readFileSync(fullPath, 'utf8');
      const { data } = matter(markdown);
      const slug = fileName.replace(/\.md$/, '');

      return {
        slug,
        title: typeof data.title === 'string' ? data.title : slug.replace(/-/g, ' '),
        excerpt: typeof data.excerpt === 'string' ? data.excerpt : '',
        tags: Array.isArray(data.tags) ? data.tags.map((tag) => String(tag)) : [],
      };
    });
}

function suggestAngle(signal: TrendSignal): string {
  const text = `${signal.title} ${signal.tags.join(' ')}`.toLowerCase();

  if (containsAny(text, ['incident', 'cve', 'vulnerability', 'npm', 'axios', 'outage'])) {
    return `Incident deep-dive: what broke, impact radius, and practical mitigations for ${signal.title}`;
  }

  if (containsAny(text, ['claude', 'openai', 'llm', 'agent', 'mcp'])) {
    return `Explain what changed, why it matters for developers, and how to apply it this week: ${signal.title}`;
  }

  if (containsAny(text, ['algorithm', 'dsa', 'codeforces', 'leetcode'])) {
    return `Algorithm deep-dive with worked examples and implementation tradeoffs: ${signal.title}`;
  }

  if (containsAny(text, ['operating system', 'kernel', 'database', 'network', 'distributed'])) {
    return `Systems-focused breakdown from fundamentals to production implications: ${signal.title}`;
  }

  if (signal.source === 'arxiv') {
    return `Research-to-production breakdown: methods, limits, and practical implementation ideas from ${signal.title}`;
  }

  return `Practical engineering guide with tradeoffs and implementation detail: ${signal.title}`;
}

export function rankTopics(signals: TrendSignal[]): RankedTopic[] {
  const existingPosts = getExistingPosts();
  console.log(
    `[rank] scoring ${signals.length} signals (${existingPosts.length} existing posts) profile=${PROFILE_KEY}`
  );

  const scored: ScoredTopic[] = signals.map((signal) => {
    const freshness = scoreFreshness(signal.publishedAt);
    const engagement = scoreEngagement(signal);
    const affinityResult = scoreAffinity(signal);
    const novelty = scoreNovelty(signal, existingPosts);

    const baseComposite =
      freshness * WEIGHTS.freshness +
      engagement * WEIGHTS.engagement +
      affinityResult.score * WEIGHTS.affinity +
      novelty * WEIGHTS.novelty;

    const compositeScore =
      novelty === 0 || affinityResult.excludedByDomain
        ? 0
        : Math.min(1, baseComposite + affinityResult.incidentBoost);

    const searchTerms = [...new Set([
      signal.title,
      ...signal.tags.slice(0, 5),
      ...affinityResult.matchedKeywords.slice(0, 4),
    ])];

    return {
      signal,
      compositeScore,
      suggestedAngle: suggestAngle(signal),
      searchTerms,
      freshness,
      engagement,
      affinity: affinityResult.score,
      novelty,
      incidentBoost: affinityResult.incidentBoost,
      matchedKeywords: affinityResult.matchedKeywords,
    };
  });

  const sorted = [...scored].sort((a, b) => b.compositeScore - a.compositeScore);

  const ranked = sorted
    .filter((topic) => topic.compositeScore >= MIN_ACCEPTABLE_SCORE)
    .filter((topic) => topic.affinity >= MIN_AFFINITY_SCORE);

  if (ranked.length === 0) {
    console.warn(
      `[rank] no topics passed thresholds (score>=${MIN_ACCEPTABLE_SCORE.toFixed(2)}, affinity>=${MIN_AFFINITY_SCORE.toFixed(2)})`
    );

    const fallbackPreview = sorted
      .filter((topic) => topic.compositeScore > 0)
      .slice(0, 3)
      .map((topic) => `${topic.signal.title.slice(0, 40)}… s=${topic.compositeScore.toFixed(3)} a=${topic.affinity.toFixed(3)}`)
      .join(' | ');

    if (fallbackPreview) {
      console.warn(`[rank] top candidates below threshold: ${fallbackPreview}`);
    }

    return [];
  }

  for (const [index, topic] of ranked.slice(0, 3).entries()) {
    console.log(
      `[rank]   #${index + 1} score=${topic.compositeScore.toFixed(3)} ` +
      `aff=${topic.affinity.toFixed(3)} eng=${topic.engagement.toFixed(3)} ` +
      `fresh=${topic.freshness.toFixed(3)} nov=${topic.novelty.toFixed(3)} ` +
      `boost=${topic.incidentBoost.toFixed(3)} :: ${topic.signal.title.slice(0, 78)}`
    );
  }

  const best = ranked[0];
  console.log(
    `[rank] top pick: "${best.signal.title.slice(0, 60)}" ` +
    `(score=${best.compositeScore.toFixed(3)}, affinity=${best.affinity.toFixed(3)}, source=${best.signal.source})`
  );

  return ranked.map((topic) => ({
    signal: topic.signal,
    compositeScore: topic.compositeScore,
    suggestedAngle: topic.suggestedAngle,
    searchTerms: topic.searchTerms,
  }));
}
