"use client";

import { Github, Twitter, Linkedin, Mail, Heart, Globe } from "lucide-react";

const socialLinks = [
  {
    name: "GitHub",
    href: "https://github.com/kmahesh18",
    icon: Github,
  },
  {
    name: "Twitter/X",
    href: "https://x.com/xnor404",
    icon: Twitter,
  },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/in/mahesh-kumar-0a2b47290/",
    icon: Linkedin,
  },
  {
    name: "Portfolio",
    href: "https://myself.maheshdev.tech/",
    icon: Globe,
  },
  {
    name: "Email",
    href: "mailto:maheshkolli888@gmail.com",
    icon: Mail,
  },
];

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer>
      <div className="container mx-auto px-4 max-w-4xl">
        {/* About Section */}
        <div>
          <div className="max-w-2xl mx-auto text-center">
            {/* Social Links */}
            <div className="flex items-center justify-center gap-1">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-all duration-200"
                  aria-label={social.name}
                >
                  <social.icon className="h-5 w-5" />
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Copyright */}
        <div className="py-5 sm:py-6 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
          <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-1">
            Learning is <Heart className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-gray-500 fill-gray-500" />
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground text-center sm:text-left">
            - Mahesh Kumar
          </p>
        </div>
      </div>
    </footer>
  );
}
