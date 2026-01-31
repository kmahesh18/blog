import Link from "next/link";
import type { BlogPost } from "@/lib/types";

interface RelatedPostsProps {
  posts: BlogPost[];
  className?: string;
}

export function RelatedPosts({ posts, className }: RelatedPostsProps) {
  if (!posts || posts.length === 0) {
    return null;
  }

  return (
    <section className={className}>
      <h2 className="text-xl font-bold mb-6">
        More from Mahesh Kumar
      </h2>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <Link
            key={post.name}
            href={`/${post.name}`}
            className="group block"
          >
            {/* Thumbnail */}
            {post.linksCover && (
              <div className="aspect-[16/10] overflow-hidden rounded-md mb-3 bg-muted">
                <img
                  src={post.linksCover}
                  alt={post.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
            )}
            {/* Content */}
            <div>
              <h3 className="font-bold text-base leading-tight group-hover:text-primary transition-colors line-clamp-2 mb-1">
                {post.title}
              </h3>
              <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                {post.excerpt}
              </p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{post.date}</span>
                <span>·</span>
                <span>{post.readingTime}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
