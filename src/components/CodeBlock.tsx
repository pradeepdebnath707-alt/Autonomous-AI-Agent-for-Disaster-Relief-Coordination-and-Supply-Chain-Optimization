import { Check, Copy, Download } from 'lucide-react';
import { useState } from 'react';
import { downloadTextFile } from '../lib/blueprintExport';

interface CodeBlockProps {
  filename: string;
  languageLabel: string;
  code: string;
  maxHeightClass?: string;
}

export function CodeBlock({
  filename,
  languageLabel,
  code,
  maxHeightClass = 'max-h-[540px]',
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    const baseName = filename.split('/').pop() ?? 'snippet.txt';
    downloadTextFile(baseName, code, 'text/plain;charset=utf-8');
  };

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden bg-[#0F172A]">
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-[#162033] border-b border-slate-700/80">
        <div className="flex items-center gap-2 min-w-0 text-xs text-slate-300 font-mono">
          <span className="truncate">{filename}</span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="text-slate-400 whitespace-nowrap shrink-0">{languageLabel}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:text-white bg-slate-700/60 hover:bg-slate-600/80 rounded transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            aria-label={`Copy code from ${filename}`}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:text-white bg-slate-700/60 hover:bg-slate-600/80 rounded transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            aria-label={`Download ${filename}`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
        </div>
      </div>
      <pre
        className={`p-4 text-[11.5px] leading-relaxed text-slate-100 overflow-auto clean-scroll ${maxHeightClass}`}
      >
        <code className="font-mono whitespace-pre">{code}</code>
      </pre>
    </div>
  );
}
