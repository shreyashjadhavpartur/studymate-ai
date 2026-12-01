import { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import Spinner from './Spinner';

const ACCEPT = '.pdf,.txt,.md';
const MAX_SIZE = 10 * 1024 * 1024;

export default function UploadDropzone({ onUpload, uploading }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  const handleFile = (file) => {
    if (!file) return;
    setError('');
    if (!/\.(pdf|txt|md)$/i.test(file.name)) return setError('Choose a PDF, TXT or MD file.');
    if (file.size > MAX_SIZE) return setError('That file is larger than 10 MB.');
    onUpload(file);
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        disabled={uploading}
        className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
          dragging ? 'border-pen bg-pen/5' : 'border-line bg-white hover:border-pen/60'
        }`}
      >
        {uploading ? (
          <Spinner label="Uploading…" />
        ) : (
          <>
            <UploadCloud className="size-7 text-pen" aria-hidden />
            <span className="font-semibold">Drop a file here or click to upload</span>
            <span className="text-sm text-ink-soft">PDF, TXT or Markdown, up to 10 MB</span>
          </>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = ''; // allow choosing the same file again
        }}
      />
      {error && <p className="mt-2 text-sm text-margin">{error}</p>}
    </div>
  );
}
