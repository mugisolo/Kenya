
import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, Send, X, Minimize2, Maximize2, BrainCircuit, Loader2, ShieldCheck } from 'lucide-react';
import { chatWithAnalyst } from '../services/geminiService';
import { auth, loginWithGoogle } from '../services/authService';
import { saveChatMessage, subscribeToChatHistory, updateUserMetadata, subscribeToUserMetadata } from '../services/firestoreService';
import { onAuthStateChanged } from 'firebase/auth';

export const Chatbot: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(auth.currentUser);
  const [isSuperUser, setIsSuperUser] = useState(false);
  const [messages, setMessages] = useState<{role: 'user' | 'model', text: any}[]>([
    { role: 'model', text: "NYAYO Engine online. I have synced the regional historical ledger and the current operational feeds for Kenya and the East African region. Ask me about the 'Ground Truth' in any county or constituency." }
  ]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (user) {
      // Subscribe to chat history
      const unsubHistory = subscribeToChatHistory(user.uid, (historyMsgs) => {
        if (Array.isArray(historyMsgs) && historyMsgs.length > 0) {
          const formattedMsgs = historyMsgs.map(m => ({
            role: m.role as 'user' | 'model',
            text: m.text
          }));
          setMessages(formattedMsgs);
        }
      });

      // Subscribe to user metadata for super user status
      const unsubMeta = subscribeToUserMetadata(user.uid, (meta) => {
        if (meta?.isSuperUser) {
          setIsSuperUser(true);
        }
      });

      return () => {
        unsubHistory();
        unsubMeta();
      };
    }
  }, [user]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  const renderContent = (content: any) => {
    if (typeof content === 'string') return content;
    if (typeof content === 'number' || typeof content === 'boolean') return String(content);
    return JSON.stringify(content, null, 2);
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    // Super User Access Trigger
    if (input.trim() === "nyayo nairobi_254") {
        if (!user) {
            try {
                await loginWithGoogle();
            } catch (err) {
                console.error("Auth required for super user activation", err);
                return;
            }
        }
        
        const currentUser = auth.currentUser;
        if (currentUser) {
            await updateUserMetadata(currentUser.uid, {
                isSuperUser: true,
                accessCodeUsed: "nyayo nairobi_254",
                displayName: "NYAYO High Command Analyst"
            });
            setInput('');
            setMessages(prev => [...prev, { role: 'model', text: "Access Granted. Identity verified: NYAYO High Command Analyst. Super User status activated across all intelligence nodes." }]);
            return;
        }
    }

    const userMsg = input;
    setInput('');
    
    // Optimistic UI update if not logged in, otherwise Firestore sub will handle it
    if (!user) {
        setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    }
    
    setLoading(true);

    // Save user message to Firestore if logged in
    if (user) {
        await saveChatMessage(user.uid, 'user', userMsg);
    }

    const history = Array.isArray(messages) ? messages.map(m => ({
        role: m.role,
        parts: [{ text: typeof m.text === 'string' ? m.text : JSON.stringify(m.text) }]
    })) : [];

    const response = await chatWithAnalyst(history, userMsg);
    
    // Save model response to Firestore if logged in
    if (user) {
        await saveChatMessage(user.uid, 'model', response);
    } else {
        setMessages(prev => [...prev, { role: 'model', text: response }]);
    }
    
    setLoading(false);
  };

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-[60] w-14 h-14 bg-red-600 hover:bg-red-500 text-white rounded-full shadow-[0_0_15px_rgba(220,38,38,0.4)] flex items-center justify-center transition-all hover:scale-110 animate-fade-in"
      >
        <MessageSquare size={24} />
      </button>
    );
  }

  return (
    <div className={`fixed z-[70] bg-slate-950 md:bg-slate-900 border-t md:border border-slate-800 md:border-slate-700 md:rounded-xl shadow-2xl flex flex-col transition-all duration-500 overflow-hidden 
      ${isMinimized ? 'bottom-20 right-4 md:bottom-6 md:right-6 w-72 h-14' : 
      'inset-0 md:inset-auto md:bottom-6 md:right-6 w-full h-full md:w-[480px] md:h-[700px]'}`}>
      
      <div className="h-16 md:h-14 bg-slate-900 md:bg-slate-800 border-b border-slate-800 md:border-slate-700 flex items-center justify-between px-5 md:px-4 shrink-0 cursor-pointer" onClick={() => isMinimized && setIsMinimized(false)}>
        <div className="flex items-center gap-3 md:gap-2">
          <div className="w-8 h-8 rounded-lg bg-red-600/10 flex items-center justify-center border border-red-500/20">
            <BrainCircuit size={20} className="text-red-500" />
          </div>
          <div className="flex flex-col">
            <span className="font-black text-white text-xs uppercase tracking-widest leading-none">NYAYO Intelligence</span>
            <div className="flex items-center gap-1 mt-1">
               {isSuperUser ? (
                 <>
                   <ShieldCheck size={10} className="text-yellow-400" />
                   <span className="text-[9px] text-yellow-400 uppercase font-black tracking-tighter">Super User Protocol Active</span>
                 </>
               ) : (
                 <>
                   <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                   <span className="text-[9px] text-green-400 uppercase font-bold tracking-tighter">Hyper-Local Intel Synced</span>
                 </>
               )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 md:gap-2" onClick={e => e.stopPropagation()}>
          <button onClick={() => setIsMinimized(!isMinimized)} className="hidden md:block text-slate-400 hover:text-white p-1">
             {isMinimized ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
          </button>
          <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-white p-2 md:p-1 bg-slate-800 md:bg-transparent rounded-lg">
             <X size={20} md:size={18} />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 bg-slate-950 md:bg-slate-900/95 scroll-smooth custom-scrollbar">
            {Array.isArray(messages) && messages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                <div className={`max-w-[90%] md:max-w-[85%] p-4 rounded-2xl shadow-sm ${
                  msg.role === 'user' 
                    ? 'bg-blue-600 text-white rounded-tr-none' 
                    : 'bg-slate-800/80 text-slate-100 border border-slate-700/50 rounded-tl-none'
                }`}>
                  <div className={`text-[10px] uppercase font-black tracking-widest mb-2 opacity-50 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                    {msg.role === 'user' ? 'Liaison Command' : 'NYAYO Analysis'}
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed tracking-tight">{renderContent(msg.text)}</pre>
                </div>
              </div>
            ))}
            {loading && (
               <div className="flex justify-start animate-pulse">
                 <div className="bg-slate-800/50 border border-slate-700/50 p-4 rounded-2xl rounded-tl-none flex items-center gap-3 text-slate-400 text-xs font-bold uppercase tracking-widest">
                    <div className="flex gap-1">
                        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '200ms' }}></span>
                        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '400ms' }}></span>
                    </div>
                    Processing local SITREPS...
                 </div>
               </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-4 md:p-4 bg-slate-900 border-t border-slate-800 md:border-slate-700 flex gap-2 pb-8 md:pb-4">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Query Ground Truth..."
              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 md:py-2 text-sm text-white focus:outline-none focus:border-red-600/50 focus:ring-1 focus:ring-red-600/20 transition-all placeholder:text-slate-600"
              disabled={loading}
            />
            <button 
              onClick={handleSend} 
              disabled={!input.trim() || loading}
              className="w-12 h-12 md:w-auto md:px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center shadow-lg shadow-blue-900/20 active:scale-95"
            >
              <Send size={20} md:size={18} />
            </button>
          </div>
        </>
      )}
    </div>

  );
};
