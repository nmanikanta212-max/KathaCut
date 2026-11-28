import { useEffect, useState } from 'react';
import { Check, Copy, FileCode2, Terminal } from 'lucide-react';

interface KitFile {
  name: string;
  content: string;
}

export function LocalKitView() {
  const [files, setFiles] = useState<KitFile[]>([]);
  const [activeFile, setActiveFile] = useState<string>('README_LOCAL_SETUP.md');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/local-kit')
      .then((r) => r.json())
      .then((data) => {
        const list: KitFile[] = data.files || [];
        setFiles(list);
        if (list.length > 0 && !list.some((f) => f.name === activeFile)) {
          setActiveFile(list[0].name);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const current = files.find((f) => f.name === activeFile) || files[0];

  const handleCopy = async () => {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(current.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F3F6FB]">
          Zero-Cost Local Pipeline Kit
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-[#9AA6BA]">
          This web app already runs a live free backend with FFmpeg, Edge Neural TTS, and Noto Sans Telugu fonts. You also have the complete Python FastAPI + Ollama + edge-tts + faster-whisper local backend ready to inspect or run offline on Windows, macOS, or Linux.
        </p>
      </div>

      {/* Quick Run Summary */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#222B3B] bg-[#11161F] p-4">
          <div className="text-xs text-[#8E9BB0]">01. Fonts Bundled</div>
          <div className="mt-1 text-sm font-semibold text-[#F3F6FB]">
            Noto Sans Telugu + Indic Suite
          </div>
          <p className="mt-1 text-xs text-[#7D8A9F]">
            Pre-installed in <span className="font-mono text-[#C5D0E2]">/fonts/</span> with libass HarfBuzz shaping for zero broken glyphs.
          </p>
        </div>

        <div className="rounded-xl border border-[#222B3B] bg-[#11161F] p-4">
          <div className="text-xs text-[#8E9BB0]">02. Free Unlimited Engines</div>
          <div className="mt-1 text-sm font-semibold text-[#F3F6FB]">
            Ollama · Edge TTS · Pollinations
          </div>
          <p className="mt-1 text-xs text-[#7D8A9F]">
            Zero paid keys or credit systems. Optional Pexels, Pixabay, and ComfyUI GPU adapters included.
          </p>
        </div>

        <div className="rounded-xl border border-[#222B3B] bg-[#11161F] p-4">
          <div className="text-xs text-[#8E9BB0]">03. 3-Hour Chunked FFmpeg</div>
          <div className="mt-1 text-sm font-semibold text-[#F3F6FB]">
            SQLite Checkpoints + Stream Copy
          </div>
          <p className="mt-1 text-xs text-[#7D8A9F]">
            Renders scene chunks independently on disk and joins them with <span className="font-mono text-[#C5D0E2]">-c copy</span> for low RAM.
          </p>
        </div>
      </div>

      {/* Interactive File Explorer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-3 rounded-xl border border-[#222B3B] bg-[#11161F] p-3">
          <div className="px-2 pb-2 text-xs font-medium text-[#8E9BB0] flex items-center gap-1.5">
            <Terminal className="h-3.5 w-3.5 text-[#E5A93C]" />
            <span>backend_python/</span>
          </div>
          <div className="space-y-1">
            {loading ? (
              <div className="h-32 animate-pulse rounded-lg bg-[#161C27]" />
            ) : (
              files.map((f) => {
                const active = current?.name === f.name;
                return (
                  <button
                    key={f.name}
                    type="button"
                    onClick={() => setActiveFile(f.name)}
                    className={`flex min-h-[38px] w-full items-center gap-2 rounded-lg px-2.5 text-left font-mono text-xs transition-colors ${
                      active
                        ? 'bg-[#1D2535] text-[#F3F6FB] font-medium'
                        : 'text-[#8E9BB0] hover:bg-[#151B26] hover:text-[#DCE3F0]'
                    }`}
                  >
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#E5A93C]" />
                    <span className="truncate">{f.name}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-9 rounded-xl border border-[#222B3B] bg-[#0D1119] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#1E2635] bg-[#11161F] px-4 py-2.5">
            <span className="font-mono text-xs text-[#DCE3F0]">
              backend_python/{current?.name || ''}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#2B364B] bg-[#161C27] px-3 py-1 text-xs font-medium text-[#DCE3F0] hover:border-[#465775]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy File
                </>
              )}
            </button>
          </div>
          <pre className="max-h-[560px] overflow-auto p-4 font-mono text-xs leading-relaxed text-[#CBD5E1]">
            <code>{current?.content || 'Loading pipeline files...'}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
