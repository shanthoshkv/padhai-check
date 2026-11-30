export type Route =
  | { name: "launch" }
  | { name: "class" }
  | { name: "test" }
  | { name: "result"; id: string }
  | { name: "student"; id: string }
  | { name: "practice"; id?: string }
  | { name: "home" }
  | { name: "homeStudent"; id: string }
  | { name: "passage" }
  | { name: "variants" }
  | { name: "report" };

export function parseHash(hash: string): Route {
  const [path] = (hash || "#/").replace(/^#/, "").split("?");
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "class") return { name: "class" };
  if (parts[0] === "test") return { name: "test" };
  if (parts[0] === "result" && parts[1]) return { name: "result", id: decodeURIComponent(parts[1]) };
  if (parts[0] === "student" && parts[1]) return { name: "student", id: parts[1] };
  if (parts[0] === "practice") return { name: "practice", id: parts[1] };
  if (parts[0] === "home" && parts[1]) return { name: "homeStudent", id: parts[1] };
  if (parts[0] === "home") return { name: "home" };
  if (parts[0] === "passage") return { name: "passage" };
  if (parts[0] === "variants") return { name: "variants" };
  if (parts[0] === "report") return { name: "report" };
  return { name: "launch" };
}

export function queryOf(hash: string): URLSearchParams {
  return new URLSearchParams((hash || "").split("?")[1] || "");
}

export function go(hash: string) {
  const next = hash.startsWith("#") ? hash : `#${hash}`;
  if (location.hash === next) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else location.hash = next;
}
