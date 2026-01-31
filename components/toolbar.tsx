"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { List, ChevronDown, Share2, ExternalLink, Link as LinkIcon, Check, Mail } from "lucide-react";
import type { ExternalLink as ExternalLinkType } from "@/lib/types";

interface TOCItem {
  id: string;
  text: string;
  level: number;
}

interface ToolbarProps {
  content: string;
  url: string;
  title: string;
  excerpt: string;
  externalLinks?: ExternalLinkType[];
  className?: string;
}

// X/Twitter icon
const XIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

// LinkedIn icon
const LinkedInIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
  </svg>
);

export function Toolbar({
  content,
  url,
  title,
  excerpt,
  externalLinks = [],
  className,
}: ToolbarProps) {
  const [headings, setHeadings] = useState<TOCItem[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [tocExpanded, setTocExpanded] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const headingRegex = /^(#{2,4})\s+(.+)$/gm;
    const matches: TOCItem[] = [];
    let match;

    while ((match = headingRegex.exec(content)) !== null) {
      const level = match[1].length;
      const text = match[2].trim();
      const id = text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      matches.push({ id, text, level });
    }

    setHeadings(matches);
  }, [content]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        });
      },
      { rootMargin: "-100px 0px -66% 0px", threshold: 0 }
    );

    headings.forEach(({ id }) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, [headings]);

  const scrollToHeading = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      const offset = 100;
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.scrollY - offset;
      window.scrollTo({ top: offsetPosition, behavior: "smooth" });
    }
    setTocExpanded(false);
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  // X/Twitter share - opens X compose
  const shareToX = () => {
    const text = encodeURIComponent(`${title}\n\n`);
    const shareUrl = encodeURIComponent(url);
    window.open(`https://x.com/intent/tweet?text=${text}&url=${shareUrl}`, '_blank');
  };

  // LinkedIn share - using feed post URL which works better
  const shareToLinkedIn = () => {
    // LinkedIn's share URL - this opens properly
    const shareUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(title + '\n\n' + url)}`;
    window.open(shareUrl, '_blank');
  };

  // Gmail share - opens Gmail compose
  const shareToGmail = () => {
    const subject = encodeURIComponent(`Check out: ${title}`);
    const body = encodeURIComponent(`Hey!\n\nI found this interesting article and thought you might like it:\n\n${title}\n\n${excerpt}\n\nRead it here: ${url}`);
    window.open(`https://mail.google.com/mail/?view=cm&fs=1&su=${subject}&body=${body}`, '_blank');
  };

  const hasExternalLinks = externalLinks && externalLinks.length > 0;
  const hasTOC = headings.length > 0;

  const buttonStyle = "flex items-center gap-1.5 px-3 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors";
  const dropdownContainerStyle = "overflow-hidden transition-all duration-200";
  const itemStyle = "flex items-center gap-2 w-full px-3 py-2 text-sm transition-colors text-muted-foreground hover:text-foreground";

  return (
    <div className={cn("mb-6", className)}>
      {/* Buttons Row */}
      <div className="flex items-center gap-3">
        {/* TOC Button - Only on mobile */}
        {hasTOC && (
          <button
            onClick={() => { setTocExpanded(!tocExpanded); setShareOpen(false); setResourcesOpen(false); }}
            className="lg:hidden flex items-center gap-1.5 px-3 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <List className="h-4 w-4" />
            <span className="hidden sm:inline">Contents</span>
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", tocExpanded && "rotate-180")} />
          </button>
        )}

        {/* Share Button */}
        <button
          onClick={() => { setShareOpen(!shareOpen); setTocExpanded(false); setResourcesOpen(false); }}
          className={buttonStyle}
        >
          <Share2 className="h-4 w-4" />
          <span className="hidden sm:inline">Share</span>
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", shareOpen && "rotate-180")} />
        </button>

        {/* Resources Button */}
        {hasExternalLinks && (
          <button
            onClick={() => { setResourcesOpen(!resourcesOpen); setTocExpanded(false); setShareOpen(false); }}
            className={buttonStyle}
          >
            <ExternalLink className="h-4 w-4" />
            <span className="hidden sm:inline">Resources</span>
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", resourcesOpen && "rotate-180")} />
          </button>
        )}
      </div>

      {/* Dropdowns - appear below buttons */}
      {hasTOC && (
        <div className={cn("lg:hidden", dropdownContainerStyle, tocExpanded ? "max-h-[400px] mt-2" : "max-h-0")}>
          <div className="max-h-[300px] overflow-y-auto">
            {headings.map((heading) => (
              <button
                key={heading.id}
                onClick={() => scrollToHeading(heading.id)}
                style={{ paddingLeft: `${12 + (heading.level - 2) * 12}px` }}
                className={cn(
                  itemStyle,
                  activeId === heading.id && "text-foreground"
                )}
              >
                {heading.text}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={cn(dropdownContainerStyle, shareOpen ? "max-h-[300px] mt-2" : "max-h-0")}>
        <button onClick={copyToClipboard} className={itemStyle}>
          {copied ? <Check className="h-4 w-4 text-green-500" /> : <LinkIcon className="h-4 w-4" />}
          <span>{copied ? "Copied!" : "Copy link"}</span>
        </button>
        <button onClick={shareToX} className={itemStyle}>
          <XIcon />
          <span>Share on X</span>
        </button>
        <button onClick={shareToLinkedIn} className={itemStyle}>
          <LinkedInIcon />
          <span>LinkedIn</span>
        </button>
        <button onClick={shareToGmail} className={itemStyle}>
          <Mail className="h-4 w-4" />
          <span>Gmail</span>
        </button>
      </div>

      {hasExternalLinks && (
        <div className={cn(dropdownContainerStyle, resourcesOpen ? "max-h-[300px] mt-2" : "max-h-0")}>
          {externalLinks.map((link, index) => (
            <a
              key={index}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={itemStyle}
            >
              <ExternalLink className="h-4 w-4" />
              <span>{link.label}</span>
            </a>
          ))}
        </div>
      )}
      

      {/* Desktop TOC Sidebar */}
      {hasTOC && (
        <aside className="hidden lg:block fixed right-8 top-32 w-60 max-h-[calc(100vh-200px)]">
          <div className="border-l-2 border-border/50 pl-4">
            <h3 className="text-xs font-semibold mb-3 text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <List className="h-3.5 w-3.5" />
              On This Page
            </h3>
            <nav className="overflow-y-auto max-h-[calc(100vh-250px)] pr-2 scrollbar-thin">
              <ul className="space-y-1">
                {headings.map((heading) => (
                  <li key={heading.id} style={{ paddingLeft: `${(heading.level - 2) * 10}px` }}>
                    <button
                      onClick={() => scrollToHeading(heading.id)}
                      className={cn(
                        "text-sm text-left w-full py-1 px-2 -ml-2 rounded transition-all duration-200 border-l-2",
                        activeId === heading.id
                          ? "text-foreground font-medium border-primary bg-primary/5"
                          : "text-muted-foreground border-transparent hover:text-foreground hover:border-border"
                      )}
                    >
                      <span className="line-clamp-2">{heading.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </aside>
      )}
    </div>
  );
}
