"use client";

import Link from "next/link";
import { useState, useMemo, useRef } from "react";
import { Search, X, ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import type { BlogPost } from "@/lib/types";

interface SearchablePostsProps {
  posts: BlogPost[];
  postsPerPage?: number;
}

export function SearchablePosts({ posts, postsPerPage = 5 }: SearchablePostsProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const tagsContainerRef = useRef<HTMLDivElement>(null);

  // Get all unique tags (case-insensitive)
  const allTags = useMemo(() => {
    const tagMap = new Map<string, { tag: string; count: number }>();
    posts.forEach(post => {
      post.tags.forEach(tag => {
        const tagLower = tag.toLowerCase();
        if (!tagMap.has(tagLower)) {
          tagMap.set(tagLower, { tag, count: 0 });
        }
        tagMap.get(tagLower)!.count += 1;
      });
    });
    return Array.from(tagMap.values())
      .sort((a, b) => b.count - a.count)
      .map(({ tag }) => tag);
  }, [posts]);

  // Filter posts by search and tag
  const filteredPosts = useMemo(() => {
    let result = posts;

    if (selectedTag) {
      result = result.filter(post => 
        post.tags.some(tag => tag.toLowerCase() === selectedTag.toLowerCase())
      );
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      const queryWords = query.split(/\s+/);

      result = result.filter((post) => {
        const searchableText = [
          post.title,
          post.excerpt,
          post.tags.join(" "),
          post.body,
          post.author,
        ]
          .join(" ")
          .toLowerCase();

        return queryWords.every((word) => searchableText.includes(word));
      });
    }

    return result;
  }, [searchQuery, selectedTag, posts]);

  // Pagination
  const totalPages = Math.ceil(filteredPosts.length / postsPerPage);
  const paginatedPosts = useMemo(() => {
    const start = (currentPage - 1) * postsPerPage;
    return filteredPosts.slice(start, start + postsPerPage);
  }, [filteredPosts, currentPage, postsPerPage]);

  const handleSearch = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleTagSelect = (tag: string | null) => {
    setSelectedTag(tag);
    setCurrentPage(1);
  };

  const scrollTags = (direction: 'left' | 'right') => {
    if (tagsContainerRef.current) {
      const scrollAmount = 200;
      tagsContainerRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Bar - Simple, no focus effects */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" />
        <input
          type="text"
          placeholder="Search articles..."
          value={searchQuery}
          onChange={(e) => handleSearch(e.target.value)}
          className="w-full pl-12 pr-12 py-3 text-base bg-muted/50 border border-border/50 rounded-full placeholder:text-muted-foreground outline-none"
        />
        {searchQuery && (
          <button
            onClick={() => handleSearch("")}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-background/50"
            aria-label="Clear search"
          >
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        )}
      </div>

      {/* Tags Filter - Horizontal Scroll with arrows */}
      <div className="relative flex items-center">
        {/* Left scroll button */}
        <button
          onClick={() => scrollTags('left')}
          className="hidden sm:flex shrink-0 p-1.5 mr-2 bg-background border border-border/50 rounded-full hover:bg-muted transition-colors"
          aria-label="Scroll tags left"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {/* Tags container */}
        <div
          ref={tagsContainerRef}
          className="flex items-center gap-2 overflow-x-auto scrollbar-hide scroll-smooth flex-1"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <button
            onClick={() => handleTagSelect(null)}
            className={`shrink-0 px-4 py-2 text-sm font-medium rounded-full transition-colors ${
              selectedTag === null
                ? "bg-foreground text-background"
                : "bg-muted/50 text-muted-foreground hover:bg-muted"
            }`}
          >
            All
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => handleTagSelect(tag === selectedTag ? null : tag)}
              className={`shrink-0 px-4 py-2 text-sm font-medium rounded-full transition-colors ${
                selectedTag === tag
                  ? "bg-foreground text-background"
                  : "bg-muted/50 text-muted-foreground hover:bg-muted"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Right scroll button */}
        <button
          onClick={() => scrollTags('right')}
          className="hidden sm:flex shrink-0 p-1.5 ml-2 bg-background border border-border/50 rounded-full hover:bg-muted transition-colors"
          aria-label="Scroll tags right"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Results Info */}
      {(searchQuery || selectedTag) && (
        <p className="text-sm text-muted-foreground">
          {filteredPosts.length} article{filteredPosts.length !== 1 ? "s" : ""} found
          {selectedTag && <span> in <strong>{selectedTag}</strong></span>}
          {searchQuery && <span> matching "<strong>{searchQuery}</strong>"</span>}
        </p>
      )}

      {/* Posts List */}
      <div className="divide-y divide-border/50">
        {paginatedPosts.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-lg mb-2">No posts found</p>
            <p className="text-sm text-muted-foreground">
              Try adjusting your search or filter
            </p>
          </div>
        ) : (
          paginatedPosts.map((post, index) => (
            <article
              key={post.name}
              className="group py-6 animate-fade-in"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <Link href={`/${post.name}`} className="block">
                <div className="flex gap-4 sm:gap-6">
                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    {/* Author & Date */}
                    <div className="flex items-center gap-2 mb-2">
                      <img
                        src="https://lh3.googleusercontent.com/a/ACg8ocKSLyQh8sqWmrbeN6nUAhgSywnIz7l31JqD6FJumBjqnd88RLrT=s576-c-no"
                        alt={post.author}
                        className="w-5 h-5 rounded-full"
                      />
                      <span className="text-xs font-medium">{post.author}</span>
                    </div>

                    {/* Title */}
                    <h2 className="text-lg sm:text-xl font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2 mb-1">
                      {post.title}
                    </h2>
                    
                    {/* Excerpt - hidden on mobile */}
                    <p className="hidden sm:block text-muted-foreground text-sm leading-relaxed line-clamp-2 mb-3">
                      {post.excerpt}
                    </p>

                    {/* Meta */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{post.date}</span>
                      <span>·</span>
                      <span>{post.readingTime}</span>
                      {post.tags.slice(0, 1).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-full bg-muted text-xs"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Thumbnail */}
                  {post.linksCover && (
                    <div className="shrink-0 w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-28 rounded-md overflow-hidden bg-muted">
                      <img
                        src={post.linksCover}
                        alt={post.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  )}
                </div>
              </Link>
            </article>
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-6">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="p-2 rounded-lg border border-border/50 hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          
          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
              if (
                page === 1 ||
                page === totalPages ||
                (page >= currentPage - 1 && page <= currentPage + 1)
              ) {
                return (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`min-w-[36px] h-9 rounded-full text-sm font-medium transition-colors ${
                      currentPage === page
                        ? "bg-white text-black shadow-md"
                        : "hover:bg-muted"
                    }`}
                  >
                    {page}
                  </button>
                );
              } else if (page === currentPage - 2 || page === currentPage + 2) {
                return <span key={page} className="px-1 text-muted-foreground">...</span>;
              }
              return null;
            })}
          </div>

          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="p-2 rounded-lg border border-border/50 hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Next page"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}
