/**
 * publish-post.ts
 * Writes the markdown file to /content, then commits and pushes via git.
 * Expects the git working directory to already be authenticated
 * (GitHub Actions uses GITHUB_TOKEN with contents:write permission).
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import type { GeneratedPost } from './types.js';

const CONTENT_DIR = path.join(process.cwd(), 'content');

// ── Helpers ───────────────────────────────────────────────────────────────────

function slugify(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')                     // decompose accents
    .replace(/[\u0300-\u036f]/g, '')      // strip diacritics
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function git(cmd: string): string {
  try {
    return execSync(`git ${cmd}`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();
  } catch (error) {
    const stderr = (error as { stderr?: Buffer }).stderr?.toString('utf8')?.trim();
    const message = stderr || (error as Error).message;
    throw new Error(`git ${cmd} failed: ${message}`);
  }
}

function normaliseTitle(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenise(value: string): Set<string> {
  return new Set(
    normaliseTitle(value)
      .split(' ')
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

function assertNotDuplicateContent(post: GeneratedPost): void {
  const files = fs.readdirSync(CONTENT_DIR).filter((file) => file.endsWith('.md'));
  const incomingTitle = normaliseTitle(post.frontmatter.title);
  const incomingTokens = tokenise(`${post.frontmatter.title} ${post.frontmatter.excerpt}`);

  for (const file of files) {
    const fullPath = path.join(CONTENT_DIR, file);
    const markdown = fs.readFileSync(fullPath, 'utf8');
    const { data } = matter(markdown);

    const existingTitle = normaliseTitle(String(data.title || file.replace(/\.md$/, '').replace(/-/g, ' ')));
    const existingExcerpt = String(data.excerpt || '');
    const similarity = jaccardSimilarity(incomingTokens, tokenise(`${existingTitle} ${existingExcerpt}`));

    if (existingTitle === incomingTitle || similarity >= 0.72) {
      throw new Error(
        `Likely duplicate of ${file}: title/excerpt similarity ${similarity.toFixed(2)}`
      );
    }
  }
}

// ── Main export ───────────────────────────────────────────────────────────────

export function publishPost(post: GeneratedPost): string {
  fs.mkdirSync(CONTENT_DIR, { recursive: true });
  assertNotDuplicateContent(post);

  const slug = slugify(post.frontmatter.title);
  if (!slug) {
    throw new Error('Could not derive a valid slug from title');
  }
  const filename = `${slug}.md`;
  const filepath = path.join(CONTENT_DIR, filename);

  // Refuse to overwrite — prefer failing loudly over silent data loss
  if (fs.existsSync(filepath)) {
    throw new Error(`File already exists: ${filepath}. Slug collision — run with a different date or title.`);
  }

  fs.writeFileSync(filepath, post.fullMarkdown, 'utf8');
  console.log(`[publish] wrote ${filename} (${post.fullMarkdown.length} bytes)`);

  // Git commit
  git(`add "${filepath}"`);

  const commitMsg = [
    `auto: publish "${post.frontmatter.title.slice(0, 50)}"`,
    '',
    `Source: pipeline run ${new Date().toISOString()}`,
    `Tags: ${post.frontmatter.tags.join(', ')}`,
  ].join('\n');

  git(`commit -m ${JSON.stringify(commitMsg)}`);
  console.log('[publish] committed');

  git('push origin main');
  console.log('[publish] pushed to origin/main');

  return filepath;
}