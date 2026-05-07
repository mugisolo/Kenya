
// Fix: Added missing imports for React, Lucide icons, types, components, and services
import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { 
  LayoutDashboard, 
  Map, 
  Users, 
  BrainCircuit, 
  FileText, 
  Globe,
  AlertCircle,
  Shield,
  HardDrive,
  LogOut
} from 'lucide-react';
import { ViewState, Incident, PEPProfile } from '../types';
import { StatCard } from './StatCard';
import { SecurityMap } from './SecurityMap';
import { ConstituencyMap } from './ConstituencyMap';
import { ReportAnalyzer } from './ReportAnalyzer';
import { PEPAnalytics } from './PEPAnalytics';
import { DailyOpEd } from './DailyOpEd';
import { Chatbot } from './Chatbot';
import { StrategicAssetsMap } from './StrategicAssetsMap';
import { 
  subscribeToIncidents, 
  subscribeToParliamentary 
} from '../services/firestoreService';
import { logout } from '../services/authService';

export const Dashboard: React.FC<{ user: User }> = ({ user }) => {
  const [view, setView] = useState<ViewState>(ViewState.DASHBOARD);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [pepProfiles, setPepProfiles] = useState<PEPProfile[]>([]);
  const [lang, setLang] = useState<'EN' | 'SW'>('EN');
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const dict = {
    EN: {
      dashboard: "Command Center",
      securityLog: "Security Log",
      strategicAssets: "Strategic Assets",
      operationalMap: "Tactical Overview",
      strategicActors: "Political Actors",
      intelligenceCenter: "Intelligence Hub",
      strategicBriefs: "Executive Briefs",
      status: "Security Status: Active",
      uplink: "NODE ENCRYPTION",
      systemLiaison: "SYSTEM LIAISON",
      terminate: "Terminate Session",
      highCommand: "KENYA STRATEGIC COMMAND",
      version: "NYAYO V1 // THEATER_KE",
      totalIncidents: "Total Incidents",
      sentiment: "Avg Sentiment",
      risk: "Geopolitical Risk"
    },
    SW: {
      dashboard: "Dashibodi",
      securityLog: "Rekodi za Usalama",
      strategicAssets: "Rasilimali za Kimkakati",
      operationalMap: "Ramani ya Utendaji",
      strategicActors: "Watendaji wa Kimkakati",
      intelligenceCenter: "Kituo cha Ujasusi",
      strategicBriefs: "Maelezo ya Kimkakati",
      status: "Hali ya Usalama: Amilifu",
      uplink: "USALAMA WA MTANDAO",
      systemLiaison: "LIASON YA MFUMO",
      terminate: "Sitisha Kipindi",
      highCommand: "AMRI KUU YA KENYA",
      version: "NYAYO V1 // ENEO KE",
      totalIncidents: "Jumla ya Matukio",
      sentiment: "Wastani wa Hisia",
      risk: "Hatari ya Kijio-politiki"
    }
  };

  const t = dict[lang];

  useEffect(() => {
    // Connect to Firestore real-time streams
    const unsubIncidents = subscribeToIncidents(setIncidents);
    const unsubPep = subscribeToParliamentary(setPepProfiles);

    return () => {
      unsubIncidents();
      unsubPep();
    };
  }, []);

  const renderView = () => {
    switch (view) {
      case ViewState.SECURITY_MAP:
        return <SecurityMap incidents={incidents} fullScreen />;
      case ViewState.ELECTION_MAP:
        return <ConstituencyMap peps={pepProfiles} />;
      case ViewState.ANALYSIS:
        return <ReportAnalyzer />;
      case ViewState.PEP:
        return <PEPAnalytics peps={pepProfiles} />;
      case ViewState.DAILY_OPED:
        return <DailyOpEd incidents={incidents} peps={pepProfiles} />;
      case ViewState.STRATEGIC_ASSETS:
        return <StrategicAssetsMap />;
      default:
        return (
          <div className="space-y-8 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <StatCard title="Total Incidents" value={incidents.length} icon={AlertCircle} color="red" change="+12%" changeType="negative" />
              <StatCard title="Strategic Assets" value={5} icon={HardDrive} color="blue" />
              <StatCard title="Avg Sentiment" value="58%" icon={BrainCircuit} color="red" change="+2.4%" changeType="positive" />
              <StatCard title="Geopolitical Risk" value="High" icon={Shield} color="red" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-1 gap-8">
              <SecurityMap incidents={incidents.slice(0, 5)} />
            </div>
          </div>
        );
    }
  };

  const NavItem = ({ target, icon: Icon, label }: { target: ViewState; icon: any; label: string }) => (
    <button
      onClick={() => setView(target)}
      className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all w-full text-left ${
        view === target ? 'bg-[#00A1DE] text-white shadow-lg shadow-[#00A1DE]/20' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
      }`}
    >
      <Icon size={20} />
      <span className="font-medium">{label}</span>
    </button>
  );

  const MobileNavItem = ({ target, icon: Icon, label }: { target: ViewState; icon: any; label: string }) => (
    <button
      onClick={() => {
        setView(target);
        setIsMenuOpen(false);
      }}
      className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all active:scale-90 ${
        view === target ? 'text-[#00A1DE]' : 'text-slate-500'
      }`}
    >
      <Icon size={20} className={view === target ? 'drop-shadow-[0_0_8px_rgba(0,161,222,0.5)]' : ''} />
      <span className="text-[10px] mt-1 font-bold uppercase tracking-tighter">{label.split(' ')[0]}</span>
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col md:flex-row overflow-hidden">
      {/* Mobile Menu Overlay */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-[100] md:hidden">
          <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl animate-in fade-in" onClick={() => setIsMenuOpen(false)}></div>
          <div className="absolute bottom-20 left-4 right-4 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl animate-in slide-in-from-bottom-2">
            <h3 className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mb-4 text-center">Intelligence Matrix</h3>
            <div className="grid grid-cols-2 gap-3">
               <NavItem target={ViewState.ANALYSIS} icon={BrainCircuit} label={t.intelligenceCenter} />
               <NavItem target={ViewState.DAILY_OPED} icon={FileText} label={t.strategicBriefs} />
               <NavItem target={ViewState.STRATEGIC_ASSETS} icon={HardDrive} label={t.strategicAssets} />
            </div>
          </div>
        </div>
      )}

      {/* Sidebar - Desktop Only */}
      <aside className="hidden md:flex w-64 bg-slate-900 border-r border-slate-800 flex-col shrink-0 h-screen sticky top-0">
        <div className="p-6 border-b border-slate-800 flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 bg-gradient-to-br from-[#000000] via-[#06402B] to-[#922529] rounded-xl flex items-center justify-center shadow-lg transform -rotate-12 border border-white/10">
              <Shield className="text-white" size={24} />
            </div>
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-600 rounded-full border-2 border-slate-900 shadow-[0_0_10px_rgba(220,38,38,0.5)]"></div>
          </div>
          <div>
            <span className="text-white font-black tracking-tighter block leading-none text-xl">KICC</span>
            <span className="text-[10px] uppercase tracking-widest font-bold text-red-500">{t.highCommand}</span>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          <NavItem target={ViewState.DASHBOARD} icon={LayoutDashboard} label={t.dashboard} />
          <NavItem target={ViewState.SECURITY_MAP} icon={Map} label={t.securityLog} />
          <NavItem target={ViewState.STRATEGIC_ASSETS} icon={HardDrive} label={t.strategicAssets} />
          <NavItem target={ViewState.ELECTION_MAP} icon={Globe} label={t.operationalMap} />
          <NavItem target={ViewState.PEP} icon={Users} label={t.strategicActors} />
          <NavItem target={ViewState.ANALYSIS} icon={BrainCircuit} label={t.intelligenceCenter} />
          <NavItem target={ViewState.DAILY_OPED} icon={FileText} label={t.strategicBriefs} />
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="flex gap-2 mb-4">
            {(['EN', 'SW'] as const).map(l => (
                <button 
                key={l} 
                onClick={() => setLang(l)}
                className={`text-[10px] px-2 py-1 rounded border ${lang === l ? 'bg-red-600 border-red-600 text-white' : 'border-slate-800 text-slate-500 hover:bg-slate-800'}`}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="px-4 py-2 text-slate-500 text-[10px] font-bold uppercase tracking-widest">
            {t.status}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-x-hidden p-4 md:p-8 relative pb-20 md:pb-8">
        <header className="flex flex-col md:flex-row md:justify-between md:items-center mb-4 md:mb-8 pb-3 md:pb-6 border-b border-slate-800/50 gap-3 md:gap-4">
           <h1 className="text-lg md:text-2xl font-black text-white uppercase tracking-tighter flex items-center gap-2 md:gap-4">
              <div className="w-1 md:w-1.5 h-6 md:h-8 bg-red-600 rounded-full shadow-[0_0_15px_rgba(220,38,38,0.5)]"></div>
              <div>
                <span className="block leading-none text-base md:text-xl">{view === ViewState.PEP ? t.strategicActors : view.replace('_', ' ')}</span>
                <span className="text-[9px] md:text-[10px] text-slate-500 tracking-[0.2em] md:tracking-[0.3em] font-bold mt-0.5 md:mt-1 block uppercase">{t.version}</span>
              </div>
           </h1>
           <div className="flex items-center justify-between md:justify-end gap-2 md:gap-6">
              <div className="text-left md:text-right">
                 <p className="text-[7px] md:text-[9px] text-slate-500 font-black uppercase tracking-widest">{t.uplink}</p>
                 <p className="text-[9px] md:text-xs text-red-500 font-mono italic">AES-256-GCM // {lang === 'SW' ? 'KWA BITEYE' : 'ACTIVE'}</p>
              </div>
              <div className="flex items-center gap-2 md:gap-3 pl-2 md:pl-6 border-l border-slate-800">
                <div className="text-right hidden sm:block">
                    <p className="text-[7px] md:text-[9px] text-slate-500 font-black uppercase tracking-widest">{t.systemLiaison}</p>
                    <p className="text-[9px] md:text-sm text-green-600 font-mono underline decoration-green-600/60 underline-offset-4 tracking-tighter">{user.email?.split('@')[0].toUpperCase()}</p>
                </div>
                <button 
                  onClick={() => logout()}
                  className="w-8 h-8 md:w-10 md:h-10 bg-slate-900 rounded-lg border border-slate-700 flex items-center justify-center text-red-500 shadow-inner hover:bg-slate-800 transition-colors"
                  title={t.terminate}
                >
                    <LogOut size={16} md:size={18} />
                </button>
              </div>
           </div>
        </header>

        <div className="max-w-7xl mx-auto overflow-hidden">
          {view === ViewState.DASHBOARD ? (
             <div className="space-y-8 animate-fade-in">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title={t.totalIncidents} value={incidents.length} icon={AlertCircle} color="red" change="+12%" changeType="negative" />
                <StatCard title={t.strategicAssets} value={12} icon={HardDrive} color="blue" />
                <StatCard title={t.sentiment} value="74%" icon={BrainCircuit} color="green" change="+5.4%" changeType="positive" />
                <StatCard title={t.risk} value={lang === 'RW' ? 'KURIYO' : 'ELEVATED'} icon={Shield} color="yellow" />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-1 gap-8">
                <SecurityMap incidents={incidents.slice(0, 5)} />
              </div>
            </div>
          ) : renderView()}
        </div>
        
        {/* Chatbot trigger adjustment for mobile might be needed in Chatbot.tsx but it is relative to main */}
        <Chatbot />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur-xl border-t border-slate-800/50 flex justify-around items-center px-2 py-3 z-50 pb-safe shadow-[0_-10px_30px_rgba(0,0,0,0.5)]">
        <MobileNavItem target={ViewState.DASHBOARD} icon={LayoutDashboard} label={t.dashboard} />
        <MobileNavItem target={ViewState.SECURITY_MAP} icon={Map} label={t.securityLog} />
        <MobileNavItem target={ViewState.ELECTION_MAP} icon={Globe} label={t.operationalMap} />
        <MobileNavItem target={ViewState.PEP} icon={Users} label={t.strategicActors} />
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all active:scale-95 ${
            isMenuOpen ? 'text-[#FAD201]' : 'text-slate-500'
          }`}
        >
          <div className="w-5 h-5 flex flex-col justify-between items-center py-0.5">
            <span className={`w-full h-0.5 bg-current rounded-full transition-transform ${isMenuOpen ? 'rotate-45 translate-y-1.5' : ''}`}></span>
            <span className={`w-full h-0.5 bg-current rounded-full transition-opacity ${isMenuOpen ? 'opacity-0' : ''}`}></span>
            <span className={`w-full h-0.5 bg-current rounded-full transition-transform ${isMenuOpen ? '-rotate-45 -translate-y-1.5' : ''}`}></span>
          </div>
          <span className="text-[10px] mt-1 font-bold uppercase tracking-tighter">More</span>
        </button>
      </nav>
    </div>
  );
};
