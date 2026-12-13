import type { Lang } from "../types";

export interface PrepItem {
  id: string;
  exam: string;
  section: string;
  skill: string;
  grade: number;
  lang: Lang;
  stem: string;
  options: string[];
  answer: number;
  explanation: string;
  needsReview?: boolean;
}
