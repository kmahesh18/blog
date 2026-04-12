export interface TrendSignal {
  id: string;
  title: string;
  url: string;
  source: 'hackernews' | 'devto' | 'arxiv';
  score: number; // source-native engagement metric (HN points, stars, reactions…)
  publishedAt: Date;
  tags: string[];
  summary?: string;
}

export interface PostExternalLink {
  label: string;
  url: string;
  icon?: string;
}

export interface RankedTopic {
  signal: TrendSignal;
  compositeScore: number;
  suggestedAngle: string;
  searchTerms: string[];
}

export interface PostFrontmatter {
  title: string;
  author: string;
  date: string;
  tags: string[];
  excerpt: string;
  cover: string;
  linksCover: string;
  externalLinks: PostExternalLink[];
  draft?: boolean;
  canonical?: string;
}

export interface GeneratedPost {
  frontmatter: PostFrontmatter;
  body: string;
  fullMarkdown: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface PipelineResult {
  success: boolean;
  publishedPath?: string;
  topic?: RankedTopic;
  errors?: string[];
  durationMs: number;
}