/**
 * Single source of truth for every page on parthdev.co.in.
 *
 * Rules:
 * - Never invent facts. Anything unknown is `null` (or `confirmed: false`) with a `TODO:` comment.
 * - The UI hides any block whose content is `null`, empty, or not confirmed.
 * - Search this file for "TODO" to see everything still to fill.
 */

export type ServiceSlug =
  | "backend-api-development"
  | "ai-integration"
  | "cloud-monitoring"
  | "shopify-development"
  | "speed-core-web-vitals"
  | "seo-audits";

export type ProjectCategory = "Backend" | "AI" | "Shopify" | "SaaS";

export type Image = {
  /** Full resizer URL with a "{size}" placeholder and "?ar=height/width", filled in by lib/image-loader.ts. */
  src: string;
  width: number;
  height: number;
  /** Describe what is in the picture. Use "" only for decorative images. */
  alt: string;
};

export type Project = {
  slug: string;
  name: string;
  category: ProjectCategory;
  /** Your role on the project, as on the resume. */
  role: string;
  /** Services this project is proof for. The first one is the primary service. */
  services: ServiceSlug[];
  /** Freelance, or built while employed somewhere. */
  engagement: string | null;
  /** One line for cards. */
  summary: string;
  need: string;
  built: string[];
  /** A real, measurable outcome. Hidden while null. */
  result: string | null;
  stack: string[];
  live: string | null;
  /** null when there is no screenshot: the UI shows a text card, never a fake one. */
  image: Image | null;
  /** Optional screen recording for the case study. mp4 and/or webm URL, poster reserves the space. */
  video?: { mp4?: string; webm?: string; poster: Image; label: string };
  featured: boolean;
};

export type Service = {
  slug: ServiceSlug;
  name: string;
  short: string;
  summary: string;
  included: string[];
  forWho: string[];
  stack: string[];
};

export type Faq = {
  question: string;
  answer: string;
  /** Draft answers stay hidden until you confirm them. */
  confirmed: boolean;
};

export type Testimonial = {
  quote: string;
  name: string;
  role: string;
  company: string;
  projectSlug?: string;
};

export type Role = {
  company: string;
  title: string;
  start: string;
  end: string | null;
  points: string[];
  stack: string[];
};

export type Award = { name: string; issuer: string; year: string | null; note: string };

export type Education = { degree: string; institution: string; years: string };

export type Stat = { value: number; suffix: string; label: string; confirmed: boolean };

export type TechGroup = { group: string; items: { name: string; icon: string }[] };

/**
 * Remote images. Every image is resized by the host below (imgproxy URL format):
 *   {resizer}/rs:fill:{width}:{height}/q:{quality}/plain/{origin}/{path}@{format}
 * Change the host here and nowhere else. Compressed local copies are kept in
 * public/images as a backup (named by project slug) but are not used.
 */
export const imageCdn = {
  resizer: "https://resize.sandesh.com",
  origin: "epapercdn.sandesh.com/images",
  format: "webp",
} as const;

/** Builds an Image whose src carries its aspect ratio for the loader. Pass the source's own size so nothing is cropped. */
function cdnImage(path: string, ratioW: number, ratioH: number, alt: string): Image {
  const width = 1600;
  const height = Math.round((width * ratioH) / ratioW);
  const format = imageCdn.format ? `@${imageCdn.format}` : "";
  const ar = (ratioH / ratioW).toFixed(4);
  return { src: `${imageCdn.resizer}/{size}/plain/${imageCdn.origin}/${path}${format}?ar=${ar}`, width, height, alt };
}

/** Absolute URL of an image at a given width, for JSON-LD and Open Graph (same format as the loader). */
export function imageUrl(image: Image, width = 1200): string {
  const [url, query = ""] = image.src.split("?");
  const ratio = Number(new URLSearchParams(query).get("ar")) || image.height / image.width;
  return url.replace("{size}", `rs:fill:${width}:${Math.round(width * ratio)}/q:75`);
}

export const site = {
  url: "https://parthdev.co.in",
  name: "Parth Makwana",
  locale: "en_IN",
  // Google AdSense publisher ID: rendered as <meta name="google-adsense-account"> on every page
  adsenseAccount: "ca-pub-5245038144062169",
};

export const profile = {
  name: "Parth Makwana",
  firstName: "Parth",
  jobTitle: "Backend developer and tech lead",
  location: { city: "Ahmedabad", region: "Gujarat", country: "India", countryCode: "IN" },
  headline: "I build solid backends, AI tools & fast websites.",
  intro:
    "I'm Parth, a backend developer and tech lead in Ahmedabad, India. I build Laravel and Node.js backends, add AI features to products, run them on AWS, and build Shopify stores.",
  availability: "Taking on new freelance projects",
  // TODO: where do you take clients from? e.g. ["India", "United Kingdom", "United States"] or "Worldwide".
  // Used for areaServed in structured data; left out while null.
  areaServed: null as string | string[] | null,
  // Original is 3968 x 4288; keep that ratio.
  photo: cdnImage("2024/09/09/Myself.png", 3968, 4288, "Parth Makwana standing in a studio, wearing glasses, a grey t-shirt and black joggers"),
  resume: "/parth-makwana-resume.pdf",
  // TODO: write your story for /about in your own words (3 to 5 short paragraphs).
  // How you started, what you work on now, how you like to work with clients.
  story: [] as string[],
};

export const contact = {
  email: "parthmakwan02@gmail.com",
  // WhatsApp and booking links come from env vars:
  // NEXT_PUBLIC_WHATSAPP_URL and NEXT_PUBLIC_BOOKING_URL
  projectTypes: [
    "Backend or API",
    "AI feature",
    "Cloud and monitoring",
    "Shopify store",
    "Speed / Core Web Vitals",
    "SEO audit",
    "Something else",
  ],
  // TODO: set the budget ranges you want to show on the contact form (currency and bands).
  budgets: [] as string[],
};

export const socials = [
  { name: "GitHub", href: "https://github.com/Parth-makwanaJ", handle: "Parth-makwanaJ" },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/parth-makwana-408571278/", handle: "parth-makwana" },
  { name: "X", href: "https://x.com/parthx09", handle: "@parthx09" },
] as const;


export const services: Service[] = [
  {
    slug: "backend-api-development",
    name: "Backend and API development",
    short: "Laravel and Node.js backends, APIs for web and mobile apps, admin dashboards.",
    summary:
      "I design and build the server side: APIs for web and mobile apps, admin dashboards, payment services and the database behind them. Laravel or Node.js, depending on what fits.",
    included: [
      "REST APIs for web and mobile apps",
      "Admin dashboards and internal tools",
      "Payment services",
      "Push notifications with Firebase",
      "Caching with Redis and database tuning",
    ],
    forWho: [
      "Startups building a web or mobile product",
      "Businesses replacing spreadsheets with a real system",
      "Teams whose current backend is slow or hard to change",
    ],
    stack: ["Laravel", "Node.js", "PHP", "MySQL", "SQL Server", "Redis", "Firebase"],
  },
  {
    slug: "ai-integration",
    name: "AI integration",
    short: "LLM features in real products: content tools, prompt pipelines, structured output.",
    summary:
      "I add language-model features to real products: content tools, classification and extraction, and prompt pipelines that return structured output your app can rely on. Built into the backend, with the model as one dependency among others.",
    included: [
      "LLM features inside an existing web or mobile product",
      "Content tools: summaries, rewrites, keywords and tags",
      "Prompt pipelines with structured (JSON) output and validation",
      "Hugging Face models and hosted model APIs",
      "Python scripts and small ML jobs",
    ],
    forWho: [
      "Products adding their first AI feature",
      "Content teams that want tooling, not a chatbot",
      "Businesses with a pile of text to classify or extract from",
    ],
    stack: ["Python", "Node.js", "Hugging Face", "LLM APIs"],
  },
  {
    slug: "cloud-monitoring",
    name: "Cloud and monitoring",
    short: "AWS deployment, Grafana dashboards, uptime and performance monitoring.",
    summary:
      "I deploy backends to AWS and DigitalOcean, keep them running with PM2 and Redis, and put a Grafana dashboard in front of them so you see uptime, response times and errors before your customers do.",
    included: [
      "AWS or DigitalOcean deployment and server setup",
      "Process management with PM2, caching with Redis",
      "Grafana dashboards for uptime, latency and errors",
      "Alerts when something goes wrong",
      "Backups and a short runbook",
    ],
    forWho: [
      "Apps that go down and nobody knows until a customer says so",
      "Teams moving off shared hosting",
      "Backends that need to handle more traffic",
    ],
    stack: ["AWS", "DigitalOcean", "Grafana", "PM2", "Redis"],
  },
  {
    slug: "shopify-development",
    name: "Shopify development",
    short: "Stores built from scratch or improved, with payments and shipping wired in.",
    summary:
      "I build Shopify stores from scratch and keep existing ones improving. Custom sections, payment gateways and shipping automation, set up so you can run the store yourself.",
    included: [
      "New store build or rebuild on a custom theme",
      "Custom sections and features your theme does not have",
      "Payment gateway setup",
      "Shipping automation, for example with Shiprocket",
      "Ongoing maintenance and improvements",
    ],
    forWho: [
      "Brands launching their first proper online store",
      "Stores that have outgrown their theme",
      "Teams that need a developer on call for their store",
    ],
    stack: ["Shopify", "Liquid", "JavaScript"],
  },
  {
    slug: "speed-core-web-vitals",
    name: "Speed and Core Web Vitals",
    short: "Find what makes a site slow and fix it, from images to database queries.",
    summary:
      "I find what makes your site slow and fix it. Images, caching, scripts and database queries, measured before and after so you can see the difference.",
    included: [
      "Audit of loading speed and Core Web Vitals (LCP, INP, CLS)",
      "Image optimisation and modern formats like WebP",
      "Server-side caching with Redis",
      "Database query tuning",
      "Before and after report",
    ],
    forWho: [
      "Stores losing sales to slow pages",
      "Content sites failing Core Web Vitals",
      "Apps whose APIs slow down under load",
    ],
    stack: ["Lighthouse", "Redis", "MySQL", "Next.js", "Shopify"],
  },
  {
    slug: "seo-audits",
    name: "SEO audits",
    short: "A technical SEO check of your site with a fix list in priority order.",
    summary:
      "A technical check of how search engines see your site, with a fix list in priority order. I can make the fixes too.",
    included: [
      "Crawling and indexing: robots.txt, sitemap, redirects, canonical tags",
      "Titles, descriptions and heading structure",
      "Structured data (JSON-LD)",
      "Core Web Vitals and mobile checks",
      "Prioritised fix list, and the fixes if you want them",
    ],
    forWho: [
      "New sites before or right after launch",
      "Sites that lost traffic after a redesign or migration",
      "Stores with many products and thin pages",
    ],
    stack: ["Lighthouse", "Search Console", "Schema.org"],
  },
];

/**
 * Projects, from the resume. The first four are featured on the home page. Projects without a
 * screenshot (image: null) are shown as a text card, never a fake screenshot.
 */
export const projects: Project[] = [
  {
    slug: "sandesh",
    name: "Sandesh",
    category: "Backend",
    role: "Lead Backend Developer",
    services: ["backend-api-development", "speed-core-web-vitals"],
    engagement: "At Sandesh Digital",
    summary: "Large-scale news CMS and API system for a Gujarati news site with a high-volume database.",
    need: "A large news publisher needed a CMS and APIs that could handle a high volume of articles and readers.",
    built: [
      "Led development of the news CMS and the API layer",
      "Built the core CMS modules",
      "Optimised the Node.js APIs against a high-volume database",
      "Managed the backend architecture for dynamic content delivery",
    ],
    // TODO: add a real result (for example response time, traffic handled, publishing time saved).
    result: null,
    stack: ["Laravel", "Node.js", "MySQL"],
    live: "https://sandesh.com/",
    image: cdnImage("2024/09/09/Sandesh.png", 1891, 948, "Sandesh news homepage with Gujarati headlines, a live blog and trending videos"),
    featured: true,
  },
  {
    slug: "matrubharti",
    name: "Matrubharti",
    category: "Backend",
    role: "Lead Developer",
    services: ["backend-api-development", "cloud-monitoring"],
    engagement: null,
    summary: "APIs, payment microservices and admin dashboard for a digital content platform's Flutter app.",
    need: "A platform where people publish and read stories and books needed a backend for its Flutter app, including payments and media storage.",
    built: [
      "Led the APIs powering the Flutter app",
      "Built payment microservices",
      "Managed the core PHP admin dashboard",
      "Integrated DigitalOcean Spaces for media",
      "Added Redis caching",
    ],
    // TODO: add a real result.
    result: null,
    stack: ["Node.js", "Laravel", "Core PHP", "Redis", "DigitalOcean Spaces"],
    live: "https://matrubharti.com/",
    image: cdnImage("2024/09/09/Matrubharti.png", 1885, 945, "Matrubharti homepage inviting readers to publish and read stories, novels and books"),
    featured: true,
  },
  {
    slug: "pragati-finance",
    name: "Pragati Finance",
    category: "Backend",
    role: "Lead Backend Developer",
    services: ["backend-api-development"],
    engagement: null,
    summary: "Financial management platform: interest, brokerage and transaction tracking with role-based access.",
    need: "A finance business needed software to calculate interest and brokerage, track every transaction, and keep financial operations secure.",
    built: [
      "Led backend development of the financial modules",
      "Interest calculation, brokerage and transaction tracking",
      "User management and role-based access control",
      "Secure financial operations",
    ],
    // TODO: add a real result.
    result: null,
    stack: ["Node.js"],
    live: null,
    image: cdnImage("2024/09/09/Pragati.png", 1914, 908, "Pragati Finance dashboard with transaction totals and a daily transactions table"),
    featured: true,
  },
  {
    slug: "keyword-generator",
    name: "Keyword Generator",
    category: "AI",
    role: "Python Developer",
    services: ["ai-integration", "seo-audits"],
    engagement: null,
    summary: "SEO tool that extracts relevant keywords from any content with a Hugging Face language model.",
    need: "An SEO workflow needed relevant keywords pulled out of any piece of content without a person reading it first.",
    built: [
      "Keyword extraction with a Hugging Face language model",
      "Default prompt logic that works on any content",
    ],
    // TODO: add a real result.
    result: null,
    stack: ["Python", "Hugging Face"],
    live: null,
    image: null,
    featured: true,
  },
  {
    slug: "field-tracking-system",
    name: "Field Tracking System",
    category: "SaaS",
    role: "Backend Developer",
    services: ["backend-api-development"],
    engagement: null,
    summary: "Complaint tracking platform with a large SQL database and Firebase mobile notifications, serving two companies.",
    need: "Two companies in one group needed to track field complaints, each with its own workflow, in a single system.",
    built: [
      "Built the backend of the complaint tracking platform on a large SQL database",
      "Architected the logic that keeps each company's workflow separate",
      "Firebase notifications to the mobile app",
      "Supported the junior developers on the project",
    ],
    // TODO: add a real result.
    result: null,
    stack: ["CodeIgniter", "SQL Server", "Firebase"],
    live: "https://www.prasadgroup.com/",
    image: cdnImage("2024/09/09/FTS.png", 1919, 896, "Admin sign-in screen of the Field Tracking System"),
    featured: false,
  },
  {
    slug: "sos-saas-platforms",
    name: "SOS SaaS platforms",
    category: "SaaS",
    role: "Backend Developer",
    services: ["backend-api-development"],
    engagement: null,
    summary: "Complaint handling, engineer trip tracking and installation workflows for Shubham, Renesys, Smart On Side and Benchmark.",
    need: "Four client platforms (Shubham, Renesys, Smart On Side and Benchmark) needed complaint handling, engineer trip tracking and installation workflows, each with its own rules, in one SaaS codebase.",
    built: [
      "Complaint handling, engineer trip tracking and installation workflows",
      "Multi-client logic so each platform runs its own rules",
      "SQL Server to MySQL sync",
    ],
    // TODO: add a real result.
    result: null,
    stack: ["CodeIgniter", "SQL Server", "MySQL"],
    live: null,
    image: null,
    featured: false,
  },
  {
    slug: "sos-migration-node-react",
    name: "SOS migration to Node.js and React",
    category: "SaaS",
    role: "Technical Mentor and Backend Consultant",
    services: ["backend-api-development"],
    engagement: null,
    summary: "Guided the move of the SOS SaaS platforms from CodeIgniter to Node.js and React.",
    need: "The SOS platforms had outgrown their CodeIgniter codebase and the team needed guidance to move to Node.js and React without breaking what worked.",
    built: [
      "Architecture input for the new Node.js and React stack",
      "API design for the migrated services",
      "Migration best practices for the team",
    ],
    // TODO: add a real result.
    result: null,
    stack: ["Node.js", "React", "CodeIgniter"],
    live: null,
    image: null,
    featured: false,
  },
  {
    slug: "litmus",
    name: "Litmus",
    category: "Backend",
    role: "Full-Stack Developer",
    services: ["backend-api-development"],
    engagement: null,
    // TODO: write the real description of Litmus (what it is, who it is for, what you built).
    summary: "Full-stack web application built with Next.js (TypeScript) and Supabase.",
    need: "Full-stack web application built with Next.js (TypeScript) and Supabase.",
    built: ["Full-stack web application built with Next.js (TypeScript) and Supabase"],
    result: null,
    stack: ["Next.js", "TypeScript", "Supabase"],
    live: null,
    image: null,
    featured: false,
  },
  {
    slug: "champions-cricket-club",
    name: "Champions Cricket Club",
    category: "Backend",
    role: "Lead Developer",
    services: ["backend-api-development"],
    engagement: null,
    summary: "Cricket management system with CMS and frontend: players, subscriptions, events, teams and venues.",
    need: "A cricket club needed one system to manage players, subscriptions, events, teams and venues.",
    built: [
      "Led development of the club management system in Laravel, CMS and frontend",
      "Player registration, login and subscriptions",
      "Events, team creation and venue management",
    ],
    // TODO: add a real result.
    result: null,
    stack: ["Laravel", "MySQL"],
    live: "https://championscricket.club/",
    image: cdnImage("2024/09/09/3c.png", 1903, 908, "Champions Cricket Club homepage with a batsman mid-shot and a register button"),
    featured: false,
  },
  {
    slug: "wallaroos",
    name: "Wallaroos",
    category: "Backend",
    role: "Support Developer",
    services: ["backend-api-development"],
    engagement: null,
    summary: "School management system: a real-time chat module for internal communication plus backend features.",
    need: "A school management system needed a real-time chat for internal communication and ongoing backend work.",
    built: ["Real-time chat module for internal communication", "Backend features across the system"],
    // TODO: add a real result.
    result: null,
    stack: ["Laravel"],
    live: null,
    image: null,
    featured: false,
  },
  {
    slug: "nichetech-website",
    name: "NicheTech company website",
    category: "Backend",
    role: "Full-Stack Developer",
    services: ["speed-core-web-vitals", "backend-api-development"],
    engagement: "At NicheTech Computer Solutions",
    summary: "Company website made faster: WebP gallery conversion, Redis caching and backend speed improvements.",
    need: "The company's own website was slow, with a heavy image gallery and uncached pages.",
    built: ["Converted the gallery to WebP", "Added Redis caching", "Backend speed improvements"],
    // TODO: add a real result (for example load time before and after).
    result: null,
    stack: ["Laravel", "Redis"],
    live: null,
    image: null,
    featured: false,
  },
  {
    slug: "svgu",
    name: "SVGU",
    category: "Backend",
    role: "Support Developer",
    services: ["backend-api-development"],
    engagement: null,
    summary: "College website CMS: enhancements and new features on a Laravel CMS.",
    need: "A college needed its Laravel website CMS kept up to date with enhancements and new features.",
    built: ["Enhancements and new features on the Laravel CMS"],
    // TODO: add a real result.
    result: null,
    stack: ["Laravel", "MySQL"],
    live: null,
    image: null,
    featured: false,
  },
  {
    slug: "crystal-world",
    name: "Crystal World",
    category: "Shopify",
    role: "Shopify Developer",
    services: ["shopify-development"],
    engagement: null,
    summary: "Custom Shopify store from scratch, with WhatsApp, payment gateways and Shiprocket automated delivery.",
    need: "A crystal shop needed an online store that could take payments and ship orders without manual work.",
    built: [
      "Built the Shopify store from scratch",
      "WhatsApp integration and payment gateways",
      "Automated delivery through Shiprocket",
    ],
    // TODO: add a real result.
    result: null,
    stack: ["Shopify", "Shiprocket"],
    live: "https://crystalworlld.com/",
    image: cdnImage("2024/09/09/crystalworlld.png", 1895, 886, "Crystal World Shopify store showing the founder's story next to the shop menu"),
    featured: false,
  },
  {
    slug: "white-maison-de-couture",
    name: "White Maison De Couture",
    category: "Shopify",
    role: "Shopify Developer",
    services: ["shopify-development"],
    engagement: null,
    summary: "Responsive Shopify store for a fashion label: product collections, advanced features and WhatsApp.",
    need: "A designer couture label needed a responsive store that could grow with its collections.",
    built: ["Responsive Shopify store", "Product collections and advanced store features", "WhatsApp integration"],
    // TODO: add a real result.
    result: null,
    stack: ["Shopify"],
    live: "https://whitemaisondecouture.com/",
    image: cdnImage("2024/09/09/WMDC.png", 1904, 910, "White Maison De Couture Shopify store featuring a designer collection"),
    featured: false,
  },
  {
    slug: "amin-new-york",
    name: "Amin New York",
    category: "Shopify",
    role: "Frontend Developer",
    services: ["shopify-development"],
    engagement: null,
    summary: "Responsive Shopify store customisation and a custom Framer blog page for a menswear brand.",
    need: "A custom-made menswear brand needed its store customised and a blog that matched it.",
    built: ["Responsive Shopify store customisation", "Custom blog page in Framer"],
    // TODO: add a real result.
    result: null,
    stack: ["Shopify", "Framer"],
    live: "https://aminnewyork.com/",
    image: cdnImage("2024/09/09/aminnewyork.png", 1904, 913, "Amin New York Shopify store showing custom-made menswear"),
    featured: false,
  },
  {
    slug: "duali",
    name: "Duali",
    category: "Shopify",
    role: "Shopify Developer",
    services: ["shopify-development"],
    engagement: null,
    summary: "Ongoing custom features and speed work for a ceramics and home decor Shopify store.",
    need: "A ceramics and home decor brand needed a developer to keep adding features to its Shopify store and keep it fast.",
    built: [
      "Designed and built custom store features",
      "Maintained the store over time",
      "Kept optimising performance and the shopping experience",
      // TODO: name 1 or 2 specific features you built for Duali.
    ],
    // TODO: add a real result.
    result: null,
    stack: ["Shopify"],
    live: "https://duali.co/",
    image: cdnImage("2024/09/09/Duali.png", 1908, 911, "Duali Shopify store homepage with floral ceramic vases"),
    featured: false,
  },
  {
    slug: "luxaderme",
    name: "LuxaDerme",
    category: "Shopify",
    role: "Shopify Developer",
    services: ["shopify-development"],
    engagement: null,
    summary: "Fast, responsive Shopify store for a Korean skincare brand.",
    need: "A Korean skincare brand needed a fast store that works well on phones.",
    built: [
      "Built a fast, fully responsive Shopify store",
      // TODO: name 1 or 2 specific things you built for LuxaDerme.
    ],
    // TODO: add a real result.
    result: null,
    stack: ["Shopify"],
    live: "https://luxaderme.in/",
    image: cdnImage("2024/09/09/luxaderme.png", 1904, 910, "LuxaDerme Shopify store homepage showing Korean skincare products"),
    featured: false,
  },
];

export const stats: Stat[] = [
  // TODO: confirm the years and clients. The project count is the list above.
  { value: 3, suffix: "+", label: "Years building for the web", confirmed: false },
  { value: projects.length, suffix: "", label: "Projects in this portfolio", confirmed: true },
  { value: 25, suffix: "+", label: "Clients", confirmed: false },
];

export const experience: Role[] = [
  {
    company: "Sandesh Digital",
    // TODO: confirm your title. The brief says "tech lead"; the current site says "Backend Developer".
    title: "Backend Developer",
    start: "2025",
    end: null,
    points: [
      "Lead a full development team while working as a backend developer",
      "Improved system performance with Redis caching, WebP image conversion and database tuning",
    ],
    stack: ["Node.js", "Laravel", "Shopify", "AWS", "Figma"],
  },
  {
    company: "NicheTech Computer Solutions",
    title: "Backend Developer and Team Lead",
    start: "2023",
    end: null,
    points: [
      "Led a developer team: code reviews and delivery for 10+ client platforms",
      "Migrations from CodeIgniter to Node.js",
      "Performance work: Redis caching, WebP conversion and database tuning",
      "Firebase, DigitalOcean Spaces and payment gateway integrations",
    ],
    stack: ["Laravel", "Node.js", "CodeIgniter", "Redis", "Firebase", "DigitalOcean"],
  },
];

export const awards: Award[] = [
  {
    name: "Rising Star Award",
    issuer: "NicheTech Computer Solutions",
    // TODO: add the year.
    year: null,
    note: "For strong performance and fast growth.",
  },
  {
    name: "Tech Expert of the Year",
    issuer: "NicheTech Computer Solutions",
    year: "2025",
    note: "For technical skill and impact.",
  },
];

export const education: Education[] = [
  { degree: "MCA", institution: "Dr Babasaheb Ambedkar Open University", years: "Pursuing" },
  { degree: "BCA", institution: "C. U. Shah Commerce College", years: "2024" },
];

// TODO: confirm these step descriptions match how you work.
export const process = [
  { step: "Discover", text: "A call to understand your business, what you need and what done looks like." },
  { step: "Design", text: "A written plan: scope, stack, timeline and cost, agreed before any code." },
  { step: "Build", text: "Work in small pieces you can see and test as it comes together." },
  { step: "Launch", text: "Go live with checks for speed, SEO basics and errors." },
  { step: "Support", text: "Fixes and improvements after launch, so the site keeps working." },
];

export const faqs: Faq[] = [
  // TODO: every answer below is a DRAFT. Edit it to match how you actually work, then set confirmed: true.
  // Only confirmed answers are shown, and they are also used for FAQPage structured data.
  {
    question: "How much does a project cost?",
    answer: "It depends on scope. After a short call I send a fixed quote for the agreed scope.",
    confirmed: false,
  },
  {
    question: "How long does a project take?",
    answer: "A Shopify store or a speed fix usually takes weeks, not months. You get a timeline with the quote.",
    confirmed: false,
  },
  {
    question: "How do payments work?",
    answer: "Part upfront to start, the rest in milestones as work is delivered.",
    confirmed: false,
  },
  {
    question: "Do you support the site after launch?",
    answer: "Yes. Every project includes a support period after launch, and ongoing support is available monthly.",
    confirmed: false,
  },
  {
    question: "Do you work with clients outside India?",
    answer: "Yes. I work remotely and can overlap with UK, EU and US hours for calls.",
    confirmed: false,
  },
  {
    question: "Who owns the code?",
    answer: "You do. Once the project is paid for, the code, accounts and access are yours.",
    confirmed: false,
  },
  {
    question: "Can you work on an existing site someone else built?",
    answer: "Yes. I start with a review of the current code and tell you what I would keep and what I would change.",
    confirmed: false,
  },
];

// TODO: add real testimonials. The section stays hidden while this list is empty.
export const testimonials: Testimonial[] = [];

export const techStack: TechGroup[] = [
  {
    group: "Languages",
    items: [
      { name: "PHP", icon: "php" },
      { name: "JavaScript", icon: "javascript" },
      { name: "TypeScript", icon: "typescript" },
      { name: "Python", icon: "python" },
      { name: "Go", icon: "go" },
    ],
  },
  {
    group: "Frameworks",
    items: [
      { name: "Laravel", icon: "laravel" },
      { name: "Node.js", icon: "nodejs" },
      { name: "Next.js", icon: "nextjs" },
      { name: "CodeIgniter", icon: "codeigniter" },
      { name: "React", icon: "react" },
    ],
  },
  {
    group: "Databases",
    items: [
      { name: "MySQL", icon: "mysql" },
      { name: "SQL Server", icon: "database" },
      { name: "Supabase", icon: "supabase" },
      { name: "MongoDB", icon: "mongodb" },
    ],
  },
  {
    group: "Infra and tools",
    items: [
      { name: "AWS", icon: "aws" },
      { name: "Grafana (monitoring)", icon: "grafana" },
      { name: "Redis", icon: "redis" },
      { name: "Firebase", icon: "firebase" },
      { name: "DigitalOcean", icon: "digitalocean" },
      { name: "Vercel", icon: "vercel" },
      { name: "PM2", icon: "pm2" },
    ],
  },
  {
    group: "Platforms",
    items: [
      { name: "Shopify", icon: "shopify" },
      { name: "Framer", icon: "framer" },
    ],
  },
  {
    group: "AI",
    items: [
      { name: "LLM integration", icon: "ai" },
      { name: "Prompt engineering", icon: "ai" },
      { name: "Hugging Face", icon: "huggingface" },
      { name: "Python ML", icon: "python" },
    ],
  },
];


/* ---------- home: process, growth and play sections (sample data, labelled as such in the UI) ---------- */

export type ProcessStep = { key: "listen" | "think" | "build" | "ship" | "measure"; name: string; caption: string };
/** The five steps of the pinned process section. Icons: public/process/<key>.webp (rendered by scripts/render-icons.mjs). */
export const processSteps: ProcessStep[] = [
  { key: "listen", name: "Listen", caption: "Listen. Every project starts as a pile of asks from different people. All of them are real; only some move the numbers." },
  { key: "think", name: "Think", caption: "Think. The asks sort into groups, and the shape of the system comes out of them: app, API, database, cache, queue." },
  { key: "build", name: "Build", caption: "Build. The admin screen and the API grow together, in small pieces you can see and test." },
  { key: "ship", name: "Ship", caption: "Ship. A push runs the checks, builds and reloads without downtime. 200 OK or it does not go out." },
  { key: "measure", name: "Measure", caption: "Measure. Every ask comes back as a number: latency, load time, errors. Sample numbers here." },
];

/** The notes on the Listen stage: example asks, in the words clients tend to use. */
export const listenNotes = [
  { role: "Client", quote: "Site is slow on mobile. Fix it before the sale." },
  { role: "Editors", quote: "Publishing a story takes too many clicks." },
  { role: "Ops", quote: "Orders don't sync to Shiprocket." },
  { role: "App team", quote: "We need one API for the Flutter app." },
  { role: "Founder", quote: "Can AI draft the first version?" },
  { role: "Finance", quote: "Interest and brokerage must match to the paisa." },
];

export type JourneyStage = { n: string; name: string; question: string; fixed: number; leaky: number };
/** The growth chart: six stages of a buying journey, with a sample share of visitors still there. */
export const journeyStages: JourneyStage[] = [
  { n: "01", name: "Land", question: "Did it load fast?", fixed: 100, leaky: 100 },
  { n: "02", name: "Browse", question: "Can I find it?", fixed: 92, leaky: 74 },
  { n: "03", name: "Product", question: "Do I trust it?", fixed: 85, leaky: 58 },
  { n: "04", name: "Cart", question: "Does it just work?", fixed: 78, leaky: 41 },
  { n: "05", name: "Checkout", question: "Will payment go through?", fixed: 71, leaky: 17 },
  { n: "06", name: "Delivery", question: "Where's my order?", fixed: 67, leaky: 12 },
];

export type App = { name: string; slug: string; logo: string | null; line: string | null };
/**
 * The apps on the play board. Logos: public/logos/<logo>.svg from simple-icons (scripts: see
 * package.json devDependencies). AWS is not in simple-icons any more, so it gets a drawn wordmark.
 * TODO: a fun line for each (shown in the sticker when it is clicked); null shows only the name.
 */
export const apps: App[] = [
  { name: "Claude", slug: "claude", logo: "claude", line: null },
  { name: "GitHub", slug: "github", logo: "github", line: null },
  { name: "AWS", slug: "aws", logo: null, line: null },
  { name: "Grafana", slug: "grafana", logo: "grafana", line: null },
  { name: "Shopify", slug: "shopify", logo: "shopify", line: null },
  { name: "Laravel", slug: "laravel", logo: "laravel", line: null },
  { name: "Node.js", slug: "nodejs", logo: "nodejs", line: null },
  { name: "Python", slug: "python", logo: "python", line: null },
  { name: "Go", slug: "go", logo: "go", line: null },
  { name: "Redis", slug: "redis", logo: "redis", line: null },
  { name: "MySQL", slug: "mysql", logo: "mysql", line: null },
  { name: "PM2", slug: "pm2", logo: "pm2", line: null },
  { name: "Spotify", slug: "spotify", logo: "spotify", line: null },
];

/**
 * What bursts out of an app's tile on the play board when it is clicked: a few small shapes in
 * the app's colour and a handful of one-line stickers. Edit the lines freely; the shape names
 * are drawn in components/home/play-burst.ts.
 */
export type BurstShape =
  | "asterisk"
  | "square"
  | "cloud"
  | "sparkline"
  | "bag"
  | "spark"
  | "hexagon"
  | "dots"
  | "lines"
  | "cube"
  | "row"
  | "dot"
  | "note"
  | "wave"
  | "key"
  | "lens";
export type AppBurst = { shape: BurstShape; colour: string; colour2?: string; lines: string[] };
export const appBursts: Record<string, AppBurst> = {
  claude: { shape: "asterisk", colour: "#d97757", lines: ["thinking…", "prompt ok", "shipped"] },
  github: { shape: "square", colour: "#39d353", lines: ["merged", "+1 commit", "PR approved"] },
  aws: { shape: "cloud", colour: "#ff9900", lines: ["deployed", "ap-south-1"] },
  grafana: { shape: "sparkline", colour: "#f46800", lines: ["p95 ↓", "all green"] },
  shopify: { shape: "bag", colour: "#95bf47", lines: ["order placed", "paid ₹"] },
  laravel: { shape: "spark", colour: "#ff2d20", lines: ["php artisan migrate", "migrated"] },
  nodejs: { shape: "hexagon", colour: "#5fa04e", lines: ["npm i", "200 OK"] },
  python: { shape: "dots", colour: "#3776ab", colour2: "#ffd43b", lines: ["import this", "pip install"] },
  go: { shape: "lines", colour: "#00add8", lines: ["go run .", "built"] },
  redis: { shape: "cube", colour: "#ff4438", lines: ["cache hit", "0.2 ms"] },
  mysql: { shape: "row", colour: "#00758f", lines: ["SELECT *", "1 row", "indexed"] },
  pm2: { shape: "dot", colour: "#2b037a", colour2: "#1f3dff", lines: ["online", "reload ✓", "0 restarts"] },
  spotify: { shape: "note", colour: "#1ed760", lines: ["now playing", "liked ♥", "on repeat"] },
};

export type PlayItem = { name: string; slug: string; image: string | null; line: string | null };
/**
 * The things on the play board (the Items tab). Cut-outs made by scripts/items.py from the photos
 * in reference/items/: public/items/<slug>.webp and <slug>@2x.webp. Their bursts are below.
 */
export const playItems: PlayItem[] = [
  { name: "Cap", slug: "cap", image: "/items/cap.webp", line: null },
  { name: "Headphones", slug: "headphones", image: "/items/headphones.webp", line: null },
  { name: "MacBook", slug: "macbook", image: "/items/macbook.webp", line: null },
  { name: "My glasses", slug: "glasses", image: "/items/glasses.webp", line: null },
];

/** What bursts out of an item when it is clicked: shapes as in appBursts, and these lines. */
export const itemBursts: Record<string, AppBurst> = {
  cap: { shape: "spark", colour: "#1f3dff", colour2: "#0b0b0b", lines: ["cap on", "focus mode", "no meetings"] },
  headphones: { shape: "wave", colour: "#1f3dff", lines: ["noise cancelled", "deep work", "lo-fi on"] },
  macbook: { shape: "key", colour: "#3b3b3a", colour2: "#1f3dff", lines: ["build passing", "⌘S", "git push"] },
  glasses: { shape: "lens", colour: "#1f3dff", colour2: "#0b0b0b", lines: ["clear vision", "debugging…", "found it"] },
};

/* ---------- helpers ---------- */

export const getService = (slug: string) => services.find((s) => s.slug === slug);
export const getProject = (slug: string) => projects.find((p) => p.slug === slug);
export const featuredProjects = () => projects.filter((p) => p.featured);
export const projectsForService = (slug: ServiceSlug) => projects.filter((p) => p.services.includes(slug));
export const nextProject = (slug: string) => {
  const i = projects.findIndex((p) => p.slug === slug);
  return projects[(i + 1) % projects.length];
};
export const visibleFaqs = () => faqs.filter((f) => f.confirmed);
