/**
 * generate-post.ts
 * Generates a publish-ready markdown post using GitHub Models API.
 * Uses free public APIs for lightweight research context.
 */
import type {
  RankedTopic,
  GeneratedPost,
  PostExternalLink,
  PostFrontmatter,
} from './types.js';

const MODELS_ENDPOINT =
  process.env.GITHUB_MODELS_ENDPOINT ??
  'https://models.inference.ai.azure.com/chat/completions';
const DEFAULT_MODEL = process.env.GITHUB_MODELS_MODEL ?? 'gpt-4.1-mini';
const MIN_BODY_WORDS = 420;

interface HNSearchHit {
  title?: string;
  url?: string;
}

interface ChatCompletionPart {
  type?: string;
  text?: string;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | ChatCompletionPart[];
    };
  }>;
  error?: {
    message?: string;
  };
}

interface ModelOutput {
  frontmatter?: Partial<PostFrontmatter> & {
    externalLinks?: Array<PostExternalLink | string>;
  };
  body?: string;
}

const SYSTEM_PROMPT = `You are the writing assistant for Mahesh Kumar's technical blog.

Write with a practical, honest tone.

Voice rules:
- Start with why this matters right now.
- Keep sentences concise and concrete.
- Include tradeoffs, not hype.
- Add at least one short runnable code block.
- Use inline markdown links for factual claims.

Output requirements:
- Return ONLY valid JSON.
- No markdown fences.
- Use this exact shape:
{
  "frontmatter": {
    "title": "...",
    "author": "Mahesh Kumar",
    "date": "YYYY-MM-DD",
    "tags": ["tag1", "tag2", "tag3"],
    "excerpt": "...",
    "externalLinks": [
      { "label": "Resource Name", "url": "https://...", "icon": "book" }
    ],
    "draft": false
  },
  "body": "full markdown body with \\n newlines"
}

Body structure:
1. Hook paragraph.
2. Context section.
3. Core technical explanation with code.
4. Practical action section.
5. Resources section that maps to frontmatter externalLinks.

Length requirement:
- Body must be between 450 and 1100 words.
`;

function escapeYaml(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n+/g, ' ').trim();
}

function countWords(value: string): number {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .length;
}

function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function deriveLinkLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    const root = host.split('.')[0] ?? host;
    return root.length > 1 ? root.charAt(0).toUpperCase() + root.slice(1) : 'Reference';
  } catch {
    return 'Reference';
  }
}

function normalizeExternalLinks(
  rawLinks: Array<PostExternalLink | string> | undefined,
  fallbackLinks: PostExternalLink[]
): PostExternalLink[] {
  const deduped = new Map<string, PostExternalLink>();

  for (const item of rawLinks ?? []) {
    const link = typeof item === 'string'
      ? { label: deriveLinkLabel(item), url: item }
      : {
          label: item.label?.trim() || deriveLinkLabel(item.url),
          url: item.url?.trim() || '',
          icon: item.icon?.trim() || undefined,
        };

    if (!/^https?:\/\//i.test(link.url)) {
      continue;
    }

    deduped.set(link.url, link);
  }

  for (const fallback of fallbackLinks) {
    if (!deduped.has(fallback.url)) {
      deduped.set(fallback.url, fallback);
    }
  }

  return [...deduped.values()].slice(0, 6);
}

function chooseCoverImageUrl(topic: RankedTopic, tags: string[]): string {
  const mode = (process.env.PIPELINE_IMAGE_SOURCE ?? 'picsum').toLowerCase();
  if (mode === 'none') {
    return '';
  }

  const fallback = process.env.PIPELINE_IMAGE_FALLBACK_URL?.trim();
  if (fallback) {
    if (/unsplash\.com\/photos\//i.test(fallback)) {
      console.warn('[generate] PIPELINE_IMAGE_FALLBACK_URL looks like an HTML page URL. Ignoring it.');
    } else {
      return fallback;
    }
  }

  const terms = [
    ...tags,
    ...topic.searchTerms,
    topic.signal.source,
  ]
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .slice(0, 6);

  if (terms.length === 0) {
    return '';
  }

  if (mode === 'unsplash') {
    return `https://source.unsplash.com/1600x900/?${encodeURIComponent(terms.join(','))}`;
  }

  const seed = encodeURIComponent(terms.join('-'));
  return `https://picsum.photos/seed/${seed}/1600/900`;
}

async function searchHackerNews(query: string): Promise<PostExternalLink[]> {
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=4`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HN search failed (${response.status})`);
  }

  const data = (await response.json()) as { hits?: HNSearchHit[] };
  return (data.hits ?? [])
    .filter((hit) => Boolean(hit.title && hit.url))
    .map((hit) => ({
      label: hit.title!.slice(0, 80),
      url: hit.url!,
      icon: 'book',
    }));
}

async function searchWikipedia(query: string): Promise<PostExternalLink[]> {
  const url = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=4&namespace=0&format=json`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Wikipedia search failed (${response.status})`);
  }

  const payload = (await response.json()) as [string, string[], string[], string[]];
  const titles = payload[1] ?? [];
  const links = payload[3] ?? [];

  return links
    .map((link, index) => ({
      label: titles[index] || deriveLinkLabel(link),
      url: link,
      icon: 'book',
    }))
    .filter((link) => /^https?:\/\//i.test(link.url));
}

async function collectResearchLinks(topic: RankedTopic): Promise<PostExternalLink[]> {
  const query = [topic.signal.title, ...topic.searchTerms]
    .join(' ')
    .split(/\s+/)
    .slice(0, 12)
    .join(' ');

  const results = await Promise.allSettled([
    searchHackerNews(query),
    searchWikipedia(query),
  ]);

  const deduped = new Map<string, PostExternalLink>();
  deduped.set(topic.signal.url, {
    label: topic.signal.title,
    url: topic.signal.url,
    icon: 'book',
  });

  for (const result of results) {
    if (result.status === 'fulfilled') {
      for (const link of result.value) {
        if (!deduped.has(link.url)) {
          deduped.set(link.url, link);
        }
      }
    } else {
      console.warn(`[generate] research source failed: ${result.reason}`);
    }
  }

  return [...deduped.values()].slice(0, 8);
}

function extractCompletionText(data: ChatCompletionResponse): string {
  const content = data.choices?.[0]?.message?.content;

  if (typeof content === 'string') {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => part.text ?? '')
      .join('')
      .trim();
  }

  if (data.error?.message) {
    throw new Error(data.error.message);
  }

  throw new Error('Model response had no text content');
}

async function callGitHubModel(system: string, user: string): Promise<string> {
  const tokenCandidates = [
    process.env.GITHUB_MODELS_TOKEN?.trim(),
    process.env.GITHUB_TOKEN?.trim(),
  ]
    .filter((value): value is string => Boolean(value))
    .filter((value, index, array) => array.indexOf(value) === index);

  if (tokenCandidates.length === 0) {
    throw new Error('GITHUB_MODELS_TOKEN is not set');
  }

  let lastError = 'Unknown GitHub Models error';

  for (let i = 0; i < tokenCandidates.length; i++) {
    const token = tokenCandidates[i];
    const response = await fetch(MODELS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'api-key': token,
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        temperature: 0.45,
        max_tokens: 3000,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });

    const raw = await response.text();
    if (response.ok) {
      let data: ChatCompletionResponse;
      try {
        data = JSON.parse(raw) as ChatCompletionResponse;
      } catch (error) {
        throw new Error(`Could not parse model response JSON: ${(error as Error).message}`);
      }

      return extractCompletionText(data);
    }

    lastError = `GitHub Models API ${response.status}: ${raw.slice(0, 500)}`;
    const canRetry = i < tokenCandidates.length - 1;
    const authError = response.status === 401 || response.status === 403;

    if (canRetry && authError) {
      console.warn(`[generate] model token attempt ${i + 1} unauthorized (${response.status}), trying fallback token`);
      continue;
    }

    break;
  }

  throw new Error(lastError);
}

function parseModelOutput(rawResponse: string): ModelOutput {
  const clean = rawResponse
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(clean) as ModelOutput;
  } catch (error) {
    throw new Error(`Model returned invalid JSON: ${(error as Error).message}. Raw: ${clean.slice(0, 800)}`);
  }
}

function normalizeOutput(
  topic: RankedTopic,
  parsed: ModelOutput,
  today: string,
  researchLinks: PostExternalLink[]
): PostFrontmatter {
  const frontmatter = parsed.frontmatter ?? {};
  const tags = (frontmatter.tags ?? topic.signal.tags)
    .map((tag) => normalizeTag(tag))
    .filter(Boolean)
    .slice(0, 5);

  if (tags.length === 0) {
    tags.push('engineering', 'webdev', 'trending');
  }

  const title = (frontmatter.title ?? topic.signal.title).trim().slice(0, 120);
  const excerpt = (frontmatter.excerpt ?? topic.signal.summary ?? `A practical take on ${topic.signal.title}.`)
    .replace(/\s+/g, ' ')
    .trim();

  const externalLinks = normalizeExternalLinks(frontmatter.externalLinks, researchLinks);
  const cover = chooseCoverImageUrl(topic, tags);

  return {
    title,
    author: 'Mahesh Kumar',
    date: today,
    tags,
    excerpt,
    cover,
    linksCover: cover,
    externalLinks,
    draft: frontmatter.draft ?? false,
    canonical: typeof frontmatter.canonical === 'string' ? frontmatter.canonical : undefined,
  };
}

function buildYamlFrontmatter(frontmatter: PostFrontmatter): string[] {
  const lines = [
    '---',
    `title: "${escapeYaml(frontmatter.title)}"`,
    `author: "${escapeYaml(frontmatter.author)}"`,
    `date: "${frontmatter.date}"`,
    `tags: [${frontmatter.tags.map((tag) => `"${escapeYaml(tag)}"`).join(', ')}]`,
    `excerpt: "${escapeYaml(frontmatter.excerpt)}"`,
    `cover: "${escapeYaml(frontmatter.cover)}"`,
    `linksCover: "${escapeYaml(frontmatter.linksCover)}"`,
  ];

  if (frontmatter.externalLinks.length === 0) {
    lines.push('externalLinks: []');
  } else {
    lines.push('externalLinks:');
    for (const link of frontmatter.externalLinks) {
      lines.push(`  - label: "${escapeYaml(link.label)}"`);
      lines.push(`    url: "${escapeYaml(link.url)}"`);
      if (link.icon) {
        lines.push(`    icon: "${escapeYaml(link.icon)}"`);
      }
    }
  }

  if (frontmatter.canonical) {
    lines.push(`canonical: "${escapeYaml(frontmatter.canonical)}"`);
  }

  lines.push(`draft: ${frontmatter.draft ?? false}`);
  lines.push('---');
  return lines;
}

export async function generatePost(topic: RankedTopic): Promise<GeneratedPost> {
  const today = new Date().toISOString().split('T')[0];
  const researchLinks = await collectResearchLinks(topic);
  const researchList = researchLinks.map((link) => `- ${link.label}: ${link.url}`).join('\n');

  const userPrompt = `Write a post for this selected topic.

Topic title: ${topic.signal.title}
Primary source: ${topic.signal.url}
Topic source platform: ${topic.signal.source}
Suggested angle: ${topic.suggestedAngle}
Context tags: ${topic.signal.tags.join(', ')}
${topic.signal.summary ? `Topic summary: ${topic.signal.summary}` : ''}
Date: ${today}

Research links collected from free APIs:
${researchList}

Requirements:
1. Use the sources above for facts.
2. Include at least one code block.
3. Keep it practical and concise.
4. Body length must be 450-1100 words.
5. Make frontmatter externalLinks an array of objects with label and url.
6. Return ONLY JSON.`;

  console.log(`[generate] requesting model output for: "${topic.signal.title.slice(0, 70)}"`);
  const prompts = [
    userPrompt,
    `${userPrompt}\n\nIMPORTANT: Your previous response was too short. Regenerate the full post with 500-900 words and richer technical depth while preserving valid JSON output.`,
  ];

  let parsed: ModelOutput | undefined;
  let selectedBody = '';
  for (let attempt = 0; attempt < prompts.length; attempt++) {
    const rawResponse = await callGitHubModel(SYSTEM_PROMPT, prompts[attempt]);
    const candidate = parseModelOutput(rawResponse);

    if (!candidate.body || typeof candidate.body !== 'string') {
      continue;
    }

    selectedBody = candidate.body.trim();
    parsed = candidate;

    if (countWords(selectedBody) >= MIN_BODY_WORDS) {
      break;
    }

    console.warn(`[generate] attempt ${attempt + 1} produced short body (${countWords(selectedBody)} words), retrying`);
  }

  if (!parsed || !parsed.body || typeof parsed.body !== 'string') {
    throw new Error('Model output missing body');
  }

  if (countWords(selectedBody) < MIN_BODY_WORDS) {
    throw new Error(`Model output too short after retries: ${countWords(selectedBody)} words`);
  }

  const frontmatter = normalizeOutput(topic, parsed, today, researchLinks);
  const yamlLines = buildYamlFrontmatter(frontmatter);
  const body = selectedBody;
  const fullMarkdown = `${yamlLines.join('\n')}\n\n${body}\n`;

  console.log(`[generate] post ready: "${frontmatter.title}" (${body.split(/\s+/).length} words)`);

  return {
    frontmatter,
    body,
    fullMarkdown,
  };
}