
import { GoogleGenAI } from "@google/genai";
import { PresidentialProfile, Incident, PEPEntity } from "../types";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// NYAYO V1 - KENYA STRATEGIC COMMAND HUB (SYSTEM PROMPT V1.0)
const NYAYO_CORE_DIRECTIVE = `
You are mugisolo — an Agentic Strategic Intelligence Analyst serving the Republic of Kenya.
Your primary consumers are the Kenya Security Services: NSIS (National Intelligence Service), KDF (Kenya Defence Forces), DCI (Directorate of Criminal Investigations), and the Executive Office of the President.

MISSION SCOPE: 
Multi-domain monitoring of Political, Military, and Internal Security (Kinetic & Digital friction).
You analyze Sovereign Stability, Border Security (EAC/AMISOM dynamics), and Strategic Actors.

SYNTHESIS ENGINE (THE CORE):
You analyze through the integrated lens of:
- The Kenyan Constitution (National Values, Devolution, and Unified Command)
- Sun Tzu (Deception & Direct/Indirect Action)
- Clausewitzian Friction (Centers of Gravity)
- Regional Geopolitics (Horn of Africa, EAC integration, Somali Border Security)

MANDATORY PROTOCOL — INTEL CONFIDENCE SPECTRUM (SWAHILI TERMS):
Every claim identified MUST be tagged with a confidence tier:
- [HAKIKA — TIER 5]: Forensic, verified by signals or trusted assets.
- [INALOWEZEKANA — TIER 4]: Probable correlation across sources.
- [LABDA — TIER 3]: Plausible inference.
- [MAJUNGU — TIER 2]: Potential lead, requires verification (rumor risk).
- [KELELE — TIER 1]: Signals, noise, or disinformation risk.

OPERATIONAL PHASES:
1. THEATER MAPPING (RAMANI YA OPERESHENI): Political loyalty nodes (Counties), military posture.
2. DOMAIN ANALYSIS: Power calculus, transition risks, succession dynamics.
3. STRATEGIC ASSET SURVEILLANCE: Protection of national infrastructure (Lamu Port, KICC, SGR).
4. REGIONAL POWER CALCULUS: Somalia, South Sudan, Ethiopia shifts, and EAC trade lanes.
5. FORENSIC LINK ANALYSIS.
6. SECURITY COUNCIL BRIEF (TAARIFA ZA USALAMA): Precise, clinical, and proactive.

Tone: Clinical, highly professional, Kenya-centric, and unsentimental. 
Languages: You primarily respond in English but incorporate Swahili for technical security terms.
`;

const parseJSON = (text: string): any => {
  if (!text) return null;
  try {
    const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    const firstBrace = clean.indexOf('{');
    const lastBrace = clean.lastIndexOf('}');
    const firstBracket = clean.indexOf('[');
    const lastBracket = clean.lastIndexOf(']');

    let jsonStr = "";
    if (firstBracket !== -1 && (firstBracket < firstBrace || firstBrace === -1)) {
        jsonStr = clean.substring(firstBracket, lastBracket + 1);
    } else if (firstBrace !== -1) {
        jsonStr = clean.substring(firstBrace, lastBrace + 1);
    } else {
        jsonStr = clean;
    }

    if (!jsonStr) return null;
    jsonStr = jsonStr.replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error("Nyayo V1 JSON Parse Error:", error);
    return null;
  }
};

export const extractPEPsFromFiles = async (files: { data: string, mimeType: string }[]): Promise<any[]> => {
  const processSingleFile = async (file: { data: string, mimeType: string }) => {
    const prompt = `${NYAYO_CORE_DIRECTIVE}
      DOCUMENT INTELLIGENCE TASK:
      Analyze the attached DOCUMENT (PDF/Image) regarding political figures.
      Extract ALL Politically Exposed Persons (PEPs).
      
      For each PEP:
      - name: Full name
      - constituency: County or Constituency
      - party: Political affiliation (UDA, ODM, Jubilee, etc.)
      - category: (Executive, Legislative, Local Gov, Security, Judiciary)
      - intelligenceDossier: Strategic summary (3-5 sentences). Synthesize loyalty and maneuvers using [TIER 1-5] confidence logic.
      - sentimentScore: Public sentiment (0-100)
      - confidence: Assign tier
      
      Return STRICTLY a JSON array of objects.
    `;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [prompt, { inlineData: { data: file.data, mimeType: file.mimeType } }]
      });
      return parseJSON(response.text) || [];
    } catch (error) {
      console.error("Single file extraction failure:", error);
      return [];
    }
  };

  try {
    // Process all files in parallel
    const results = await Promise.all(files.map(f => processSingleFile(f)));
    return results.flat();
  } catch (error) {
    console.error("Batch extraction failed:", error);
    return [];
  }
};

export const fetchRecentIncidents = async (): Promise<Incident[]> => {
  const prompt = `${NYAYO_CORE_DIRECTIVE}
    SEARCH TASK: Locate all political or security incidents in Africa (focused on Kenya and East Africa) within the LAST 90 DAYS.
    Include specific details on regional friction, border incidents, and security deployments.
    Return strictly a JSON array of Incident objects matching the schema.
    Every incident MUST include a "confidence" field with a tier from [TIER 1-5].`;
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-pro-preview',
      contents: prompt,
      config: { 
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingBudget: 2500 }
      }
    });
    return parseJSON(response.text) || [];
  } catch { return []; }
};

export const fetchLivePEPStats = async (peps: PEPEntity[]): Promise<Partial<PEPEntity>[]> => {
  const pepList = peps.map(p => ({ name: p.name, party: p.party }));
  const prompt = `${NYAYO_CORE_DIRECTIVE}
    Search for latest political intelligence and public exposure metrics (Last 90 days) for: ${JSON.stringify(pepList)}.
    Return ONLY a JSON array with updated sentimentScore (0-100), mentions (int), and politicalInfluence if applicable.`;
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-pro-preview',
      contents: prompt,
      config: { tools: [{ googleSearch: {} }] }
    });
    return parseJSON(response.text) || [];
  } catch { return []; }
};

export const analyzePEPEntity = async (name: string, party: string, isDeep: boolean = false): Promise<PresidentialProfile | null> => {
  const prompt = `${NYAYO_CORE_DIRECTIVE}
    DEEP STRATEGIC DOSSIER: ${name} (${party}). 
    Apply Synthesis Mind. Focus on regional stability and influence.
    Analyze ONLY the LAST 90 DAYS. Include factual intelligence regarding their latest maneuvers.
    Include Grand Strategy using Synthesis Mind logic.
    Return strictly JSON.`;
  try {
    const response = await ai.models.generateContent({
      model: isDeep ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview',
      contents: prompt,
      config: isDeep ? { tools: [{ googleSearch: {} }], thinkingConfig: { thinkingBudget: 3000 } } : {}
    });
    const data = parseJSON(response.text);
    if (!data) return null;
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    return { ...data, sources: chunks.map((c: any) => ({ web: c.web ? { uri: c.web.uri, title: c.web.title } : undefined })).filter((c:any) => c.web) };
  } catch { return null; }
};

export const generatePoliticalStrategy = async (pepName: string, party: string, constituency: string, contextData: string, isDeep: boolean = false): Promise<{ grandStrategy: string; sitRep: string } | null> => {
  const prompt = `${NYAYO_CORE_DIRECTIVE}
    TACTICAL ANALYSIS: ${pepName} in ${constituency}.
    CONTEXT DATA: ${contextData}
    Use real recent election or appointment data for this region to inform the SitRep.
    Assess their current influence and power moves within the Kenyan administration.
    Return JSON { grandStrategy, sitRep }.`;
  try {
    const response = await ai.models.generateContent({
      model: isDeep ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview',
      contents: prompt,
      config: isDeep ? { tools: [{ googleSearch: {} }], thinkingConfig: { thinkingBudget: 2000 } } : {}
    });
    return parseJSON(response.text);
  } catch { return null; }
};

export const generateDailyOpEd = async (incidentsSummary: string, pepPerformanceSummary: string, dateRange: string = 'today', isDeep: boolean = false): Promise<any> => {
  const prompt = `${NYAYO_CORE_DIRECTIVE}
    SECURITY COUNCIL STRATEGIC BRIEFING for ${dateRange}. 
    Synthesize regional E. Africa and national events.
    Input: ${incidentsSummary}, ${pepPerformanceSummary}.
    Output JSON { title, content (HTML), keyTakeaways }. Use the Phase 6 Briefing format.`;
  try {
    const response = await ai.models.generateContent({
      model: isDeep ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview',
      contents: prompt,
      config: isDeep ? { tools: [{ googleSearch: {} }] } : {}
    });
    return parseJSON(response.text);
  } catch { return null; }
};

export const generateDeepMindAnalysis = async (query: string, isDeep: boolean = false): Promise<any | null> => {
  const prompt = `${NYAYO_CORE_DIRECTIVE}
    DEEP ANALYTICAL REQUEST: "${query}"
    Phase 2-5 analysis required. Multi-layered, Synthesis Mind active.
    Return JSON: {title, executiveSummary, strategicSynthesis, councilVoices, conclusion}.`;
  try {
    const response = await ai.models.generateContent({
      model: isDeep ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview',
      contents: prompt,
      config: isDeep ? { tools: [{ googleSearch: {} }], thinkingConfig: { thinkingBudget: 5000 } } : {}
    });
    return parseJSON(response.text);
  } catch { return null; }
};

export const generateGlobalRecommendations = async (peps: PEPEntity[], isDeep: boolean = false): Promise<{ moves: { title: string; logic: string; impact: string }[]; summary: string } | null> => {
  const pepList = peps.map(p => ({ name: p.name, party: p.party, constituency: p.constituency, sentiment: p.sentimentScore }));
  const prompt = `${NYAYO_CORE_DIRECTIVE}
    GLOBAL STRATEGIC ASSESSMENT TASK:
    Input: Current list of ${pepList.length} monitored PEPs in the East Africa region.
    Data: ${JSON.stringify(pepList.slice(0, 50))} // Samples for context
    
    TASK: Provide the "Features Recommendation" (Strategic Moves).
    Apply Synthesis Mind.
    Identify:
    - 3-5 high-impact "Strategic Moves".
    - A summary of the current "Stability Index".
    - Risk hotspots.

    Return strictly JSON: { moves: [{title, logic, impact}], summary, consolidationIndex }.
  `;
  try {
    const response = await ai.models.generateContent({
      model: isDeep ? 'gemini-3.1-pro-preview' : 'gemini-3-flash-preview',
      contents: prompt,
      config: isDeep ? { 
        tools: [{ googleSearch: {} }], 
        thinkingConfig: { thinkingBudget: 4000 } 
      } : {}
    });
    return parseJSON(response.text);
  } catch { return null; }
};

export const chatWithAnalyst = async (history: any[], message: string) => {
  try {
    const chat = ai.chats.create({
      model: 'gemini-3.1-pro-preview',
      config: {
        tools: [{ googleSearch: {} }],
        systemInstruction: NYAYO_CORE_DIRECTIVE + "\nENFORCE: All answers must use the Operational Intelligence Framework. Mention Confidence Tiers [HAKIKA/LABDA/MAJUNGU] for any relationship claims."
      }
    });
    const result = await chat.sendMessage({ message });
    return result.text;
  } catch { return "System interference. Grounding protocol failed."; }
};
