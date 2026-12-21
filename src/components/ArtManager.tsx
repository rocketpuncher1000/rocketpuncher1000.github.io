import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff, FileText, ImageUp, Loader2, RefreshCw, Save, Trash2, TriangleAlert } from "lucide-react";
import { artStill, type ArtItem } from "../lib/art";
import { ART_ACCEPT, UploadError, readableName, uploadFiles, type UploadStatus, type UploadedAsset } from "../lib/mediaUpload";

// Image management for the public Art Gallery. Everything here lives on Cloudinary: files plus their
// title / description / category / order / visibility. Older gallery items that still come from the
// Google Drive sheet are not listed here; they keep being managed in that sheet.

type ManagedItem = ArtItem & { visible: boolean };
type Fields = { title: string; description: string; category: string; order: number | ""; visible: boolean };

const fieldsOf = (item: ManagedItem): Fields => ({
  title: item.title,
  description: item.description,
  category: item.category,
  order: item.order ?? "",
  visible: item.visible,
});

const same = (a: Fields, b: Fields) =>
  a.title === b.title && a.description === b.description && a.category === b.category && a.order === b.order && a.visible === b.visible;

// Mirrors lib/cloudinary.js so a fresh upload shows the same category the server stored.
const slug = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "general";

async function call(method: string, body?: unknown) {
  const response = await fetch("/api/studio/media", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const failure = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(failure.error || "Request failed.");
  }
  return response.status === 204 ? null : response.json();
}

function fromUpload(asset: UploadedAsset, category: string): ManagedItem {
  const kind = asset.format === "pdf" ? "pdf" : asset.format === "gif" ? "gif" : "image";
  const name = readableName(asset.fileName);
  return {
    id: asset.publicId,
    name: asset.fileName,
    title: name,
    description: "",
    category,
    path: category,
    kind,
    type: kind === "pdf" ? "application/pdf" : `image/${asset.format === "jpg" ? "jpeg" : asset.format}`,
    modified: new Date().toISOString(),
    order: null,
    provider: "cloudinary",
    url: asset.url,
    visible: true,
  };
}

function Thumb({ item }: { item: ManagedItem }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="art-mgr-thumb-missing" aria-hidden="true">
        <FileText size={22} />
        <span>{item.kind === "pdf" ? "PDF preview unavailable" : "Preview unavailable"}</span>
      </span>
    );
  }
  return <img src={artStill(item, 480)} alt="" loading="lazy" onError={() => setFailed(true)} />;
}

export default function ArtManager({ onDirtyChange }: { onDirtyChange?: (dirty: boolean) => void }) {
  const [items, setItems] = useState<ManagedItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Fields>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadCategory, setUploadCategory] = useState("general");
  const [uploadStatus, setUploadStatus] = useState<UploadStatus | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = (await call("GET")) as { items: ManagedItem[] };
      setItems(data.items);
      setDrafts({});
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load the gallery.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dirtyIds = useMemo(() => Object.keys(drafts), [drafts]);
  const dirty = dirtyIds.length > 0;

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const categories = useMemo(() => [...new Set(["general", ...items.map((item) => item.category)])], [items]);

  const edit = (item: ManagedItem, patch: Partial<Fields>) => {
    setDrafts((current) => {
      const next = { ...(current[item.id] ?? fieldsOf(item)), ...patch };
      const rest = { ...current };
      delete rest[item.id];
      return same(next, fieldsOf(item)) ? rest : { ...rest, [item.id]: next };
    });
  };

  const save = async () => {
    const changes = items.filter((item) => drafts[item.id]);
    if (!changes.length) return;
    setSaving(true);
    setNotice(null);
    try {
      const payload = changes.map((item) => ({ id: item.id, ...drafts[item.id], category: slug(drafts[item.id].category) }));
      const result = (await call("PATCH", { items: payload })) as { updated: number; failed: number };
      const saved = new Map(payload.map((entry) => [entry.id, entry]));
      setItems((current) =>
        current.map((item) => {
          const entry = saved.get(item.id);
          return entry ? { ...item, title: entry.title, description: entry.description, category: entry.category, path: entry.category, order: entry.order === "" ? null : entry.order, visible: entry.visible } : item;
        }),
      );
      setDrafts({});
      setNotice(
        result.failed
          ? { kind: "error", text: `Saved ${result.updated}, but ${result.failed} could not be saved. Reload and try those again.` }
          : { kind: "ok", text: `Saved ${result.updated} change${result.updated === 1 ? "" : "s"}. The public gallery updates within about 5 minutes.` },
      );
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Could not save." });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: ManagedItem) => {
    if (!window.confirm(`Delete "${item.title}" from Cloudinary? This cannot be undone.`)) return;
    setNotice(null);
    try {
      await call("DELETE", { id: item.id });
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setDrafts((current) => {
        const rest = { ...current };
        delete rest[item.id];
        return rest;
      });
      setNotice({ kind: "ok", text: `Deleted "${item.title}".` });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Could not delete." });
    }
  };

  const upload = async (files: File[]) => {
    if (!files.length) return;
    setNotice(null);
    const category = slug(uploadCategory);
    let uploaded: UploadedAsset[] = [];
    let failure = "";
    try {
      uploaded = await uploadFiles(files, "art", (file) => ({ title: readableName(file.name), category, visible: true }), setUploadStatus);
    } catch (error) {
      uploaded = (error as UploadError).uploaded ?? [];
      failure = error instanceof Error ? error.message : "Upload failed.";
    }
    // Cloudinary's search index can lag a few seconds, so show uploads from the upload response itself.
    if (uploaded.length) setItems((current) => [...uploaded.map((asset) => fromUpload(asset, category)), ...current]);
    if (failure) setNotice({ kind: "error", text: uploaded.length ? `${failure} (${uploaded.length} uploaded before that.)` : failure });
    else setNotice({ kind: "ok", text: `Uploaded ${uploaded.length} file${uploaded.length === 1 ? "" : "s"}. Add a title and description below, then save.` });
  };

  return (
    <section className="art-mgr" aria-label="Art gallery images">
      <header className="art-mgr-head">
        <div>
          <h2>Art gallery</h2>
          <p className="github-muted">
            Images uploaded here are stored on Cloudinary and appear in the public gallery. Older works that still
            come from your Google Drive sheet are managed there, not here.
          </p>
        </div>
        <div className="art-mgr-head-actions">
          <button type="button" className="github-button" onClick={() => void load()} disabled={loading || saving || dirty}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} aria-hidden="true" /> Refresh
          </button>
          <button type="button" className="github-btn-primary" onClick={() => void save()} disabled={!dirty || saving}>
            {saving ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Save size={14} aria-hidden="true" />}
            {saving ? "Saving…" : dirty ? `Save ${dirtyIds.length} change${dirtyIds.length === 1 ? "" : "s"}` : "Saved"}
          </button>
        </div>
      </header>

      {notice && (
        <div className={`art-mgr-notice art-mgr-notice-${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
          {notice.kind === "error" && <TriangleAlert size={14} aria-hidden="true" />}
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message">
            Dismiss
          </button>
        </div>
      )}

      {loadError ? (
        <div className="art-mgr-notice art-mgr-notice-error" role="alert">
          <TriangleAlert size={14} aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      ) : (
        <>
          <div
            className={`art-mgr-drop ${dragging ? "art-mgr-drop-active" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void upload(Array.from(event.dataTransfer.files));
            }}
          >
            <label className="art-mgr-category">
              <span>Category for new uploads</span>
              <input
                className="studio-input"
                list="art-mgr-categories"
                value={uploadCategory}
                onChange={(event) => setUploadCategory(event.target.value)}
                placeholder="general"
              />
              <datalist id="art-mgr-categories">
                {categories.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </label>
            <button
              type="button"
              className="github-button art-mgr-choose"
              onClick={() => fileInput.current?.click()}
              disabled={uploadStatus !== null}
            >
              {uploadStatus ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <ImageUp size={15} aria-hidden="true" />}
              {uploadStatus
                ? `Uploading ${uploadStatus.name}${uploadStatus.total > 1 ? ` (${uploadStatus.index}/${uploadStatus.total})` : ""} · ${uploadStatus.percent}%`
                : "Choose files or drop them here"}
            </button>
            <span className="github-muted art-mgr-hint">PNG, JPG, WebP, GIF or PDF · up to 10 MB each</span>
            <input
              ref={fileInput}
              type="file"
              accept={ART_ACCEPT}
              multiple
              hidden
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = "";
                void upload(files);
              }}
            />
          </div>

          {loading ? (
            <p className="github-muted art-mgr-empty">
              <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Loading gallery…
            </p>
          ) : items.length === 0 ? (
            <p className="github-muted art-mgr-empty">No Cloudinary images yet. Upload your first one above.</p>
          ) : (
            <ul className="art-mgr-grid">
              {items.map((item) => {
                const fields = drafts[item.id] ?? fieldsOf(item);
                return (
                  <li key={item.id} className={`art-mgr-card ${drafts[item.id] ? "art-mgr-card-dirty" : ""} ${fields.visible ? "" : "art-mgr-card-hidden"}`}>
                    <a className="art-mgr-thumb" href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.title} in a new tab`}>
                      <Thumb item={item} />
                      {item.kind !== "image" && <span className="art-mgr-kind">{item.kind}</span>}
                      {!fields.visible && <span className="art-mgr-kind art-mgr-kind-hidden">hidden</span>}
                    </a>
                    <label className="art-mgr-field">
                      <span>Title</span>
                      <input className="studio-input" value={fields.title} onChange={(event) => edit(item, { title: event.target.value })} />
                    </label>
                    <label className="art-mgr-field">
                      <span>Description</span>
                      <textarea className="studio-input studio-area" rows={2} value={fields.description} onChange={(event) => edit(item, { description: event.target.value })} />
                    </label>
                    <div className="art-mgr-pair">
                      <label className="art-mgr-field">
                        <span>Category</span>
                        <input className="studio-input" list="art-mgr-categories" value={fields.category} onChange={(event) => edit(item, { category: event.target.value })} />
                      </label>
                      <label className="art-mgr-field">
                        <span>Order</span>
                        <input
                          className="studio-input"
                          type="number"
                          min={0}
                          inputMode="numeric"
                          placeholder="auto"
                          value={fields.order}
                          onChange={(event) => edit(item, { order: event.target.value === "" ? "" : Math.max(0, Math.trunc(Number(event.target.value))) })}
                        />
                      </label>
                    </div>
                    <div className="art-mgr-actions">
                      <button
                        type="button"
                        className="github-button"
                        onClick={() => edit(item, { visible: !fields.visible })}
                        aria-pressed={fields.visible}
                        title={fields.visible ? "Showing in the public gallery" : "Hidden from the public gallery"}
                      >
                        {fields.visible ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                        {fields.visible ? "Visible" : "Hidden"}
                      </button>
                      <button type="button" className="github-btn-danger-outline" onClick={() => void remove(item)} aria-label={`Delete ${item.title}`}>
                        <Trash2 size={14} aria-hidden="true" /> Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      <p className="github-muted art-mgr-foot">
        Lower order numbers come first; blank means after the numbered works, newest first. Hidden items stay on Cloudinary but are not shown publicly.
      </p>
    </section>
  );
}
