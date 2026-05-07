import React, { useState, useEffect, useRef } from 'react';
import { generateDeepMindAnalysis } from '../services/geminiService';
import { Sparkles, BrainCircuit, Send, User, Quote, Scroll, History, BookOpen, Printer, Download, Clock, Trash2 } from 'lucide-react';
import { auth } from '../services/authService';
import { saveSitRep, subscribeToSitReps } from '../services/firestoreService';
import { onAuthStateChanged } from 'firebase/auth';

declare global {
    interface Window {
        html2canvas: any;
        jspdf: any;
    }
}

export const ReportAnalyzer: React.FC = () => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<any | null>(null);
  const [isDeepMode, setIsDeepMode] = useState(false);
  const [user, setUser] = useState(auth.currentUser);
  const [history, setHistory] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const reportContainerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (user) {
      const unsub = subscribeToSitReps(user.uid, (data) => setHistory(data));
      return () => unsub();
    }
  }, [user]);

  const safeRender = (val: any) => {
    if (!val) return "";
    if (typeof val === 'string') return val;
    return JSON.stringify(val, null, 2);
  };

  const handleAnalyze = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setReport(null);
    try {
      const result = await generateDeepMindAnalysis(query, isDeepMode);
      setReport(result);
      if (user) {
        await saveSitRep(user.uid, query, result);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (report && reportContainerRef.current) {
        reportContainerRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [report]);

  const handlePrint = () => window.print();

  const handleDownloadPDF = async () => {
    if (!contentRef.current || !window.html2canvas || !window.jspdf) {
        alert("PDF generation libraries not loaded.");
        return;
    }
    try {
        const originalElement = contentRef.current;
        const clonedElement = originalElement.cloneNode(true) as HTMLElement;
        Object.assign(clonedElement.style, {
            position: 'absolute', top: '-9999px', left: '-9999px', width: '1000px',
            height: 'auto', maxHeight: 'none', overflow: 'visible', zIndex: '-1'
        });
        document.body.appendChild(clonedElement);
        const canvas = await window.html2canvas(clonedElement, { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 1000 });
        document.body.removeChild(clonedElement);
        const imgData = canvas.toDataURL('image/png');
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const imgProps = pdf.getImageProperties(imgData);
        const pdfHeight = (imgProps.height * pageWidth) / imgProps.width;
        let heightLeft = pdfHeight;
        let position = 0;
        pdf.addImage(imgData, 'PNG', 0, position, pageWidth, pdfHeight);
        heightLeft -= pageHeight;
        while (heightLeft > 0) {
          position -= pageHeight;
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', 0, position, pageWidth, pdfHeight);
          heightLeft -= pageHeight;
        }
        pdf.save(`NYAYO_Analysis_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch { alert("Failed to generate PDF."); }
  };

  return (
    <div className="h-full flex flex-col gap-6 animate-fade-in pb-10">
      <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 shadow-lg print:hidden">
         <div className="flex items-start gap-4">
            <div className="p-4 bg-purple-600/20 rounded-xl text-purple-400 border border-purple-500/30">
                <BrainCircuit size={32} />
            </div>
            <div>
                <h2 className="text-3xl font-bold text-white mb-2 tracking-tight">NYAYO V1 Strategic Intelligence Processor</h2>
                <p className="text-slate-400 text-lg max-w-3xl">
                    Integrated strategic assessment of national security priority nodes and regional stability across East Africa.
                </p>
            </div>
         </div>
      </div>

      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg print:hidden">
          <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between mb-2">
                 <div className="flex items-center gap-2">
                    <History size={16} className="text-slate-500" />
                    <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest">Strategic Pulse History</span>
                 </div>
                 {user && history.length > 0 && (
                    <button 
                        onClick={() => setShowHistory(!showHistory)}
                        className="text-[10px] text-blue-400 hover:text-blue-300 uppercase font-bold tracking-tighter transition-colors"
                    >
                        {showHistory ? '[ CLOSE ARCHIVES ]' : `[ VIEW ${history.length} PREVIOUS SITREPS ]`}
                    </button>
                 )}
              </div>

              {showHistory && user && (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    {history.map((h, i) => (
                        <button 
                            key={i}
                            onClick={() => { setReport(h.report); setShowHistory(false); setQuery(h.query); }}
                            className="bg-slate-900/50 hover:bg-slate-900 border border-slate-700/50 hover:border-blue-500/50 p-4 rounded-xl text-left transition-all group"
                        >
                            <div className="flex items-center gap-2 mb-2 text-[#334155]">
                                <Clock size={12} />
                                <span className="text-[9px] font-mono uppercase tracking-widest">
                                    {h.timestamp?.toDate ? h.timestamp.toDate().toLocaleString() : 'Recent Session'}
                                </span>
                            </div>
                            <p className="text-xs text-slate-300 line-clamp-2 font-medium leading-relaxed group-hover:text-white">{h.query}</p>
                        </button>
                    ))}
                 </div>
              )}

              <div className="relative">
                  <input 
                      type="text" 
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
                      placeholder="Query Ground Truth (e.g., Effect of DRC border trade on Rubavu stability?)"
                      className="w-full bg-slate-900 border border-slate-600 rounded-xl py-4 pl-6 pr-16 text-lg text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 transition-all"
                      disabled={loading}
                  />
                  <button 
                      onClick={handleAnalyze}
                      disabled={!query.trim() || loading}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 bg-purple-600 hover:bg-purple-500 text-white p-2.5 rounded-lg transition-colors disabled:opacity-50"
                  >
                      {loading ? <Sparkles className="animate-spin" size={20} /> : <Send size={20} />}
                  </button>
              </div>
              
              <div className="flex items-center gap-4">
                  <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest">Analysis Protocol:</span>
                  <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-700">
                      <button 
                          onClick={() => setIsDeepMode(false)}
                          className={`px-4 py-1.5 rounded text-[10px] font-black uppercase transition-all ${!isDeepMode ? 'bg-slate-700 text-white' : 'text-slate-500 hover:text-slate-300'}`}
                      >
                          Tactical (Fast)
                      </button>
                      <button 
                          onClick={() => setIsDeepMode(true)}
                          className={`px-4 py-1.5 rounded text-[10px] font-black uppercase transition-all ${isDeepMode ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
                      >
                          Deep Research (ISO Grounded)
                      </button>
                  </div>
              </div>
          </div>
      </div>

      <div ref={reportContainerRef} className="print:w-full">
          {loading ? (
             <div className="flex flex-col items-center justify-center py-20 text-center space-y-6 bg-slate-800/50 rounded-xl border border-dashed border-slate-700">
                <div className="relative">
                    <div className="w-24 h-24 border-4 border-slate-700 border-t-purple-500 rounded-full animate-spin"></div>
                    {isDeepMode && <BrainCircuit className="absolute inset-0 m-auto text-purple-400 animate-pulse" size={32} />}
                </div>
                <div>
                    <h3 className="text-2xl font-bold text-white mb-2">
                        {isDeepMode ? "MugiSolo is Deep-Scanning Ground Truth..." : "MugiSolo is Synthesizing SitRep..."}
                    </h3>
                    <p className="text-slate-500 uppercase tracking-[0.2em] text-[10px] font-mono">
                        {isDeepMode ? "PHASE 5: REAL-TIME SEARCH & ISO LINK ANALYSIS" : "PHASE 2: INTEL CROSS-REFERENCE"}
                    </p>
                </div>
             </div>
          ) : report ? (
             <div>
                <div className="flex justify-end gap-3 mb-4 print:hidden">
                    <button onClick={handleDownloadPDF} className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors text-sm font-medium">
                        <Download size={16} /> Download SitRep PDF
                    </button>
                    <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors text-sm font-medium">
                        <Printer size={16} /> Print
                    </button>
                </div>

                <div ref={contentRef} id="report-content" className="bg-white text-slate-900 rounded-xl shadow-2xl overflow-hidden border border-slate-200">
                    <div className="bg-[#1e1b4b] text-white p-8 md:p-12 border-b-4 border-purple-600 relative overflow-hidden">
                        <div className="relative z-10">
                            <div className="flex items-center gap-3 mb-4 text-purple-300 text-xs font-bold uppercase tracking-[0.2em]">
                                <History size={14} /> 
                                <span>NYAYO V1 Strategic Intelligence // Operational Assessment</span>
                            </div>
                            <h1 className="text-3xl md:text-5xl font-bold font-serif leading-tight mb-6">
                                {safeRender(report.title)}
                            </h1>
                            <div className="bg-white/10 backdrop-blur-md p-6 rounded-lg border border-white/10">
                                <h3 className="text-sm font-bold text-purple-300 uppercase mb-2">Executive Summary</h3>
                                <p className="text-white/90 text-lg leading-relaxed font-sans">
                                    {safeRender(report.executiveSummary)}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="p-8 md:p-12 bg-[#f8fafc] grid grid-cols-1 lg:grid-cols-12 gap-12">
                        <div className="lg:col-span-7 space-y-10">
                            <div>
                                <h3 className="flex items-center gap-3 text-xl font-bold text-[#1e1b4b] mb-6 border-b border-slate-300 pb-3">
                                    <BookOpen className="text-purple-600" /> Strategic Synthesis (SitRep)
                                </h3>
                                <div className="prose prose-lg text-slate-700 leading-8 font-serif">
                                    <p className="whitespace-pre-line">
                                        {safeRender(report.strategicSynthesis)}
                                    </p>
                                </div>
                            </div>
                            <div className="bg-purple-50 p-8 rounded-xl border border-purple-100">
                                <h3 className="flex items-center gap-3 text-lg font-bold text-purple-900 mb-4">
                                    <Sparkles size={20} className="text-purple-600" /> Final Strategic Verdict
                                </h3>
                                <p className="text-purple-800 text-lg font-medium italic leading-relaxed">
                                    "{safeRender(report.conclusion)}"
                                </p>
                            </div>
                        </div>

                        <div className="lg:col-span-5 space-y-6">
                            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-2">Voices from the Council</h3>
                            {Array.isArray(report.councilVoices) && report.councilVoices.map((voice: any, idx: number) => (
                                <div key={idx} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow relative group break-inside-avoid">
                                    <div className="flex items-center gap-2 mb-3">
                                        <User size={16} className="text-slate-400" />
                                        <span className="text-sm font-bold text-slate-900 uppercase">{safeRender(voice.strategist)}</span>
                                    </div>
                                    <div className="mb-4">
                                        <Quote size={20} className="text-purple-300 mb-2" />
                                        <p className="text-slate-600 italic font-serif text-lg leading-snug">"{safeRender(voice.quote)}"</p>
                                    </div>
                                    <div className="bg-slate-50 p-3 rounded text-sm text-slate-700 border border-slate-100">
                                        <span className="font-bold text-purple-700 text-xs uppercase block mb-1">Application</span>
                                        {safeRender(voice.application)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="bg-slate-100 p-4 text-center border-t border-slate-200 text-slate-500 text-xs font-mono uppercase">
                        Generated by NYAYO V1 Strategic Intel // KDF/NSIS Intelligence Branch • {new Date().toLocaleDateString()}
                    </div>
                </div>
             </div>
          ) : (
             <div className="h-64 flex flex-col items-center justify-center text-slate-600 border-2 border-dashed border-slate-700/50 rounded-xl bg-slate-800/30">
                 <Scroll size={48} className="mb-4 opacity-20" />
                 <p className="text-lg font-medium text-slate-500">Awaiting Hyper-Local Query...</p>
             </div>
          )}
      </div>
    </div>
  );
};