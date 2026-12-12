import { useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Folder,
  FolderOpen,
  GripVertical,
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

  // Trigger real Windows OS Drag-Out when user drags a file card more than 5px!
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
                  className={`group relative flex w-[152px] shrink-0 flex-col justify-between rounded-xl border p-2 transition select-none cursor-grab active:cursor-grabbing ${
                    isDraggingOut
                      ? "bg-cyan-500/20 border-cyan-400/50 scale-95"
                      : "bg-white/[0.05] border-white/[0.09] hover:bg-white/[0.09]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    {/* Real Image Preview Thumbnail or File/Folder Icon */}
                    {file.thumbnail ? (
                      <img
                        src={file.thumbnail}
                        alt={file.name}
                        draggable={false}
                        className="h-8 w-8 rounded-lg object-cover ring-1 ring-white/20 shrink-0"
                      />
                    ) : (
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${
                          file.isDir
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-cyan-500/20 text-cyan-300"
                        }`}
                      >
                        {file.isDir ? (
                          <Folder className="h-4 w-4" />
                        ) : (
                          <FileText className="h-4 w-4" />
                        )}
                      </div>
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

                  <div className="mt-1.5">
                    <div className="flex items-center gap-1">
                      <GripVertical className="h-3 w-3 text-white/30 shrink-0" />
                      <div className="truncate text-[11px] font-medium text-white" title={file.name}>
                        {file.name}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[9.5px] text-white/45 pl-4">
                      <span>{file.isDir ? "Papka" : formatBytes(file.sizeBytes)}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(file.path)}
                        className="text-cyan-300/85 hover:text-cyan-200 font-medium cursor-pointer"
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
