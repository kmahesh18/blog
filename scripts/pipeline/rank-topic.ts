/**
 * rank-topic.ts
 * Scores each trend signal on four dimensions and picks the best topic
 * that hasn't already been covered by an existing post.
 *
 * Composite score = weighted sum of:
 *   - freshness    (0-1): how recent is the signal?
 *   - engagement   (0-1): normalised source-native score
 *   - affinity     (0-1): how well does it fit the blog's topics?
 *   - novelty      (0-1): lower score for topics close to existing posts
 */
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import type { TrendSignal, RankedTopic } from './types.js';

const CONTENT_DIR = path.join(process.cwd(), 'content');

// Boost multipliers for keywords we strongly care about
const AFFINITY_MAP: Record<string, number> = {
  typescript: 1.6, nextjs: 1.6, 'next.js': 1.6,
  llm: 1.7, rag: 1.7, 'machine learning': 1.5, ai: 1.5,
  javascript: 1.4, react: 1.4,
  algorithm: 1.3, dsa: 1.3, backend: 1.2,
  performance: 1.2, 'open source': 1.1,
};

// Max engagement score per source (for normalisation)
const ENGAGEMENT_CAP: Record<TrendSignal['source'], number> = {
  hackernews: 600,
  devto: 250,
  arxiv: 10,
};

// Score weights — must sum to 1
const WEIGHTS = { freshness: 0.25, engagement: 0.30, affinity: 0.35, novelty: 0.10 };
const MIN_ACCEPTABLE_SCORE = 0.25;

interface ExistingPostFingerprint {
  slug: string;
  title: string;
  excerpt: string;
  tags: string[];
}

// ----- Scoring functions -----

function scoreFreshness(publishedAt: Date): number {
  const ageHours = (Date.now() - publishedAt.getTime()) / 3_600_000;
  if (ageHours < 6) return 1.0;
  if (ageHours < 24) return 0.85;
  if (ageHours < 48) return 0.65;
  if (ageHours < 72) return 0.4;
  return 0.2;
}

function scoreEngagement(signal: TrendSignal): number {
  const cap = ENGAGEMENT_CAP[signal.source];
  return Math.min(signal.score / cap, 1.0);
}

function scoreAffinity(signal: TrendSignal): number {
  const text = `${signal.title} ${signal.tags.join(' ')} ${signal.summary ?? ''}`.toLowerCase();
  let best = 0.4; // base if no keywords match
  for (const [kw, weight] of Object.entries(AFFINITY_MAP)) {
    if (text.includes(kw)) best = Math.max(best, weight);
  }
  return Math.min(best, 2.0) / 2.0; // normalise to 0-1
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

// ----- Helpers -----

function getExistingPosts(): ExistingPostFingerprint[] {
  if (!fs.existsSync(CONTENT_DIR)) return [];

  return fs.readdirSync(CONTENT_DIR)
    .filter(f => f.endsWith('.md'))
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
  const t = signal.title;
  if (signal.source === 'arxiv') return `Practical dev takeaways from: "${t}"`;
  if (signal.tags.some(tag => ['llm', 'ai', 'rag'].includes(tag.toLowerCase()))) {
    return `What this means for developers: ${t}`;
  }
  if (signal.tags.some(tag => ['algorithm', 'dsa'].includes(tag.toLowerCase()))) {
    return `Deep-dive with worked examples: ${t}`;
  }
  return `Practical guide: ${t}`;
}

// ----- Main export -----

export function rankTopics(signals: TrendSignal[]): RankedTopic[] {
  const existingPosts = getExistingPosts();
  console.log(`[rank] scoring ${signals.length} signals (${existingPosts.length} existing posts)`);

  const scored: RankedTopic[] = signals.map(signal => {
    const freshness = scoreFreshness(signal.publishedAt);
    const engagement = scoreEngagement(signal);
    const affinity = scoreAffinity(signal);
    const novelty = scoreNovelty(signal, existingPosts);

    const compositeScore =
      novelty === 0
        ? 0
        : freshness * WEIGHTS.freshness +
          engagement * WEIGHTS.engagement +
          affinity * WEIGHTS.affinity +
          novelty * WEIGHTS.novelty;

    return {
      signal,
      compositeScore,
      suggestedAngle: suggestAngle(signal),
      searchTerms: [signal.title, ...signal.tags.filter(Boolean).slice(0, 4)],
    };
  });

  const ranked = scored
    .filter(t => t.compositeScore >= MIN_ACCEPTABLE_SCORE)
    .sort((a, b) => b.compositeScore - a.compositeScore);

  if (ranked.length === 0) {
    console.warn('[rank] no topics passed the quality threshold');
  } else {
    console.log(
      `[rank] top pick: "${ranked[0].signal.title.slice(0, 60)}" ` +
      `(score=${ranked[0].compositeScore.toFixed(3)}, source=${ranked[0].signal.source})`
    );
  }

  return ranked;
}