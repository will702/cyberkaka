import type { Finding } from "../reports/index.ts";
import type { Run, Draft } from "../agent/index.ts";
import type { Verification } from "../agent/verify.ts";
import type { Message } from "../agent/ask.ts";
export type Decision = Draft & {
  status: "approved" | "rejected";
  ticket?: string;
};
export type State = {
  project: string;
  demo: boolean;
  report: string;
  findings: Finding[];
  run?: Run;
  decisions: Decision[];
  rejections?: (Decision & { rule: string; title: string; report: string })[];
  after?: Finding[];
  verification?: Verification;
  chat?: Message[];
  tickets: (Decision & { finding: Finding; report: string; done: boolean })[];
};
export type View = State & {
  version: number;
  ai: boolean;
  history: { version: number; event: string; created: string; hash: string | null }[];
};
