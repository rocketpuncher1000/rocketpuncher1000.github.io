import {
  useState,
  useRef,
  useCallback,
  type KeyboardEvent,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
} from "react";
import {
  Bold,
  Italic,
  Strikethrough,
  List,
  ListOrdered,
  CheckSquare,
  Code,
  SquareCode,
  Quote,
  Link as LinkIcon,
  Image as ImageIcon,
  Table,
  Minus,
  Eye,
  Edit3,
  Columns2,
  Workflow,
  ImageUp,
  Loader2,
  TriangleAlert,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { MarkdownPre } from "./MermaidDiagram";
import {
  IMAGE_ACCEPT,
  UploadError,
  articleImageUrl,
  isAllowedFile,
  readableName,
  uploadFiles,
  type UploadStatus,
} from "../lib/mediaUpload";

const editorMarkdownComponents = {
  pre: MarkdownPre,
};

export type RichMarkdownEditorProps = {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  minRows?: number;
  className?: string;
  id?: string;
};

type ViewMode = "write" | "split" | "preview";

export default function RichMarkdownEditor({
  value,
  onChange,
  label = "Markdown Content",
  placeholder = "Write your Markdown content here…",
  minRows = 16,
  className = "",
  id,
}: RichMarkdownEditorProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("write");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const [uploadStatus, setUploadStatus] = useState<UploadStatus | null>(null);
  const [uploadError, setUploadError] = useState("");

  // Compute live statistics
  const charCount = value.length;
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;
  const readTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));

  // Helper to wrap or insert text at current selection / cursor
  const applyFormat = useCallback(
    (prefix: string, suffix: string = "", placeholderText: string = "") => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selected = value.slice(start, end);

      let replacement = "";
      let newCursorPos = 0;

      if (selected.length > 0) {
        replacement = prefix + selected + suffix;
        newCursorPos = start + prefix.length + selected.length + suffix.length;
      } else {
        const textToInsert = placeholderText || "";
        replacement = prefix + textToInsert + suffix;
        newCursorPos = start + prefix.length + (placeholderText ? textToInsert.length : 0);
      }

      const nextValue = value.slice(0, start) + replacement + value.slice(end);
      onChange(nextValue);

      // Re-focus and set cursor position accurately on next frame
      requestAnimationFrame(() => {
        textarea.focus();
        if (selected.length > 0) {
          textarea.setSelectionRange(start + prefix.length, end + prefix.length);
        } else if (placeholderText) {
          textarea.setSelectionRange(start + prefix.length, start + prefix.length + placeholderText.length);
        } else {
          textarea.setSelectionRange(newCursorPos, newCursorPos);
        }
      });
    },
    [value, onChange]
  );

  // Helper to format whole lines (e.g., headings, lists, quotes)
  const applyLinePrefix = useCallback(
    (prefix: string) => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      // Find beginning of current line and end of current line
      const lineStart = value.lastIndexOf("\n", start - 1) + 1;
      const lineEnd = value.indexOf("\n", end);
      const effectiveEnd = lineEnd === -1 ? value.length : lineEnd;

      const selectedBlock = value.slice(lineStart, effectiveEnd);
      const lines = selectedBlock.split("\n");

      // Toggle prefix or add prefix
      const allHavePrefix = lines.every((line) => line.startsWith(prefix));
      const newLines = allHavePrefix
        ? lines.map((line) => line.slice(prefix.length))
        : lines.map((line) => `${prefix}${line}`);

      const replacement = newLines.join("\n");
      const nextValue = value.slice(0, lineStart) + replacement + value.slice(effectiveEnd);
      onChange(nextValue);

      requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(lineStart, lineStart + replacement.length);
      });
    },
    [value, onChange]
  );

  // Insert template block (tables, mermaid, code blocks, dividers)
  const insertBlock = useCallback(
    (template: string) => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      // Ensure padding newlines around the block
      const needsLeadingNewline = start > 0 && value[start - 1] !== "\n";
      const needsTrailingNewline = end < value.length && value[end] !== "\n";

      const insertText =
        (needsLeadingNewline ? "\n\n" : "") +
        template +
        (needsTrailingNewline ? "\n\n" : "\n");

      const nextValue = value.slice(0, start) + insertText + value.slice(end);
      onChange(nextValue);

      requestAnimationFrame(() => {
        textarea.focus();
        const cursor = start + insertText.length;
        textarea.setSelectionRange(cursor, cursor);
      });
    },
    [value, onChange]
  );

  // Upload images to Cloudinary and insert them as Markdown at the caret. Several files, pasted
  // screenshots and dropped files all come through here; typing while an upload runs is safe because
  // the latest text is read from a ref at the moment each image lands.
  const insertImages = useCallback(
    async (incoming: File[]) => {
      const files = incoming.filter((file) => isAllowedFile(file, "article"));
      if (!files.length) {
        setUploadError("Only PNG, JPG, WebP or GIF images can be added to an article.");
        return;
      }
      setUploadError("");
      let position = textareaRef.current?.selectionStart ?? valueRef.current.length;
      let altRange: [number, number] | null = null;

      const place = (url: string, alt: string) => {
        const text = valueRef.current;
        const at = Math.min(position, text.length);
        const before = text.slice(0, at);
        const after = text.slice(at);
        const lead = !before ? "" : before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
        const trail = !after ? "\n" : after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
        const markdown = `![${alt}](${articleImageUrl(url)})`;
        const next = before + lead + markdown + trail + after;
        valueRef.current = next;
        onChange(next);
        altRange = [before.length + lead.length + 2, before.length + lead.length + 2 + alt.length];
        position = before.length + lead.length + markdown.length + trail.length;
      };

      try {
        const uploaded = await uploadFiles(files, "article", {}, setUploadStatus);
        uploaded.forEach((asset) => place(asset.url, readableName(asset.fileName) || "Image description"));
      } catch (error) {
        const failure = error as UploadError;
        failure.uploaded?.forEach((asset) => place(asset.url, readableName(asset.fileName) || "Image description"));
        setUploadError(failure.message);
      }
      // Select the last alt text so it can be replaced right away.
      requestAnimationFrame(() => {
        const range = altRange as [number, number] | null;
        if (!range) return;
        textareaRef.current?.focus();
        textareaRef.current?.setSelectionRange(range[0], range[1]);
      });
    },
    [onChange],
  );

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const images = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"));
    if (!images.length) return;
    event.preventDefault();
    void insertImages(images);
  };

  const handleDrop = (event: DragEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.dataTransfer.files);
    if (!files.length) return;
    event.preventDefault();
    void insertImages(files);
  };

  // Keyboard shortcut handler
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const isMac = navigator.platform.toUpperCase().includes("MAC");
    const modKey = isMac ? e.metaKey : e.ctrlKey;

    if (modKey && e.key.toLowerCase() === "b") {
      e.preventDefault();
      applyFormat("**", "**", "bold text");
    } else if (modKey && e.key.toLowerCase() === "i") {
      e.preventDefault();
      applyFormat("*", "*", "italic text");
    } else if (modKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      applyFormat("[", "](url)", "link text");
    } else if (e.key === "Tab") {
      e.preventDefault();
      // Indent or unindent 2 spaces
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      if (e.shiftKey) {
        // Unindent
        if (start === end) {
          const lineStart = value.lastIndexOf("\n", start - 1) + 1;
          if (value.slice(lineStart, lineStart + 2) === "  ") {
            const nextVal = value.slice(0, lineStart) + value.slice(lineStart + 2);
            onChange(nextVal);
            requestAnimationFrame(() => {
              textarea.setSelectionRange(Math.max(lineStart, start - 2), Math.max(lineStart, end - 2));
            });
          }
        }
      } else {
        // Indent 2 spaces
        const nextVal = value.slice(0, start) + "  " + value.slice(end);
        onChange(nextVal);
        requestAnimationFrame(() => {
          textarea.setSelectionRange(start + 2, start + 2);
        });
      }
    }
  };

  return (
    <div className={`rich-md-editor ${className}`}>
      {/* Editor Header */}
      <div className="rich-md-header flex flex-wrap items-center justify-between gap-2.5 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <Edit3 size={15} className="text-[color:var(--orb-ice)]" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[color:var(--orb-text)]">
            {label}
          </span>
          <span className="rich-md-stats text-[11px] font-mono text-[color:var(--orb-secondary)]">
            {charCount.toLocaleString()} chars · {wordCount.toLocaleString()} words · ~{readTimeMinutes} min read
          </span>
        </div>

        {/* View Mode Switcher */}
        <div className="rich-md-mode-switch flex items-center rounded-lg p-0.5 bg-[color:var(--orb-recessed)] border border-[color:var(--orb-border)]">
          <button
            type="button"
            onClick={() => setViewMode("write")}
            className={`rich-md-mode-btn ${viewMode === "write" ? "rich-md-mode-active" : ""}`}
            title="Write Markdown mode"
            aria-label="Write Markdown mode"
          >
            <Edit3 size={13} />
            <span>Write</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("split")}
            className={`rich-md-mode-btn hidden sm:inline-flex ${viewMode === "split" ? "rich-md-mode-active" : ""}`}
            title="Split side-by-side view"
            aria-label="Split side-by-side view"
          >
            <Columns2 size={13} />
            <span>Split</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("preview")}
            className={`rich-md-mode-btn ${viewMode === "preview" ? "rich-md-mode-active" : ""}`}
            title="Rendered preview mode"
            aria-label="Rendered preview mode"
          >
            <Eye size={13} />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {/* Formatting Toolbar (Active in Write & Split modes) */}
      {viewMode !== "preview" && (
        <div className="rich-md-toolbar flex flex-wrap items-center gap-1 border-y border-[color:var(--orb-border)] px-2.5 py-1.5 bg-[color:var(--orb-recessed)]">
          {/* Text Styling */}
          <button
            type="button"
            onClick={() => applyFormat("**", "**", "bold text")}
            title="Bold (Ctrl+B)"
            className="rich-md-tool-btn"
            aria-label="Bold text"
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat("*", "*", "italic text")}
            title="Italic (Ctrl+I)"
            className="rich-md-tool-btn"
            aria-label="Italic text"
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat("~~", "~~", "strikethrough text")}
            title="Strikethrough"
            className="rich-md-tool-btn"
            aria-label="Strikethrough"
          >
            <Strikethrough size={14} />
          </button>

          <span className="rich-md-sep" aria-hidden="true" />

          {/* Headings */}
          <button
            type="button"
            onClick={() => applyLinePrefix("# ")}
            title="Heading 1"
            className="rich-md-tool-btn font-mono text-xs font-bold"
            aria-label="Heading 1"
          >
            H1
          </button>
          <button
            type="button"
            onClick={() => applyLinePrefix("## ")}
            title="Heading 2"
            className="rich-md-tool-btn font-mono text-xs font-bold"
            aria-label="Heading 2"
          >
            H2
          </button>
          <button
            type="button"
            onClick={() => applyLinePrefix("### ")}
            title="Heading 3"
            className="rich-md-tool-btn font-mono text-xs font-bold"
            aria-label="Heading 3"
          >
            H3
          </button>

          <span className="rich-md-sep" aria-hidden="true" />

          {/* Lists */}
          <button
            type="button"
            onClick={() => applyLinePrefix("- ")}
            title="Bullet list"
            className="rich-md-tool-btn"
            aria-label="Bullet list"
          >
            <List size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyLinePrefix("1. ")}
            title="Numbered list"
            className="rich-md-tool-btn"
            aria-label="Numbered list"
          >
            <ListOrdered size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyLinePrefix("- [ ] ")}
            title="Task checklist"
            className="rich-md-tool-btn"
            aria-label="Task checklist"
          >
            <CheckSquare size={14} />
          </button>

          <span className="rich-md-sep" aria-hidden="true" />

          {/* Quotes and Code */}
          <button
            type="button"
            onClick={() => applyLinePrefix("> ")}
            title="Blockquote"
            className="rich-md-tool-btn"
            aria-label="Blockquote"
          >
            <Quote size={14} />
          </button>
          <button
            type="button"
            onClick={() => applyFormat("`", "`", "inline code")}
            title="Inline code"
            className="rich-md-tool-btn"
            aria-label="Inline code"
          >
            <Code size={14} />
          </button>
          <button
            type="button"
            onClick={() => insertBlock("```typescript\n// Write code here\n```")}
            title="Code block"
            className="rich-md-tool-btn"
            aria-label="Code block"
          >
            <SquareCode size={14} />
          </button>

          <span className="rich-md-sep" aria-hidden="true" />

          {/* Inserts: Link, Image, Table, Mermaid, Divider */}
          <button
            type="button"
            onClick={() => applyFormat("[", "](https://example.com)", "link title")}
            title="Link (Ctrl+K)"
            className="rich-md-tool-btn"
            aria-label="Insert link"
          >
            <LinkIcon size={14} />
          </button>
          <button
            type="button"
            onClick={() => insertBlock("![Image description](/assets/example.png)")}
            title="Image"
            className="rich-md-tool-btn"
            aria-label="Insert image"
          >
            <ImageIcon size={14} />
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadStatus !== null}
            title="Upload image (or paste / drop one into the text)"
            className="rich-md-tool-btn"
            aria-label="Upload image"
          >
            {uploadStatus ? <Loader2 size={14} className="animate-spin" /> : <ImageUp size={14} />}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            hidden
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (files.length) void insertImages(files);
            }}
          />
          <button
            type="button"
            onClick={() =>
              insertBlock(
                "| Header 1 | Header 2 | Header 3 |\n| -------- | -------- | -------- |\n| Cell 1   | Cell 2   | Cell 3   |\n| Cell 4   | Cell 5   | Cell 6   |"
              )
            }
            title="Insert table"
            className="rich-md-tool-btn"
            aria-label="Insert table"
          >
            <Table size={14} />
          </button>
          <button
            type="button"
            onClick={() =>
              insertBlock(
                "```mermaid\nflowchart TD\n  A[Initiate] --> B[Validate Requirements]\n  B --> C[Deploy System]\n```"
              )
            }
            title="Insert Mermaid diagram"
            className="rich-md-tool-btn"
            aria-label="Insert Mermaid diagram"
          >
            <Workflow size={14} />
          </button>
          <button
            type="button"
            onClick={() => insertBlock("---")}
            title="Divider"
            className="rich-md-tool-btn"
            aria-label="Horizontal divider"
          >
            <Minus size={14} />
          </button>
        </div>
      )}

      {/* Editor Body Area */}
      <div className={`rich-md-workspace rich-md-${viewMode}`}>
        {/* Write Pane */}
        {viewMode !== "preview" && (
          <div className="rich-md-pane rich-md-write-pane">
            <textarea
              id={id}
              ref={textareaRef}
              rows={minRows}
              value={value}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              onDrop={handleDrop}
              placeholder={placeholder}
              className="rich-md-textarea studio-mono"
              aria-label={label}
              spellCheck="false"
            />
          </div>
        )}

        {/* Rendered Preview Pane */}
        {viewMode !== "write" && (
          <div className="rich-md-pane rich-md-preview-pane github-markdown github-file-content">
            {value.trim() ? (
              <div className="p-4 sm:p-6 overflow-y-auto max-h-[750px]">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={editorMarkdownComponents}
                >
                  {value}
                </ReactMarkdown>
              </div>
            ) : (
              <div className="p-8 text-center text-sm font-mono text-[color:var(--orb-muted)]">
                <em>Nothing to preview yet. Start typing or insert formatting above.</em>
              </div>
            )}
          </div>
        )}
      </div>

      {(uploadStatus || uploadError) && (
        <div
          className={`rich-md-upload ${uploadError && !uploadStatus ? "rich-md-upload-error" : ""}`}
          role={uploadError && !uploadStatus ? "alert" : "status"}
        >
          {uploadStatus ? (
            <>
              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              <span>
                Uploading {uploadStatus.name}
                {uploadStatus.total > 1 ? ` (${uploadStatus.index} of ${uploadStatus.total})` : ""} · {uploadStatus.percent}%
              </span>
            </>
          ) : (
            <>
              <TriangleAlert size={13} aria-hidden="true" />
              <span>{uploadError}</span>
              <button type="button" onClick={() => setUploadError("")} aria-label="Dismiss upload message">
                Dismiss
              </button>
            </>
          )}
        </div>
      )}

      {/* Footer Info */}
      <div className="rich-md-footer flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-[color:var(--orb-border)] bg-[color:var(--orb-panel)] text-[11px] font-mono text-[color:var(--orb-secondary)]">
        <span>Markdown supported · GFM tables, checklists, Mermaid diagrams · paste or drop images to upload</span>
        <span className="hidden sm:inline">Ctrl+B: Bold · Ctrl+I: Italic · Ctrl+K: Link · Tab: Indent</span>
      </div>
    </div>
  );
}
