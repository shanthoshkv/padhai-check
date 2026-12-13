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
  | { name: "report" }
  | { name: "school" }
  | { name: "district" }
  | { name: "content" }
  | { name: "curriculum" }
  | { name: "benchmark" }
  | { name: "parent" }
  | { name: "india" }
  | { name: "adopt" }
  | { name: "live" }
  | { name: "mela" }
  | { name: "self" }
  | { name: "numeracy" }
  | { name: "prep" }
  | { name: "speak" }
  | { name: "listen" }
  | { name: "mats" }
  | { name: "news" }
  | { name: "friday" }
  | { name: "tour" }
  | { name: "progress" }
  | { name: "nationaldb" }
  | { name: "manch"; rest: string };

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
  if (parts[0] === "school") return { name: "school" };
  if (parts[0] === "district") return { name: "district" };
  if (parts[0] === "content") return { name: "content" };
  if (parts[0] === "curriculum") return { name: "curriculum" };
  if (parts[0] === "benchmark") return { name: "benchmark" };
  if (parts[0] === "parent") return { name: "parent" };
  if (parts[0] === "india") return { name: "india" };
  if (parts[0] === "adopt") return { name: "adopt" };
  if (parts[0] === "live") return { name: "live" };
  if (parts[0] === "mela") return { name: "mela" };
  if (parts[0] === "self") return { name: "self" };
  if (parts[0] === "numeracy") return { name: "numeracy" };
  if (parts[0] === "prep") return { name: "prep" };
  if (parts[0] === "speak") return { name: "speak" };
  if (parts[0] === "listen") return { name: "listen" };
  if (parts[0] === "mats") return { name: "mats" };
  if (parts[0] === "news") return { name: "news" };
  if (parts[0] === "friday") return { name: "friday" };
  if (parts[0] === "nationaldb") return { name: "nationaldb" };
  if (parts[0] === "progress") return { name: "progress" };
  if (parts[0] === "tour") return { name: "tour" };
  if (parts[0] === "manch") return { name: "manch", rest: parts.slice(1).join("/") };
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
