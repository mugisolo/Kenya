
import { PEPCandidate, ConstituencyProfile } from '../types';

const DISTRICT_COORDS: Record<string, [number, number]> = {
  'Nairobi': [-1.286389, 36.817223], 'Mombasa': [-4.043477, 39.668206], 'Kisumu': [-0.091702, 34.767956],
  'Nakuru': [-0.303099, 36.080026], 'Uasin Gishu': [0.514277, 35.26978], 'Kiambu': [-1.1462, 36.8200],
  'Machakos': [-1.5177, 37.2634], 'Garissa': [-0.453229, 39.646099], 'Wajir': [1.747107, 40.057321],
  'Mandera': [3.9372, 41.8569], 'Lamu': [-2.269458, 40.902241], 'Kilifi': [-3.6307, 39.8499],
  'Kwale': [-4.1738, 39.4608], 'Narok': [-1.0833, 35.8667], 'Kajiado': [-1.8500, 36.7833],
  'Kericho': [-0.3677, 35.2831], 'Bomet': [-0.7818, 35.3400], 'Bungoma': [0.5635, 34.5606],
  'Kakamega': [0.2827, 34.7519], 'Busia': [0.4601, 34.1115], 'Siaya': [0.0607, 34.2882],
  'Homa Bay': [-0.5273, 34.4571], 'Migori': [-1.0634, 34.4731], 'Kisii': [-0.6773, 34.7796],
  'Nyamira': [-0.5635, 34.9351], 'Meru': [0.0463, 37.6496], 'Tharaka-Nithi': [-0.3000, 37.9833],
  'Embu': [-0.5319, 37.4519], 'Kitui': [-1.3620, 38.0106], 'Makueni': [-1.7833, 37.6167],
  'Taita Taveta': [-3.3167, 38.4833], 'Tana River': [-1.5000, 39.5000], 'Turkana': [3.1167, 35.6000],
  'West Pokot': [1.5333, 35.1167], 'Samburu': [1.2167, 36.9333], 'Marsabit': [2.3333, 37.9833],
  'Isiolo': [0.3500, 38.5833], 'Laikipia': [0.3667, 36.7833], 'Nyandarua': [-0.5500, 36.5667],
  'Nyeri': [-0.4167, 36.9500], 'Kirinyaga': [-0.5000, 37.3000], 'Murang\'a': [-0.7167, 37.1500],
  'Trans Nzoia': [1.0167, 34.9500], 'Nandi': [0.1833, 35.1167], 'Vihiga': [0.0667, 34.7167]
};

export const PEP_DATA: PEPCandidate[] = [];

export const getConstituencyProfile = (constituency: string, _candidateName?: string, _candidateParty?: string): ConstituencyProfile => {
  const constituencyLower = constituency.toLowerCase();
  let region = 'Nairobi';
  
  if (/mombasa|kilifi|kwale|lamu|tana river|taita taveta/.test(constituencyLower)) region = 'Coast';
  else if (/garissa|wajir|mandera/.test(constituencyLower)) region = 'North Eastern';
  else if (/meru|tharaka|embu|kitui|makueni|machakos|marsabit|isiolo/.test(constituencyLower)) region = 'Eastern';
  else if (/nyandarua|nyeri|kirinyaga|murang|kiambu/.test(constituencyLower)) region = 'Central';
  else if (/turkana|west pokot|samburu|trans nzoia|uasin gishu|elgeyo|nandi|baringo|laikipia|nakuru|narok|kajiado|kericho|bomet/.test(constituencyLower)) region = 'Rift Valley';
  else if (/kakamega|vihiga|bungoma|busia/.test(constituencyLower)) region = 'Western';
  else if (/siaya|kisumu|homa bay|migori|kisii|nyamira/.test(constituencyLower)) region = 'Nyanza';

  const prevWinner = region === 'Central' || region === 'Rift Valley' ? 'UDA' : 'ODM';
  
  return {
    constituency,
    region,
    demographics: {
      totalPopulation: "Variable by County",
      registeredVoters: "Variable",
      youthPercentage: 70, 
      urbanizationRate: region === 'Nairobi' ? 100 : 35,
    },
    socioEconomic: {
      primaryActivity: region === 'Nairobi' ? 'Services & Logistics' : 'Agriculture & Retail',
      povertyIndex: region === 'Nairobi' ? '15%' : '35-45%',
      literacyRate: region === 'Nairobi' ? 95 : 78,
      accessToElectricity: region === 'Nairobi' ? 98 : 55
    },
    historical: {
      previousWinner: prevWinner,
      margin2022: "Highly Competitive",
      voterTurnout: "65-75%", 
      incumbentStatus: 'Dynamic'
    },
    electionTrend: [],
    candidateHistory: [],
    socialMediaPoll: { sentiment: { positive: 0, neutral: 0, negative: 0 }, totalMentions: 0, trendingTopics: [] },
    osintBackground: { maritalStatus: 'Public Knowledge', education: 'Verified', lifestyle: 'Elite', controversies: [], politicalAnalysis: 'Strategic Actor' },
    campaignStrategy: { latestNews: [], keyChallenges: [], winningStrategy: 'Coalition Building' }
  };
};

