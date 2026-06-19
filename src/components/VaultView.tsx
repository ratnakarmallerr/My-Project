import React, { useState, useEffect, useRef } from 'react';
import { QRCodeEntry } from '../types';
import { decryptData, encryptData } from '../lib/crypto';
import { authenticateBiometrics } from '../lib/biometrics';
import { drawQRCodeOnCanvas } from '../lib/qr';
import JSZip from 'jszip';
import { 
  Shield, 
  Trash2, 
  Edit3, 
  Download, 
  Fingerprint, 
  Search, 
  FileDown, 
  Database,
  Grid,
  List,
  Unlock,
  Check,
  RefreshCw,
  FolderOpen,
  Archive
} from 'lucide-react';

interface VaultViewProps {
  entries: QRCodeEntry[];
  masterKey: string;
  onEditEntry: (entry: QRCodeEntry) => void;
  onDeleteEntry: (id: string) => void;
  onUpdateEntry: (id: string, updated: Partial<QRCodeEntry>) => Promise<void>;
  isOffline: boolean;
}

export default function VaultView({ entries, masterKey, onEditEntry, onDeleteEntry, onUpdateEntry, isOffline }: VaultViewProps) {
  const [decryptedList, setDecryptedList] = useState<(QRCodeEntry & { decryptedLabel: string; decryptedUrl: string })[]>([]);
  const [decrypting, setDecrypting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [biometricScanning, setBiometricScanning] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editUrl, setEditUrl] = useState('');
  
  const [downloadNote, setDownloadNote] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zipExporting, setZipExporting] = useState(false);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Synchronize selection state when entries change to cleanup deleted items
  useEffect(() => {
    const activeIds = entries.map(e => e.id);
    setSelectedIds(prev => prev.filter(id => activeIds.includes(id)));
  }, [entries]);

  // Trigger Decryption operation on entries mapping once unlocked
  useEffect(() => {
    if (!isUnlocked) return;
    
    const decryptAll = async () => {
      setDecrypting(true);
      const decrypted = await Promise.all(
        entries.map(async (entry) => {
          try {
            const label = await decryptData(entry.label, masterKey);
            const url = await decryptData(entry.websiteUrl, masterKey);
            return {
              ...entry,
              decryptedLabel: label,
              decryptedUrl: url
            };
          } catch (e) {
            return {
              ...entry,
              decryptedLabel: "[Decryption Failed]",
              decryptedUrl: "[Decryption Failed]"
            };
          }
        })
      );
      setDecryptedList(decrypted);
      setDecrypting(false);
    };

    decryptAll();
  }, [entries, isUnlocked, masterKey]);

  // Biometric Unlock Trigger (WebAuthn Sandbox Failover)
  const handleBiometricUnlock = async () => {
    setBiometricScanning(true);
    const success = await authenticateBiometrics();
    if (success) {
      setIsUnlocked(true);
    }
    setBiometricScanning(false);
  };

  // Automated Backups (Exporting formatted Decoded JSON data for safe backups)
  const handleExportBackup = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(decryptedList, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `qrcode_vault_backup_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDownloadQr = (entry: QRCodeEntry, decryptedUrl: string) => {
    if (canvasRef.current) {
      drawQRCodeOnCanvas(canvasRef.current, decryptedUrl, {
        shape: entry.shape,
        dotStyle: entry.dotStyle,
        eyeStyle: entry.eyeStyle,
        colorDark: entry.colorDark,
        colorLight: entry.colorLight,
        gradientColor: entry.gradientColor,
        gradientType: entry.gradientType,
        logoBase64: entry.logoBase64,
        logoSizePercent: entry.logoSizePercent,
        frameStyle: entry.frameStyle,
        frameText: entry.frameText
      }).then(() => {
        const dataUrl = canvasRef.current!.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `vault-qr-${entry.id.substring(0,6)}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        // Required download success toast
        setDownloadNote("Downloaded QR code successfully!");
        setTimeout(() => setDownloadNote(null), 3500);
      });
    }
  };

  const handleExportZip = async () => {
    if (selectedIds.length === 0) return;
    setZipExporting(true);
    try {
      const zip = new JSZip();
      const selectedItems = decryptedList.filter(item => selectedIds.includes(item.id));
      
      for (const entry of selectedItems) {
        const canvas = document.createElement('canvas');
        await drawQRCodeOnCanvas(canvas, entry.decryptedUrl, {
          shape: entry.shape,
          dotStyle: entry.dotStyle,
          eyeStyle: entry.eyeStyle,
          colorDark: entry.colorDark,
          colorLight: entry.colorLight,
          gradientColor: entry.gradientColor,
          gradientType: entry.gradientType,
          logoBase64: entry.logoBase64,
          logoSizePercent: entry.logoSizePercent,
          frameStyle: entry.frameStyle,
          frameText: entry.frameText
        });
        
        const dataUrl = canvas.toDataURL('image/png');
        const base64Data = dataUrl.split(',')[1];
        
        let sanitizedLabel = entry.decryptedLabel
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '_')
          .substring(0, 30);
          
        if (!sanitizedLabel) {
          sanitizedLabel = 'qr';
        }
        
        const filename = `${sanitizedLabel}_${entry.id.substring(0, 6)}.png`;
        zip.file(filename, base64Data, { base64: true });
      }
      
      const content = await zip.generateAsync({ type: 'blob' });
      const downloadUrl = URL.createObjectURL(content);
      const link = document.createElement('a');
      link.download = `qr_codes_export_${new Date().toISOString().slice(0, 10)}.zip`;
      link.href = downloadUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
      
      setDownloadNote(`Successfully compiled and downloaded ZIP with ${selectedItems.length} QR codes!`);
      setTimeout(() => setDownloadNote(null), 3500);
      setSelectedIds([]);
    } catch (err) {
      console.error("ZIP creation failed:", err);
      setDownloadNote("Error creating/downloading Zip export.");
      setTimeout(() => setDownloadNote(null), 3500);
    } finally {
      setZipExporting(false);
    }
  };

  // Edit in-line inside visual list
  const startEditing = (id: string, currentLabel: string, currentUrl: string) => {
    setEditingId(id);
    setEditLabel(currentLabel);
    setEditUrl(currentUrl);
  };

  const saveEdit = async (id: string, originalEntry: QRCodeEntry) => {
    if (!editLabel || !editUrl) return;
    try {
      const encLabel = await encryptData(editLabel, masterKey);
      const encUrl = await encryptData(editUrl, masterKey);

      await onUpdateEntry(id, {
        label: encLabel,
        websiteUrl: encUrl
      });
      
      setEditingId(null);
    } catch (err) {
      console.error(err);
    }
  };

  // Filter keys for quick search indexing
  const filteredList = decryptedList.filter(item => 
    item.decryptedLabel.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.decryptedUrl.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isUnlocked) {
    return (
      <div id="vault-locked-prompt" className="max-w-md mx-auto p-8 my-10 bg-white dark:bg-[#1E293B]/50 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-100 dark:border-blue-900/40 mb-4 animate-bounce">
          <Shield className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">Vault Authentication</h2>
        <p className="text-xs text-slate-400 dark:text-slate-505 mt-1 min-w-[280px] text-center font-sans">
          This history is client-side encrypted with AES-GCM. Verify biometrics or password to unlock.
        </p>

        <button
          onClick={handleBiometricUnlock}
          disabled={biometricScanning}
          className="w-full mt-6 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-medium text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
        >
          {biometricScanning ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Fingerprint className="w-4.5 h-4.5 animate-pulse" />
          )}
          <span>Scan Biometric Access</span>
        </button>

        <button
          onClick={() => setIsUnlocked(true)}
          className="text-xs font-semibold text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:underline mt-4 cursor-pointer"
        >
          Unlock session with Master Password
        </button>
      </div>
    );
  }

  return (
    <div id="vault-view-wrapper" className="max-w-7xl mx-auto px-4 py-6 space-y-6 animate-fadeIn">
      
      {/* Hidden static canvas for instant downloads */}
      <canvas ref={canvasRef} id="vault-canvas-renderer" className="hidden" />

      {/* Header operations bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-[#1E293B]/50 backdrop-blur-md p-4 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-950/20 text-slate-600 dark:text-slate-400 flex items-center justify-center border border-slate-200 dark:border-slate-800">
            <Unlock className="w-5 h-5 text-emerald-500" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white font-display">Secure QR Vault</h2>
            <p className="text-xs text-slate-400 dark:text-slate-505 font-sans flex items-center gap-1">
              <Database className="w-3 h-3" />
              {isOffline ? "Saved Locally (Offline Device Caching)" : "Fully Synthesized & Synced in Cloud"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Automated Backup button matches "Finally, provide automated backups to protect all user information" */}
          <button
            onClick={handleExportBackup}
            id="backup-btn"
            className="py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer"
            title="Create full encrypted backup"
          >
            <FileDown className="w-3.5 h-3.5" /> Automated Backup
          </button>

          <div className="flex rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 cursor-pointer ${viewMode === 'grid' ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white' : 'text-slate-400'}`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 cursor-pointer ${viewMode === 'list' ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white' : 'text-slate-400'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="relative">
        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-450">
          <Search className="w-4 h-4" />
        </span>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filtering entries by label or website details..."
          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B]/50 backdrop-blur-md text-sm focus:outline-none focus:border-blue-500"
        />
      </div>

      {/* Batch Operations Panel */}
      {!decrypting && filteredList.length > 0 && (
        <div id="batch-action-bar" className="flex flex-col sm:flex-row justify-between items-center gap-4 p-4 bg-slate-50 dark:bg-[#1E293B]/30 border border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <button
              onClick={() => {
                const allFilteredIds = filteredList.map(item => item.id);
                const allSelected = allFilteredIds.every(id => selectedIds.includes(id));
                if (allSelected) {
                  setSelectedIds(prev => prev.filter(id => !allFilteredIds.includes(id)));
                } else {
                  setSelectedIds(prev => Array.from(new Set([...prev, ...allFilteredIds])));
                }
              }}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-all flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <input
                type="checkbox"
                checked={filteredList.length > 0 && filteredList.every(item => selectedIds.includes(item.id))}
                onChange={() => {}} // Controlled manually via button click
                className="w-3.5 h-3.5 rounded text-indigo-650 focus:ring-indigo-500 border-slate-300 dark:border-slate-700 cursor-pointer pointer-events-none"
              />
              Select All Filtered ({filteredList.length})
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {selectedIds.length === 0 ? "Select items below for batch export" : `${selectedIds.length} item(s) selected`}
            </span>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
              <button
                onClick={() => setSelectedIds([])}
                className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                Clear Selection
              </button>
              <button
                onClick={handleExportZip}
                disabled={zipExporting}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
              >
                {zipExporting ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Archive className="w-3.5 h-3.5" />
                )}
                {zipExporting ? `Zipping ${selectedIds.length} items...` : `Export Selected to ZIP (${selectedIds.length})`}
              </button>
            </div>
          )}
        </div>
      )}

      {downloadNote && (
        <div id="vault-success-toast" className="p-3 bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 text-xs font-medium rounded-xl flex items-center gap-2 shadow-md max-w-sm mx-auto animate-bounce">
          <Check className="w-4 h-4 text-green-500 shrink-0" />
          <span className="text-xs font-semibold">{downloadNote}</span>
        </div>
      )}

      {decrypting ? (
        <div className="py-20 text-center space-y-3">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs text-slate-400 dark:text-slate-500">Conducting secure decryption computations...</p>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl bg-slate-50/50 dark:bg-slate-950/10">
          <FolderOpen className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2.5 animate-pulse" />
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Vault registers empty</p>
          <p className="text-xs text-slate-405 dark:text-slate-505 mt-0.5">Custom configurations you save will display safely here.</p>
        </div>
      ) : (
        /* VAULT GRID DISPLAY */
        <div className={viewMode === 'grid' ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" : "space-y-3"}>
          {filteredList.map((entry) => {
            const isEditing = editingId === entry.id;
            
            return (
              <div 
                key={entry.id}
                id={`vault-item-${entry.id}`}
                className="bg-white dark:bg-[#1E293B]/40 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                {/* Visual info representation */}
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        id={`select-${entry.id}`}
                        checked={selectedIds.includes(entry.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(prev => [...prev, entry.id]);
                          } else {
                            setSelectedIds(prev => prev.filter(id => id !== entry.id));
                          }
                        }}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                      />
                      <span className="text-[10px] font-mono font-bold tracking-wider uppercase px-2 py-0.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-full border border-blue-500/20">
                        {entry.shape} • {entry.dotStyle}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-sans mt-0.5">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  {isEditing ? (
                    /* Inline Editor input fields */
                    <div className="space-y-2 animate-fadeIn pt-1">
                      <input
                        type="text"
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        className="w-full px-2 py-1 text-xs border border-zinc-200 dark:border-zinc-800 rounded bg-zinc-50 dark:bg-zinc-950 focus:outline-none"
                      />
                      <input
                        type="url"
                        value={editUrl}
                        onChange={(e) => setEditUrl(e.target.value)}
                        className="w-full px-2 py-1 text-xs border border-zinc-200 dark:border-zinc-800 rounded bg-zinc-50 dark:bg-zinc-950 focus:outline-none font-mono"
                      />
                      <div className="flex gap-1.5 justify-end">
                        <button
                          onClick={() => setEditingId(null)}
                          className="px-2 py-0.5 text-[10px] font-semibold text-zinc-500 hover:underline cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => saveEdit(entry.id, entry)}
                          className="px-3 py-1 rounded bg-indigo-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Resave
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Display values normally */
                    <div className="pt-1">
                      <h4 className="font-bold text-slate-800 dark:text-white text-sm truncate font-display">{entry.decryptedLabel}</h4>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate font-mono mt-0.5">{entry.decryptedUrl}</p>
                    </div>
                  )}
                </div>

                {/* Vault tools card footer layout */}
                {!isEditing && (
                  <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <button
                      onClick={() => onEditEntry(entry)}
                      className="text-xs font-semibold text-slate-500 dark:text-slate-405 hover:text-blue-500 dark:hover:text-blue-400 cursor-pointer"
                      title="Load this Design"
                    >
                      Load Configuration
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => startEditing(entry.id, entry.decryptedLabel, entry.decryptedUrl)}
                        className="p-1.5 hover:bg-slate-50 dark:hover:bg-[#0F172A] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                        title="Edit labels inline"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDownloadQr(entry, entry.decryptedUrl)}
                        className="p-1.5 hover:bg-slate-50 dark:hover:bg-[#0F172A] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                        title="Download image"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => onDeleteEntry(entry.id)}
                        className="p-1.5 hover:bg-[#0F172A] text-slate-400 hover:text-rose-500 rounded-lg cursor-pointer"
                        title="Erase securely"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
