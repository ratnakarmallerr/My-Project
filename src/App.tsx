import { useState, useEffect } from 'react';
import { signOut } from 'firebase/auth';
import { collection, onSnapshot, doc, setDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import { QRCodeEntry, UserSession } from './types';
import AuthScreen from './components/AuthScreen';
import QRConfigurator from './components/QRConfigurator';
import VaultView from './components/VaultView';
import ThemeToggle from './components/ThemeToggle';
import { encryptData } from './lib/crypto';
import { 
  History, 
  Sparkles, 
  LogOut, 
  Cloud, 
  CloudOff, 
  KeyRound, 
  Wrench, 
  Smartphone,
  ShieldAlert,
  Lock
} from 'lucide-react';

export default function App() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [activeTab, setActiveTab] = useState<'editor' | 'vault'>('editor');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [entries, setEntries] = useState<QRCodeEntry[]>([]);
  const [isOffline, setIsOffline] = useState(false);
  
  const [loadedDesign, setLoadedDesign] = useState<Partial<QRCodeEntry> | undefined>(undefined);
  const [saveStatusText, setSaveStatusText] = useState('Saving...');
  const [isSaving, setIsSaving] = useState(false);

  // Authenticate auth status from LocalStorage/Firebase Auth on initialization
  useEffect(() => {
    const root = document.documentElement;
    const item = localStorage.getItem('qr-theme') || 'dark';
    if (item === 'dark') {
      root.classList.add('dark');
      setIsDarkMode(true);
    } else {
      root.classList.remove('dark');
      setIsDarkMode(false);
    }

    // Keep auth instance state observer checked
    const unsub = auth.onAuthStateChanged((user) => {
      // If signed out, close session
      if (!user) {
        setSession(null);
      }
    });
    return () => unsub();
  }, []);

  // Theme Toggler
  const toggleTheme = () => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.remove('dark');
      localStorage.setItem('qr-theme', 'light');
      setIsDarkMode(false);
    } else {
      root.classList.add('dark');
      localStorage.setItem('qr-theme', 'dark');
      setIsDarkMode(true);
    }
  };

  // Realtime Cloud Synchronizer configuration
  useEffect(() => {
    if (!session) {
      setEntries([]);
      return;
    }

    if (session.isOfflineGuest) {
      // Guest session loads from local storage
      const stored = localStorage.getItem(`qrcodes_guest_${session.uid}`);
      if (stored) {
        try {
          setEntries(JSON.parse(stored));
        } catch (e) {
          console.error(e);
        }
      }
      setIsOffline(true);
      return;
    }

    // Standard Realtime Firestore sync subscription
    const qrcodesRef = collection(db, "users", session.uid, "qrcodes");
    const unsub = onSnapshot(qrcodesRef, { includeMetadataChanges: true }, (snapshot) => {
      const list: QRCodeEntry[] = [];
      snapshot.forEach((docSnapshot) => {
        list.push(docSnapshot.data() as QRCodeEntry);
      });
      setEntries(list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setIsOffline(snapshot.metadata.fromCache);
    }, (err) => {
      console.warn("Firestore sync temporarily disconnected. Standard offline persistence caching handles this context.");
      setIsOffline(true);
    });

    return () => unsub();
  }, [session]);

  const handleAuthSuccess = (newSession: UserSession) => {
    setSession(newSession);
  };

  const handleSignOut = async () => {
    if (!session?.isOfflineGuest) {
      await signOut(auth);
    }
    setSession(null);
    setLoadedDesign(undefined);
  };

  // Save new or updated QR configurations
  const handleSaveQR = async (config: any) => {
    if (!session) return;
    setIsSaving(true);
    setSaveStatusText("Encrypting details...");

    try {
      // 1. Client-Side Encryption (Military grade AES 256 GCM)
      const encryptedLabel = await encryptData(config.label, session.masterKey);
      const encryptedUrl = await encryptData(config.websiteUrl, session.masterKey);

      const isUpdate = !!loadedDesign?.id;
      const targetId = isUpdate ? loadedDesign.id! : `qr_${window.crypto.randomUUID()}`;

      const finalEntry: QRCodeEntry = {
        id: targetId,
        userId: session.uid,
        label: encryptedLabel,
        websiteUrl: encryptedUrl,
        shape: config.shape,
        dotStyle: config.dotStyle,
        eyeStyle: config.eyeStyle,
        colorDark: config.colorDark,
        colorLight: config.colorLight,
        gradientColor: config.gradientColor,
        gradientType: config.gradientType,
        logoBase64: config.logoBase64,
        logoSizePercent: config.logoSizePercent,
        frameStyle: config.frameStyle,
        frameText: config.frameText,
        createdAt: isUpdate ? loadedDesign.createdAt! : new Date().toISOString(),
      };

      setSaveStatusText("Synchronizing...");

      if (session.isOfflineGuest) {
        // Save guest content locally
        const currentLocal = [...entries];
        const matchIndex = currentLocal.findIndex(x => x.id === targetId);
        if (matchIndex > -1) {
          currentLocal[matchIndex] = finalEntry;
        } else {
          currentLocal.unshift(finalEntry);
        }
        localStorage.setItem(`qrcodes_guest_${session.uid}`, JSON.stringify(currentLocal));
        setEntries(currentLocal);
      } else {
        // Save to authenticated Firestore
        await setDoc(doc(db, "users", session.uid, "qrcodes", targetId), finalEntry);
      }

      setLoadedDesign(finalEntry);
      setIsSaving(false);
      setActiveTab('vault'); // Auto view inside secure history tab!
    } catch (err) {
      console.error(err);
      setIsSaving(false);
    }
  };

  // Edit / Load existing config from vault back to preview configurator
  const handleLoadDesign = (entry: QRCodeEntry) => {
    // We pass decryptable entry metadata to QRConfigurator
    const decryptAndLoad = async () => {
      try {
        setLoadedDesign(entry);
        setActiveTab('editor');
      } catch (e) {
        console.error(e);
      }
    };
    decryptAndLoad();
  };

  // Delete QR entry from the user vault
  const handleDeleteEntry = async (id: string) => {
    if (!session) return;
    const confirmDelete = window.confirm("Are you sure you want to securely erase this entry from your vault?");
    if (!confirmDelete) return;

    try {
      if (session.isOfflineGuest) {
        const updated = entries.filter((e) => e.id !== id);
        localStorage.setItem(`qrcodes_guest_${session.uid}`, JSON.stringify(updated));
        setEntries(updated);
      } else {
        await deleteDoc(doc(db, "users", session.uid, "qrcodes", id));
      }
    } catch (e) {
      console.error("Delete operation failed", e);
    }
  };

  // In-line update labels and URLs
  const handleUpdateEntry = async (id: string, updatedFields: Partial<QRCodeEntry>) => {
    if (!session) return;
    try {
      if (session.isOfflineGuest) {
        const updated = entries.map((e) => e.id === id ? { ...e, ...updatedFields } : e);
        localStorage.setItem(`qrcodes_guest_${session.uid}`, JSON.stringify(updated));
        setEntries(updated);
      } else {
        await updateDoc(doc(db, "users", session.uid, "qrcodes", id), updatedFields);
      }
    } catch (e) {
      console.error("Update operation failed", e);
    }
  };

  if (!session) {
    return (
      <div className={isDarkMode ? "dark" : ""}>
        <div className="absolute top-4 right-4 z-50">
          <ThemeToggle isDarkMode={isDarkMode} onToggle={toggleTheme} />
        </div>
        <AuthScreen onAuthSuccess={handleAuthSuccess} />
      </div>
    );
  }

  return (
    <div className={isDarkMode ? "dark" : ""}>
      <div className="min-h-screen bg-slate-550 dark:bg-slate-900 bg-slate-50 dark:bg-[#0F172A] text-slate-800 dark:text-slate-200 transition-colors duration-300 font-sans">
        
        {/* Navigation Bar */}
        <header id="app-header" className="w-full bg-white/80 dark:bg-[#1E293B]/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-sm sticky top-0 z-40 transition-colors">
          <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
            
            {/* Title / Logo */}
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-500 rounded flex items-center justify-center font-bold text-white shadow-[0_0_15px_rgba(59,130,246,0.5)]">
                QR
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                  Vault<span className="text-blue-500 dark:text-blue-400">Sync</span>
                </h1>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 font-sans">Security-First Generation</p>
              </div>
              <span className="hidden sm:inline-block ml-2 px-2 py-0.5 bg-green-500/10 text-green-600 dark:text-green-400 text-[10px] uppercase font-bold border border-green-500/20 rounded">
                E2E Encrypted
              </span>
            </div>

            {/* Dashboard tabs */}
            <div className="hidden sm:flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-xl border border-slate-200 dark:border-slate-850">
              <button
                onClick={() => setActiveTab('editor')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'editor' 
                    ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(59,130,246,0.3)]' 
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                🛠️ Creator Studio
              </button>
              <button
                onClick={() => setActiveTab('vault')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'vault' 
                    ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(59,130,246,0.3)]' 
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                🔐 Vault History ({entries.length})
              </button>
            </div>

            {/* User credentials and status icons */}
            <div className="flex items-center gap-3">
              <div className="items-center gap-1.5 hidden md:flex text-[11px] font-sans font-medium text-slate-400">
                {isOffline ? (
                  <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-500 border border-amber-100 dark:border-amber-900/30">
                    <CloudOff className="w-3.5 h-3.5" /> Offline Mode
                  </span>
                ) : (
                  <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-500 border border-emerald-100 dark:border-emerald-900/30">
                    <Cloud className="w-3.5 h-3.5" /> Cloud Synced
                  </span>
                )}
              </div>

              <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 hidden md:block"></div>

              <ThemeToggle isDarkMode={isDarkMode} onToggle={toggleTheme} />

              <button
                onClick={handleSignOut}
                id="sign-out-btn"
                className="p-2.5 rounded-full hover:bg-slate-150 dark:hover:bg-slate-800 text-slate-500 hover:text-rose-500 dark:text-slate-400 transition-all cursor-pointer"
                title="Secure Sign Out"
              >
                <LogOut className="w-4.5 h-4.5" />
              </button>
            </div>

          </div>
        </header>

        {/* Mobile tabs bar */}
        <div className="sm:hidden flex justify-around border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-2">
          <button
            onClick={() => setActiveTab('editor')}
            className={`flex-1 py-2 text-xs font-bold text-center border-b-2 transition-all cursor-pointer ${
              activeTab === 'editor' 
                ? 'border-blue-600 text-blue-600 dark:text-blue-400' 
                : 'border-transparent text-slate-500'
            }`}
          >
            🛠️ Creator
          </button>
          <button
            onClick={() => setActiveTab('vault')}
            className={`flex-1 py-2 text-xs font-bold text-center border-b-2 transition-all cursor-pointer ${
              activeTab === 'vault' 
                ? 'border-blue-600 text-blue-600 dark:text-blue-400' 
                : 'border-transparent text-slate-500'
            }`}
          >
            🔐 Vault ({entries.length})
          </button>
        </div>

        {/* Main tabs container content */}
        <main className="py-4">
          {activeTab === 'editor' ? (
            <div className="animate-fadeIn">
              {loadedDesign && (
                <div className="max-w-7xl mx-auto px-4 mb-4">
                  <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-150 dark:border-blue-900/30 text-blue-700 dark:text-blue-400 text-xs flex justify-between items-center">
                    <span className="font-sans flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Editing loaded design: <strong>{loadedDesign.id?.substring(0,8)}</strong>
                    </span>
                    <button
                      onClick={() => setLoadedDesign(undefined)}
                      className="font-bold underline text-[11px] cursor-pointer"
                    >
                      Reset Workspace
                    </button>
                  </div>
                </div>
              )}
              
              <QRConfigurator
                key={loadedDesign?.id || 'new-design'}
                initialValues={loadedDesign ? {
                  shape: loadedDesign.shape,
                  dotStyle: loadedDesign.dotStyle,
                  eyeStyle: loadedDesign.eyeStyle,
                  colorDark: loadedDesign.colorDark,
                  colorLight: loadedDesign.colorLight,
                  gradientColor: loadedDesign.gradientColor,
                  gradientType: loadedDesign.gradientType,
                  logoBase64: loadedDesign.logoBase64,
                  logoSizePercent: loadedDesign.logoSizePercent,
                  frameStyle: loadedDesign.frameStyle,
                  frameText: loadedDesign.frameText,
                  websiteUrl: '', // loadedDesign metadata URLs are loaded securely through selection decrypted handlers
                  label: '',
                } : undefined}
                onSave={handleSaveQR}
                isSaving={isSaving}
                saveStatusText={saveStatusText}
              />
            </div>
          ) : (
            <VaultView
              entries={entries}
              masterKey={session.masterKey}
              onEditEntry={handleLoadDesign}
              onDeleteEntry={handleDeleteEntry}
              onUpdateEntry={handleUpdateEntry}
              isOffline={isOffline}
            />
          )}
        </main>

        <footer className="w-full py-8 mt-12 bg-white dark:bg-[#1E293B]/20 text-center border-t border-slate-200 dark:border-slate-800 text-xs text-slate-400 space-y-1 font-sans">
          <p>© 2026 QR Code Vault. All credentials military-grade client-side end-to-end encrypted.</p>
          <p className="text-[10px] text-slate-500">Google Cloud Run Sandbox Service, Asia East Regional Deployment Context.</p>
        </footer>

      </div>
    </div>
  );
}
