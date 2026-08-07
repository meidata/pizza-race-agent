export type DiscoveryMode = "direct" | "brave";

export interface RunOptions {
  mode: DiscoveryMode;
  execute: boolean;
  model: string;
  budget: number;
  profileDir: string;
  cdpEndpoint?: string;
  maxSteps: number;
}

export interface InteractiveElement {
  id: string;
  tag: string;
  role: string;
  label: string;
  value?: string;
}

export interface BrowserObservation {
  url: string;
  title: string;
  bodyText: string;
  elements: InteractiveElement[];
}

export interface BraveCandidate {
  title: string;
  url: string;
  description: string;
  evidence: string[];
}
