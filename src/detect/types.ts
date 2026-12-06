export interface AppStack {
  supported: boolean;
  framework: "next" | "react" | "unsupported";
  orm: "prisma" | "drizzle" | "none" | "unknown";
  database: "postgres" | "other" | "unknown";
  deploy: string[];
  aiSdk: string[];
  dbHostHints: string[];
  hints: string[];
}

export interface RouteInventory {
  route: string;
  file: string;
  kind: "page" | "api" | "action";
  dbCalls: number;
  outboundFetches: number;
  sequentialAwaits: number;
  clientComponents: number;
  heavyImports: number;
  priority: number;
}
