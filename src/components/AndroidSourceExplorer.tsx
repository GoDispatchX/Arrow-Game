import React, { useState } from 'react';
import JSZip from 'jszip';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { ANDROID_PROJECT_FILES } from '../data/androidProjectFiles';

export const AndroidSourceExplorer: React.FC = () => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const activeFile = ANDROID_PROJECT_FILES[selectedIndex];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      for (const file of ANDROID_PROJECT_FILES) {
        zip.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'VeloDrift-Android-Kotlin-Compose.zip';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl overflow-hidden">
      <div className="p-6 border-b border-[#E5E7EB] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#1E2438]">
            VeloDrift Native Android (Kotlin + Jetpack Compose)
          </h2>
          <p className="text-sm text-[#565D72] mt-1">
            Full Android Studio project with pure #FFFFFF canvas, Jetpack DataStore local storage, Firebase Auth (Google &amp; Email/Password), and Google AdMob Banner, Interstitial &amp; Rewarded test IDs.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={downloading}
          className="px-4 py-2.5 rounded-xl bg-[#1E2438] hover:opacity-90 text-[#FFFFFF] text-sm font-semibold transition-opacity cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          {downloading ? 'Packaging ZIP...' : 'Download Android Project (.zip)'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E5E7EB] bg-[#F8FAFC] p-3 space-y-1">
          {ANDROID_PROJECT_FILES.map((file, idx) => {
            const active = idx === selectedIndex;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-colors cursor-pointer flex items-start gap-2.5 ${
                  active
                    ? 'bg-[#FFFFFF] text-[#1E2438] shadow-xs border border-[#E5E7EB] font-semibold'
                    : 'text-[#565D72] hover:bg-[#FFFFFF]'
                }`}
              >
                <FileCode2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    active ? 'text-[#1E2438]' : 'text-[#9CA3AF]'
                  }`}
                />
                <div className="min-w-0">
                  <div className="truncate font-mono">{file.title}</div>
                  <div className="text-[11px] text-[#565D72] font-sans font-normal line-clamp-1 mt-0.5">
                    {file.path}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-8 flex flex-col min-w-0 bg-[#FFFFFF]">
          <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-4 bg-[#FFFFFF]">
            <div className="min-w-0">
              <div className="font-mono text-xs font-semibold text-[#1E2438] truncate">
                {activeFile.path}
              </div>
              <p className="text-xs text-[#565D72] mt-0.5 truncate">
                {activeFile.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-semibold text-[#1E2438] hover:bg-[#F8FAFC] cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <pre className="p-5 text-xs font-mono leading-relaxed text-[#1E2438] bg-[#F8FAFC] overflow-auto max-h-[560px] flex-1">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
