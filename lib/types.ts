export interface ExternalLink {
  label: string;
  url: string;
  icon?: string;
}

export interface BlogPost {
  name: string;
  title: string;
  author: string;
  date: string;
  tags: string[];
  excerpt: string;
  body: string;
  readingTime: string;
  cover?: string;
  linksCover?: string;
  externalLinks?: ExternalLink[];
  canonical?: string;
  draft?: boolean;
}

export interface Author {
  name: string;
  avatar: string;
  bio: string;
  twitter?: string;
  github?: string;
  linkedin?: string;
  website?: string;
}
