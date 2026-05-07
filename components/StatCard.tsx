
import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon: LucideIcon;
  color?: string;
}

export const StatCard: React.FC<StatCardProps> = ({ title, value, change, changeType = 'neutral', icon: Icon, color = "blue" }) => {
  const getColorClass = () => {
    switch (color) {
      case 'red': return 'text-red-500 bg-red-500/10';
      case 'green': return 'text-[#20603D] bg-[#20603D]/20';
      case 'yellow': return 'text-[#FAD201] bg-[#FAD201]/10';
      case 'orange': return 'text-orange-500 bg-orange-500/10';
      case 'purple': return 'text-purple-500 bg-purple-500/10';
      default: return 'text-[#00A1DE] bg-[#00A1DE]/10';
    }
  };

  const getChangeColor = () => {
    if (changeType === 'positive') return 'text-[#20603D]';
    if (changeType === 'negative') return 'text-red-400';
    return 'text-slate-400';
  };

  return (
    <div className="bg-slate-800 rounded-xl p-5 md:p-8 border border-slate-700 shadow-lg transition-transform active:scale-[0.98]">
      <div className="flex justify-between items-start mb-3 md:mb-4">
        <div>
          <p className="text-slate-400 text-xs md:text-base font-medium mb-1 md:mb-2">{title}</p>
          <h3 className="text-2xl md:text-4xl font-bold text-white">{value}</h3>
        </div>
        <div className={`p-3 md:p-4 rounded-lg ${getColorClass()}`}>
          <Icon size={20} className="md:w-7 md:h-7" />
        </div>
      </div>
      {change && (
        <div className="flex items-center text-sm">
          <span className={`font-medium ${getChangeColor()} mr-2`}>
            {change}
          </span>
          <span className="text-slate-500">vs last 30 days</span>
        </div>
      )}
    </div>
  );
};
