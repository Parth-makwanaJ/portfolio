/**
 * The WINSTEEL client page (/winsteel): every word below is copied exactly from the company
 * introduction PDF (WINSTEEL_ Company_Introduction_54_Years.pdf, 10 slides), with its spelling,
 * capitals, punctuation and symbols: the em dash in "1972 — 2026", the en dashes (MAHSR – …,
 * Mumbai–Ahmedabad), the curly apostrophe in "WINSTEEL’s" and the straight one in "India's".
 * scripts/check-winsteel-text.mjs proves the page carries the PDF's text unchanged.
 *
 * Only `videos` is not from the PDF: the labels, durations and the hosted files for the Videos
 * section. Edit the labels freely; a URL is the file as hosted (already URL-encoded).
 */

export const WINSTEEL_ORIGIN = "https://epapercdn.sandesh.com"; // where the videos are hosted

export type WinsteelCard = { title: string; text: string };

export const brand = {
  name: "WINSTEEL",
  sub: "ENGINEERING WORKS PVT. LTD.",
  footer: ["FORMING THE FUTURE", "SINCE 1972"], // shown as "FORMING THE FUTURE | SINCE 1972"
};

/** slide 1 */
export const hero = {
  tagline: [
    "Design, Engineering & manufacturing solutions for infrastructure,",
    "bridges, rail, PEB, Solar Fabrication and heavy engineering projects",
  ],
  excellence: "54 YEARS OF ENGINEERING EXCELLENCE",
  years: "1972 — 2026",
  forming: "FORMING THE FUTURE",
};

/** slide 2 */
export const overview = {
  label: "COMPANY OVERVIEW",
  heading: "A legacy built on engineering excellence",
  intro:
    "Established in 1972, WINSTEEL Engineering Works Pvt. Ltd. has grown into an experienced engineering and manufacturing partner serving complex infrastructure and industrial requirements.",
  cards: [
    { title: "54 YEARS", text: "Five decades of experience in engineering, fabrication and project execution." },
    { title: "ENGINEERING PARTNER", text: "Supporting clients from technical understanding and design coordination through manufacturing and inspection." },
    { title: "PROJECT FOCUS", text: "Bridge construction, high-speed rail, precast formwork and heavy engineering equipment." },
  ] as WinsteelCard[],
  page: "02",
};

/** slide 3 */
export const capabilities = {
  label: "WHAT WE DO",
  heading: "Our engineering & manufacturing capabilities",
  cards: [
    { title: "Bridge construction equipment", text: "Segment moulds, launching and handling equipment, and associated structural systems." },
    { title: "Precast formwork solutions", text: "Full-span moulds, box girder and U-girder moulds, PHS and EJ segment moulds." },
    { title: "Heavy structural fabrication", text: "Engineered steel structures, platforms, frames, support systems and assemblies." },
    { title: "PEB & industrial structures", text: "Pre-engineered buildings and customized structural steel solutions." },
    { title: "Solar & special fabrication", text: "Fabricated components and project-specific steel assemblies." },
    { title: "TBM & mining equipment", text: "Fabrication support for specialized tunnelling and mining equipment." },
  ] as WinsteelCard[],
  page: "03",
};

/** slide 4 */
export const execution = {
  label: "INTEGRATED PROJECT EXECUTION",
  heading: "From concept to dispatch",
  steps: [
    { n: "01", title: "INQUIRY", text: "Understand project requirements" },
    { n: "02", title: "ENGINEERING", text: "Design coordination & detailing" },
    { n: "03", title: "APPROVAL", text: "Client review and drawing approval" },
    { n: "04", title: "PROCUREMENT", text: "Material sourcing and traceability" },
    { n: "05", title: "FABRICATION", text: "Controlled manufacturing & assembly" },
    { n: "06", title: "INSPECTION", text: "Dimensional, welding and quality checks" },
    { n: "07", title: "FINISHING", text: "Surface preparation and painting" },
    { n: "08", title: "DISPATCH", text: "Packing, documentation and dispatch" },
  ],
  closing: "A coordinated workflow designed to support quality, safety, traceability and timely project delivery.",
  page: "04",
};

/** slide 5 */
export const commitment = {
  label: "OUR COMMITMENT",
  heading: "Quality, safety & compliance",
  intro: "WINSTEEL’s quality approach is built around documented processes, inspection planning and controlled execution at each stage of manufacture.",
  cards: [
    { title: "QUALITY MANAGEMENT", text: "ISO 9001:2015 certified quality management system and documented inspection practices." },
    { title: "WELDING & FABRICATION", text: "Welding control, qualified procedures/personnel as applicable, fit-up checks and visual inspection." },
    { title: "INSPECTION & TESTING", text: "Stage inspections, dimensional verification, material traceability and coordination of external NABL testing where required." },
  ] as WinsteelCard[],
  page: "05",
};

/** slides 6 to 8 */
export const projects = [
  {
    id: "mahsr",
    label: "SELECTED PROJECT EXPERIENCE",
    achievement: "Project achievement | India's First Full-Span Box Girder Mould High-Speed Rail",
    heading: "MAHSR – Mumbai–Ahmedabad High-Speed Rail",
    intro:
      "WINSTEEL contributed engineering and manufacturing capabilities for specialized precast formwork requirements associated with the high-speed rail corridor, working through project delivery interfaces with L&T and NHSRCL.",
    cards: [
      { title: "SIGNATURE CAPABILITY", text: "Segmental box girder full-span moulds – fixed and variable type." },
      { title: "PROJECT ENVIRONMENT", text: "High-precision infrastructure with demanding quality and coordination requirements." },
      { title: "WINSTEEL VALUE", text: "Engineering coordination, fabrication capability and inspection-oriented execution." },
    ] as WinsteelCard[],
    accent: "gold" as const,
    page: "06",
  },
  {
    id: "mpsb",
    label: "SELECTED PROJECT EXPERIENCE",
    achievement: "Project achievement | India's First Fusion Mould – Majirgaon Palasbari–Sualkuchi Bridge Project",
    heading: "MPSB PROJECT",
    intro:
      "WINSTEEL’s project experience includes the manufacture and assembly of specialized bridge-related structural and formwork systems. The MPSB project reflects our focus on practical engineering, fabrication control and on-site interface coordination.",
    cards: [
      { title: "ENGINEERING", text: "Drawing review, detailing coordination and constructability focus." },
      { title: "MANUFACTURING", text: "Structural fabrication, assembly and dimensional checks." },
      { title: "QUALITY & SAFETY", text: "Inspection follow-up, corrective actions and safe work practices." },
    ] as WinsteelCard[],
    accent: "blue" as const,
    page: "07",
  },
  {
    id: "mabp",
    label: "SELECTED PROJECT EXPERIENCE",
    achievement: "Project achievement |MABP: Meghalaya–Assam Bridge Project.",
    heading: "Meghalaya–Assam Bridge Project (MABP)",
    intro:
      "A major bridge infrastructure assignment involving full-span mould solutions. The project scope discussed includes 30 mould units for a 13.6 m deck width and 32.5 m span length, demonstrating WINSTEEL’s capability to address large-scale, project-specific formwork requirements.",
    cards: [
      { title: "SCALE", text: "30 full-span mould units (project requirement)." },
      { title: "CONFIGURATION", text: "13.6 m deck width | 32.5 m span length." },
      { title: "DELIVERY FOCUS", text: "Engineering coordination, fabrication, assembly and quality verification." },
    ] as WinsteelCard[],
    accent: "gold" as const,
    page: "08",
  },
];

/** slide 9 */
export const milestones = {
  label: "OUR MILESTONES",
  heading: "A journey of continuous growth",
  items: [
    { year: "1972", text: "WINSTEEL ESTABLISHED" },
    { year: "1998", text: "SHIFT TO CURRENT PREMISES" },
    { year: "2007", text: "UNIT 2" },
    { year: "2009", text: "UNIT 3" },
    { year: "2020", text: "EXPANSION – UNITS 4 & 5" },
    { year: "2026", text: "54 YEARS OF EXCELLENCE" },
  ],
  closing: "From a focused engineering establishment to a multi-unit manufacturing organization.",
  page: "09",
};

/** slide 10 */
export const closing = {
  forming: "FORMING THE FUTURE",
  lines: ["Engineering experience. Manufacturing strength.", "Infrastructure solutions."],
  since: ["Since 1972", "54 Years of Engineering Excellence"], // shown as "Since 1972 | 54 Years of …"
  web: { label: "www.winsteel.in", href: "https://www.winsteel.in" },
  email: { label: "winsteel@winsteel.in", href: "mailto:winsteel@winsteel.in" },
  // the PEB site and address (not in the PDF; added by the client, 15 Dec 2026)
  peb: {
    web: { label: "winsteelpeb.com", href: "https://winsteelpeb.com" },
    email: { label: "contact@winsteelpeb.com", href: "mailto:contact@winsteelpeb.com" },
  },
  thanks: "Thank You",
};

/** The Videos section (not from the PDF). The first is featured (shown larger). */
export type WinsteelVideo = {
  id: string;
  label: string;
  src: string;
  poster: string; // public/winsteel/posters/
  duration: string; // shown on the card before the video loads
  audio: boolean; // false hides the mute button
};

const V = `${WINSTEEL_ORIGIN}/fileship/uploads/videos`;
export const videosHeading = "Videos";
export const videos: WinsteelVideo[] = [
  { id: "promo", label: "Promo", src: `${V}/Promo%20short%20version%20-%20Winsteel.mp4`, poster: "/winsteel/posters/promo.webp", duration: "2:34", audio: true },
  { id: "anniversary", label: "50th Anniversary", src: `${V}/1%2050TH%20Anniversery%20video.mp4`, poster: "/winsteel/posters/anniversary.webp", duration: "6:19", audio: true },
  { id: "mabp-casting", label: "MABP Casting Animation", src: `${V}/MABP%20CASTING%20ANIMATION%20VIDEO.mp4`, poster: "/winsteel/posters/mabp-casting.webp", duration: "4:47", audio: true },
  { id: "mpsb-animated", label: "MPSB Animated", src: `${V}/MPSB-%20ANIMATED.mp4`, poster: "/winsteel/posters/mpsb-animated.webp", duration: "3:08", audio: true },
  { id: "g20-full-span", label: "G20 Construction Method of Full Span", src: `${V}/4%20G20%20CONSTRUCTION%20METHOD%20OF%20FULL%20SPAN.mp4`, poster: "/winsteel/posters/g20-full-span.webp", duration: "1:36", audio: true },
  { id: "fsm-inner-removal", label: "FSM Inner Removal", src: `${V}/FSM%20Inner%20Removal%202.mp4`, poster: "/winsteel/posters/fsm-inner-removal.webp", duration: "0:21", audio: false },
];
