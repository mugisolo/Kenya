
import React, { useState, useMemo } from 'react';
import { 
  Shield, 
  MapPin, 
  Activity, 
  Lock, 
  Unlock, 
  Zap, 
  Anchor, 
  Plane, 
  HardDrive,
  Filter,
  Search,
  Eye
} from 'lucide-react';
import { StrategicAsset } from '../types';

interface StrategicAssetsProps {
  assets?: StrategicAsset[];
}

const MOCK_ASSETS: StrategicAsset[] = [
  {
    id: 'as-001',
    name: 'Jomo Kenyatta International Airport (JKIA)',
    type: 'Airbase',
    location: 'Nairobi, Kenya',
    status: 'Operational',
    coordinates: [-1.332, 36.927],
    country: 'Kenya',
    owner: 'Kenya Airports Authority'
  },
  {
    id: 'as-002',
    name: 'Olkaria Geothermal Complex',
    type: 'Power Plant',
    location: 'Naivasha, Kenya',
    status: 'Operational',
    coordinates: [-0.88, 36.31],
    country: 'Kenya',
    owner: 'KenGen'
  },
  {
    id: 'as-003',
    name: 'Konza Technopolis Data Hub',
    type: 'Data Center',
    location: 'Machakos, Kenya',
    status: 'Secured',
    coordinates: [-1.68, 37.18],
    country: 'Kenya',
    owner: 'Ministry of ICT'
  },
  {
    id: 'as-004',
    name: 'Busia Cross-Border Hub',
    type: 'Border Post',
    location: 'Busia, Kenya',
    status: 'Under Observation',
    coordinates: [0.46, 34.11],
    country: 'Kenya',
    owner: 'Department of Immigration'
  },
  {
    id: 'as-005',
    name: 'Mombasa Port (Gateway Terminal)',
    type: 'Port',
    location: 'Mombasa, Kenya',
    status: 'Secured',
    coordinates: [-4.04, 39.66],
    country: 'Kenya',
    owner: 'Kenya Ports Authority'
  }
];

export const StrategicAssetsMap: React.FC<StrategicAssetsProps> = ({ assets = MOCK_ASSETS }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('All');
  const [selectedAsset, setSelectedAsset] = useState<StrategicAsset | null>(null);

  const filteredAssets = useMemo(() => {
    return assets.filter(a => {
      const matchesSearch = a.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            a.location.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesType = filterType === 'All' || a.type === filterType;
      return matchesSearch && matchesType;
    });
  }, [assets, searchTerm, filterType]);

  const getStatusColor = (status: StrategicAsset['status']) => {
    switch (status) {
      case 'Operational': return 'text-green-400 bg-green-500/10 border-green-500/20';
      case 'Secured': return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
      case 'Under Observation': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
      case 'Compromised': return 'text-red-400 bg-red-500/10 border-red-500/20';
      default: return 'text-slate-400 bg-slate-500/10 border-slate-500/20';
    }
  };

  const getTypeIcon = (type: StrategicAsset['type']) => {
    switch (type) {
      case 'Airbase': return <Plane size={16} />;
      case 'Port': return <Anchor size={16} />;
      case 'Data Center': return <HardDrive size={16} />;
      case 'Power Plant': return <Zap size={16} />;
      case 'Border Post': return <MapPin size={16} />;
      default: return <Shield size={16} />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 backdrop-blur-xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h3 className="text-xl font-bold text-white uppercase tracking-tighter flex items-center gap-2">
              <Shield className="text-red-600" size={20} />
              Strategic Assets Inventory
            </h3>
            <p className="text-slate-500 text-xs mt-1 uppercase tracking-widest font-mono">
              NYAYO V1 // Asset Surveillance Hub
            </p>
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
              <input 
                type="text" 
                placeholder="Search Assets..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-10 pr-4 text-sm text-white focus:border-blue-500 focus:outline-none transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="relative">
              <select 
                className="bg-slate-950 border border-slate-800 rounded-xl py-2 pl-4 pr-10 text-sm text-white focus:border-blue-500 focus:outline-none appearance-none cursor-pointer"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
              >
                <option value="All">All Types</option>
                <option value="Airbase">Airbases</option>
                <option value="Port">Ports</option>
                <option value="Data Center">Data Centers</option>
                <option value="Power Plant">Power Plants</option>
                <option value="Border Post">Border Posts</option>
              </select>
              <Filter className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" size={14} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAssets.map(asset => (
            <div 
              key={asset.id}
              onClick={() => setSelectedAsset(asset)}
              className="bg-slate-950 border border-slate-800 rounded-2xl p-5 hover:border-blue-500/50 transition-all cursor-pointer group relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                {getTypeIcon(asset.type)}
              </div>
              
              <div className="flex justify-between items-start mb-4">
                <div className={`p-2 rounded-lg bg-slate-900 border border-slate-800 text-blue-400`}>
                  {getTypeIcon(asset.type)}
                </div>
                <div className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded border ${getStatusColor(asset.status)}`}>
                  {asset.status}
                </div>
              </div>

              <h4 className="text-white font-bold mb-1 group-hover:text-blue-400 transition-colors uppercase tracking-tight">{asset.name}</h4>
              <p className="text-slate-500 text-xs mb-4 flex items-center gap-1 italic">
                <MapPin size={12} /> {asset.location}
              </p>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-800">
                <div>
                  <p className="text-[8px] text-slate-500 uppercase font-bold tracking-widest mb-1">Owner / Operator</p>
                  <p className="text-[10px] text-slate-300 font-mono">{asset.owner}</p>
                </div>
                <div>
                  <p className="text-[8px] text-slate-500 uppercase font-bold tracking-widest mb-1">Country</p>
                  <p className="text-[10px] text-slate-300 font-mono">{asset.country}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {selectedAsset && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl">
            <div className="p-8 border-b border-slate-800 flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2 mb-2 text-blue-400 font-black text-[10px] uppercase tracking-[0.2em]">
                  <Shield size={14} /> Strategic Asset Intelligence
                </div>
                <h2 className="text-3xl font-black text-white uppercase tracking-tighter">{selectedAsset.name}</h2>
                <div className="flex items-center gap-2 mt-4">
                  <span className={`text-xs px-3 py-1 rounded-full border font-bold ${getStatusColor(selectedAsset.status)}`}>
                    {selectedAsset.status}
                  </span>
                  <span className="text-slate-500 text-xs font-mono">ID: {selectedAsset.id}</span>
                </div>
              </div>
              <button 
                onClick={() => setSelectedAsset(null)}
                className="p-2 hover:bg-slate-800 rounded-full text-slate-400 transition-colors"
              >
                <Activity size={24} />
              </button>
            </div>
            
            <div className="p-8 space-y-8">
              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-4">
                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800">
                    <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Location Coordinates</p>
                    <p className="text-white font-mono text-lg">{selectedAsset.coordinates[0].toFixed(4)}, {selectedAsset.coordinates[1].toFixed(4)}</p>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800">
                    <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-2">Type Classification</p>
                    <p className="text-white font-bold text-lg flex items-center gap-2">
                       {getTypeIcon(selectedAsset.type)}
                       {selectedAsset.type}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6 bg-red-500/5 border border-red-500/20 rounded-2xl">
                <h5 className="text-red-400 font-bold text-sm mb-2 flex items-center gap-2">
                  <Eye size={16} /> Operational Notes
                </h5>
                <p className="text-slate-300 text-sm leading-relaxed italic">
                  Asset currently under high-level surveillance. Correlated satellite imagery indicates secondary defensive perimeters being established in the northern quadrant. Cross-reference with the latest PEP signal intelligence from the Regional Ministry of Defence.
                </p>
              </div>

              <div className="flex gap-4 pt-4">
                <button className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-900/30">
                  <Lock size={18} /> Request Access
                </button>
                <button 
                  onClick={() => setSelectedAsset(null)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-400 font-bold py-3 rounded-xl transition-all"
                >
                  Close Intel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
