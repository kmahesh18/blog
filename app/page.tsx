import { getAllPosts } from "@/lib/posts";
import { SearchablePosts } from "@/components/searchable-posts";
import { Footer } from "@/components/footer";
import { Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  const allPosts = getAllPosts();

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Fixed Theme Toggle - Top Right */}
        <div className="fixed top-4 right-4 z-50">
          <ThemeToggle variant="compact" />
        </div>
        <div className="container mx-auto px-4 py-12 sm:py-16 md:py-20 max-w-4xl relative">
          <div className="max-w-3xl">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs sm:text-sm font-medium mb-4 sm:mb-6 animate-fade-in">
              <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>Welcome to my corner of the web</span>
            </div>

            {/* Heading */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold mb-4 sm:mb-6 tracking-tight animate-fade-in-up">
              Hi, I'm Mahesh!
              {/* <span className="gradient-text">Mahesh</span> */}
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg md:text-xl text-muted-foreground leading-relaxed animate-fade-in-up animation-delay-100">
              I Explore, Learn and Share my thoughts here!
            </p>
          </div>
        </div>
      </section>

      {/* Posts Section */}
      <section id="posts" className="scroll-mt-20">
        <div className="container mx-auto px-4 pb-8 sm:pb-12 md:pb-16 max-w-4xl">

          {/* Searchable Posts with integrated tags */}
          <SearchablePosts posts={allPosts} postsPerPage={6} />
        </div>
      </section>

      {/* Footer - Only on Home Page */}
      <Footer />
    </div>
  );
}
