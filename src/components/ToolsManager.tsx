import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Loader2, Plus, RefreshCw, RotateCcw, Save, Trash2, X } from "lucide-react";
import CoverImageInput from "./CoverImageInput";
import { thumbnailImageUrl } from "../lib/mediaUpload";

// Editor for the public Projects carousel. The whole list is one file (src/data/tools.json) and is saved
// as a single commit, so reordering, editing and deleting all go through the same Save button.

type LinkKind = "download" | "site" | "source";
type ToolLink = { label: string; kind: LinkKind | "case-study"; href: string; primary?: boolean };
type Tool = {
  slug: string;
  image?: string;
  imageAlt?: string;
  name: string;
  summary: string;
  platform: string;
  status: string;
  caseStudy: string | null;
  links: ToolLink[];
};
type Row = { key: string; tool: Tool; open: boolean };

const KINDS: { value: LinkKind; label: string }[] = [
  { value: "download", label: "Download" },
  { value: "site", label: "Website" },
  { value: "source", label: "Source code" },
];

const slugify = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Case-study links come from the case study field, so the editor only shows the other links.
const editable = (tool: Tool): Tool => ({ ...tool, links: tool.links.filter((link) => link.kind !== "case-study") });
const snapshot = (rows: Row[]) => JSON.stringify(rows.map(({ tool }) => tool));

let counter = 0;
const nextKey = () => `tool-${++counter}`;

async function call(method: string, body?: unknown) {
  const response = await fetch("/api/studio/tools", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data as { tools: Tool[]; sha: string };
}

const blank = (): Tool => ({
  slug: "",
  name: "",
  summary: "",
  platform: "",
  status: "",
  caseStudy: null,
  links: [{ label: "Download", kind: "download", href: "", primary: true }],
});

export default function ToolsManager({ onDirtyChange }: { onDirtyChange?: (dirty: boolean) => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [saved, setSaved] = useState("[]");
  const [sha, setSha] = useState("");
  const [projects, setProjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const dirty = snapshot(rows) !== saved;

  const apply = useCallback((tools: Tool[], nextSha: string) => {
    const next = tools.map((tool) => ({ key: nextKey(), tool: editable(tool), open: false }));
    setRows(next);
    setSaved(snapshot(next));
    setSha(nextSha);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const data = await call("GET");
      apply(data.tools, data.sha);
    } catch (failure) {
      setNotice({ kind: "error", text: failure instanceof Error ? failure.message : "Could not load the project cards." });
    } finally {
      setLoading(false);
    }
  }, [apply]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    fetch("/api/studio/projects")
      .then((response) => (response.ok ? response.json() : []))
      .then((list: { slug?: string }[]) => setProjects(list.flatMap((item) => (item.slug ? [item.slug] : []))))
      .catch(() => setProjects([]));
  }, []);

  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const patch = (key: string, change: Partial<Tool>) =>
    setRows((list) => list.map((row) => (row.key === key ? { ...row, tool: { ...row.tool, ...change } } : row)));
  const toggle = (key: string) => setRows((list) => list.map((row) => (row.key === key ? { ...row, open: !row.open } : row)));
  const move = (index: number, by: number) =>
    setRows((list) => {
      const target = index + by;
      if (target < 0 || target >= list.length) return list;
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  const remove = (row: Row) => {
    if (!window.confirm(`Remove ${row.tool.name || "this project"} from the portfolio? You can still discard before saving.`)) return;
    setRows((list) => list.filter((item) => item.key !== row.key));
  };
  const add = () => setRows((list) => [...list, { key: nextKey(), tool: blank(), open: true }]);

  const setLink = (key: string, index: number, change: Partial<ToolLink>) =>
    setRows((list) => list.map((row) => {
      if (row.key !== key) return row;
      const links = row.tool.links.map((link, i) => {
        if (i === index) return { ...link, ...change };
        // Only one link can be the highlighted main button.
        return change.primary ? { ...link, primary: undefined } : link;
      });
      return { ...row, tool: { ...row.tool, links } };
    }));
  const addLink = (key: string) =>
    setRows((list) => list.map((row) => (row.key === key && row.tool.links.length < 8
      ? { ...row, tool: { ...row.tool, links: [...row.tool.links, { label: "", kind: "site" as const, href: "" }] } }
      : row)));
  const removeLink = (key: string, index: number) =>
    setRows((list) => list.map((row) => (row.key === key
      ? { ...row, tool: { ...row.tool, links: row.tool.links.filter((_, i) => i !== index) } }
      : row)));

  const save = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const data = await call("PUT", {
        sha,
        tools: rows.map(({ tool }) => ({
          ...tool,
          slug: tool.slug || slugify(tool.name),
          caseStudy: tool.caseStudy || null,
          image: tool.image?.trim() || undefined,
        })),
      });
      apply(data.tools, data.sha);
      setNotice({ kind: "ok", text: "Saved. The site rebuilds on Vercel in about a minute; run npm run deploy to update GitHub Pages." });
    } catch (failure) {
      setNotice({ kind: "error", text: failure instanceof Error ? failure.message : "Could not save." });
    } finally {
      setSaving(false);
    }
  };

  const changes = useMemo(() => {
    const before = JSON.parse(saved) as Tool[];
    const edited = rows.filter(({ tool }, i) => JSON.stringify(tool) !== JSON.stringify(before[i])).length;
    return edited + Math.max(0, before.length - rows.length);
  }, [rows, saved]);

  return (
    <section className="art-mgr tools-mgr" aria-labelledby="tools-mgr-title">
      <header className="art-mgr-head">
        <div>
          <h2 id="tools-mgr-title">Project cards</h2>
          <p className="github-muted">
            The cards in the Projects section of your portfolio, in the order shown here. Saving commits one change to
            <code> src/data/tools.json</code>.
          </p>
        </div>
        <div className="tools-mgr-actions">
          <button type="button" className="github-button" onClick={() => void load()} disabled={loading || saving || dirty}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} aria-hidden="true" /> Refresh
          </button>
          <button type="button" className="github-btn-primary" onClick={add} disabled={loading || rows.length >= 12}>
            <Plus size={14} aria-hidden="true" /> Add project
          </button>
        </div>
      </header>

      {notice && (
        <div className={`art-mgr-notice${notice.kind === "error" ? " art-mgr-notice-error" : ""}`} role={notice.kind === "error" ? "alert" : "status"}>
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)}>Dismiss</button>
        </div>
      )}

      {loading ? (
        <p className="github-muted"><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Loading project cards…</p>
      ) : rows.length === 0 ? (
        <p className="github-muted">No project cards yet. Add one to show the Projects section.</p>
      ) : (
        <ol className="tools-mgr-list">
          {rows.map((row, index) => {
            const { tool } = row;
            const id = `${row.key}-body`;
            return (
              <li key={row.key} className="tools-mgr-card">
                <div className="tools-mgr-summary">
                  <button type="button" className="tools-mgr-toggle" onClick={() => toggle(row.key)} aria-expanded={row.open} aria-controls={id}>
                    {tool.image ? <img src={tool.image} alt="" className="tools-mgr-thumb" /> : <span className="tools-mgr-thumb tools-mgr-thumb-empty" aria-hidden="true" />}
                    <span className="tools-mgr-title">
                      <strong>{tool.name || "Untitled project"}</strong>
                      <span>{[tool.platform, tool.status].filter(Boolean).join(" · ") || "No details yet"}</span>
                    </span>
                    <ChevronDown size={16} className="tools-mgr-chevron" aria-hidden="true" />
                  </button>
                  <div className="tools-mgr-row-actions">
                    <button type="button" className="art-icon-btn tools-mgr-neutral" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${tool.name || "project"} up`}><ArrowUp size={16} aria-hidden="true" /></button>
                    <button type="button" className="art-icon-btn tools-mgr-neutral" onClick={() => move(index, 1)} disabled={index === rows.length - 1} aria-label={`Move ${tool.name || "project"} down`}><ArrowDown size={16} aria-hidden="true" /></button>
                    <button type="button" className="art-icon-btn" onClick={() => remove(row)} aria-label={`Remove ${tool.name || "project"}`}><Trash2 size={16} aria-hidden="true" /></button>
                  </div>
                </div>

                {row.open && (
                  <div id={id} className="tools-mgr-body">
                    <div className="tools-mgr-grid">
                      <label className="studio-field">
                        <span className="studio-label">Name</span>
                        <input className="studio-input" value={tool.name} maxLength={60} onChange={(event) => patch(row.key, { name: event.target.value, slug: tool.slug || slugify(event.target.value) })} />
                      </label>
                      <label className="studio-field">
                        <span className="studio-label">Slug <em>web-safe id</em></span>
                        <input className="studio-input studio-mono-input" value={tool.slug} maxLength={60} spellCheck={false} onChange={(event) => patch(row.key, { slug: slugify(event.target.value) })} />
                      </label>
                      <label className="studio-field studio-field-span">
                        <span className="studio-label">Description <em>{tool.summary.length}/320</em></span>
                        <textarea className="studio-input" rows={3} value={tool.summary} maxLength={320} onChange={(event) => patch(row.key, { summary: event.target.value })} />
                      </label>
                      <label className="studio-field">
                        <span className="studio-label">Platform <em>for example Windows</em></span>
                        <input className="studio-input" value={tool.platform} maxLength={70} onChange={(event) => patch(row.key, { platform: event.target.value })} />
                      </label>
                      <label className="studio-field">
                        <span className="studio-label">Status <em>for example Stable</em></span>
                        <input className="studio-input" value={tool.status} maxLength={30} onChange={(event) => patch(row.key, { status: event.target.value })} />
                      </label>
                      <label className="studio-field studio-field-span">
                        <span className="studio-label">Case study <em>optional: links the card to a project write-up</em></span>
                        <input className="studio-input studio-mono-input" list="tools-mgr-projects" value={tool.caseStudy ?? ""} spellCheck={false} placeholder="project slug" onChange={(event) => patch(row.key, { caseStudy: event.target.value.trim() || null })} />
                      </label>
                      <div className="studio-field studio-field-span">
                        <span className="studio-label">Thumbnail <em>shown at 800 × 420; optional</em></span>
                        <CoverImageInput value={tool.image ?? ""} onChange={(value) => patch(row.key, { image: value })} transform={thumbnailImageUrl} placeholder="https://res.cloudinary.com/… or /tools/name.webp" />
                      </div>
                      {tool.image && (
                        <label className="studio-field studio-field-span">
                          <span className="studio-label">Thumbnail description <em>for screen readers</em></span>
                          <input className="studio-input" value={tool.imageAlt ?? ""} maxLength={240} onChange={(event) => patch(row.key, { imageAlt: event.target.value })} />
                        </label>
                      )}
                    </div>

                    <div className="tools-mgr-links">
                      <span className="studio-label">Links <em>the highlighted one is the main button</em></span>
                      {tool.links.map((link, i) => (
                        <div key={i} className="tools-mgr-link">
                          <input className="studio-input" aria-label="Link label" placeholder="Label" value={link.label} maxLength={30} onChange={(event) => setLink(row.key, i, { label: event.target.value })} />
                          <select className="studio-input" aria-label="Link type" value={link.kind} onChange={(event) => setLink(row.key, i, { kind: event.target.value as LinkKind })}>
                            {KINDS.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
                          </select>
                          <input className="studio-input studio-mono-input" aria-label="Link address" placeholder="https://…" value={link.href} spellCheck={false} onChange={(event) => setLink(row.key, i, { href: event.target.value.trim() })} />
                          <label className="art-switch">
                            <input type="radio" name={`${row.key}-primary`} checked={Boolean(link.primary)} onChange={() => setLink(row.key, i, { primary: true })} /> Main
                          </label>
                          <button type="button" className="art-icon-btn" onClick={() => removeLink(row.key, i)} aria-label={`Remove link ${link.label || i + 1}`}><X size={16} aria-hidden="true" /></button>
                        </div>
                      ))}
                      <button type="button" className="github-button tools-mgr-add-link" onClick={() => addLink(row.key)} disabled={tool.links.length >= 8}>
                        <Plus size={14} aria-hidden="true" /> Add link
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <datalist id="tools-mgr-projects">{projects.map((slug) => <option key={slug} value={slug} />)}</datalist>

      {dirty && (
        <div className="art-mgr-savebar" role="region" aria-label="Unsaved changes">
          <span><strong>{changes || 1}</strong> unsaved change{(changes || 1) === 1 ? "" : "s"}</span>
          <button type="button" className="github-button" onClick={() => apply(JSON.parse(saved) as Tool[], sha)} disabled={saving}>
            <RotateCcw size={14} aria-hidden="true" /> Discard
          </button>
          <button type="button" className="github-btn-primary" onClick={() => void save()} disabled={saving}>
            {saving ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Save size={14} aria-hidden="true" />}
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}
    </section>
  );
}
