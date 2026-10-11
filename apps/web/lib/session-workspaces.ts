export type SessionTool = "VIDEO" | "CHAT" | "NOTES" | "WHITEBOARD" | "CODE";

export type SessionPreset = {
  value: string;
  label: string;
  industry: string;
  description: string;
  tools: SessionTool[];
};

export const SESSION_PRESETS: SessionPreset[] = [
  {
    value: "GENERAL",
    label: "General professional session",
    industry: "General",
    description: "Flexible interview or working session with notes, whiteboard, chat, and video.",
    tools: ["VIDEO", "CHAT", "NOTES", "WHITEBOARD"],
  },
  {
    value: "SOFTWARE_ENGINEERING",
    label: "Software engineering",
    industry: "Software & Technology",
    description: "Technical interview, pair programming, debugging, or architecture session.",
    tools: ["VIDEO", "CHAT", "NOTES", "WHITEBOARD", "CODE"],
  },
  {
    value: "DATA_ANALYSIS",
    label: "Data & analytics",
    industry: "Data & Analytics",
    description: "Analysis, reasoning, SQL/data discussion, and collaborative problem solving.",
    tools: ["VIDEO", "CHAT", "NOTES", "WHITEBOARD", "CODE"],
  },
  {
    value: "DESIGN_REVIEW",
    label: "Design review",
    industry: "Design",
    description: "Portfolio review, critique, product thinking, and collaborative sketching.",
    tools: ["VIDEO", "CHAT", "NOTES", "WHITEBOARD"],
  },
  {
    value: "BUSINESS_CASE",
    label: "Business case",
    industry: "Business & Consulting",
    description: "Case interview, strategy discussion, market analysis, and structured reasoning.",
    tools: ["VIDEO", "CHAT", "NOTES", "WHITEBOARD"],
  },
  {
    value: "HR_INTERVIEW",
    label: "HR / people interview",
    industry: "Human Resources",
    description: "Behavioral, culture, leadership, communication, and people-focused interviews.",
    tools: ["VIDEO", "CHAT", "NOTES"],
  },
  {
    value: "SALES_INTERVIEW",
    label: "Sales interview",
    industry: "Sales",
    description: "Discovery, objection handling, role-play, account strategy, and communication.",
    tools: ["VIDEO", "CHAT", "NOTES", "WHITEBOARD"],
  },
  {
    value: "RESEARCH",
    label: "Research session",
    industry: "Research",
    description: "Hypothesis discussion, evidence review, collaborative notes, and whiteboarding.",
    tools: ["VIDEO", "CHAT", "NOTES", "WHITEBOARD"],
  },
  {
    value: "CUSTOM",
    label: "Custom workspace",
    industry: "General",
    description: "Choose exactly which collaborative tools should appear in the session.",
    tools: ["VIDEO", "CHAT", "NOTES"],
  },
];

export const SESSION_TOOL_LABELS: Record<SessionTool, string> = {
  VIDEO: "Video & audio",
  CHAT: "Session chat",
  NOTES: "Shared notes",
  WHITEBOARD: "Whiteboard",
  CODE: "Code editor & sandbox",
};

export function presetByValue(value: string) {
  return SESSION_PRESETS.find((preset) => preset.value === value) ?? SESSION_PRESETS[0]!;
}
