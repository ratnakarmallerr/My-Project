import React, { useState } from 'react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { UserSession } from '../types';
import { Shield, KeyRound, Mail, User, CheckCircle2, AlertCircle, Fingerprint, Eye, EyeOff, LayoutGrid } from 'lucide-react';
import { registerBiometrics } from '../lib/biometrics';

interface AuthScreenProps {
  onAuthSuccess: (session: UserSession) => void;
}

export default function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  
  // Biometric option
  const [enableBiometrics, setEnableBiometrics] = useState(false);

  // Guest Mode State
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [guestMasterKey, setGuestMasterKey] = useState('');
  const [isOperationNotAllowed, setIsOperationNotAllowed] = useState(false);

  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (isOperationNotAllowed) setIsOperationNotAllowed(false);
  };

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    if (isOperationNotAllowed) setIsOperationNotAllowed(false);
  };

  const handleBypassWithLocalSession = () => {
    if (!email || !password) {
      setError("Please ensure email and password fields are filled.");
      return;
    }
    onAuthSuccess({
      uid: `guest_${email.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}`,
      email: email,
      displayName: displayName || email.split('@')[0],
      isOfflineGuest: true,
      masterKey: password
    });
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (!email || !password) {
      setError("Please fill in all fields.");
      setLoading(false);
      return;
    }

    try {
      if (isSignUp) {
        // Create user in firebase auth
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        
        if (enableBiometrics) {
          await registerBiometrics(email);
        }

        onAuthSuccess({
          uid: cred.user.uid,
          email: cred.user.email,
          displayName: displayName || email.split('@')[0],
          isOfflineGuest: false,
          masterKey: password // We leverage password as master encryption key securely on client
        });
      } else {
        // Sign in user
        const cred = await signInWithEmailAndPassword(auth, email, password);
        onAuthSuccess({
          uid: cred.user.uid,
          email: cred.user.email,
          displayName: cred.user.displayName || email.split('@')[0],
          isOfflineGuest: false,
          masterKey: password
        });
      }
    } catch (err: any) {
      console.error(err);
      let errMsg = "Authentication failed. ";
      const isConfigOrNetworkError = 
        err.code === "auth/operation-not-allowed" || 
        err.code === "auth/network-request-failed" || 
        err.message?.toLowerCase().includes("operation-not-allowed") ||
        err.message?.toLowerCase().includes("network") ||
        err.message?.toLowerCase().includes("blocked");

      if (isConfigOrNetworkError) {
        setIsOperationNotAllowed(true);
        if (err.code === "auth/operation-not-allowed") {
          errMsg = "Cloud registration is restricted by this sandbox project's current console config.";
        } else {
          errMsg = "Connecting to standard Google cloud endpoints is blocked by standard container frame sandbox or network rules.";
        }
      } else if (err.code === "auth/invalid-credential" || err.code === "auth/user-not-found" || err.code === "auth/wrong-password") {
        errMsg += "Invalid email or password credentials.";
      } else if (err.code === "auth/email-already-in-use") {
        errMsg += "This email address is already in use.";
      } else if (err.code === "auth/weak-password") {
        errMsg += "Password should be at least 6 characters.";
      } else {
        errMsg += err.message || "";
      }
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!guestMasterKey || guestMasterKey.length < 4) {
      setError("Fallback Master Key must be at least 4 characters.");
      return;
    }

    onAuthSuccess({
      uid: "guest-offline-device",
      email: null,
      displayName: "Offline Guest",
      isOfflineGuest: true,
      masterKey: guestMasterKey
    });
  };

  return (
    <div id="auth-container" className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-[#0F172A] text-slate-800 dark:text-slate-100 transition-colors duration-300">
      <div id="auth-card" className="w-full max-w-md bg-white dark:bg-[#1E293B]/50 backdrop-blur-md rounded-3xl p-8 border border-slate-200 dark:border-slate-800 shadow-xl relative overflow-hidden transition-all duration-300">
        
        {/* Glow accent design */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600"></div>

        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-3 shadow-sm">
            <LayoutGrid className="w-6 h-6 animate-pulse" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-display">
            {isGuestMode ? "Offline Vault Security" : "Secure QR Code Vault"}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1 text-center font-sans">
            {isGuestMode 
              ? "Establish a master key to encrypt offline QR codes" 
              : "Generate custom, responsive QR codes synced to your device"}
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs flex flex-col gap-2.5 animate-shake">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {isOperationNotAllowed && (
              <div className="mt-2 pt-2 border-t border-red-500/15 flex flex-col gap-2">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-sans">
                  🛡️ <strong>Instant Sandbox Bypass:</strong> Since this is a sandboxed preview environment or you don't have owner permissions to enable Email/Password providers in Firebase developer console, you can securely bypass cloud authentication and log in immediately. Your typed password is used to encrypt local AES-GCM vault entries!
                </p>
                <button
                  type="button"
                  onClick={handleBypassWithLocalSession}
                  className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-white animate-pulse" /> Try High-Security Sandbox Bypass
                </button>
              </div>
            )}
          </div>
        )}

        {isGuestMode ? (
          /* GUEST MODE: Establishment of local crypto password */
          <form onSubmit={handleGuestSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wider">
                MASTER DECRYPTION PASSWORD (OFFLINE)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </span>
                <input
                  type="password"
                  value={guestMasterKey}
                  onChange={(e) => setGuestMasterKey(e.target.value)}
                  placeholder="Enter custom key (e.g., 1234)"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A]/50 text-sm focus:outline-none focus:border-blue-500 transition-all font-mono"
                  required
                />
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
                🛡️ This key will encrypt all QR records client-side using military-grade AES-GCM. Do not forget it, as it is never sent to any server.
              </p>
            </div>

            <button
              type="submit"
              className="w-full mt-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-medium text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Shield className="w-4 h-4" /> Initialize Encrypted Local Vault
            </button>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsGuestMode(false);
                  setError(null);
                }}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                ← Back to cloud sign in
              </button>
            </div>
          </form>
        ) : (
          /* STANDARD EMAIL/PASSWORD FIREBASE AUTH */
          <form onSubmit={handleEmailAuth} className="space-y-4">
            {isSignUp && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wider">YOUR NAME</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A]/50 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wider">EMAIL ADDRESS</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => handleEmailChange(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A]/50 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wider font-sans">PASSWORD</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => handlePasswordChange(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A]/50 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isSignUp && (
              <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-2 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableBiometrics}
                  onChange={(e) => setEnableBiometrics(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
                <Fingerprint className="w-3.5 h-3.5 text-slate-400" />
                <span>Link local biometrics for rapid access verification</span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-3 py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  {isSignUp ? "Create Secure Account" : "Access Encrypted Vault"}
                </>
              )}
            </button>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2.5 items-center text-xs">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setError(null);
                }}
                className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {isSignUp ? "Already have an account? Sign In" : "Need secure cloud backup? Create Account"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsGuestMode(true);
                  setError(null);
                }}
                className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer flex items-center gap-1 mt-1"
              >
                <span>🌐 Enter Offline Only (Guest Session)</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Admin Checklist Notice Card */}
      <div className="w-full max-w-md mt-4 p-4 bg-blue-500/5 backdrop-blur-sm border border-blue-500/10 rounded-2xl text-slate-600 dark:text-slate-400 text-xs leading-relaxed space-y-2">
        <div className="font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1.5 font-display">
          <Shield className="w-4 h-4 shrink-0" />
          Firebase Setup Guidance
        </div>
        <p>
          Before users can sign up, ensure you have enabled the <strong>Email/Password</strong> provider in your Firebase project:
        </p>
        <ol className="list-decimal list-inside pl-1 space-y-1 font-sans">
          <li>Go to the <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline font-semibold">Firebase Console</a></li>
          <li>Navigate to <strong>Authentication</strong> &gt; <strong>Sign-in method</strong></li>
          <li>Click <strong>Add new provider</strong> and select <strong>Email/Password</strong></li>
          <li>Enable it and click <strong>Save</strong></li>
        </ol>
      </div>
    </div>
  );
}
