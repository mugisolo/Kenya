
import React, { useState, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PEPProfile, PoliticalDossier } from '../types';
import { getConstituencyProfile } from '../data/parliamentaryData';
import { KENYA_TOP_STRATEGIC_ACTORS, KENYA_POLITICAL_PEPS } from '../data/seedData';
import { generatePoliticalStrategy, extractPEPsFromFiles, generateGlobalRecommendations } from '../services/geminiService';
import { addParliamentaryToDb, deleteParliamentaryFromDb, seedDatabase, deduplicatePEPs } from '../services/firestoreService';
import { loginWithGoogle, auth } from '../services/authService';
import { PARLIAMENT_INTEL_BATCH_1 } from '../data/intelBatch';
import { seedEALAHistoricalPEPs } from '../services/ealaSeeder';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { 
  Search, Users, Filter, Briefcase, UserCheck, X, Activity, 
  BookOpen, History, Award, Zap, FileText, AlertTriangle, 
  GraduationCap, Heart, Newspaper, Target, Crosshair, TrendingDown, MessageCircle,
  BrainCircuit, Sparkles, Lock, Plus, Upload, Trash2, Shield
} from 'lucide-react';

interface PEPAnalyticsProps {
  peps: PEPProfile[];
}

export const PEPAnalytics: React.FC<PEPAnalyticsProps> = ({ peps }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterParty, setFilterParty] = useState<string>('All');
  const [filterCountry, setFilterCountry] = useState<string>('All');
  const [selectedPEP, setSelectedPEP] = useState<PEPProfile | null>(null);
  const [politicalDossier, setPoliticalDossier] = useState<PoliticalDossier | null>(null);
  
  // Admin State
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [ingestMode, setIngestMode] = useState<'form' | 'json' | 'batch'>('form');

  const handleBatchSeed = async (batch: 'intel1' | 'top100') => {
    setIsExtracting(true);
    try {
        const data = batch === 'intel1' ? PARLIAMENT_INTEL_BATCH_1 : KENYA_TOP_STRATEGIC_ACTORS;
        let count = 0;
        for (const item of data) {
            const pep: PEPProfile = {
                ...item,
                id: item.id || `seed-${Date.now()}-${Math.random()}`,
                country: item.country || 'Kenya',
                sentimentScore: item.sentimentScore || 50,
                mentions: item.mentions || 0,
                confidence: item.confidence || '[LABDA — TIER 3]'
            };
            await addParliamentaryToDb(pep);
            count++;
        }
        alert(`Successfully synchronized ${count} nodes with the central ledger.`);
        setIsAddModalOpen(false);
    } catch (err) {
        alert("Synchronization failure: " + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
        setIsExtracting(false);
    }
  };
  const [jsonInput, setJsonInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedReviewData, setExtractedReviewData] = useState<any[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newCandidate, setNewCandidate] = useState({
    name: '',
    constituency: '',
    country: 'Kenya',
    party: 'UDA',
    category: 'Executive' as any,
    rank: '',
    clearance: ''
  });
  
  // AI Strategy State
  const [aiReport, setAiReport] = useState<{ grandStrategy: string; sitRep: string } | null>(null);
  const [isGeneratingStrategy, setIsGeneratingStrategy] = useState(false);
  const [globalRecommendations, setGlobalRecommendations] = useState<{ moves: { title: string; logic: string; impact: string }[]; summary: string } | null>(null);
  const [isGeneratingRecommendations, setIsGeneratingRecommendations] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState<{ current: number; total: number; stage: string } | null>(null);
  const [isDeepMode, setIsDeepMode] = useState(false);

  // Auto-enable admin mode for authorized users
  React.useEffect(() => {
    if (auth.currentUser && (auth.currentUser.email?.endsWith('.gov.ke') || auth.currentUser.email === 'mugisolo@gmail.com')) {
      setIsAdminMode(true);
    }
  }, []);

  // Auto-generate recommendations when PEPs change and no recommendations exist
  React.useEffect(() => {
    if (peps.length > 0 && !globalRecommendations && !isGeneratingRecommendations) {
      generateGlobalAdvice();
    }
  }, [peps.length]);

  const filteredPEPs = useMemo(() => {
    return peps.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            p.constituency.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesParty = filterParty === 'All' || p.party === filterParty;
      const matchesCountry = filterCountry === 'All' || p.country === filterCountry;
      return matchesSearch && matchesParty && matchesCountry;
    });
  }, [peps, searchTerm, filterParty, filterCountry]);

  const handleJsonIngest = async () => {
    try {
        const data = JSON.parse(jsonInput);
        if (!Array.isArray(data)) throw new Error("Input must be a JSON array.");
        
        for (const item of data) {
            const pep: PEPProfile = {
                id: `json-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                name: item.name || 'Unknown',
                constituency: item.constituency || 'National',
                country: item.country || 'Rwanda',
                party: item.party || 'Independent',
                category: item.category || 'Constituency',
                sentimentScore: item.sentimentScore || 50,
                mentions: item.mentions || 0,
                confidence: item.confidence || '[TIER 3 — PROBABLE]',
                intelligenceDossier: item.intelligenceDossier
            };
            await addParliamentaryToDb(pep);
        }
        alert(`Ingested ${data.length} records successfully.`);
        setIsAddModalOpen(false);
        setJsonInput('');
    } catch (err) {
        alert(`Ingestion failed: ${err instanceof Error ? err.message : 'Invalid JSON format'}`);
    }
  };

  const handleRowClick = async (pep: PEPProfile) => {
    setSelectedPEP(pep);
    const profile = getConstituencyProfile(pep.constituency, pep.name, pep.party) as any;
    setPoliticalDossier(profile);
    
    // Reset and Trigger AI Strategy
    setAiReport(null);
    setIsGeneratingStrategy(true);
    
    try {
      const context = `
        Region: ${profile.region}. 
        Strategic Constraints: ${profile.politicalStrategy.keyChallenges.join(', ')}. 
        Socio-Econ: ${profile.socioEconomic.primaryActivity}, Poverty: ${profile.socioEconomic.povertyIndex}.
        Historical Power: Previous winner was ${profile.historical.previousWinner}.
      `;
      
      const report = await generatePoliticalStrategy(
        pep.name,
        pep.party,
        pep.constituency,
        context
      );
      setAiReport(report);
    } catch {
      // Error handling is implicit (stays null)
    } finally {
      setIsGeneratingStrategy(false);
    }
  };

  const handleClosePanel = () => {
    setSelectedPEP(null);
    setPoliticalDossier(null);
    setAiReport(null);
  };

  // --- Admin Functions ---

  const handleAdminToggle = () => {
    if (isAdminMode) {
        setIsAdminMode(false);
    } else {
        setIsPasswordModalOpen(true);
    }
  };

  const verifyPassword = async () => {
      if (passwordInput === '917846') {
          try {
              // Ensure user is logged in for Firestore Rules to pass
              if (!auth.currentUser) {
                  await loginWithGoogle();
              }
              
              if (auth.currentUser?.email?.endsWith('.gov.rw') || auth.currentUser?.email === 'mugisolo@gmail.com') {
                  setIsAdminMode(true);
                  setIsPasswordModalOpen(false);
                  setPasswordInput('');
              } else {
                  alert(`Access Denied: ${auth.currentUser?.email} is not authorized for administrative operations. Must use @gov.rw domain.`);
                  setIsPasswordModalOpen(false);
              }
          } catch (err) {
              console.error("Auth failed", err);
              alert("Authentication failed. Administrative mode could not be enabled.");
          }
      } else {
          alert('Incorrect Intelligence Clearance Password.');
          setPasswordInput('');
      }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this PEP?')) {
        try {
            await deleteParliamentaryFromDb(id);
            if (selectedPEP?.id === id) {
                handleClosePanel();
            }
        } catch {
            alert("Delete failed: Check permissions.");
        }
    }
  };

  const handleAddCandidate = async () => {
    // Generate mock stats for the new PEP
    const sentimentScore = Math.floor(Math.random() * 60) + 20;
    const influenceIndex = Math.floor(Math.random() * 40) + 5;
    const mentions = Math.floor(Math.random() * 5000) + 500;
    
    const pep: any = {
        id: `nc-${Date.now()}`,
        name: newCandidate.name,
        constituency: newCandidate.constituency,
        country: newCandidate.country,
        party: newCandidate.party,
        category: newCandidate.category,
        rank: newCandidate.rank,
        clearance: newCandidate.clearance,
        sentimentScore,
        influenceIndex,
        mentions
    };

    try {
        await addParliamentaryToDb(pep);
        setIsAddModalOpen(false);
        setNewCandidate({ 
            name: '', 
            constituency: '', 
            country: 'Kenya', 
            party: 'UDA', 
            category: 'Executive',
            rank: '',
            clearance: ''
        });
    } catch {
        alert("Upload failed: Check permissions.");
    }
  };

  const handleBulkUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleDeduplicate = async () => {
    await deduplicatePEPs(peps);
  };

  const handleSeedParliament = async () => {
    if (window.confirm("Ingest Kenya Political PEP Intelligence into Grid?")) {
        try {
            await seedDatabase([], KENYA_POLITICAL_PEPS);
        } catch {
            alert("Seeding failed. Check permissions.");
        }
    }
  };

  const handleSeedTop100 = async () => {
      if (window.confirm("Load Top Strategic Actors Intelligence onto Grid?")) {
          try {
              await seedDatabase([], KENYA_TOP_STRATEGIC_ACTORS);
          } catch {
              alert("Seeding failed. Check permissions.");
          }
      }
  };

  const handleSeedIntelBatch = async () => {
    if (window.confirm('Ingest Batch 1 Intelligence Dossiers from the 11th Parliament Document?')) {
        try {
            setExtractionProgress({ current: 0, total: PARLIAMENT_INTEL_BATCH_1.length, stage: 'Ingesting Dossiers' });
            let i = 0;
            for (const pep of PARLIAMENT_INTEL_BATCH_1) {
                await addParliamentaryToDb(pep);
                i++;
                setExtractionProgress({ current: i, total: PARLIAMENT_INTEL_BATCH_1.length, stage: 'Ingesting Dossiers' });
            }
            alert(`Intelligence Ingestion Complete: ${PARLIAMENT_INTEL_BATCH_1.length} dossiers added to the grid.`);
        } catch (error) {
            console.error(error);
            alert("Ingestion failed: Authentication or rule violations detected.");
        } finally {
            setExtractionProgress(null);
        }
    }
  };

  const handleSeedEALA = async () => {
    if (window.confirm('Ingest EALA Historical Ledger (240 Entities) into the Intelligence Node?')) {
        try {
            setExtractionProgress({ current: 0, total: 240, stage: 'Synchronizing EALA Ledger' });
            await seedEALAHistoricalPEPs();
            alert('EALA Historical Ledger Synchronized. 240 Regional Entities indexed.');
        } catch (error) {
            console.error(error);
            alert("Sync failed: Check protocol permissions.");
        } finally {
            setExtractionProgress(null);
        }
    }
  };

  const generateGlobalAdvice = async () => {
    if (peps.length === 0) return;
    setIsGeneratingRecommendations(true);
    try {
        const advice = await generateGlobalRecommendations(peps as any, isDeepMode);
        if (advice && advice.moves) {
            setGlobalRecommendations(advice);
        }
    } catch (err) {
        console.error(err);
    } finally {
        setIsGeneratingRecommendations(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const pdfs = files.filter(f => f.type === 'application/pdf' || f.type.startsWith('image/'));
    const csvs = files.filter(f => f.name.endsWith('.csv'));

    if (pdfs.length > 0) {
        setIsExtracting(true);
        setExtractionProgress({ current: 0, total: pdfs.length, stage: 'Awaiting Intelligence Grounding' });
        try {
            const fileDataList = await Promise.all(pdfs.map(async (file, idx) => {
                return new Promise<{ data: string, mimeType: string }>((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        const base64 = (reader.result as string).split(',')[1];
                        setExtractionProgress({ current: idx + 1, total: pdfs.length, stage: `Reading Document ${idx + 1}...` });
                        resolve({ data: base64, mimeType: file.type });
                    };
                    reader.readAsDataURL(file);
                });
            }));

            setExtractionProgress({ current: 1, total: 1, stage: 'Gemini 1.5 Pro Analyzing Dossiers...' });
            const extracted = await extractPEPsFromFiles(fileDataList);
            if (extracted && extracted.length > 0) {
                setExtractedReviewData(extracted);
            } else {
                alert("AI could not extract any recognizable PEP data from the provided documents.");
            }
        } catch (err) {
            console.error(err);
            alert("Intelligent extraction failed. Protocol error.");
        } finally {
            setIsExtracting(false);
            setExtractionProgress(null);
        }
    }

    if (csvs.length > 0) {
        const file = csvs[0];
        const reader = new FileReader();
        reader.onload = async (event) => {
            const text = event.target?.result as string;
            try {
                const lines = text.split('\n');
                const newCandidates: PEPCandidate[] = [];
                lines.forEach((line, index) => {
                    if (index === 0) return;
                    const [name, constituency, party, category] = line.split(',').map(s => s.trim());
                    if (name && constituency) {
                        newCandidates.push({
                            id: `bulk-${Date.now()}-${index}`,
                            name,
                            constituency,
                            party: party || 'Independent',
                            category: (category as any) || 'Constituency',
                            sentimentScore: Math.floor(Math.random() * 60) + 20,
                            mentions: Math.floor(Math.random() * 5000) + 500
                        });
                    }
                });
                if (newCandidates.length > 0) {
                    for (const cand of newCandidates) await addParliamentaryToDb(cand);
                    alert(`Successfully imported ${newCandidates.length} PEPs.`);
                }
            } catch {
                alert("CSV Parse Error.");
            }
        };
        reader.readAsText(file);
    }
    e.target.value = '';
  };

  const handleConfirmExtraction = async () => {
    if (!extractedReviewData) return;
    
    try {
        for (const item of extractedReviewData) {
            const pep: any = {
                id: `ai-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                name: item.name || 'Unknown Entity',
                constituency: item.constituency || 'National Perspective',
                party: item.party || 'Independent',
                category: item.category || 'Constituency',
                sentimentScore: item.sentimentScore || 50,
                mentions: item.mentions || 100,
                confidence: item.confidence || '[TIER 4 — HIGHLY PROBABLE]',
                intelligenceDossier: item.intelligenceDossier || 'Preliminary intelligence synthesized from documentation.'
            };
            await addParliamentaryToDb(pep);
        }
        alert(`Successfully processed ${extractedReviewData.length} records. Merges were applied where identities matched.`);
        setExtractedReviewData(null);
    } catch {
        alert("Batch ingestion failed. Check encryption/permission state.");
    }
  };

  // -- Statistics Calculation --
  const totalPEPs = peps.length;
  
  const partyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    peps.forEach(p => {
      counts[p.party] = (counts[p.party] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [peps]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    peps.forEach(p => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [peps]);

  // Colors for charts
  const COLORS = {
    'UDA': '#FAD201', // Kenya Yellow
    'ODM': '#F97316', // Orange
    'Wiper': '#A855F7', // Purple
    'ANC': '#22C55E', // Green
    'Jubilee': '#EF4444', // Red
    'Independent': '#94A3B8', // Slate
    'AZIMIO': '#3B82F6', // Blue
    'FORD-K': '#10B981', // Emerald
    'Other': '#64748B'
  };

  const getPartyColor = (party: string) => {
    if (party === 'UDA') return COLORS['UDA'];
    if (party === 'ODM') return COLORS.ODM;
    if (party === 'Wiper') return COLORS.Wiper;
    if (party === 'Independent') return COLORS.Independent;
    if (party === 'AZIMIO') return COLORS.AZIMIO;
    if (party === 'Jubilee') return COLORS.Jubilee;
    if (party === 'ANC') return COLORS.ANC;
    if (party === 'FORD-K') return COLORS['FORD-K'];
    return COLORS.Other;
  };

  // Prepare Stacked Bar Chart Data for Historical Results
  const stackedBarData = useMemo(() => {
    if (!politicalDossier?.politicalTrend) return [];
    return politicalDossier.politicalTrend.map(trend => {
        const dataPoint: any = { year: trend.year };
        if (trend.results) {
            trend.results.forEach(r => {
                dataPoint[r.party] = r.percentage;
            });
        }
        return dataPoint;
    });
  }, [politicalDossier]);

  return (
    <div className="space-y-8 animate-fade-in relative">
      {/* Top Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        <div className="bg-slate-800 p-5 md:p-8 rounded-xl border border-slate-700 transition-all active:scale-[0.98]">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-400 text-xs md:text-base font-medium mb-1 md:mb-2">Monitored PEPs</p>
              <h3 className="text-2xl md:text-4xl font-bold text-white">{totalPEPs}</h3>
            </div>
            <div className="p-3 md:p-4 bg-[#00A1DE]/10 rounded-lg text-[#00A1DE]">
              <Users size={20} className="md:w-7 md:h-7" />
            </div>
          </div>
          <p className="text-[10px] text-slate-500 mt-3 md:mt-4">Intelligence Node Tracking</p>
        </div>

        <div className="bg-slate-800 p-5 md:p-8 rounded-xl border border-slate-700 transition-all active:scale-[0.98]">
           <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-400 text-xs md:text-base font-medium mb-1 md:mb-2">Leading Intel</p>
              <h3 className="text-2xl md:text-4xl font-bold text-[#FAD201] truncate max-w-[120px] sm:max-w-none">{partyCounts[0]?.name || 'N/A'}</h3>
            </div>
            <div className="p-3 md:p-4 bg-[#FAD201]/10 rounded-lg text-[#FAD201]">
              <Briefcase size={20} className="md:w-7 md:h-7" />
            </div>
          </div>
          <p className="text-[10px] text-slate-500 mt-3 md:mt-4">{partyCounts[0]?.value} entities identified</p>
        </div>

        <div className="bg-slate-800 p-5 md:p-8 rounded-xl border border-slate-700 sm:col-span-2 lg:col-span-1 transition-all active:scale-[0.98]">
           <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-400 text-xs md:text-base font-medium mb-1 md:mb-2">High Exposure Units</p>
              <h3 className="text-2xl md:text-4xl font-bold text-[#20603D]">
                {totalPEPs > 0 ? Math.round(((categoryCounts.find(c => c.name === 'Executive' || c.name === 'Judiciary')?.value || 0) / totalPEPs) * 100) : 0}%
              </h3>
            </div>
            <div className="p-3 md:p-4 bg-[#20603D]/10 rounded-lg text-[#20603D]">
              <UserCheck size={20} className="md:w-7 md:h-7" />
            </div>
          </div>
          <p className="text-[10px] text-slate-500 mt-3 md:mt-4">Executive & Judiciary branches</p>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Strategic Guidance Panel */}
        <div className="lg:col-span-2">
            <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden shadow-lg">
                <div className="p-4 md:p-6 border-b border-slate-700 bg-slate-900/50 flex flex-wrap justify-between items-center gap-3 md:gap-4">
                    <div className="flex items-center gap-2 md:gap-3">
                        <BrainCircuit className="text-purple-400 w-5 h-5 md:w-6 md:h-6" />
                        <div>
                            <h3 className="text-white font-bold uppercase tracking-wider text-xs md:text-sm">Strategic Recommendations</h3>
                            <p className="text-slate-500 text-[10px] mt-0.5">Synthesis Mind Collective Advice</p>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-4 md:gap-6 w-full sm:w-auto justify-between sm:justify-end">
                        <div className="flex items-center gap-2 bg-slate-800/50 p-1 rounded-lg border border-slate-700">
                            <button 
                                onClick={() => setIsDeepMode(false)}
                                className={`px-3 md:px-4 py-1.5 md:py-2 rounded-md text-[9px] md:text-[10px] font-black uppercase tracking-tighter transition-all ${!isDeepMode ? 'bg-slate-700 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
                            >
                                Fast
                            </button>
                            <button 
                                onClick={() => setIsDeepMode(true)}
                                className={`px-3 md:px-4 py-1.5 md:py-2 rounded-md text-[9px] md:text-[10px] font-black uppercase tracking-tighter transition-all flex items-center gap-1.5 md:gap-2 ${isDeepMode ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
                            >
                                <Zap size={10} className={isDeepMode ? 'text-yellow-400' : ''} /> Deep
                            </button>
                        </div>

                        {totalPEPs > 0 && !globalRecommendations && !isGeneratingRecommendations && (
                            <button 
                                onClick={generateGlobalAdvice}
                                className="bg-[#00A1DE] hover:bg-[#00A1DE]/80 text-white px-4 md:px-5 py-2 md:py-2.5 rounded-lg text-[10px] md:text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#00A1DE]/20 flex items-center gap-1.5 md:gap-2"
                            >
                                <Sparkles size={12} className="md:w-3.5 md:h-3.5" /> Calculate
                            </button>
                        )}
                    </div>
                </div>
                
                <div className="p-5 md:p-8">
                    {!globalRecommendations && !isGeneratingRecommendations && (
                        <div className="flex flex-col items-center justify-center py-12 text-center space-y-4">
                            <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center border border-slate-700 opacity-50">
                                <Target className="text-slate-600" size={32} />
                            </div>
                            <div className="max-w-md">
                                <h4 className="text-slate-300 font-bold uppercase text-xs tracking-widest">Awaiting Command Input</h4>
                                <p className="text-slate-600 text-sm mt-2">Analysis engine requires the "Calculate Strategy" command to synthesize political clusters and feasibility ratings. {isDeepMode ? "Deep Mode will activate external grounding." : "Fast Mode provides immediate synthesis."}</p>
                            </div>
                        </div>
                    )}

                    {isGeneratingRecommendations && (
                        <div className="flex flex-col items-center justify-center py-20 space-y-6">
                            <div className="relative">
                                <BrainCircuit className="text-purple-500 animate-pulse" size={64} />
                                <motion.div 
                                    className="absolute inset-0 border-2 border-purple-500/20 rounded-full"
                                    animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
                                    transition={{ duration: 2, repeat: Infinity }}
                                />
                            </div>
                            <div className="text-center">
                                <p className="text-white font-bold uppercase tracking-widest text-sm">
                                    {isDeepMode ? "Synthesizing Power Calculus (Deep Mode)..." : "Drafting Tactical Summary (Fast Mode)..."}
                                </p>
                                <p className="text-slate-500 text-xs mt-2 uppercase tracking-[0.2em]">
                                    {isDeepMode ? "Phase 4: Grounding with Google Search Intelligence" : "Phase 2: Local Cluster Analysis"}
                                </p>
                            </div>
                        </div>
                    )}

                    {globalRecommendations && (
                        <div className="space-y-8">
                            <div className="p-6 bg-slate-900/50 border border-slate-700 rounded-xl">
                                <p className="text-slate-300 text-sm italic leading-relaxed">
                                    "{globalRecommendations.summary}"
                                </p>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                {globalRecommendations?.moves?.map((move, idx) => (
                                    <div key={idx} className="bg-slate-700/30 p-5 rounded-lg border border-slate-700 flex flex-col h-full border-l-4 border-l-purple-500">
                                        <h5 className="text-white font-bold text-sm uppercase tracking-wide mb-3 flex items-center gap-2">
                                            <div className="w-6 h-6 bg-purple-500 rounded flex items-center justify-center text-[10px] text-white font-black">{idx + 1}</div>
                                            {move.title}
                                        </h5>
                                        <p className="text-slate-400 text-xs mb-4 flex-grow italic leading-relaxed">
                                            "{move.logic}"
                                        </p>
                                        <div className="mt-auto pt-4 border-t border-slate-600">
                                            <p className="text-[10px] uppercase font-black text-purple-400 tracking-widest mb-1">Projected Impact</p>
                                            <p className="text-slate-200 text-xs">{move.impact}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <button 
                                onClick={() => setGlobalRecommendations(null)}
                                className="text-slate-500 hover:text-slate-300 text-[10px] uppercase font-bold tracking-widest flex items-center gap-2 transition-colors mx-auto"
                            >
                                <History size={12} /> Clear Assessment
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>

        {/* Party Distribution Chart */}
        <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 flex flex-col">
          <h3 className="text-xl font-semibold text-white mb-8">Base Influence Distribution</h3>
          <div className="flex-grow min-h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={partyCounts}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={120}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {Array.isArray(partyCounts) && partyCounts.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={getPartyColor(entry.name)} />
                  ))}
                </Pie>
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }}
                  itemStyle={{ color: '#f1f5f9' }}
                />
                <Legend verticalAlign="bottom" height={36} wrapperStyle={{fontSize: '14px'}}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Bar Chart */}
        <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 flex flex-col">
          <h3 className="text-xl font-semibold text-white mb-8">PEP Category Breakdown</h3>
          <div className="flex-grow min-h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryCounts} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
                <XAxis type="number" stroke="#94a3b8" />
                <YAxis dataKey="name" type="category" stroke="#e2e8f0" width={120} tick={{fontSize: 14}} />
                <RechartsTooltip 
                   cursor={{fill: '#1e293b'}}
                   contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }}
                />
                <Bar dataKey="value" fill="#3B82F6" radius={[0, 4, 4, 0]} barSize={50}>
                  {Array.isArray(categoryCounts) && categoryCounts.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.name === 'Executive' ? '#F472B6' : '#60A5FA'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Data Table Section */}
      {extractionProgress && (
        <div className="fixed bottom-8 right-8 z-[200] max-w-sm w-full animate-in slide-in-from-bottom-5">
            <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-2xl relative overflow-hidden">
                <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-2">
                        <Activity className="text-blue-400 animate-pulse" size={18} />
                        <span className="text-white font-bold text-xs uppercase tracking-widest">Tactical Ingestion Active</span>
                    </div>
                    <span className="text-slate-500 text-[10px] font-mono">{Math.round((extractionProgress.current / extractionProgress.total) * 100)}%</span>
                </div>
                
                <div className="space-y-4">
                    <div className="h-1.5 bg-slate-800 rounded-full w-full overflow-hidden">
                        <motion.div 
                            className="h-full bg-blue-500" 
                            initial={{ width: 0 }}
                            animate={{ width: `${(extractionProgress.current / extractionProgress.total) * 100}%` }}
                        />
                    </div>
                    <p className="text-slate-400 text-xs italic">
                        {extractionProgress.stage}
                    </p>
                </div>
                
                {/* Background pulse effect */}
                <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-transparent via-blue-500/50 to-transparent"></div>
            </div>
        </div>
      )}

      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <div className="p-4 md:p-8 border-b border-slate-700 flex flex-col xl:flex-row justify-between items-center gap-6">
          <h3 className="text-lg md:text-xl font-semibold text-white w-full xl:w-auto">Active PEP Directory</h3>
          
          <div className="flex flex-col sm:flex-row flex-wrap items-center gap-4 w-full xl:w-auto">
             
             {/* Admin Controls */}
             {isAdminMode && (
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <button 
                        onClick={handleDeduplicate}
                        className="flex-1 sm:flex-none bg-yellow-600 hover:bg-yellow-500 text-white px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-2 transition-colors"
                    >
                        <Activity size={14} /> Sanitise
                    </button>
                    <button 
                        onClick={() => setIsAddModalOpen(true)}
                        className="flex-1 sm:flex-none bg-green-600 hover:bg-green-500 text-white px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-2 transition-colors"
                    >
                        <Plus size={14} /> Add
                    </button>
                    <button 
                        onClick={handleBulkUploadClick}
                        disabled={isExtracting}
                        className="flex-1 sm:flex-none bg-slate-700 hover:bg-slate-600 text-slate-200 px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                    >
                        {isExtracting ? (
                            <Activity className="animate-spin" size={14} />
                        ) : (
                            <Upload size={14} />
                        )}
                        {isExtracting ? 'Extracting...' : 'Bulk Ingest'}
                        <input 
                            type="file" 
                            ref={fileInputRef} 
                            onChange={handleFileChange} 
                            multiple
                            accept=".csv,.pdf,image/*" 
                            className="hidden" 
                        />
                    </button>
                    <button 
                        onClick={handleSeedTop100}
                        className="flex-1 sm:flex-none bg-purple-600 hover:bg-purple-500 text-white px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-2 transition-colors"
                    >
                        <Zap size={14} /> Seed 100
                    </button>
                    <button 
                        onClick={handleSeedParliament}
                        className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-2 transition-colors"
                    >
                        <Target size={14} /> Seed Parliament
                    </button>
                    <button 
                        onClick={handleSeedEALA}
                        className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-500 text-white px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-2 transition-colors"
                    >
                        <History size={14} /> Sync EALA
                    </button>
                </div>
             )}

             <div className="h-4 w-px bg-slate-700 hidden sm:block"></div>

             {/* Search */}
             <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-500" size={16} />
                <input 
                  type="text" 
                  placeholder="Search name or entity..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-slate-900 border border-slate-700 text-sm rounded-lg pl-10 pr-4 py-2 text-slate-200 focus:outline-none focus:border-blue-500 w-full"
                />
             </div>
             
             {/* Filter & Admin Toggle */}
             <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="relative flex-grow">
                    <select 
                      value={filterCountry}
                      onChange={(e) => setFilterCountry(e.target.value)}
                      className="bg-slate-900 border border-slate-700 text-sm rounded-lg pl-3 pr-8 py-2 text-slate-200 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer w-full sm:w-auto min-w-[140px]"
                    >
                      <option value="All">All Nations</option>
                      {Array.from(new Set(peps.map(p => p.country || 'Kenya'))).sort().map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <Filter className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-500 pointer-events-none" size={12} />
                </div>
                <div className="relative flex-grow">
                    <select 
                      value={filterParty}
                      onChange={(e) => setFilterParty(e.target.value)}
                      className="bg-slate-900 border border-slate-700 text-sm rounded-lg pl-3 pr-8 py-2 text-slate-200 focus:outline-none focus:border-blue-500 appearance-none cursor-pointer w-full sm:w-auto min-w-[140px]"
                    >
                      <option value="All">All Affiliations</option>
                      {Array.isArray(partyCounts) && partyCounts.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                    </select>
                    <Filter className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-500 pointer-events-none" size={14} />
                </div>
                <button
                    onClick={handleAdminToggle}
                    className={`p-2 rounded-lg transition-all ${isAdminMode ? 'bg-red-500 text-white shadow-lg shadow-red-600/20' : 'bg-slate-900 text-slate-500 hover:text-slate-300 border border-slate-700'}`}
                    title="Toggle Admin Mode"
                >
                    {isAdminMode ? <Shield size={18} /> : <Lock size={18} />}
                </button>
             </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[700px]">
          {peps.length === 0 && !isAdminMode ? (
              <div className="p-10 md:p-20 text-center space-y-6">
                <div className="w-16 h-16 md:w-20 md:h-20 bg-slate-900 rounded-full flex items-center justify-center mx-auto border border-slate-700">
                    <Shield className="text-slate-600" size={32} />
                </div>
                <h4 className="text-lg md:text-xl font-bold text-white uppercase tracking-tighter">Sovereign Intelligence Ledger Empty</h4>
                <p className="text-slate-500 text-sm max-w-md mx-auto">Encryption protocols active. Data from the 11th Parliament Document has been mapped to current intelligence nodes but requires commander activation.</p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <button 
                       onClick={handleSeedIntelBatch}
                       className="bg-red-600 hover:bg-red-500 text-white px-5 py-3 rounded-lg font-black uppercase text-xs tracking-widest transition-all flex items-center justify-center gap-2"
                    >
                       <Shield size={16} /> Activate Parliament Intel
                    </button>
                    <button 
                       onClick={handleSeedEALA}
                       className="bg-blue-600 hover:bg-blue-500 text-white px-5 py-3 rounded-lg font-black uppercase text-xs tracking-widest transition-all flex items-center justify-center gap-2"
                    >
                       <History size={16} /> Sync EALA History
                    </button>
                    <button 
                       onClick={handleAdminToggle}
                       className="bg-slate-700 hover:bg-slate-600 text-white px-5 py-3 rounded-lg font-black uppercase text-xs tracking-widest transition-all"
                    >
                       Command Authorization
                    </button>
                </div>
              </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <table className="hidden md:table w-full text-left border-collapse">
                <thead className="bg-slate-900/50 text-slate-400 text-[10px] uppercase tracking-[0.2em] sticky top-0 z-10 backdrop-blur-md">
                  <tr className="border-b border-slate-700">
                    <th className="p-5 font-black border-b border-slate-700">PEP Entity</th>
                    <th className="p-5 font-black border-b border-slate-700">Country</th>
                    <th className="p-5 font-black border-b border-slate-700">Region / Theater</th>
                    <th className="p-5 font-black border-b border-slate-700">Intelligence Tier</th>
                    <th className="p-5 font-black border-b border-slate-700">Affiliation</th>
                    <th className="p-5 font-black border-b border-slate-700 w-32">Sentiment</th>
                    <th className="p-5 font-black border-b border-slate-700 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700 text-base">
                  {Array.isArray(filteredPEPs) && filteredPEPs.length > 0 ? (
                    filteredPEPs.map((pep) => (
                      <tr 
                        key={pep.id} 
                        onClick={() => handleRowClick(pep)}
                        className="hover:bg-slate-700/30 transition-colors group cursor-pointer"
                      >
                        <td className="p-5 text-slate-200 font-medium">
                           <div>{pep.name}</div>
                           <div className="text-sm text-slate-500 mt-1">{pep.category}</div>
                        </td>
                        <td className="p-5">
                            <span className="text-slate-300 font-bold text-xs uppercase tracking-tighter bg-slate-900 px-2 py-1 rounded border border-slate-700">
                                {pep.country || 'Rwanda'}
                            </span>
                        </td>
                        <td className="p-5 text-slate-400">{pep.constituency}</td>
                        <td className="p-5">
                           <span className={`text-[9px] font-black px-2 py-1 rounded border ${
                              pep.confidence?.includes('5') ? 'bg-green-500/10 text-green-400 border-green-500/50' :
                              pep.confidence?.includes('4') ? 'bg-blue-500/10 text-blue-400 border-blue-500/50' :
                              pep.confidence?.includes('3') ? 'bg-amber-500/10 text-amber-400 border-amber-500/50' :
                              pep.confidence?.includes('2') ? 'bg-orange-500/10 text-orange-400 border-orange-500/50' :
                              'bg-slate-700/50 text-slate-400 border-slate-600'
                           }`}>
                              {pep.confidence || '[TIER 3 — PROBABLE]'}
                           </span>
                        </td>
                        <td className="p-5">
                          <span 
                            className="px-3 py-1 rounded text-xs font-medium border"
                            style={{
                               borderColor: `${getPartyColor(pep.party)}40`,
                               backgroundColor: `${getPartyColor(pep.party)}20`,
                               color: getPartyColor(pep.party)
                            }}
                          >
                            {pep.party}
                          </span>
                        </td>
                        <td className="p-5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-slate-700 rounded-full w-16 overflow-hidden">
                              <div 
                                className={`h-full rounded-full ${
                                  pep.sentimentScore > 60 ? 'bg-green-500' : 
                                  pep.sentimentScore > 40 ? 'bg-yellow-500' : 'bg-red-500'
                                }`}
                                style={{ width: `${pep.sentimentScore}%` }}
                              ></div>
                            </div>
                            <span className="text-xs font-mono text-slate-500">{Math.round(pep.sentimentScore)}%</span>
                          </div>
                        </td>
                        <td className="p-5 text-right">
                          {isAdminMode ? (
                            <button 
                                onClick={(e) => handleDelete(e, pep.id)}
                                className="text-red-400 hover:text-red-300 hover:bg-red-500/20 p-2 rounded transition-colors"
                            >
                                <Trash2 size={18} />
                            </button>
                          ) : (
                            <span className="text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity text-sm font-medium">
                              File &rarr;
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="p-10 text-center text-slate-500">
                        No PEPs found matching your criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-slate-800">
                {Array.isArray(filteredPEPs) && filteredPEPs.length > 0 ? (
                  filteredPEPs.map((pep) => (
                    <div 
                      key={pep.id}
                      onClick={() => handleRowClick(pep)}
                      className="p-4 bg-slate-900/20 active:bg-slate-800 transition-colors"
                    >
                      <div className="flex justify-between items-start mb-3">
                         <div>
                            <h4 className="text-white font-bold">{pep.name}</h4>
                            <p className="text-xs text-slate-500 mt-0.5">{pep.constituency} • {pep.category}</p>
                         </div>
                         <span 
                            className="px-2 py-0.5 rounded text-[10px] font-black border"
                            style={{
                               borderColor: `${getPartyColor(pep.party)}40`,
                               backgroundColor: `${getPartyColor(pep.party)}20`,
                               color: getPartyColor(pep.party)
                            }}
                          >
                            {pep.party}
                          </span>
                      </div>
                      
                      <div className="flex items-center justify-between">
                         <div className="flex items-center gap-3">
                            <div className="flex flex-col">
                               <span className="text-[8px] text-slate-500 uppercase font-black tracking-widest">Sentiment</span>
                               <div className="flex items-center gap-2 mt-1">
                                  <div className="w-12 h-1 bg-slate-800 rounded-full overflow-hidden">
                                     <div 
                                        className={`h-full ${pep.sentimentScore > 60 ? 'bg-green-500' : pep.sentimentScore > 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
                                        style={{ width: `${pep.sentimentScore}%` }}
                                     />
                                  </div>
                                  <span className="text-[10px] font-mono text-slate-400">{Math.round(pep.sentimentScore)}%</span>
                               </div>
                            </div>
                         </div>
                         
                         <div className="flex items-center gap-2">
                            {isAdminMode && (
                              <button 
                                  onClick={(e) => handleDelete(e, pep.id)}
                                  className="text-red-400 p-2"
                              >
                                  <Trash2 size={16} />
                              </button>
                            )}
                            <span className="text-xs text-blue-500 font-bold uppercase tracking-widest">Open &rarr;</span>
                         </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-10 text-center text-slate-500 text-sm">
                    No PEPs found matching your criteria.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        <div className="p-5 border-t border-slate-700 bg-slate-900/30 text-sm text-slate-500 text-center">
          Showing {filteredPEPs.length} of {peps.length} monitored entities
        </div>
      </div>

      {/* Password Modal */}
      {isPasswordModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-sm w-full p-6 shadow-2xl">
                  <div className="flex justify-between items-center mb-6">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                          <Lock className="text-red-500" size={20} /> Access Authorization
                      </h3>
                      <button onClick={() => setIsPasswordModalOpen(false)} className="text-slate-500 hover:text-white">
                          <X size={20} />
                      </button>
                  </div>
                  <p className="text-slate-400 text-sm mb-4">Enter clearance code to enable administrative write capabilities.</p>
                  <input 
                    type="password"
                    placeholder="Clearance Code"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && verifyPassword()}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3 text-white focus:border-blue-500 outline-none mb-4"
                    autoFocus
                  />
                  <button 
                    onClick={verifyPassword}
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-lg transition-colors"
                  >
                    Authorize Access
                  </button>
              </div>
          </div>
      )}

      {/* Add PEP Modal */}
      {isAddModalOpen && (
        <>
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-full max-w-lg p-8 animate-in zoom-in-95">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-xl font-bold text-white flex items-center gap-2">
                            <Plus className="text-green-500" /> Register New PEP
                        </h3>
                        <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-white">
                            <X size={24} />
                        </button>
                    </div>
                    
                    <div className="flex border-b border-slate-700 mb-6">
                        <button 
                            onClick={() => setIngestMode('form')}
                            className={`px-4 py-2 text-sm font-bold ${ingestMode === 'form' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-500'}`}
                        >
                            Standard Register
                        </button>
                        <button 
                            onClick={() => setIngestMode('json')}
                            className={`px-4 py-2 text-sm font-bold ${ingestMode === 'json' ? 'text-red-400 border-b-2 border-red-400' : 'text-slate-500'}`}
                        >
                            JSON Intelligence Ingest
                        </button>
                        <button 
                            onClick={() => setIngestMode('batch')}
                            className={`px-4 py-2 text-sm font-bold ${ingestMode === 'batch' ? 'text-purple-400 border-b-2 border-purple-400' : 'text-slate-500'}`}
                        >
                            Bulk Ingest
                        </button>
                    </div>

                    {ingestMode === 'form' ? (
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">PEP Full Name</label>
                                <input 
                                    type="text" 
                                    className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                                    value={newCandidate.name}
                                    onChange={e => setNewCandidate({...newCandidate, name: e.target.value})}
                                    placeholder="e.g. Hon. Jane Doe"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">Entity / Institution / Constituency</label>
                                <input 
                                    type="text" 
                                    className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                                    value={newCandidate.constituency}
                                    onChange={e => setNewCandidate({...newCandidate, constituency: e.target.value})}
                                    placeholder="e.g. Ministry of Finance"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">Country</label>
                                    <select 
                                        className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                                        value={newCandidate.country}
                                        onChange={e => setNewCandidate({...newCandidate, country: e.target.value})}
                                    >
                                        <option value="Kenya">Kenya</option>
                                        <option value="Rwanda">Rwanda</option>
                                        <option value="Tanzania">Tanzania</option>
                                        <option value="Burundi">Burundi</option>
                                        <option value="Uganda">Uganda</option>
                                        <option value="South Sudan">South Sudan</option>
                                        <option value="Democratic Republic of Congo">DRC</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">Affiliation</label>
                                    <select 
                                        className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                                        value={newCandidate.party}
                                        onChange={e => setNewCandidate({...newCandidate, party: e.target.value})}
                                    >
                                        {Object.keys(COLORS).filter(k => k !== 'Other').map(p => (
                                            <option key={p} value={p}>{p}</option>
                                        ))}
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-slate-400 mb-1">Category</label>
                                    <select 
                                        className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                                        value={newCandidate.category}
                                        onChange={e => setNewCandidate({...newCandidate, category: e.target.value as any})}
                                    >
                                        <option value="Constituency">Constituency</option>
                                        <option value="Woman MP">Woman MP</option>
                                        <option value="Special Interest">Special Interest</option>
                                        <option value="Executive">Executive</option>
                                        <option value="Judiciary">Judiciary</option>
                                        <option value="Legislative Assembly">Legislative Assembly</option>
                                        <option value="Military Command">Military Command</option>
                                        <option value="Intelligence Services">Intelligence Services</option>
                                    </select>
                                </div>
                                {(newCandidate.category === 'Military Command' || newCandidate.category === 'Intelligence Services') && (
                                    <>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-400 mb-1">Service Rank</label>
                                            <input 
                                                type="text" 
                                                className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                                                value={newCandidate.rank}
                                                onChange={e => setNewCandidate({...newCandidate, rank: e.target.value})}
                                                placeholder="e.g. General, Director"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-400 mb-1">Clearance Level</label>
                                            <input 
                                                type="text" 
                                                className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                                                value={newCandidate.clearance}
                                                onChange={e => setNewCandidate({...newCandidate, clearance: e.target.value})}
                                                placeholder="e.g. TOP SECRET"
                                            />
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    ) : ingestMode === 'json' ? (
                        <div className="space-y-4">
                            <label className="block text-sm font-medium text-slate-400 mb-1">Intelligence JSON Array</label>
                            <textarea 
                                className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-blue-500 outline-none font-mono text-xs h-64"
                                placeholder='[{"name": "...", "constituency": "...", "party": "NRM", "confidence": "[TIER 5 — CONFIRMED]"}]'
                                value={jsonInput}
                                onChange={e => setJsonInput(e.target.value)}
                            />
                            <p className="text-[10px] text-slate-500">Format must be a JSON array of PEP objects.</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div className="p-4 bg-purple-500/10 border border-purple-500/20 rounded-lg">
                                <h4 className="text-purple-400 font-bold text-sm mb-2 uppercase tracking-widest flex items-center gap-2">
                                    <BrainCircuit size={16} /> Restricted Command
                                </h4>
                                <p className="text-slate-400 text-xs leading-relaxed">
                                    Accessing pre-verified intelligence batches for mass ingestion into the APMS central node.
                                </p>
                            </div>
                            
                            <div className="grid grid-cols-1 gap-4">
                                <button 
                                    onClick={() => handleBatchSeed('top100')}
                                    disabled={isExtracting}
                                    className="flex justify-between items-center p-4 bg-slate-800 border border-slate-700 rounded-xl hover:border-purple-500 transition-all group"
                                >
                                    <div className="text-left">
                                        <p className="text-white font-bold text-sm">TOP 100 ELITE BATCH</p>
                                        <p className="text-[10px] text-slate-500 uppercase font-mono mt-1">Founders, Cabinet, & LOP // 100 NODES</p>
                                    </div>
                                    <ChevronRight className="text-slate-600 group-hover:text-purple-400 transition-colors" />
                                </button>
                                
                                <button 
                                    onClick={() => handleBatchSeed('intel1')}
                                    disabled={isExtracting}
                                    className="flex justify-between items-center p-4 bg-slate-800 border border-slate-700 rounded-xl hover:border-purple-500 transition-all group"
                                >
                                    <div className="text-left">
                                        <p className="text-white font-bold text-sm">PARLIAMENT INTEL BATCH_1</p>
                                        <p className="text-[10px] text-slate-500 uppercase font-mono mt-1">Confirmed Legislators & Dossiers // 45 NODES</p>
                                    </div>
                                    <ChevronRight className="text-slate-600 group-hover:text-purple-400 transition-colors" />
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="pt-8 flex gap-3">
                        {ingestMode !== 'batch' && (
                            <button 
                                onClick={ingestMode === 'form' ? handleAddCandidate : handleJsonIngest}
                                className={`flex-1 ${ingestMode === 'form' ? 'bg-green-600 hover:bg-green-500' : 'bg-red-600 hover:bg-red-500'} text-white font-bold py-3 rounded-lg transition-colors`}
                            >
                                {ingestMode === 'form' ? 'Register PEP' : 'Initialize Ingestion'}
                            </button>
                        )}
                        <button 
                            onClick={() => setIsAddModalOpen(false)}
                            className={`flex-1 bg-slate-800 hover:bg-slate-700 text-slate-400 font-bold py-3 rounded-lg transition-colors ${ingestMode === 'batch' ? 'w-full' : ''}`}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            </div>
        </>
      )}

      {/* Political Dossier Side Panel */}
      <AnimatePresence>
        {selectedPEP && politicalDossier && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40" 
              onClick={handleClosePanel}
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 right-0 w-full md:w-[650px] bg-slate-900 border-l border-slate-700 shadow-2xl z-50 overflow-y-auto"
            >
            <div className="p-8">
              {/* Header */}
              <div className="flex justify-between items-start mb-8">
                <div>
                   <h2 className="text-2xl font-bold text-white leading-tight">{selectedPEP.constituency}</h2>
                   <div className="flex items-center gap-2 mt-2">
                      <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded border border-slate-700 font-black uppercase tracking-widest">{selectedPEP.country || 'Rwanda'}</span>
                      <p className="text-blue-400 font-medium text-lg">{selectedPEP.name}</p>
                   </div>
                </div>
                <button onClick={handleClosePanel} className="p-2 hover:bg-slate-800 rounded-full text-slate-400 transition-colors">
                  <X size={28} />
                </button>
              </div>

              {/* Status Badge */}
              <div className="mb-8">
                 <span 
                    className="px-4 py-2 rounded-md text-base font-medium border inline-block"
                    style={{
                       borderColor: `${getPartyColor(selectedPEP.party)}40`,
                       backgroundColor: `${getPartyColor(selectedPEP.party)}10`,
                       color: getPartyColor(selectedPEP.party)
                    }}
                  >
                    Affiliation: {selectedPEP.party}
                  </span>
              </div>
...

              {/* --- AI GRAND STRATEGIST & SITREP SECTION --- */}
              <div className="mb-10 bg-slate-900 rounded-xl border border-purple-500/40 shadow-[0_0_15px_rgba(168,85,247,0.15)] overflow-hidden relative">
                 <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 via-blue-500 to-purple-500"></div>
                 <div className="p-6">
                    <div className="flex items-center gap-3 mb-5">
                        <div className="p-3 bg-purple-500/20 rounded-lg text-purple-300">
                          <BrainCircuit size={24} />
                        </div>
                        <div>
                           <h3 className="text-lg font-bold text-white uppercase tracking-wide">AI Analysis Core</h3>
                           <p className="text-xs text-purple-300/70 font-medium">SitRep & Grand Strategy</p>
                        </div>
                    </div>

                     {isGeneratingStrategy ? (
                        <div className="flex flex-col items-center justify-center py-10 text-center space-y-4">
                            <Sparkles className="animate-spin text-purple-400" size={32} />
                            <p className="text-sm text-purple-200/80 animate-pulse">Consulting the Council of History & Assessing Ground Truth...</p>
                        </div>
                    ) : selectedPEP.intelligenceDossier ? (
                        <div className="space-y-6">
                            <div className="bg-slate-950/50 rounded-lg p-5 border border-red-500/20">
                                <h4 className="text-xs text-red-500 uppercase font-black tracking-widest mb-3 flex items-center gap-2">
                                   <Shield size={16} /> APMS Strategic Dossier
                                </h4>
                                <div className="prose prose-invert prose-sm max-w-none text-slate-300 font-serif leading-relaxed">
                                    <div className="whitespace-pre-wrap">{selectedPEP.intelligenceDossier}</div>
                                </div>
                            </div>
                        </div>
                    ) : aiReport ? (
                        <div className="space-y-6">
                            {/* Grand Strategy */}
                            <div className="bg-purple-900/10 rounded-lg p-5 border border-purple-500/20">
                                <h4 className="text-xs text-purple-400 uppercase font-bold mb-2">The Grand Strategist</h4>
                                <div className="prose prose-invert prose-sm max-w-none">
                                    <div className="text-slate-200 text-base leading-relaxed whitespace-pre-line font-serif italic">
                                       {aiReport?.grandStrategy || "Strategic logic pending synthesis."}
                                    </div>
                                </div>
                            </div>
                            
                            {/* SitRep */}
                            <div className="bg-blue-900/10 rounded-lg p-5 border border-blue-500/20">
                                <h4 className="text-xs text-blue-400 uppercase font-bold mb-2 flex items-center gap-2">
                                  <Activity size={14} /> Constituency Situation Report (SitRep)
                                </h4>
                                <div className="prose prose-invert prose-sm max-w-none">
                                    <div className="text-slate-200 text-base leading-relaxed whitespace-pre-line">
                                       {aiReport?.sitRep || "Situation report currently unavailable."}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                       <div className="text-center py-8 text-slate-500">
                          <Lock size={28} className="mx-auto mb-3 opacity-50" />
                          <p className="text-sm">Strategy module initialization failed.</p>
                       </div>
                    )}
                 </div>
              </div>

              {/* --- Political Strategy & News Feed --- */}
              <div className="mb-10">
                 <h3 className="text-base font-bold text-white uppercase mb-4 flex items-center gap-3">
                     <Newspaper size={20} className="text-green-400" /> 
                     Operational Feed & Strategy
                 </h3>
                 <div className="bg-slate-800 rounded-lg border border-slate-700 p-6 space-y-8">
                    
                    {/* News Feed */}
                    <div className="space-y-5">
                       <p className="text-sm text-slate-500 uppercase font-bold">Latest Intelligence / News</p>
                       {Array.isArray(politicalDossier.politicalStrategy?.latestNews) && politicalDossier.politicalStrategy!.latestNews.map((news: any, i: number) => (
                         <div key={i} className="bg-slate-900/50 p-4 rounded-lg border border-slate-700/50">
                            <div className="flex justify-between items-start mb-2">
                               <p className="text-base font-bold text-slate-200">{news.headline}</p>
                               <span className="text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded">{news.date}</span>
                            </div>
                            <p className="text-sm text-slate-400 mb-2">{news.snippet}</p>
                            <p className="text-xs text-blue-500/80">Source: {news.source}</p>
                         </div>
                       )) || <p className="text-sm text-slate-500 italic">No recent intelligence reports available for this sector.</p>}
                    </div>

                    {/* Key Challenges */}
                    <div>
                       <p className="text-sm text-slate-500 uppercase font-bold mb-3 flex items-center gap-2">
                          <Target size={14} /> Strategic Constraints
                       </p>
                       <div className="flex flex-wrap gap-2.5">
                          {Array.isArray(politicalDossier.politicalStrategy?.keyChallenges) && politicalDossier.politicalStrategy!.keyChallenges.map((challenge: string, i: number) => (
                             <span key={i} className="text-sm px-3 py-1.5 rounded bg-red-500/10 border border-red-500/30 text-red-300" title={challenge}>
                                {challenge}
                             </span>
                          )) || <span className="text-sm text-slate-500 italic">Constraints unassessed.</span>}
                       </div>
                    </div>

                    {/* Strategic Verdict */}
                    <div className="bg-blue-900/20 p-5 rounded-lg border border-blue-500/20">
                        <p className="text-sm text-blue-400 uppercase font-bold mb-3 flex items-center gap-2">
                           <Crosshair size={14} /> Strategic Verdict
                        </p>
                        <p className="text-base text-slate-300 leading-relaxed italic">
                           "{politicalDossier.politicalStrategy?.strategicVerdict || "Synthesis of power dynamics pending."}"
                        </p>
                    </div>

                 </div>
              </div>

              {/* Social Media Pulse */}
              <div className="mb-10">
                  <h3 className="text-base font-bold text-white uppercase mb-4 flex items-center gap-3">
                      <MessageCircle size={20} className="text-pink-500" /> 
                      PEP Social Pulse
                  </h3>
                  <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
                      <div className="flex justify-between items-center mb-6">
                          <div>
                              <p className="text-sm text-slate-400 font-medium">Total Mentions (7d)</p>
                              <p className="text-3xl font-bold text-white">{politicalDossier.socialMediaPulse?.totalMentions?.toLocaleString() || "0"}</p>
                          </div>
                          <div className="text-right">
                              <p className="text-sm text-slate-400 font-medium">Dominant Sentiment</p>
                              <p className={`text-2xl font-bold ${politicalDossier.socialMediaPulse?.sentiment?.positive > politicalDossier.socialMediaPulse?.sentiment?.negative ? 'text-green-400' : 'text-red-400'}`}>
                                  {politicalDossier.socialMediaPulse?.sentiment ? (politicalDossier.socialMediaPulse.sentiment.positive > politicalDossier.socialMediaPulse.sentiment.negative ? 'Positive' : 'Negative') : 'N/A'}
                              </p>
                          </div>
                      </div>

                      {/* Sentiment Bar */}
                      <div className="w-full h-6 bg-slate-700 rounded-full overflow-hidden flex mb-3">
                          <div className="bg-green-500 h-full" style={{width: `${politicalDossier.socialMediaPulse?.sentiment?.positive || 0}%`}}></div>
                          <div className="bg-slate-400 h-full" style={{width: `${politicalDossier.socialMediaPulse?.sentiment?.neutral || 0}%`}}></div>
                          <div className="bg-red-500 h-full" style={{width: `${politicalDossier.socialMediaPulse?.sentiment?.negative || 0}%`}}></div>
                      </div>
                      <div className="flex justify-between text-sm text-slate-400 mb-8">
                          <div className="flex items-center gap-2"><div className="w-3 h-3 bg-green-500 rounded-full"></div> {politicalDossier.socialMediaPulse?.sentiment?.positive || 0}% Pos</div>
                          <div className="flex items-center gap-2"><div className="w-3 h-3 bg-slate-400 rounded-full"></div> {politicalDossier.socialMediaPulse?.sentiment?.neutral || 0}% Neu</div>
                          <div className="flex items-center gap-2"><div className="w-3 h-3 bg-red-500 rounded-full"></div> {politicalDossier.socialMediaPulse?.sentiment?.negative || 0}% Neg</div>
                      </div>

                      {/* Trending Topics */}
                      <div>
                          <p className="text-sm text-slate-500 uppercase font-bold mb-3">Trending Topics</p>
                          <div className="flex flex-wrap gap-3">
                              {politicalDossier.socialMediaPulse?.trendingTopics?.map((topic: string, idx: number) => (
                                  <span key={idx} className="px-3 py-1.5 bg-slate-700/50 border border-slate-600 rounded text-sm text-slate-300">
                                      #{topic}
                                  </span>
                              )) || <span className="text-sm text-slate-500 italic">No topics trending.</span>}
                          </div>
                      </div>
                  </div>
              </div>

              {/* Demographics & Political Theater Overview */}
              <div className="mb-10">
                  <h3 className="text-base font-bold text-white uppercase mb-4 flex items-center gap-3">
                      <Users size={20} className="text-blue-400" /> 
                      Theater Overview
                  </h3>
                   <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                      <div className="bg-slate-800 p-5 rounded-lg border border-slate-700">
                          <p className="text-sm text-slate-400 uppercase font-bold mb-2">Population</p>
                          <p className="text-2xl font-bold text-white">{politicalDossier.demographics?.totalPopulation || "N/A"}</p>
                          <p className="text-sm text-slate-500 mt-2">{politicalDossier.demographics?.youthPercentage || "0"}% Youth</p>
                      </div>
                      <div className="bg-slate-800 p-5 rounded-lg border border-slate-700">
                          <p className="text-sm text-slate-400 uppercase font-bold mb-2">Electorate</p>
                          <p className="text-2xl font-bold text-white">{politicalDossier.demographics?.registeredVoters || "N/A"}</p>
                          <p className="text-sm text-slate-500 mt-2">{politicalDossier.historical?.voterTurnout || "0%"} Turnout</p>
                      </div>
                      <div className="bg-slate-800 p-5 rounded-lg border border-slate-700">
                          <p className="text-sm text-slate-400 uppercase font-bold mb-2">Urbanization</p>
                          <p className="text-2xl font-bold text-white">{politicalDossier.demographics?.urbanizationRate || "0"}%</p>
                          <p className="text-sm text-slate-500 mt-2">{(politicalDossier.demographics?.urbanizationRate || 0) > 50 ? 'Urban/Peri-Urban' : 'Rural Settlement'}</p>
                      </div>
                  </div>

                  {/* Socio-Economic Indicators */}
                   <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
                       <p className="text-sm text-slate-500 uppercase font-bold mb-4 flex items-center gap-2">
                           <Activity size={16} /> Socio-Economic Indicators
                       </p>
                       <div className="grid grid-cols-2 gap-y-6 gap-x-6">
                           <div className="flex items-center gap-4">
                               <div className="p-3 bg-red-500/10 rounded text-red-400"><TrendingDown size={20} /></div>
                               <div>
                                   <p className="text-xs text-slate-400 uppercase font-bold">Poverty Index</p>
                                   <p className="text-base font-bold text-white">{politicalDossier.socioEconomic?.povertyIndex || "N/A"}</p>
                               </div>
                           </div>
                           <div className="flex items-center gap-4">
                               <div className="p-3 bg-blue-500/10 rounded text-blue-400"><BookOpen size={20} /></div>
                               <div>
                                   <p className="text-xs text-slate-400 uppercase font-bold">Literacy Rate</p>
                                   <p className="text-base font-bold text-white">{politicalDossier.socioEconomic?.literacyRate || "0"}%</p>
                               </div>
                           </div>
                           <div className="flex items-center gap-4">
                               <div className="p-3 bg-yellow-500/10 rounded text-yellow-400"><Zap size={20} /></div>
                               <div>
                                   <p className="text-xs text-slate-400 uppercase font-bold">Electricity</p>
                                   <p className="text-base font-bold text-white">{politicalDossier.socioEconomic?.accessToElectricity || "0"}% Access</p>
                               </div>
                           </div>
                            <div className="flex items-center gap-4">
                               <div className="p-3 bg-green-500/10 rounded text-green-400"><Briefcase size={20} /></div>
                               <div>
                                   <p className="text-xs text-slate-400 uppercase font-bold">Economy</p>
                                   <p className="text-base font-bold text-white truncate w-32" title={politicalDossier.socioEconomic?.primaryActivity || "N/A"}>{politicalDossier.socioEconomic?.primaryActivity || "N/A"}</p>
                               </div>
                           </div>
                       </div>
                   </div>

                   {/* OSINT Personal Dossier Subsection */}
                   <div className="bg-slate-800 rounded-lg border border-slate-700 mt-6 overflow-hidden">
                        <div className="bg-slate-900/50 px-6 py-4 border-b border-slate-700 flex items-center gap-3">
                            <FileText size={18} className="text-blue-400" />
                            <h4 className="text-sm font-bold text-white uppercase tracking-wide">OSINT Personal Dossier</h4>
                        </div>
                        <div className="p-6 space-y-6">
                            {/* Quick Facts Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <div className="flex items-start gap-4">
                                    <div className="mt-1 text-slate-500"><Heart size={20} /></div>
                                    <div>
                                        <p className="text-sm text-slate-400 uppercase font-bold">Marital Status</p>
                                        <p className="text-base text-slate-200">{politicalDossier.osintIntelligence?.maritalStatus || "N/A"}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-4">
                                    <div className="mt-1 text-slate-500"><GraduationCap size={20} /></div>
                                    <div>
                                        <p className="text-sm text-slate-400 uppercase font-bold">Education</p>
                                        <p className="text-base text-slate-200 leading-snug">{politicalDossier.osintIntelligence?.education || "N/A"}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Lifestyle Analysis */}
                            <div>
                                <p className="text-sm text-slate-400 uppercase font-bold mb-3">Lifestyle & Profile Analysis</p>
                                <p className="text-base text-slate-300 leading-relaxed bg-slate-900/50 p-4 rounded border border-slate-700/50 italic">
                                    "{politicalDossier.osintIntelligence?.lifestyle || 'Analysis pending...'}"
                                </p>
                            </div>

                            {/* Political Analysis (Static/Fallback) */}
                            <div>
                                <p className="text-sm text-slate-400 uppercase font-bold mb-3">Strategic Political Assessment</p>
                                <p className="text-base text-slate-300 leading-relaxed">
                                    {politicalDossier.osintIntelligence?.politicalAnalysis || 'Generating assessment...'}
                                </p>
                            </div>

                            {/* Controversies / Bad Press */}
                            <div className="border-t border-slate-700/50 pt-6">
                                <p className="text-sm text-red-400 uppercase font-bold mb-4 flex items-center gap-2">
                                    <AlertTriangle size={16} /> Reported Controversies (Verified & Unverified)
                                </p>
                                <ul className="space-y-3">
                                    {Array.isArray(politicalDossier.osintIntelligence?.controversies) && politicalDossier.osintIntelligence!.controversies.map((item: string, idx: number) => (
                                        <li key={idx} className="text-base text-slate-300 flex items-start gap-3">
                                            <span className="text-red-500 mt-2 text-[10px]">●</span>
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                   </div>
              </div>

              {/* Historical Political Trends Chart (Stacked Bar) */}
              <div className="mb-10">
                <h3 className="text-base font-bold text-white uppercase mb-4 flex items-center gap-3">
                   <History size={20} className="text-orange-500" /> 
                   Historical Political Trends
                 </h3>
                 <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                         <BarChart data={stackedBarData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                             <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                             <XAxis dataKey="year" stroke="#94a3b8" fontSize={14} />
                             <YAxis stroke="#94a3b8" fontSize={14} unit="%" />
                             <RechartsTooltip 
                                 contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9', fontSize: '14px' }}
                                 cursor={{fill: '#1e293b'}}
                             />
                             <Legend wrapperStyle={{fontSize: '14px', paddingTop: '10px'}} />
                             <Bar dataKey="NRM" stackId="a" fill={COLORS.NRM} />
                             <Bar dataKey="NUP" stackId="a" fill={COLORS.NUP} />
                             <Bar dataKey="FDC" stackId="a" fill={COLORS.FDC} />
                             <Bar dataKey="DP" stackId="a" fill={COLORS.DP} />
                             <Bar dataKey="Independent" stackId="a" fill={COLORS.Independent} />
                             <Bar dataKey="Others" stackId="a" fill={COLORS.Other} />
                         </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="text-xs text-slate-500 text-center mt-3">Vote share breakdown for previous general elections</p>
                 </div>
               </div>
               
               {/* PEP Political History */}
               <div className="mb-8">
                 <h3 className="text-base font-bold text-white uppercase mb-4 flex items-center gap-3">
                    <Award size={20} className="text-purple-500" /> 
                    PEP Political History
                 </h3>
                 <div className="bg-slate-800 rounded-lg border border-slate-700 p-6">
                    {politicalDossier.pepHistory && politicalDossier.pepHistory.length > 0 ? (
                       <ul className="space-y-5">
                          {politicalDossier.pepHistory.map((hist: any, idx: number) => (
                            <li key={idx} className="relative pl-6 border-l-2 border-slate-700 last:border-0">
                               <div className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-slate-500 ring-4 ring-slate-800"></div>
                               <div>
                                  <p className="text-base font-bold text-white">{hist.year} Cycle</p>
                                  <p className="text-base text-slate-300">Held position: {hist.position}</p>
                                  <div className="flex items-center gap-3 mt-2">
                                     <span className={`text-sm px-2.5 py-0.5 rounded ${hist.outcome === 'Won' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                                        {hist.outcome}
                                     </span>
                                     <span className="text-sm text-slate-500">via {hist.party}</span>
                                     {hist.votes && <span className="text-sm text-slate-500">• {hist.votes.toLocaleString()} votes</span>}
                                  </div>
                               </div>
                            </li>
                          ))}
                       </ul>
                    ) : (
                      <p className="text-base text-slate-500 italic">No prior political history records found for this PEP.</p>
                    )}
                 </div>
               </div>

            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>

    {/* Extracted Data Review Modal */}
    <AnimatePresence>
        {extractedReviewData && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[110] flex items-center justify-center p-4">
                <motion.div 
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className="bg-slate-900 border border-slate-700 rounded-xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl"
                >
                    <div className="p-6 border-b border-slate-700 flex justify-between items-center bg-slate-900/50">
                        <div>
                            <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                <Sparkles className="text-purple-400" /> Extracted Intelligence Review
                            </h3>
                            <p className="text-sm text-slate-500 mt-1">Review the entities identified by APMS Intelligence before final grid ingestion.</p>
                        </div>
                        <button onClick={() => setExtractedReviewData(null)} className="text-slate-500 hover:text-white transition-colors">
                            <X size={24} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 bg-slate-950/20">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {Array.isArray(extractedReviewData) && extractedReviewData.map((pep, i) => (
                                <div key={i} className="bg-slate-800 p-4 rounded-lg border border-slate-700 hover:border-blue-500/50 transition-colors">
                                    <div className="flex justify-between items-start mb-3">
                                        <p className="text-lg font-bold text-white">{pep.name}</p>
                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                            {pep.party}
                                        </span>
                                    </div>
                                    <div className="space-y-1 mb-4">
                                        <p className="text-sm text-slate-400 flex items-center gap-2">
                                            <Target size={12} className="text-slate-500" /> {pep.constituency}
                                        </p>
                                        <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">{pep.category}</p>
                                    </div>
                                    {pep.intelligenceDossier && (
                                        <div className="p-3 bg-slate-900 rounded border border-slate-700/50">
                                            <p className="text-xs text-slate-400 font-serif leading-relaxed line-clamp-3 italic">
                                                {pep.intelligenceDossier}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="p-6 border-t border-slate-700 flex gap-4 bg-slate-900/50">
                        <button 
                            onClick={handleConfirmExtraction}
                            className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
                        >
                            <Zap size={18} /> Ingest {extractedReviewData.length} Entities
                        </button>
                        <button 
                            onClick={() => setExtractedReviewData(null)}
                            className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-3 rounded-lg border border-slate-700 transition-colors"
                        >
                            Discard Results
                        </button>
                    </div>
                </motion.div>
            </div>
        )}
    </AnimatePresence>
    </div>
  );
};
