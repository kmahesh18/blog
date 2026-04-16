/**
 * run.ts — pipeline entry point
 *
 * Usage:
 *   npx tsx scripts/pipeline/run.ts
 *   npx tsx scripts/pipeline/run.ts --dry-run  (skips publish)
 *   npx tsx scripts/pipeline/run.ts --collect-only  (collect + rank only)
 *
 * Exit codes:
 *   0  success
 *   1  pipeline failed (check logs)
 */
import { collectTrends } from './collect-trends.js';
import { rankTopics } from './rank-topic.js';
import { generatePost } from './generate-post.js';
import { validatePost } from './validate-post.js';
import { publishPost } from './publish-post.js';
import type { PipelineResult } from './types.js';

const DRY_RUN = process.argv.includes('--dry-run');
const COLLECT_ONLY = process.argv.includes('--collect-only');

async function run(): Promise<PipelineResult> {
  const startMs = Date.now();
  console.log(`\n${'─'.repeat(60)}`);
  console.log('Blog pipeline started', new Date().toISOString());
  if (DRY_RUN) console.log('[run] DRY RUN — will not commit or push');
  if (COLLECT_ONLY) console.log('[run] COLLECT ONLY — will not generate or publish');
  console.log(`${'─'.repeat(60)}\n`);

  // ── Step 1: Collect ────────────────────────────────────────────────────────
  let signals;
  try {
    signals = await collectTrends();
  } catch (err) {
    return fail(`Trend collection threw: ${(err as Error).message}`, startMs);
  }

  if (signals.length === 0) {
    return fail('No trend signals collected — check API keys and rate limits', startMs);
  }

  // ── Step 2: Rank ───────────────────────────────────────────────────────────
  const ranked = rankTopics(signals);
  const best = ranked[0];

  if (ranked.length > 0) {
    console.log('[run] shortlist:');
    for (const [index, topic] of ranked.slice(0, 3).entries()) {
      console.log(
        `[run]   #${index + 1} score=${topic.compositeScore.toFixed(3)} ` +
        `source=${topic.signal.source} title="${topic.signal.title.slice(0, 90)}"`
      );
    }
  }

  if (!best) {
    return fail('No topics passed ranking filters. Signals may be off-focus, too old, or too similar to existing posts.', startMs);
  }

  if (COLLECT_ONLY) {
    const durationMs = Date.now() - startMs;
    console.log(`\n${'─'.repeat(60)}`);
    console.log(`[run] collect-only complete in ${(durationMs / 1000).toFixed(1)}s`);
    console.log(`[run] best topic candidate: "${best.signal.title}"`);
    console.log(`${'─'.repeat(60)}\n`);
    return { success: true, topic: best, durationMs };
  }

  // ── Step 3: Generate ───────────────────────────────────────────────────────
  let post;
  try {
    post = await generatePost(best);
  } catch (err) {
    return fail(classifyGenerationError(err), startMs, best);
  }

  // ── Step 4: Validate ───────────────────────────────────────────────────────
  const validation = validatePost(post);

  if (!validation.valid) {
    console.error('[run] Validation errors:', validation.errors);
    return fail(`Post failed validation: ${validation.errors.join('; ')}`, startMs, best);
  }

  // ── Step 5: Publish ────────────────────────────────────────────────────────
  let publishedPath: string | undefined;

  if (DRY_RUN) {
    console.log('[run] DRY RUN — skipping git publish');
    console.log('\n--- Post preview (first 400 chars) ---');
    console.log(post.fullMarkdown.slice(0, 400));
    console.log('---\n');
  } else {
    try {
      publishedPath = publishPost(post);
    } catch (err) {
      return fail(`Publish failed: ${(err as Error).message}`, startMs, best);
    }
  }

  const durationMs = Date.now() - startMs;
  console.log(`\n${'─'.repeat(60)}`);
  console.log(`Pipeline complete in ${(durationMs / 1000).toFixed(1)}s`);
  console.log(`Post: "${post.frontmatter.title}"`);
  if (publishedPath) console.log(`File: ${publishedPath}`);
  console.log(`${'─'.repeat(60)}\n`);

  return { success: true, publishedPath, topic: best, durationMs };
}

function fail(message: string, startMs: number, topic?: ReturnType<typeof rankTopics>[0]): PipelineResult {
  console.error(`[run] FAILED: ${message}`);
  return {
    success: false,
    errors: [message],
    topic,
    durationMs: Date.now() - startMs,
  };
}

function classifyGenerationError(error: unknown): string {
  const message = (error as Error).message || String(error);

  if (/429|rate limit|quota/i.test(message)) {
    return `Generation was rate-limited by the free model quota: ${message}`;
  }
  if (/401|403|unauthorized|forbidden|token/i.test(message)) {
    return `Generation auth failed. Check GITHUB_MODELS_TOKEN permissions: ${message}`;
  }

  return `Generation failed: ${message}`;
}

// ── Entry ─────────────────────────────────────────────────────────────────────
run()
  .then(result => {
    if (!result.success) {
      process.exit(1);
    }
  })
  .catch(err => {
    console.error('[run] Unhandled error:', err);
    process.exit(1);
  });