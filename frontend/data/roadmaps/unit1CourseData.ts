export interface UnitLessonDetail {
  code: string;
  title: string;
  duration: string;
  goal: string;
  hasFullInteractiveLesson?: boolean;
  summary: string;
}

export interface PosterColorScheme {
  id: string;
  name: string;
  bg: string;
  accent: string;
  text: string;
  subtext: string;
  ctaBg: string;
  ctaText: string;
}

export interface AnatomyAnnotation {
  num: number;
  label: string;
  description: string;
  pinPosition: { top: string; left?: string; right?: string };
}

export interface WordDefinition {
  term: string;
  definition: string;
}

export interface DesignTestStep {
  num: number;
  title: string;
  description: string;
}

export interface WebsiteSketchItem {
  domain: string;
  href: string;
  brandColor: string;
  heroColor: string;
  buttonStyle: "primary" | "outline-pair";
}

export const PRIMARY_POSTER_EVENT = {
  venue: "Foundry Loft",
  headline: "Pixel & Type",
  subtitle: "Thursday · 6:30pm · Foundry Loft",
  compactSubtitle: "Thu · 6:30pm · Foundry Loft",
  shortTime: "Thu · 6:30pm",
  detail: "Hands-on typography & layout jam. Bring a laptop.",
  ctaLabel: "Save Seat",
};

export const UNIT_1_META = {
  unitNumber: 1,
  title: "Your AI design studio",
  overviewSummary:
    "Set up your tools, learn how AI works, write briefs and start your design journal.",
};

export const UNIT_1_LESSONS: UnitLessonDetail[] = [
  {
    code: "1.1",
    title: "Make something in two minutes",
    duration: "7 min",
    goal: "Design an event poster before you learn a single rule, then uncover the rules you just used.",
    hasFullInteractiveLesson: true,
    summary:
      "Pixel & Type at Foundry Loft: adjust size, layout, color, and type live, test contrast and visual hierarchy, and train your eye with two interactive exercises.",
  },
  {
    code: "1.2",
    title: "Set up your studio",
    duration: "6 min",
    goal: "Configure Figma, an AI assistant, and your starter design workspace.",
    summary:
      "Prepare your core tools, browser bookmarks, and file organization so every new project starts in seconds.",
  },
  {
    code: "1.3",
    title: "How AI makes things",
    duration: "8 min",
    goal: "Understand how image, layout, and code models interpret visual prompts.",
    summary:
      "Demystify diffusion, tokens, and constraints so you can steer AI tools predictably instead of rolling the dice.",
  },
  {
    code: "1.4",
    title: "Brief AI like an art director",
    duration: "7 min",
    goal: "Turn vague ideas into clear visual specs covering audience, hierarchy, and mood.",
    summary:
      "Replace generic one-liners with structured creative briefs using mood, typography, spacing, and focal point cues.",
  },
  {
    code: "1.5",
    title: "Build your design assistant",
    duration: "9 min",
    goal: "Create a repeatable critique and ideation prompt workflow tailored to UI/UX.",
    summary:
      "Set up custom critique instructions that check contrast, hierarchy, and edge cases automatically.",
  },
  {
    code: "1.6",
    title: "Keep a design journal",
    duration: "5 min",
    goal: "Collect visual references and annotate what makes good interfaces work.",
    summary:
      "Build a weekly swipe file categorizing real layouts, typography pairings, and micro-interactions.",
  },
  {
    code: "1.7",
    title: "Use AI responsibly",
    duration: "6 min",
    goal: "Navigate originality, licensing, privacy, and attribution in design teams.",
    summary:
      "Establish practical ethical habits when mixing AI exploration with production client work.",
  },
  {
    code: "1.8",
    title: "Project: Same brief, three tools",
    duration: "12 min",
    goal: "Take one poster brief across three tools and critique what each one excels at.",
    summary:
      "Apply hierarchy, contrast, and intentional prompting across three distinct workflows and compare results.",
  },
];

export const POSTER_COLOR_SCHEMES: PosterColorScheme[] = [
  {
    id: "indigo-lime",
    name: "Electric Indigo & Lime",
    bg: "#4F3DF5",
    accent: "#A3E635",
    text: "#FFFFFF",
    subtext: "rgba(255,255,255,0.88)",
    ctaBg: "#FFFFFF",
    ctaText: "#1E1B4B",
  },
  {
    id: "obsidian-lime",
    name: "Obsidian & Acid Lime",
    bg: "#0F1116",
    accent: "#D5FF38",
    text: "#FFFFFF",
    subtext: "#A3E635",
    ctaBg: "#D5FF38",
    ctaText: "#0D0F12",
  },
  {
    id: "warm-cream",
    name: "Warm Cream & Charcoal",
    bg: "#F4EFE4",
    accent: "#D97706",
    text: "#18181B",
    subtext: "#44403C",
    ctaBg: "#18181B",
    ctaText: "#FFFFFF",
  },
  {
    id: "amber-indigo",
    name: "Saffron Gold & Cobalt",
    bg: "#FBBF24",
    accent: "#4338CA",
    text: "#111827",
    subtext: "#1F2937",
    ctaBg: "#4338CA",
    ctaText: "#FFFFFF",
  },
  {
    id: "soft-lavender",
    name: "Mist Lavender & Violet",
    bg: "#EAE6FE",
    accent: "#5B4DFF",
    text: "#1E1B4B",
    subtext: "#4338CA",
    ctaBg: "#5B4DFF",
    ctaText: "#FFFFFF",
  },
];

export const GAME_1_SUMMARY_NOTES = [
  {
    num: 1,
    badgeBg: "#5B4DFF",
    badgeText: "#FFFFFF",
    text: "Bigger and bolder gets read first. That's hierarchy.",
  },
  {
    num: 2,
    badgeBg: "#059669",
    badgeText: "#FFFFFF",
    text: "Squint at it. If nothing stands out, nothing leads.",
  },
  {
    num: 3,
    badgeBg: "#EAB308",
    badgeText: "#111827",
    text: "Text needs contrast with its background to be readable.",
  },
];

export const POSTER_ANATOMY_PARTS: AnatomyAnnotation[] = [
  {
    num: 1,
    label: "Headline",
    description: "the one thing people must read. Biggest, boldest, first.",
    pinPosition: { top: "14%", left: "-12px" },
  },
  {
    num: 2,
    label: "Supporting info",
    description: "when, where, what. Easy to find, never competing with the headline.",
    pinPosition: { top: "34%", left: "-12px" },
  },
  {
    num: 3,
    label: "Image or shape",
    description: "sets the mood and catches the eye from across the room.",
    pinPosition: { top: "55%", right: "-12px" },
  },
  {
    num: 4,
    label: "Call to action",
    description: "what you want people to do next. Placed where the eye ends up.",
    pinPosition: { top: "82%", left: "-12px" },
  },
  {
    num: 5,
    label: "White space",
    description: "empty space is not wasted. It separates groups and lets things breathe.",
    pinPosition: { top: "68%", right: "18%" },
  },
  {
    num: 6,
    label: "Margins",
    description: "a safe edge on every side, so nothing feels cramped or cut off.",
    pinPosition: { top: "-12px", left: "46%" },
  },
];

export const READING_ORDER_STEPS = [
  {
    num: 1,
    text: "What is it? The display headline is biggest and brightest, so your eye locks onto it first.",
  },
  {
    num: 2,
    text: "When and where? Highlighted metadata sits in the middle tier, separated cleanly by space.",
  },
  {
    num: 3,
    text: "What do I do? The solid action button sits at the end of the scan path, ready to click.",
  },
];

export const WORDS_TO_KNOW: WordDefinition[] = [
  {
    term: "Hierarchy",
    definition:
      "The order in which people notice and read things. You control it with size, weight, color and position.",
  },
  {
    term: "Contrast",
    definition:
      "The difference between two things: dark on light, big next to small. Contrast makes things readable and makes them stand out.",
  },
  {
    term: "White space",
    definition:
      "The empty space around and between elements. It groups what belongs together and gives the eye a rest.",
  },
  {
    term: "Alignment",
    definition:
      "Lining things up along a shared edge or center. Aligned layouts look calm and intentional.",
  },
  {
    term: "Call to action (CTA)",
    definition:
      "The button or line that tells people what to do next: Save Seat, Book Slot, Join Free.",
  },
];

export interface SquintQuizOption {
  id: "A" | "B" | "C";
  isCorrect: boolean;
  feedbackTitle: string;
  feedbackDetail: string;
}

export const SQUINT_QUIZ_OPTIONS: SquintQuizOption[] = [
  {
    id: "A",
    isCorrect: false,
    feedbackTitle: "Poster A lacks visual hierarchy",
    feedbackDetail:
      "Turn on Squint and watch A fade into uniform gray lines—the event title, time, and button have identical visual weight so nothing leads the eye.",
  },
  {
    id: "B",
    isCorrect: true,
    feedbackTitle: "Spot on — Poster B leads in the right order",
    feedbackDetail:
      "Even blurred under Squint, the large serif 'Pixel & Type' headline pulls focus first, 'Thu · 6:30pm' reads clearly next, and 'Save Seat' anchors the exit point.",
  },
  {
    id: "C",
    isCorrect: false,
    feedbackTitle: "Poster C puts emphasis on the wrong piece",
    feedbackDetail:
      "Notice how 'Thu · 6:30pm' and the oversized violet button overwhelm 'Pixel & Type'—visitors see the schedule before knowing what event is even happening.",
  },
];

export const THREE_DESIGN_TESTS: DesignTestStep[] = [
  {
    num: 1,
    title: "The squint test",
    description:
      "Half-close your eyes or step back. The thing that still stands out is what leads. If it isn't the most important thing, make it bigger, bolder or brighter.",
  },
  {
    num: 2,
    title: "The five-second test",
    description:
      "Show the design to someone for five seconds, then hide it. Ask what it was for and what they should do. If they can't say, the hierarchy isn't working yet.",
  },
  {
    num: 3,
    title: "The phone test",
    description:
      "Shrink it to the size of a phone screen. Can you still read the headline and the date? Most people will see your work on a phone first.",
  },
];

export const REAL_WEBSITE_SKETCHES: WebsiteSketchItem[] = [
  {
    domain: "linear.app",
    href: "https://linear.app",
    brandColor: "#5E6AD2",
    heroColor: "#334155",
    buttonStyle: "outline-pair",
  },
  {
    domain: "raycast.com",
    href: "https://raycast.com",
    brandColor: "#FF6363",
    heroColor: "#334155",
    buttonStyle: "primary",
  },
];

export const BUILD_IT_CHALLENGE = {
  badge: "BUILD IT",
  title: "Make a second poster, for a different event",
  description:
    'Go back to the poster above and redesign it for "Launchpad Demo, Sunday 11am". Change the headline, then try at least two layouts and two color sets before you pick one.',
  starterHeadline: "Launchpad Demo",
  starterSubtitle: "Sunday · 11am · Rooftop Hall",
  starterDetail: "Live product pitches & UI teardowns. Open entry.",
  starterCtaLabel: "Book Slot",
  steps: [
    "Type the new headline in the poster maker.",
    "Try every layout. Keep the one where the headline still leads when you squint.",
    "Pick colors that pass the contrast check.",
    "Run the three tests on your favorite version.",
    "Share what you chose, and why, in the discussion.",
  ],
};
