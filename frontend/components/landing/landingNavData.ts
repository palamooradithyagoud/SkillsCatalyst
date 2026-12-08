export interface LandingNavDropdownItem {
  title: string;
  description: string;
  href?: string;
}

export interface LandingNavItem {
  id: string;
  label: string;
  items: LandingNavDropdownItem[];
}

export const LANDING_NAV_ITEMS: LandingNavItem[] = [
  {
    id: "features",
    label: "Features",
    items: [
      {
        title: "Structured Roadmaps",
        description: "Step-by-step career tracks tailored to modern tech hiring bars",
        href: "/roadmaps",
      },
      {
        title: "DSA & Placement Arena",
        description: "660+ company problem sets, Striver & timed aptitude prep",
        href: "/practice",
      },
      {
        title: "AI Career Mentor",
        description: "Context-aware AI coaching & ATS resume analysis",
        href: "/ai-mentor",
      },
      {
        title: "Daily SkillBits",
        description: "Focused 30–60s video lessons on core engineering concepts",
        href: "/skillbits",
      },
    ],
  },
  {
    id: "explore",
    label: "Explore",
    items: [
      {
        title: "Hackathons & Events",
        description: "Discover campus & national student tech competitions",
        href: "/explore?tab=events",
      },
      {
        title: "Verified Scholarships",
        description: "Engineering grants, fellowships & deadline alerts",
        href: "/explore?tab=scholarships",
      },
      {
        title: "Tech News Briefings",
        description: "Zero-click daily software & AI engineering stories",
        href: "/explore?tab=news",
      },
      {
        title: "SkillBits Reels",
        description: "Bite-sized engineering videos for fast revision",
        href: "/skillbits",
      },
    ],
  },
  {
    id: "career-path",
    label: "Career Path",
    items: [
      {
        title: "Full Stack Developer",
        description: "React, Next.js, Node.js, TypeScript & PostgreSQL",
        href: "/career-path",
      },
      {
        title: "AI & Machine Learning",
        description: "Python, PyTorch, LLMs, Agents & RAG pipelines",
        href: "/career-path",
      },
      {
        title: "Cloud & DevOps",
        description: "Docker, Kubernetes, AWS, CI/CD & Terraform",
        href: "/career-path",
      },
      {
        title: "Data Engineering",
        description: "ETL pipelines, Spark, BigQuery & Data Warehousing",
        href: "/career-path",
      },
    ],
  },
  {
    id: "resources",
    label: "Resources",
    items: [
      {
        title: "About SkillsCatalyst",
        description: "Our campus origin, team, and engineering mission",
        href: "/about",
      },
      {
        title: "Contact & Support",
        description: "Direct student support desk & grievance channel",
        href: "/contact",
      },
      {
        title: "Practice & Aptitude Arena",
        description: "DSA sheets, company sets & placement aptitude drills",
        href: "/practice",
      },
      {
        title: "ATS Resume Reviewer",
        description: "Resume scoring, keyword matching & LaTeX templates",
        href: "/career/resume-review",
      },
    ],
  },
  {
    id: "pricing",
    label: "Pricing",
    items: [
      {
        title: "Student Free Tier",
        description: "Access public roadmaps, SkillBits & DSA sheets",
        href: "/pricing",
      },
      {
        title: "Sprint Pass (₹149/mo)",
        description: "660+ company sets, ATS resume reviews & AI Mentor",
        href: "/pricing",
      },
      {
        title: "Pro Pass (₹400 / 3 mo)",
        description: "90-day placement prep pass • Instant full PRO activation",
        href: "/pricing",
      },
    ],
  },
];

export function resolveLandingDropdownHref(
  itemId: string,
  subItemTitle: string
): string | null {
  const group = LANDING_NAV_ITEMS.find((item) => item.id === itemId);
  const match = group?.items.find((sub) => sub.title === subItemTitle);
  if (match?.href) return match.href;
  if (itemId === "career-path") return "/career-path";
  if (itemId === "pricing") return "/pricing";
  return null;
}
