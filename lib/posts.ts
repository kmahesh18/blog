import fs from "fs";
import path from "path";
import matter from "gray-matter";
import type { BlogPost, ExternalLink } from "./types";

export type { BlogPost, ExternalLink } from "./types";

const contentDirectory = path.join(process.cwd(), "content");

function calculateReadingTime(content: string): string {
  const wordsPerMinute = 200;
  const words = content.trim().split(/\s+/).length;
  const minutes = Math.ceil(words / wordsPerMinute);
  return `${minutes} min read`;
}

export function getAllPosts(): BlogPost[] {
  const fileNames = fs.readdirSync(contentDirectory);
  const posts = fileNames
    .filter((fileName) => fileName.endsWith(".md"))
    .map((fileName) => {
      const name = fileName.replace(/\.md$/, "");
      const fullPath = path.join(contentDirectory, fileName);
      const fileContents = fs.readFileSync(fullPath, "utf8");
      const { data, content } = matter(fileContents);

      // Skip drafts in production
      if (data.draft && process.env.NODE_ENV === "production") {
        return null;
      }

      return {
        name,
        title: data.title,
        author: data.author,
        date: data.date,
        tags: data.tags || [],
        excerpt: data.excerpt,
        body: content,
        readingTime: calculateReadingTime(content),
        cover: data.cover || null,
        linksCover: data.linksCover || data.cover || null,
        externalLinks: data.externalLinks || [],
        canonical: data.canonical || null,
        draft: data.draft || false,
      };
    })
    .filter(Boolean) as BlogPost[];

  // Sort posts by date in descending order
  return posts.sort((a, b) => (a.date > b.date ? -1 : 1));
}

export function getPostBySlug(slug: string): BlogPost | undefined {
  try {
    const fullPath = path.join(contentDirectory, `${slug}.md`);
    const fileContents = fs.readFileSync(fullPath, "utf8");
    const { data, content } = matter(fileContents);

    return {
      name: slug,
      title: data.title,
      author: data.author,
      date: data.date,
      tags: data.tags || [],
      excerpt: data.excerpt,
      body: content,
      readingTime: calculateReadingTime(content),
      cover: data.cover || null,
      linksCover: data.linksCover || data.cover || null,
      externalLinks: data.externalLinks || [],
      canonical: data.canonical || null,
      draft: data.draft || false,
    };
  } catch (error) {
    return undefined;
  }
}

export function getRelatedPosts(currentPost: BlogPost, limit: number = 3): BlogPost[] {
  const allPosts = getAllPosts();
  const currentTagsLower = currentPost.tags.map(tag => tag.toLowerCase());
  
  return allPosts
    .filter((post) => post.name !== currentPost.name)
    .map((post) => ({
      post,
      score: post.tags.filter((tag) => currentTagsLower.includes(tag.toLowerCase())).length,
    }))
    .filter(({ score }) => score > 0) // Only include posts with at least one matching tag
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ post }) => post);
}

export function getAllTags(): { tag: string; count: number }[] {
  const posts = getAllPosts();
  const tagCount: Record<string, { tag: string; count: number }> = {};
  
  posts.forEach((post) => {
    post.tags.forEach((tag) => {
      const tagLower = tag.toLowerCase();
      if (!tagCount[tagLower]) {
        tagCount[tagLower] = { tag, count: 0 };
      }
      tagCount[tagLower].count += 1;
    });
  });
  
  return Object.values(tagCount)
    .sort((a, b) => b.count - a.count);
}
