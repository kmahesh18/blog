export default function Loading() {
  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-16 max-w-5xl">
        {/* Hero Skeleton */}
        <div className="mb-16">
          <div className="h-8 w-48 bg-muted rounded-full mb-6 skeleton" />
          <div className="h-14 w-3/4 bg-muted rounded-lg mb-4 skeleton" />
          <div className="h-6 w-2/3 bg-muted rounded-lg mb-8 skeleton" />
          <div className="flex gap-4">
            <div className="h-12 w-32 bg-muted rounded-lg skeleton" />
            <div className="h-12 w-28 bg-muted rounded-lg skeleton" />
          </div>
        </div>

        {/* Search Skeleton */}
        <div className="h-12 w-full max-w-lg bg-muted rounded-xl mb-10 skeleton" />

        {/* Posts Grid Skeleton */}
        <div className="grid gap-6 md:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="p-6 rounded-xl bg-muted/30 border border-border/50"
            >
              <div className="h-4 w-32 bg-muted rounded mb-3 skeleton" />
              <div className="h-6 w-3/4 bg-muted rounded mb-3 skeleton" />
              <div className="h-4 w-full bg-muted rounded mb-2 skeleton" />
              <div className="h-4 w-2/3 bg-muted rounded mb-4 skeleton" />
              <div className="flex gap-2">
                <div className="h-6 w-16 bg-muted rounded-full skeleton" />
                <div className="h-6 w-20 bg-muted rounded-full skeleton" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
