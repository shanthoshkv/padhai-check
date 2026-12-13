import type { TeacherCommand } from "./commands";

/** Route a command navigates to, or null when the Dashboard handles it in place. */
export function commandRoute(cmd: TeacherCommand, firstNeedId: string | null): string | null {
  if (cmd.kind === "open") return cmd.to;
  if (cmd.kind === "check") return `#/test?student=${cmd.student.id}`;
  if (cmd.kind === "next") return firstNeedId ? `#/test?student=${firstNeedId}` : null;
  return null;
}

/** English template + vars for the confirm card (pass through t()). */
export function commandLabel(cmd: TeacherCommand): [string, Record<string, string>] {
  switch (cmd.kind) {
    case "who": return ["Who needs me today", {}];
    case "check": return ["{n}'s reading", { n: cmd.student.name }];
    case "next": return ["Check the next child", {}];
    case "weak": return ["Show weak readers", {}];
    case "absent": return ["Mark {n} absent today", { n: cmd.student.name }];
    case "filter": return ["Show children below {x}", { x: cmd.level ?? "NIPUN" }];
    case "practice": return ["Make practice for {s}", { s: cmd.sound }];
    case "readnext": return ["What should {n} read next", { n: cmd.student.name }];
    case "open": return ["Open {x}", { x: cmd.label }];
  }
}
