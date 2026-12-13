import { useEffect, useState } from "react";
import { ProgressChart } from "../chart";
import { nipunTarget } from "../score/aser";
import { go } from "../router";

type Row = Record<string, string | number>;
type Step = { label: string; query: string; grade?: number };

const LABEL: Record<string, string> = { udise: "School code (UDISE)", code: "Student code", wcpm: "WCPM", accuracy: "Accuracy %", nipun: "At NIPUN %", at: "Date", lang: "Language" };
const HOME: Step = { label: "India", query: "" };

export function NationalDb() {
  const [trail, setTrail] = useState<Step[]>([HOME]);
  const [search, setSearch] = useState("");
  const [data, setData] = useState<{ totals: Row; rows: Row[] } | null>(null);
  const [error, setError] = useState("");
  const query = search.trim() ? `search=${encodeURIComponent(search.trim())}` : trail[trail.length - 1].query;

  useEffect(() => {
    let stale = false;
    fetch(`/api/nationaldb?${query}`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((body) => { if (!stale) { setData(body); setError(""); } })
      .catch(() => { if (!stale) setError("The national database lives on the laptop. Start the app with npm run dev and open this page on http://localhost:5173."); });
    return () => { stale = true; };
  }, [query]);

  function open(row: Row) {
    const next: Step | null = row.code
      ? { label: `${row.name} (${row.code})`, query: `student=${encodeURIComponent(String(row.code))}`, grade: Number(row.grade) }
      : row.udise ? { label: String(row.name), query: `school=${row.udise}` }
      : row.district ? { label: String(row.district), query: `${trail[trail.length - 1].query}&district=${encodeURIComponent(String(row.district))}` }
      : row.state ? { label: String(row.state), query: `state=${encodeURIComponent(String(row.state))}` } : null;
    if (!next) return;
    setSearch("");
    setTrail((t) => [...t, next]);
  }

  const columns = data?.rows[0] ? Object.keys(data.rows[0]) : [];
  return (
    <main data-testid="nationaldb" className="pb-8">
      <header className="flex items-center justify-between gap-3 pl-14 pr-4 pt-4">
        <button type="button" className="text-[16px] font-semibold text-indigo underline" onClick={() => go("#/adopt")}>Back</button>
        <h1 className="text-[26px] font-bold text-indigo">National database</h1>
      </header>
      <div className="grid gap-3 py-4 pl-14 pr-4">
        <p className="text-[15px]">Demo database on this laptop (data/national.db). All names and scores are synthetic.</p>
        {error ? <p className="text-[18px] font-semibold text-redpen">{error}</p> : null}
        {data && !error ? (
          <>
            <dl className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5">
              {Object.entries(data.totals).map(([k, v]) => (
                <div key={k} className="flex flex-col-reverse rounded-[10px] border-[1.5px] border-indigo p-2">
                  <dt className="text-[14px] capitalize">{k}</dt>
                  <dd className="text-[28px] font-bold text-indigo">{Number(v).toLocaleString("en-IN")}</dd>
                </div>
              ))}
            </dl>
            <input className="w-full rounded-[10px] border-[1.5px] border-indigo bg-white px-3 py-2 text-[18px] text-ink" aria-label="Search student code, name or school code" placeholder="Search student code, name or school code" value={search} onChange={(e) => setSearch(e.target.value)} />
            <nav className="flex flex-wrap gap-1 text-[16px]" aria-label="Path">
              {trail.map((step, i) => (
                <button key={step.query} type="button" className="text-indigo underline" onClick={() => { setSearch(""); setTrail(trail.slice(0, i + 1)); }}>
                  {step.label}{i < trail.length - 1 ? " ›" : ""}
                </button>
              ))}
            </nav>
            {!search.trim() && trail[trail.length - 1].query.startsWith("student=") && data.rows[0]?.at ? (
              <section className="rounded-[10px] border border-rule bg-white p-3" data-testid="nationaldb-chart">
                <h2 className="text-[18px] font-bold text-indigo">Reading speed over time (WCPM)</h2>
                <ProgressChart points={data.rows.map((r) => ({ at: String(r.at), wcpm: Number(r.wcpm), label: "" }))} target={nipunTarget(trail[trail.length - 1].grade)} />
              </section>
            ) : null}
            <div className="overflow-x-auto rounded-[10px] border border-rule bg-white">
              <table className="w-full text-left text-[15px]">
                <thead className="bg-indigo text-chalk">
                  <tr>{columns.map((c) => <th key={c} className="px-2 py-1 capitalize">{LABEL[c] ?? c}</th>)}</tr>
                </thead>
                <tbody>
                  {data.rows.map((row, i) => (
                    <tr key={i} className="cursor-pointer border-t border-rule hover:bg-indigo/5" onClick={() => open(row)}>
                      {columns.map((c, j) => (
                        <td key={c} className="px-2 py-1">
                          {j === 0 && !row.at ? <button type="button" className="text-left font-semibold text-indigo underline">{row[c]}</button> : row[c]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.rows.length ? null : <p className="p-3">No matches.</p>}
            </div>
            <p className="text-[13px]">Click a row to go deeper: state, district, school, student, graph. WCPM and accuracy are from the latest check. State, district and school figures follow the India view.</p>
          </>
        ) : null}
      </div>
    </main>
  );
}
