export type PlainLanguageGroup = "Slow pages" | "Heavy database use" | "Could break under load" | "AI features";

export interface PlainLanguageRule {
  title: string;
  whatUsersFeel: string;
  howToFix: string;
  group: PlainLanguageGroup;
}

export const PLAIN_LANGUAGE_RULES: Record<string, PlainLanguageRule> = {
  "blocking-scripts": { title: "Waits for extra startup work", whatUsersFeel: "Your page can take longer before it responds.", howToFix: "Load optional outside services only after the page is ready.", group: "Slow pages" },
  "cache-no-invalidation": { title: "Shows old saved copies", whatUsersFeel: "You can see old information after a change.", howToFix: "Refresh saved copies whenever the information changes.", group: "Slow pages" },
  "cpu-work-in-handler": { title: "Uses too much computer time", whatUsersFeel: "Your page can feel stuck while this work runs.", howToFix: "Move long calculations out of the part that handles each visit.", group: "Could break under load" },
  "dockerfile-quality": { title: "Makes each release take longer", whatUsersFeel: "You wait longer when your app is prepared for release.", howToFix: "Keep the release setup small and reuse completed build steps.", group: "Could break under load" },
  "duplicate-fetch": { title: "Repeats the same request", whatUsersFeel: "Your page waits while the same information is fetched again.", howToFix: "Share one result when several parts need the same information.", group: "Slow pages" },
  "duplicate-llm-calls": { title: "Repeats the same AI work", whatUsersFeel: "Your AI answer takes longer and costs more than needed.", howToFix: "Reuse the first answer when the same request comes back.", group: "AI features" },
  "full-library-import": { title: "Loads extra tools", whatUsersFeel: "Your pages take longer to open, especially on phones.", howToFix: "Bring in only the small parts your page uses.", group: "Slow pages" },
  "health-checks": { title: "Can miss that your app is down", whatUsersFeel: "People may see failures before your app notices.", howToFix: "Check one simple response that confirms your app can help people.", group: "Could break under load" },
  "llm-no-timeout-or-429-handling": { title: "Waits too long on AI", whatUsersFeel: "Your AI feature can hang when the service is slow or busy.", howToFix: "Set a time limit and explain what happens when the service cannot answer.", group: "AI features" },
  "missing-fk-index": { title: "Finds related records slowly", whatUsersFeel: "Your lists take longer to load as your information grows.", howToFix: "Help the database find linked records faster.", group: "Heavy database use" },
  "missing-timeout": { title: "Waits too long when a service stops", whatUsersFeel: "Your page can stay stuck while another service is slow.", howToFix: "Set a time limit and show a helpful message if it cannot answer.", group: "Could break under load" },
  "n-plus-one": { title: "Repeats a database request for every item", whatUsersFeel: "Your page slows down as you show more items.", howToFix: "Load related information in one group when you can.", group: "Heavy database use" },
  "no-upstream-cancel": { title: "Keeps work running after you leave", whatUsersFeel: "Your visit uses resources for work you no longer need.", howToFix: "Stop the work when the person who started it goes away.", group: "Could break under load" },
  "non-streaming-llm-response": { title: "Makes you wait for the full answer", whatUsersFeel: "You see nothing while the AI prepares a long answer.", howToFix: "Show parts of the answer as they arrive.", group: "AI features" },
  "offset-pagination-large": { title: "Later pages take longer", whatUsersFeel: "Your search slows down when you move deeper into results.", howToFix: "Continue from the last result instead of counting from the start.", group: "Heavy database use" },
  "over-fetching": { title: "Loads more information than needed", whatUsersFeel: "Your page waits longer and moves information it never uses.", howToFix: "Ask for only the information you show.", group: "Heavy database use" },
  "overuse-use-client": { title: "Sends extra code to your device", whatUsersFeel: "Your pages take longer to open, especially on a phone.", howToFix: "Keep browser-only work in the parts that need it.", group: "Slow pages" },
  "public-cache-of-user-data": { title: "Can show someone else's information", whatUsersFeel: "You could see another person's private information.", howToFix: "Keep private pages out of copies shared with everyone.", group: "Could break under load" },
  "region-mismatch": { title: "Keeps your app and information far apart", whatUsersFeel: "Your pages wait longer because information has farther to travel.", howToFix: "Keep your app close to the information it uses.", group: "Slow pages" },
  "request-no-abort": { title: "Keeps working after you leave", whatUsersFeel: "Your page spends time on work you no longer need.", howToFix: "Stop the request when you leave or start a new one.", group: "Could break under load" },
  "retry-no-backoff": { title: "Tries again too quickly", whatUsersFeel: "A struggling service can slow down for everyone.", howToFix: "Wait longer between tries and stop after a few attempts.", group: "Could break under load" },
  "search-no-debounce": { title: "Searches after every keystroke", whatUsersFeel: "Your search can feel slow while you type.", howToFix: "Wait a moment after typing before searching.", group: "Slow pages" },
  "sequential-awaits": { title: "Runs steps one by one", whatUsersFeel: "Your pages wait longer than needed.", howToFix: "Start unrelated work together when it is safe.", group: "Slow pages" },
  "serverless-pool": { title: "Opens too many database connections", whatUsersFeel: "Your pages can stop responding when many people visit.", howToFix: "Reuse a smaller number of open connections.", group: "Could break under load" },
  "stale-response-race": { title: "Can show an older answer", whatUsersFeel: "You can see old results after asking a new question.", howToFix: "Ignore answers that belong to an earlier search.", group: "Slow pages" },
  "unbounded-history": { title: "Saves every old record", whatUsersFeel: "Your pages slow down as old records pile up.", howToFix: "Keep only the history people still need.", group: "Heavy database use" },
  "unbounded-promise-all": { title: "Starts too many tasks together", whatUsersFeel: "Your app can run out of room when too much work starts at once.", howToFix: "Limit how many tasks run at one time.", group: "Could break under load" },
  "unbounded-query": { title: "Loads a whole list at once", whatUsersFeel: "Your page gets slower or may stop as the list grows.", howToFix: "Show a small batch and let people ask for more.", group: "Heavy database use" },
  "unoptimized-images": { title: "Loads pictures too slowly", whatUsersFeel: "Your pages take longer to appear, especially on phones.", howToFix: "Resize pictures to match the space where they appear.", group: "Slow pages" },
  "unvirtualized-long-list": { title: "Shows every row at once", whatUsersFeel: "Long lists make your screen work harder.", howToFix: "Show only the rows people can see.", group: "Slow pages" },
};

export type PlaceLabels = Record<string, string>;

function titleCase(value: string): string {
  return value.split(/[\s-]+/).filter(Boolean).map((word) => word[0]!.toUpperCase() + word.slice(1)).join(" ");
}

export function placeNameFromRoute(route: string, labels: PlaceLabels = {}): string {
  const override = labels[route]?.trim();
  if (override) return override;
  if (route.startsWith("(shared") || route === "(shared)") return "Shared app feature";
  if (route.startsWith("action:")) return "App actions";

  const normalized = route.replace(/^\/?api\/v\d+\/?/i, "").replace(/^\/?api\/?/i, "").replace(/^\/+|\/+$/g, "");
  if (!normalized) return "Home page";
  if (/^export\/account(?:\.json)?$/i.test(normalized)) return "Account export";
  if (/^bank\/entries\/[^/]+\/bullets\/reorder$/i.test(normalized)) return "Bank entries: reorder bullets";
  if (/^bank\/entries\/[^/]+\/bullets$/i.test(normalized)) return "Bank entries: add bullets";
  if (/^bank\/entries(?:\/|$)/i.test(normalized)) return "Bank entries";
  if (/^bank\/bullets\/[^/]+\/rewrite$/i.test(normalized)) return "Bank bullets: rewrite";
  if (/^bank\/bullets(?:\/|$)/i.test(normalized)) return "Bank bullets";
  if (/^public\/u(?:\/|$)/i.test(normalized)) return "Public profile";
  if (/^jobs\/[^/]+\/match-score$/i.test(normalized)) return "Job match score";
  if (/^jobs\/[^/]+\/analyze$/i.test(normalized)) return "Job analysis";
  if (/^applications\/[^/]+\/follow-up$/i.test(normalized)) return "Application follow-up";
  if (/^applications\/[^/]+\/interviews/i.test(normalized)) return "Interview practice";
  if (/^applications(?:\/|$)/i.test(normalized)) return "Applications";
  if (/^jobs(?:\/|$)/i.test(normalized)) return "Job applications";
  if (/^resumes\/[^/]+\/print$/i.test(normalized)) return "Resume print view";
  if (/^resumes\/[^/]+\/edit$/i.test(normalized)) return "Resume editor";
  if (/^resumes(?:\/|$)/i.test(normalized)) return "Resumes";
  if (/^me$/i.test(normalized)) return "Your account";
  if (/^ocr$/i.test(normalized)) return "Document import";

  const parts = normalized.split("/").filter((part) => part && !/^:/.test(part) && !/^\[.*\]$/.test(part));
  const names: Record<string, string> = { bank: "Bank", entries: "entries", bullets: "bullet points", reorder: "reorder", profile: "profile", users: "people", user: "person", jobs: "jobs", applications: "applications", resumes: "resumes", settings: "settings", imports: "imports", interviews: "interviews", analyze: "analysis", rewrite: "rewrite", export: "export", account: "account", search: "search", chat: "chat" };
  const words = parts.map((part) => names[part.toLowerCase()] ?? titleCase(part.replace(/\.[^.]+$/, "")));
  if (!words.length) return "App feature";
  if (words.length === 1) return titleCase(words[0]!);
  return `${titleCase(words[0]!)}: ${words.slice(1).join(" ")}`;
}
