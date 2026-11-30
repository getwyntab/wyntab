import { useRef, useState } from 'react'
import { Download, FileUp, Database, HardDrive, AlertTriangle, X } from 'lucide-react'

interface SettingsPageProps {
  customCount: number
  onExportBackup: () => void
  onImportBackup: (file: File) => void
}

export function SettingsPage({
  customCount,
  onExportBackup,
  onImportBackup,
}: SettingsPageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setPendingFile(file)
    e.target.value = ''
  }

  function handleConfirmRestore() {
    if (!pendingFile) return
    onImportBackup(pendingFile)
    setPendingFile(null)
  }

  return (
    <div className="flex-1 overflow-y-auto p-8 max-w-4xl mx-auto w-full space-y-8 select-none">
      <div>
        <h2 className="text-xl font-bold text-text-primary tracking-tight">Settings</h2>
        <p className="text-[13px] text-text-muted mt-1">
          Manage template backups, data portability, and local extension storage.
        </p>
      </div>

      {/* Section 1: Data Portability & Backup */}
      <section className="bg-bg-a2/40 border border-divider-dim rounded-md p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <Database size={16} className="text-accent-main" />
          <h3 className="text-[14px] font-semibold text-text-primary">Data Backup & Restore</h3>
        </div>
        <p className="text-[12px] text-text-muted leading-relaxed">
          Your custom templates and template widget data are stored locally in your browser. Export a portable JSON backup file to sync between devices or keep your templates safe.
        </p>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="h-8 px-3.5 rounded-md bg-bg-a2 hover:bg-bg-a4 border border-divider-dim hover:border-divider-bright text-text-primary text-[12px] font-medium flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Download size={14} className="text-accent-main" />
            <span>Download Backup (.json)</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json"
            className="hidden"
            data-testid="input-backup"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-8 px-3.5 rounded-md bg-bg-a2 hover:bg-bg-a4 border border-divider-dim hover:border-divider-bright text-text-primary text-[12px] font-medium flex items-center gap-2 transition-colors cursor-pointer"
          >
            <FileUp size={14} className="text-accent-main" />
            <span>Restore from .json</span>
          </button>
        </div>
      </section>

      {/* Section 2: Storage Diagnostics */}
      <section className="bg-bg-a2/40 border border-divider-dim rounded-md p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <HardDrive size={16} className="text-accent-main" />
          <h3 className="text-[14px] font-semibold text-text-primary">Storage Diagnostics</h3>
        </div>
        <div className="divide-y divide-divider-dim text-[12px]">
          <div className="py-2.5 flex items-center justify-between">
            <span className="text-text-muted">Custom Templates Installed</span>
            <span className="font-mono text-accent-bright/75">{customCount}</span>
          </div>
          <div className="py-2.5 flex items-center justify-between">
            <span className="text-text-muted">Storage Driver</span>
            <span className="font-mono text-accent-bright/75">browser.storage.local</span>
          </div>
          <div className="py-2.5 flex items-center justify-between">
            <span className="text-text-muted">Storage Capacity</span>
            <span className="font-mono text-accent-bright/75">Unlimited (unlimitedStorage permission)</span>
          </div>
        </div>
      </section>

      {/* Restore Confirmation Modal */}
      {pendingFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs select-none">
          <div className="w-full max-w-md bg-bg-a1 border border-divider-bright rounded-lg shadow-2xl overflow-hidden">
            <div className="h-12 px-4 border-b border-divider-dim flex items-center justify-between">
              <div className="flex items-center gap-2 text-accent-bright">
                <AlertTriangle size={16} />
                <h3 className="text-[13px] font-semibold text-text-primary">Restore Backup</h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingFile(null)}
                className="h-7 w-7 rounded flex items-center justify-center text-text-muted hover:text-text-primary hover:bg-bg-a4 transition-colors"
                title="Cancel"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-5">
              <p className="text-[13px] text-text-secondary leading-relaxed">
                Replace all current custom templates with <strong className="text-text-primary font-semibold">{pendingFile.name}</strong>? This cannot be undone.
              </p>
            </div>
            <div className="h-14 px-4 bg-bg-a2/40 border-t border-divider-dim flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingFile(null)}
                className="h-8 px-3.5 rounded-md text-[12px] font-medium text-text-muted hover:text-text-primary hover:bg-bg-a4 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                data-testid="confirm-restore-btn"
                className="h-8 px-4 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground text-[12px] font-semibold flex items-center gap-1.5 transition-colors"
              >
                <FileUp size={13} />
                <span>Restore Backup</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
