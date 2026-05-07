
import React, { useState, useEffect } from 'react';
import { Dashboard } from './components/Dashboard';
import { auth, loginWithGoogle } from './services/authService';
import { testConnection } from './services/firestoreService';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Shield, Lock } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center">
        <div className="w-16 h-16 border-4 border-[#00A1DE] border-t-white rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-500 font-mono text-xs uppercase tracking-widest animate-pulse">Establishing Secure Uplink...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center shadow-2xl">
          <div className="w-20 h-20 bg-[#00A1DE]/10 border border-[#00A1DE]/50 rounded-full flex items-center justify-center mx-auto mb-6">
            <Shield className="text-[#00A1DE]" size={40} />
          </div>
          <h1 className="text-2xl font-black text-white uppercase tracking-tighter mb-2">KICC Strategic Intelligence</h1>
          <p className="text-slate-400 text-sm mb-8 leading-relaxed">
            Unified Strategic Monitoring Platform for the Republic of Kenya. Operational authorization required for access to secure intelligence nodes.
          </p>
          <button
            onClick={loginWithGoogle}
            className="w-full bg-[#00A1DE] hover:bg-[#00A1DE]/80 text-white font-bold py-4 px-6 rounded-xl transition-all shadow-lg shadow-[#00A1DE]/20 flex items-center justify-center gap-3 active:scale-[0.98]"
          >
            <Lock size={18} />
            Initialize Identity Handshake
          </button>
          <div className="mt-8 pt-6 border-t border-slate-800">
            <p className="text-[10px] text-slate-600 font-mono uppercase tracking-[0.2em]">
              Nairobi Node // Top Secret // NSIS Restricted
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <Dashboard user={user} />;
}
