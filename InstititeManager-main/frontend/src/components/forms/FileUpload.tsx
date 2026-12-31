import * as React from 'react';
import { UploadCloud, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface FileUploadProps {
  id?: string;
  accept?: string;
  maxSizeLabel?: string;
  disabled?: boolean;
  onFileSelect?: (file: File | null) => void;
  className?: string;
}

export function FileUpload({
  id,
  accept,
  maxSizeLabel = 'Max 5 MB',
  disabled = false,
  onFileSelect,
  className,
}: FileUploadProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    onFileSelect?.(file);
  };

  const handleClear = () => {
    setSelectedFile(null);
    if (inputRef.current) inputRef.current.value = '';
    onFileSelect?.(null);
  };

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-control border border-dashed border-border bg-surface-subtle/60 px-4 py-5 text-center transition-colors',
        !disabled && 'hover:border-primary/50 hover:bg-primary-soft/30',
        disabled && 'opacity-60',
        className,
      )}
    >
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={handleChange}
        className="sr-only"
      />
      {selectedFile ? (
        <div className="flex items-center gap-2 rounded-control border border-border bg-white px-3 py-1.5 text-sm text-text-primary">
          <span className="max-w-[220px] truncate">{selectedFile.name}</span>
          <button
            type="button"
            onClick={handleClear}
            aria-label="Remove selected file"
            className="rounded-full p-0.5 text-text-muted hover:bg-surface-subtle hover:text-text-primary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <>
          <UploadCloud className="h-5 w-5 text-text-muted" aria-hidden="true" />
          <div className="text-[13px] text-text-secondary">
            <label
              htmlFor={id}
              className={cn(
                'font-medium text-primary hover:underline',
                disabled ? 'cursor-not-allowed' : 'cursor-pointer',
              )}
            >
              Choose a file
            </label>{' '}
            <span>or drag and drop</span>
          </div>
          <p className="text-xs text-text-muted">
            {accept ? `${accept} · ` : ''}
            {maxSizeLabel}
          </p>
        </>
      )}
    </div>
  );
}
