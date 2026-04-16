/**
 * validate-post.ts
 * Quality gate before anything hits git. Failures → discard + exit 1.
 * Warnings are logged but never block publish.
 */
import type { GeneratedPost, ValidationResult } from './types.js';

// ── Thresholds ────────────────────────────────────────────────────────────────

function parseIntegerEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

const PROFILE_MIN_WORDS = parseIntegerEnv('PIPELINE_POST_MIN_WORDS', 1600, 700, 5000);
const PROFILE_MAX_WORDS = parseIntegerEnv('PIPELINE_POST_MAX_WORDS', 2000, 900, 6500);

const TITLE = { min: 30, max: 80 };
const EXCERPT = { min: 80, max: 200 };
const TAGS = { min: 2, max: 6 };
const WORDS = {
  min: parseIntegerEnv('PIPELINE_VALIDATE_MIN_WORDS', Math.max(900, PROFILE_MIN_WORDS - 250), 500, 5000),
  max: parseIntegerEnv('PIPELINE_VALIDATE_MAX_WORDS', PROFILE_MAX_WORDS + 700, 900, 8000),
};

const TECH_TAG_HINTS = [
  'ai', 'ml', 'llm', 'rag', 'agent', 'claude', 'openai', 'anthropic',
  'algorithm', 'dsa', 'leetcode', 'codeforces',
  'os', 'kernel', 'network', 'database', 'system', 'backend', 'api',
  'node', 'javascript', 'typescript', 'react', 'next',
  'security', 'vulnerability', 'cve', 'supply-chain', 'npm', 'axios',
];

// Patterns that suggest the model repeated itself or hallucinated structure
const SUSPICIOUS_PHRASES = [
  'as an ai language model',
  'i cannot provide',
  'i apologize',
  'based on my training data',
  'please note that',
  'it is important to note',
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function wordCount(markdown: string): number {
  // Strip code blocks before counting prose words
  return markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]+`/g, '')
    .split(/\s+/)
    .filter(Boolean).length;
}

function paragraphRepetitionRatio(body: string): number {
  const paragraphs = body.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  const fingerprints = paragraphs.map(p => p.slice(0, 80).toLowerCase());
  const unique = new Set(fingerprints).size;
  return paragraphs.length > 0 ? unique / paragraphs.length : 1;
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

// ── Main export ───────────────────────────────────────────────────────────────

export function validatePost(post: GeneratedPost): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { frontmatter: fm, body, fullMarkdown } = post;

  // 1. Required frontmatter fields
  const required = ['title', 'author', 'date', 'tags', 'excerpt'] as const;
  for (const field of required) {
    const val = fm[field as keyof typeof fm];
    if (!val || (Array.isArray(val) && val.length === 0)) {
      errors.push(`Missing frontmatter field: ${field}`);
    }
  }

  // 2. Title
  const titleLen = (fm.title ?? '').length;
  if (titleLen < TITLE.min) errors.push(`Title too short (${titleLen} chars, min ${TITLE.min})`);
  if (titleLen > TITLE.max) warnings.push(`Title long (${titleLen} chars, max ${TITLE.max})`);

  // 3. Excerpt
  const excerptLen = (fm.excerpt ?? '').length;
  if (excerptLen < EXCERPT.min) errors.push(`Excerpt too short (${excerptLen} chars, min ${EXCERPT.min})`);
  if (excerptLen > EXCERPT.max) warnings.push(`Excerpt long (${excerptLen} chars)`);

  // 4. Tags
  const tagCount = (fm.tags ?? []).length;
  if (tagCount < TAGS.min) errors.push(`Too few tags (${tagCount}, min ${TAGS.min})`);
  if (tagCount > TAGS.max) warnings.push(`Many tags (${tagCount})`);

  // Validate tag format: lowercase, no spaces
  for (const tag of fm.tags ?? []) {
    if (tag !== tag.toLowerCase()) warnings.push(`Tag not lowercase: "${tag}"`);
    if (/\s/.test(tag)) warnings.push(`Tag contains spaces: "${tag}"`);
  }

  const techTagCount = (fm.tags ?? []).filter((tag) => {
    const lower = tag.toLowerCase();
    return TECH_TAG_HINTS.some((hint) => lower.includes(hint));
  }).length;
  if (techTagCount === 0) {
    errors.push('Tags are not aligned with the configured CSE/tech focus profile');
  }

  // 5. Date is today
  const today = new Date().toISOString().split('T')[0];
  if (fm.date !== today) {
    warnings.push(`Post date (${fm.date}) does not match today (${today})`);
  }

  // 6. Word count
  const words = wordCount(body);
  if (words < WORDS.min) errors.push(`Body too short (${words} words, min ${WORDS.min})`);
  if (words > WORDS.max) warnings.push(`Long post (${words} words)`);

  // 7. Code block presence — technical blog should almost always have one
  const codeBlocks = Math.floor((body.match(/```/g) ?? []).length / 2);
  if (codeBlocks === 0) {
    warnings.push('No code blocks — consider adding practical examples');
  }
  if (codeBlocks < 2) {
    warnings.push(`Low code example count (${codeBlocks}) — long-form posts should usually include at least 2`);
  }

  const headingCount = (body.match(/^##\s+/gm) ?? []).length;
  if (headingCount < 4) {
    warnings.push(`Low section count (${headingCount}) — long-form posts should include richer structure`);
  }

  // 8. External links
  const linkCount = (fm.externalLinks ?? []).length;
  if (linkCount === 0) warnings.push('No external links — add references');
  if (linkCount > 10) warnings.push(`Many external links (${linkCount})`);

  // 9. Validate external link object format
  for (const link of fm.externalLinks ?? []) {
    if (!link || typeof link !== 'object') {
      errors.push('Invalid external link item: expected object with label and url');
      continue;
    }

    if (!link.label || link.label.trim().length < 2) {
      warnings.push(`External link label is weak: "${link.label ?? ''}"`);
    }

    if (!link.url || !isHttpUrl(link.url)) {
      errors.push(`Invalid external link URL (not http/https): "${link.url ?? ''}"`);
    }

    if (link.icon && /\s/.test(link.icon)) {
      warnings.push(`External link icon contains spaces: "${link.icon}"`);
    }
  }

  // 10. Suspicious AI-speak
  const bodyLower = body.toLowerCase();
  for (const phrase of SUSPICIOUS_PHRASES) {
    if (bodyLower.includes(phrase)) {
      errors.push(`Suspicious AI phrase detected: "${phrase}"`);
    }
  }

  // 11. Repetition heuristic
  const repRatio = paragraphRepetitionRatio(body);
  if (repRatio < 0.65) {
    warnings.push(`High paragraph repetition (${Math.round(repRatio * 100)}% unique)`);
  }

  // 12. Frontmatter parseable plus cover URL sanity checks
  if (!fullMarkdown.startsWith('---')) {
    errors.push('fullMarkdown does not start with frontmatter fence (---)');
  }
  if ((fullMarkdown.match(/^---/gm) ?? []).length < 2) {
    errors.push('Frontmatter block is not properly closed');
  }
  if (fm.cover && !(isHttpUrl(fm.cover) || fm.cover.startsWith('/'))) {
    errors.push(`cover must be an absolute http URL or /images path, got "${fm.cover}"`);
  }
  if (fm.linksCover && !(isHttpUrl(fm.linksCover) || fm.linksCover.startsWith('/'))) {
    warnings.push(`linksCover should be an absolute http URL or /images path, got "${fm.linksCover}"`);
  }

  // ── Summary ────────────────────────────────────────────────────────────────

  if (errors.length === 0) {
    console.log(`[validate] PASS — ${words} words, ${tagCount} tags, ${linkCount} links`);
  } else {
    console.error(`[validate] FAIL — ${errors.length} error(s): ${errors.join('; ')}`);
  }
  if (warnings.length > 0) {
    console.warn(`[validate] warnings: ${warnings.join('; ')}`);
  }

  return { valid: errors.length === 0, errors, warnings };
}