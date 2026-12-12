import type { Finding } from "../reports/index.ts";
import type { Run, Draft } from "../agent/index.ts";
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
  after?: Finding[];
  tickets: (Decision & { finding: Finding; report: string; done: boolean })[];
};
export type View = State & {
  version: number;
  ai: boolean;
  history: { event: string; created: string }[];
};
