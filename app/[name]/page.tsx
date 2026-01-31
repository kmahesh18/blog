import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getAllPosts, getPostBySlug, getRelatedPosts } from "@/lib/posts";
import rehypeRaw from "rehype-raw";
import { CodeBlock } from "@/components/code-block";
import { ReadingProgress } from "@/components/reading-progress";
import { Toolbar } from "@/components/toolbar";
import { RelatedPosts } from "@/components/related-posts";
import { Calendar, ArrowLeft, Tag } from "lucide-react";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://blogs.maheshdev.tech";

interface BlogPageProps {
  params: Promise<{
    name: string;
  }>;
}

export async function generateStaticParams() {
  const posts = getAllPosts();
  return posts.map((post) => ({
    name: post.name,
  }));
}

export async function generateMetadata({ params }: BlogPageProps) {
  const resolvedParams = await params;
  const blog = getPostBySlug(resolvedParams.name);

  if (!blog) {
    return {
      title: "Blog Not Found",
    };
  }

  const blogUrl = `${siteUrl}/${blog.name}`;
  const coverImage = blog.cover || "https://lh3.googleusercontent.com/a/ACg8ocKSLyQh8sqWmrbeN6nUAhgSywnIz7l31JqD6FJumBjqnd88RLrT=s576-c-no";

  return {
    title: blog.title,
    description: blog.excerpt,
    keywords: blog.tags,
    authors: [{ name: blog.author }],
    openGraph: {
      type: "article",
      locale: "en_US",
      url: blogUrl,
      siteName: "Mahesh's Blog",
      title: blog.title,
      description: blog.excerpt,
      publishedTime: `${blog.date}T00:00:00+05:30`,
      authors: [blog.author],
      tags: blog.tags,
      images: [
        {
          url: coverImage,
          width: 1200,
          height: 630,
          alt: blog.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: blog.title,
      description: blog.excerpt,
      images: [coverImage],
    },
    alternates: {
      canonical: blog.canonical || blogUrl,
    },
  };
}

// JSON-LD structured data component
function JsonLd({ blog, url }: { blog: any; url: string }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: blog.title,
    description: blog.excerpt,
    author: {
      "@type": "Person",
      name: blog.author,
      url: siteUrl,
    },
    datePublished: `${blog.date}T00:00:00+05:30`,
    dateModified: `${blog.date}T00:00:00+05:30`,
    publisher: {
      "@type": "Organization",
      name: "Mahesh's Blog",
      url: siteUrl,
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    keywords: blog.tags.join(", "),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

export default async function BlogPage({ params }: BlogPageProps) {
  const resolvedParams = await params;
  const blog = getPostBySlug(resolvedParams.name);

  if (!blog) {
    notFound();
  }

  const relatedPosts = getRelatedPosts(blog, 3);
  const blogUrl = `${siteUrl}/${blog.name}`;

  // Add IDs to headings for TOC
  const addHeadingIds = (content: string) => {
    return content.replace(/^(#{2,4})\s+(.+)$/gm, (match, hashes, text) => {
      const id = text
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      return `${hashes} ${text} {#${id}}`;
    });
  };

  return (
    <>
      <JsonLd blog={blog} url={blogUrl} />
      <ReadingProgress />

      <div className="min-h-screen">
        <div className="container mx-auto px-4 py-8 sm:py-12 max-w-4xl">

          <article>
            {/* Header */}
            <header className="mb-8 sm:mb-10">
              {/* Title */}
              <h1 className="text-3xl sm:text-3xl md:text-4xl lg:text-5xl font-bold mb-4 sm:mb-5 leading-tight tracking-tight">
                {blog.title}
              </h1>

              {/* Meta */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-sm text-muted-foreground mb-4">
                <div className="flex items-center gap-2">
                  <img
                    src="https://lh3.googleusercontent.com/a/ACg8ocKSLyQh8sqWmrbeN6nUAhgSywnIz7l31JqD6FJumBjqnd88RLrT=s576-c-no"
                    alt={blog.author}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full"
                  />
                  <span className="font-medium text-foreground">
                    {blog.author}
                  </span>
                </div>
                <span className="text-muted-foreground/50">•</span>
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <time dateTime={blog.date}>{blog.date}</time>
                </div>
              </div>

              {/* Tags */}
              <div className="flex flex-wrap gap-2">
                {blog.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary"
                  >
                    <Tag className="h-3 w-3" />
                    {tag}
                  </span>
                ))}
              </div>
            </header>

            {/* Toolbar (TOC + Share/Resources) */}
            <Toolbar
              content={blog.body}
              url={blogUrl}
              title={blog.title}
              excerpt={blog.excerpt}
              externalLinks={blog.externalLinks}
            />

            {/* Content */}
            <div className="markdown-content">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw]}
                components={{
                  code({ node, inline, className, children, ...props }: any) {
                    const match = /language-(\w+)/.exec(className || "");

                    if (!inline && match) {
                      return (
                        <CodeBlock language={match[1]}>
                          {String(children).replace(/\n$/, "")}
                        </CodeBlock>
                      );
                    }

                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  },
                  h2: ({ children, ...props }) => {
                    const text = String(children);
                    const id = text
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, "");
                    return (
                      <h2 id={id} {...props}>
                        {children}
                      </h2>
                    );
                  },
                  h3: ({ children, ...props }) => {
                    const text = String(children);
                    const id = text
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, "");
                    return (
                      <h3 id={id} {...props}>
                        {children}
                      </h3>
                    );
                  },
                  h4: ({ children, ...props }) => {
                    const text = String(children);
                    const id = text
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, "");
                    return (
                      <h4 id={id} {...props}>
                        {children}
                      </h4>
                    );
                  },
                  // Handle paragraphs to prevent nesting issues with images
                  p: ({ children, ...props }) => {
                    // Check if children contains only an image
                    const hasOnlyImage = 
                      Array.isArray(children) 
                        ? children.length === 1 && 
                          typeof children[0] === 'object' && 
                          children[0]?.type === 'img'
                        : typeof children === 'object' && 
                          (children as any)?.type === 'img';
                    
                    // If paragraph only contains an image, render children directly
                    if (hasOnlyImage) {
                      return <>{children}</>;
                    }
                    
                    return <p {...props}>{children}</p>;
                  },
                  img: ({ src, alt, ...props }) => {
                    // Handle local images - convert relative paths to public paths
                    let imageSrc = String(src || "");
                    if (imageSrc && !imageSrc.startsWith("http") && !imageSrc.startsWith("/")) {
                      // Local image - should be in public/images folder
                      imageSrc = `/images/${imageSrc}`;
                    }
                    
                    return (
                      <span className="block my-8">
                        <img
                          src={imageSrc}
                          alt={alt || ""}
                          className="rounded-lg w-full max-w-full"
                          loading="lazy"
                          {...props}
                        />
                        {alt && (
                          <span className="block text-center text-sm text-muted-foreground mt-2">
                            {alt}
                          </span>
                        )}
                      </span>
                    );
                  },
                }}
              >
                {blog.body}
              </ReactMarkdown>
            </div>
          </article>

          {/* Related Posts */}
          {relatedPosts.length > 0 && (
            <RelatedPosts posts={relatedPosts} className="mt-16 pt-8 border-t border-border/50 " />
          )}

          {/* Footer */}
          <div className="mt-16 pt-8 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-foreground hover:underline underline-offset-4 font-medium group"
            >
              <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
              <span>View all posts</span>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
