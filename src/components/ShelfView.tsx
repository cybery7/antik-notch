import { useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  FolderOpen,
  GripVertical,
  Package,
  Presentation,
  Trash2,
  Upload,
} from "lucide-react";
import type { ShelfFileInfo } from "../types";
import { formatBytes } from "../lib/uzbek";
import { isTauri } from "../lib/tauri";

interface ShelfViewProps {
  files: ShelfFileInfo[];
  isDragging: boolean;
  onOpenFile: (path: string) => void;
  onRevealFile: (path: string) => void;
  onCopyFile: (path: string) => Promise<boolean>;
  onStartDragOut: (path: string) => void;
  onPickNativeFiles: () => void;
  onRemoveFile: (path: string) => void;
  onClearAll: () => void;
  onAddBrowserFiles: (fileList: FileList) => void;
}

/** Rich Desktop-style fallback icon by file extension (used when OS icon isn't available, e.g. Web preview) */
function FallbackFileBadge({ file }: { file: ShelfFileInfo }) {
  if (file.isDir) {
    return (
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-400/20 border border-amber-300/30 text-amber-300 shrink-0">
        <Folder className="h-5 w-5 fill-amber-400/35" />
      </div>
    );
  }

  const ext = file.extension.toLowerCase();

  if (ext === "pdf") {
    return (
      <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-rose-500/22 border border-rose-400/35 text-rose-200 shrink-0">
        <FileText className="h-3.5 w-3.5 text-rose-300" />
        <span className="text-[7px] font-black tracking-wider leading-none mt-0.5">PDF</span>
      </div>
    );
  }
  if (["doc", "docx", "rtf", "odt"].includes(ext)) {
    return (
      <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-blue-500/25 border border-blue-400/40 text-blue-200 shrink-0">
        <span className="text-[12px] font-black leading-none">W</span>
        <span className="text-[6.5px] font-bold uppercase opacity-75 leading-none mt-0.5">{ext}</span>
      </div>
    );
  }
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) {
    return (
      <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-emerald-500/22 border border-emerald-400/35 text-emerald-200 shrink-0">
        <FileSpreadsheet className="h-4 w-4 text-emerald-300" />
        <span className="text-[6.5px] font-bold uppercase opacity-80 leading-none mt-0.5">{ext}</span>
      </div>
    );
  }
  if (["ppt", "pptx", "odp"].includes(ext)) {
    return (
      <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-orange-500/22 border border-orange-400/35 text-orange-200 shrink-0">
        <Presentation className="h-4 w-4 text-orange-300" />
        <span className="text-[6.5px] font-bold uppercase opacity-80 leading-none mt-0.5">{ext}</span>
      </div>
    );
  }
  if (["zip", "rar", "7z", "tar", "gz", "bz2", "xz"].includes(ext)) {
    return (
      <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-yellow-500/20 border border-yellow-400/35 text-yellow-200 shrink-0">
        <FileArchive className="h-4 w-4 text-yellow-300" />
        <span className="text-[6.5px] font-bold uppercase opacity-80 leading-none mt-0.5">{ext}</span>
      </div>
    );
  }
  if (["mp4", "mkv", "mov", "avi", "webm", "wmv", "flv"].includes(ext)) {
    return (
      <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-violet-500/22 border border-violet-400/35 text-violet-200 shrink-0">
        <FileVideo className="h-4 w-4 text-violet-300" />
        <span className="text-[6.5px] font-bold uppercase opacity-80 leading-none mt-0.5">{ext}</span>
      </div>
    );
  }
  if (["mp3", "wav", "flac", "ogg", "m4a", "aac"].includes(ext)) {
    return (
      <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-pink-500/22 border border-pink-400/35 text-pink-200 shrink-0">
        <FileAudio className="h-4 w-4 text-pink-300" />
        <span className="text-[6.5px] font-bold uppercase opacity-80 leading-none mt-0.5">{ext}</span>
      </div>
    );
  }
  if (["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "ico"].includes(ext)) {
    return (
      <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-sky-500/22 border border-sky-400/35 text-sky-200 shrink-0">
        <FileImage className="h-4 w-4 text-sky-300" />
        <span className="text-[6.5px] font-bold uppercase opacity-80 leading-none mt-0.5">{ext}</span>
      </div>
    );
  }
  if (["exe", "msi", "lnk", "appimage", "deb", "rpm", "apk", "dmg"].includes(ext)) {
    return (
      <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-indigo-500/25 border border-indigo-400/40 text-indigo-200 shrink-0">
        <Package className="h-4 w-4 text-indigo-300" />
        <span className="text-[6.5px] font-bold uppercase opacity-80 leading-none mt-0.5">
          {ext.slice(0, 4)}
        </span>
      </div>
    );
  }
  if (
    ["js", "ts", "tsx", "jsx", "py", "rs", "go", "java", "c", "cpp", "cs", "html", "css", "json", "yml", "yaml", "sh", "sql"].includes(
      ext
    )
  ) {
    return (
      <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-cyan-500/20 border border-cyan-400/35 text-cyan-200 shrink-0">
        <FileCode2 className="h-4 w-4 text-cyan-300" />
        <span className="text-[6.5px] font-bold uppercase opacity-85 leading-none mt-0.5">
          {ext.slice(0, 4)}
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-white/10 border border-white/15 text-white/75 shrink-0">
      <FileText className="h-4 w-4 text-white/75" />
      {ext && (
        <span className="text-[6.5px] font-bold uppercase opacity-75 leading-none mt-0.5">
          {ext.slice(0, 4)}
        </span>
      )}
    </div>
  );
}

export function ShelfView({
  files,
  isDragging,
  onOpenFile,
  onRevealFile,
  onCopyFile,
  onStartDragOut,
  onPickNativeFiles,
  onRemoveFile,
  onClearAll,
  onAddBrowserFiles,
}: ShelfViewProps) {
  const inTauri = isTauri();
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [draggingOutPath, setDraggingOutPath] = useState<string | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number; path: string } | null>(null);

  const handleCopy = async (path: string) => {
    const ok = await onCopyFile(path);
    if (ok) {
      setCopiedPath(path);
      window.setTimeout(() => {
        setCopiedPath((prev) => (prev === path ? null : prev));
      }, 1800);
    }
  };

  // Trigger real OS Drag-Out when user drags a file card more than 5px!
  const handleCardMouseDown = (e: React.MouseEvent, path: string) => {
    if (!inTauri || e.button !== 0) return;
    // Don't start drag when clicking action buttons
    if ((e.target as HTMLElement).closest("button")) return;
    dragOriginRef.current = { x: e.clientX, y: e.clientY, path };
  };

  const handleCardMouseMove = (e: React.MouseEvent) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 5) {
      const targetPath = origin.path;
      dragOriginRef.current = null;
      setDraggingOutPath(targetPath);
      onStartDragOut(targetPath);
      window.setTimeout(() => setDraggingOutPath(null), 900);
    }
  };

  const handleCardMouseUp = () => {
    dragOriginRef.current = null;
  };

  return (
    <div
      className="px-3.5 py-2 h-[150px]"
      onMouseMove={handleCardMouseMove}
      onMouseUp={handleCardMouseUp}
    >
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!inTauri && e.dataTransfer.files?.length) {
            onAddBrowserFiles(e.dataTransfer.files);
          }
        }}
        className={`flex h-full flex-col justify-between rounded-2xl border px-3.5 py-2.5 transition-all ${
          isDragging
            ? "border-cyan-400/70 bg-cyan-500/15"
            : "border-white/[0.08] bg-[#0b0e16]"
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-white/85">
            <span>Fayl javoni</span>
            <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-white/60">
              {files.length}
            </span>
            {copiedPath ? (
              <span className="rounded-md bg-emerald-500/20 border border-emerald-400/35 px-1.5 py-0.5 text-[9.5px] font-medium text-emerald-200">
                Nusxalandi — Ctrl+V bosing!
              </span>
            ) : files.length > 0 ? (
              <span className="text-[9.5px] font-normal text-cyan-200/60">
                Sudrab tashlang yoki Olish bosing
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {inTauri ? (
              <button
                type="button"
                onClick={onPickNativeFiles}
                className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/85 hover:bg-white/20 cursor-pointer"
              >
                <Upload className="h-3 w-3" />
                Qo‘shish
              </button>
            ) : (
              <label className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/85 hover:bg-white/20 cursor-pointer">
                <Upload className="h-3 w-3" />
                Qo‘shish
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => e.target.files && onAddBrowserFiles(e.target.files)}
                />
              </label>
            )}
            {files.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="text-[10px] text-rose-300/80 hover:text-rose-200 cursor-pointer"
              >
                Tozalash
              </button>
            )}
          </div>
        </div>

        {files.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.02] text-center">
            <Upload className="h-4 w-4 text-cyan-300/60 mb-1" />
            <div className="text-[11px] text-white/70">
              Fayllarni orolcha ustiga tortib tashlang (Drag & Drop)
            </div>
            <div className="text-[9.5px] text-white/40">
              Saqlangan faylni sichqoncha bilan sudrab chiqaring yoki Ctrl+V bilan oling
            </div>
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto thin-scroll py-1">
            {files.map((file) => {
              const isCopied = copiedPath === file.path;
              const isDraggingOut = draggingOutPath === file.path;
              return (
                <div
                  key={file.path}
                  onMouseDown={(e) => handleCardMouseDown(e, file.path)}
                  onDoubleClick={() => onOpenFile(file.path)}
                  title="Boshqa ilovaga sudrab olib chiqing (Drag-Out) yoki ikki marta bosing"
                  className={`group relative flex w-[154px] shrink-0 flex-col justify-between rounded-xl border p-2 transition select-none cursor-grab active:cursor-grabbing ${
                    isDraggingOut
                      ? "bg-cyan-500/20 border-cyan-400/50 scale-95"
                      : "bg-white/[0.05] border-white/[0.09] hover:bg-white/[0.09]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    {/* 1. Real Image Preview, 2. Real Desktop OS Shell Icon, 3. Colored Type Badge */}
                    {file.thumbnail ? (
                      <img
                        src={file.thumbnail}
                        alt={file.name}
                        draggable={false}
                        className="h-9 w-9 rounded-lg object-cover ring-1 ring-white/20 shrink-0"
                      />
                    ) : file.icon ? (
                      <div className="flex h-9 w-9 items-center justify-center shrink-0">
                        <img
                          src={file.icon}
                          alt={file.name}
                          draggable={false}
                          className="h-8 w-8 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                        />
                      </div>
                    ) : (
                      <FallbackFileBadge file={file} />
                    )}

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(file.path)}
                        title="Nusxalash (Ctrl+V)"
                        className={`rounded p-1 transition cursor-pointer ${
                          isCopied
                            ? "bg-emerald-500/25 text-emerald-300"
                            : "hover:bg-cyan-500/25 text-cyan-200"
                        }`}
                      >
                        {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFile(file.path)}
                        title="Ochish"
                        className="rounded p-1 hover:bg-white/15 text-white/75 cursor-pointer"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRevealFile(file.path)}
                        title="Papkada ko‘rsatish"
                        className="rounded p-1 hover:bg-white/15 text-white/75 cursor-pointer"
                      >
                        <FolderOpen className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFile(file.path)}
                        title="Olib tashlash"
                        className="rounded p-1 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-1">
                    <div className="flex items-center gap-1">
                      <GripVertical className="h-3 w-3 text-white/30 shrink-0" />
                      <div className="truncate text-[11px] font-medium text-white" title={file.name}>
                        {file.name}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[9.5px] text-white/45 pl-4">
                      <span className="truncate">
                        {file.isDir
                          ? "Papka"
                          : file.extension
                            ? `${file.extension.toUpperCase()} · ${formatBytes(file.sizeBytes)}`
                            : formatBytes(file.sizeBytes)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(file.path)}
                        className="text-cyan-300/85 hover:text-cyan-200 font-medium cursor-pointer shrink-0 ml-1"
                      >
                        {isCopied ? "Ctrl+V!" : "Olish"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
