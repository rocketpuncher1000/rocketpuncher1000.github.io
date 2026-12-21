import { useRef, useState } from "react";
import { ImageUp, Loader2, TriangleAlert } from "lucide-react";
import { IMAGE_ACCEPT, coverImageUrl, uploadFiles, type UploadStatus } from "../lib/mediaUpload";

type CoverImageInputProps = {
  value: string;
  onChange: (value: string) => void;
  /** Rewrites the uploaded address, for example to crop. Defaults to the article cover size. */
  transform?: (url: string) => string;
  placeholder?: string;
};

/** Cover image field: type or paste a path/URL, or upload straight to Cloudinary. */
export default function CoverImageInput({ value, onChange, transform = coverImageUrl, placeholder = "https://res.cloudinary.com/… or /uploads/cover.png" }: CoverImageInputProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<UploadStatus | null>(null);
  const [error, setError] = useState("");

  const upload = async (file: File) => {
    setError("");
    try {
      const [asset] = await uploadFiles([file], "article", {}, setStatus);
      onChange(transform(asset.url));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Upload failed.");
    }
  };

  const showPreview = /^(https:\/\/|\/)/.test(value);

  return (
    <div className="studio-cover">
      <div className="studio-cover-row">
        <input
          className="studio-input studio-mono-input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          spellCheck={false}
        />
        <button
          type="button"
          className="github-button studio-cover-upload"
          onClick={() => fileInput.current?.click()}
          disabled={status !== null}
        >
          {status ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <ImageUp size={14} aria-hidden="true" />}
          {status ? `${status.percent}%` : "Upload"}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept={IMAGE_ACCEPT}
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
      </div>
      {error && (
        <p className="studio-cover-error" role="alert">
          <TriangleAlert size={12} aria-hidden="true" /> {error}
        </p>
      )}
      {showPreview && <img className="studio-cover-preview" src={value} alt="" onError={(event) => (event.currentTarget.style.display = "none")} onLoad={(event) => (event.currentTarget.style.display = "")} />}
    </div>
  );
}
