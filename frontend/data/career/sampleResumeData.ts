import type { ResumeData } from "@/lib/career/latexExportHelper";

/**
 * Sample prefilled resume dataset used when the user loads an example resume in the builder.
 */
export const sampleResumeData: ResumeData = {
  fullName: "Aadithya Goud",
  role: "Fullstack Software Engineer",
  email: "adithya@example.com",
  phone: "+91 98765 43210",
  location: "Hyderabad, India",
  linkedin: "linkedin.com/in/adithya",
  github: "github.com/adithya",
  leetcode: "leetcode.com/u/adithya_dev",
  codechef: "codechef.com/users/adithya",
  hackerrank: "hackerrank.com/profile/adithya",
  portfolio: "adithya.dev",
  summary:
    "Passionate Software Engineer skilled in modern web development, distributed architecture, and scalable full-stack applications with high ATS ranking standards.",
  education: [
    {
      institution: "Indian Institute of Information Technology",
      degree: "B.Tech",
      fieldOfStudy: "Computer Science & Engineering",
      location: "Hyderabad, India",
      startDate: "2021",
      endDate: "2025",
      dates: "2021 — 2025",
      gpaType: "CGPA",
      gpa: "8.9 / 10.0",
      activities: "President of Coding Club, Hackathon Core Team Lead",
    },
  ],
  experience: [
    {
      company: "SkillsCatalyst",
      role: "Lead Fullstack Engineer",
      location: "Remote / Hyderabad",
      startDate: "Jan 2024",
      endDate: "Present",
      currentlyWorking: true,
      dates: "Jan 2024 — Present",
      bullets: [
        "Architected real-time AI career acceleration platform serving thousands of active developers.",
        "Built resilient FastAPI microservices and optimized PostgreSQL indexing, reducing P99 latency by 45%.",
        "Engineered responsive Next.js frontend with GSAP motion and high-contrast accessibility standards.",
      ],
    },
    {
      company: "HyperTech Labs",
      role: "Software Engineering Intern",
      location: "Bangalore, India",
      startDate: "May 2023",
      endDate: "Dec 2023",
      currentlyWorking: false,
      dates: "May 2023 — Dec 2023",
      bullets: [
        "Designed and maintained scalable RESTful endpoints with automated OpenAPI schemas.",
        "Integrated Redis caching layer, lowering repeated database queries by 60%.",
      ],
    },
  ],
  projects: [
    {
      name: "SkillsCatalyst AI Suite",
      tech: "Next.js, FastAPI, Groq LLM, Supabase, Docker",
      startDate: "Feb 2024",
      endDate: "May 2024",
      dates: "Feb 2024 — May 2024",
      link: "skillscatalyst.in",
      githubUrl: "github.com/skillscatalyst/suite",
      bullets: [
        "Developed full-featured ATS resume score analyzer and interactive career roadmaps.",
        "Integrated multi-model LLM benchmarking with structured fallback orchestration.",
      ],
    },
  ],
  skills: {
    languages: "JavaScript, TypeScript, Python, C++, SQL, HTML/CSS",
    frameworks: "React, Next.js, FastAPI, Node.js, Express, Tailwind CSS",
    databases: "PostgreSQL, MongoDB, Redis, Supabase",
    tools: "Docker, Git, Linux, Postman, Vercel",
    cloudDevOps: "AWS, Docker, GitHub Actions, CI/CD",
    softSkills: "Problem Solving, Agile Collaboration, Technical Leadership",
    custom: "System Architecture, REST APIs, Microservices",
  },
  certifications: [
    {
      name: "AWS Certified Solutions Architect",
      issuer: "Amazon Web Services",
      date: "2024",
      credentialUrl: "aws.amazon.com/verify/12345",
    },
    {
      name: "SkillsCatalyst Full-Stack Specialist",
      issuer: "SkillsCatalyst Academy",
      date: "2023",
      credentialUrl: "skillscatalyst.in/verify/sc-9981",
    },
  ],
  spokenLanguages: [
    { name: "English", proficiency: "Fluent / Professional" },
    { name: "Telugu", proficiency: "Native / Bilingual" },
    { name: "Hindi", proficiency: "Conversational / Intermediate" },
  ],
  achievements: [
    {
      title: "Winner - Smart India Hackathon 2024",
      description: "Rank 1 out of 500+ teams nationwide for real-time AI emergency dispatch system.",
      date: "2024",
    },
    {
      title: "Top 5% Global LeetCode Contest Rating",
      description: "Knight Badge, solved 600+ algorithmic problems across dynamic programming and graphs.",
      date: "2023",
    },
  ],
};

/**
 * Empty resume template used to initialize and reset the builder form.
 */
export const blankResumeData: ResumeData = {
  fullName: "",
  role: "",
  email: "",
  phone: "",
  location: "",
  linkedin: "",
  github: "",
  leetcode: "",
  codechef: "",
  hackerrank: "",
  portfolio: "",
  summary: "",
  education: [],
  experience: [],
  projects: [],
  skills: {
    languages: "",
    frameworks: "",
    databases: "",
    tools: "",
    cloudDevOps: "",
    softSkills: "",
    custom: "",
  },
  certifications: [],
  spokenLanguages: [],
  achievements: [],
};
