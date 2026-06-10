import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { LineChart, Line, XAxis, Tooltip, ResponsiveContainer } from "recharts";
import { 
  Trophy, BadgeCheck, Star, CloudRain, 
  ChevronDown, ExternalLink, Activity, 
  Zap, Copy, CheckCircle2, ChevronUp, BookmarkCheck
} from "lucide-react";
import { Badge, ProfileData } from "../types";

interface SingleProfileViewerProps {
  t: any;
  liveProfiles: any[];
  searchQuery: string;
  setSearchQuery: (s: string) => void;
  lang: string;
  handleProfileClick: (url: string) => void;
  currentStats: any;
  xpChartData: any[];
}

export default function SingleProfileViewer({
  t, liveProfiles, searchQuery, setSearchQuery, lang, handleProfileClick, currentStats, xpChartData
}: SingleProfileViewerProps) {
  const [isCopied, setIsCopied] = useState(false);
  const [showAllBadges, setShowAllBadges] = useState(false);
  const displayedBadgesCount = 6;
  const listRef = useRef<HTMLDivElement>(null);

  // Use the first profile in liveProfiles as the active profile to show full details
  const profile = liveProfiles.length > 0 ? liveProfiles[0] : null;

  // Render recent scanned list if multiple exist (to allow switching) - For simplicity, just showing active.
  
  if (!profile) return null;

  const getTier = (points: number) => {
    if (points >= 10000) return { label: t.tierMemar, icon: <Trophy className="w-5 h-5 text-yellow-500" /> };
    if (points >= 5000) return { label: t.tierİrəli, icon: <Star className="w-5 h-5 text-indigo-400" /> };
    if (points >= 2000) return { label: t.tierMütəxəssis, icon: <Zap className="w-5 h-5 text-orange-400" /> };
    if (points >= 500) return { label: t.tierPraktikant, icon: <Activity className="w-5 h-5 text-blue-400" /> };
    return { label: t.tierSəyyah, icon: <CloudRain className="w-5 h-5 text-emerald-400" /> };
  };

  const getCategory = (title: string, lang: string) => {
    const tLower = title.toLowerCase();
    if (tLower.includes("ai") || tLower.includes("genai") || tLower.includes("machine learning") || tLower.includes("llm") || tLower.includes("prompt")) return "ai";
    if (tLower.includes("infrastructure") || tLower.includes("kubernetes") || tLower.includes("security") || tLower.includes("network") || tLower.includes("cloud environments")) return "infra";
    if (tLower.includes("data") || tLower.includes("spanner") || tLower.includes("sql") || tLower.includes("database")) return "db";
    return "other";
  };

  const aiBadges = profile.badges.filter(b => getCategory(b.title, lang) === "ai");
  const infraBadges = profile.badges.filter(b => getCategory(b.title, lang) === "infra");
  const dbBadges = profile.badges.filter(b => getCategory(b.title, lang) === "db");
  const otherBadges = profile.badges.filter(b => getCategory(b.title, lang) === "other");

  const tier = getTier(profile.points);

  const displayedBadges = showAllBadges ? profile.badges : profile.badges.slice(0, displayedBadgesCount);
  const hasMoreBadges = profile.badges.length > displayedBadgesCount;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
      className="space-y-8"
    >
      <div className="bg-slate-900/40 backdrop-blur-xl rounded-3xl p-6 sm:p-10 shadow-2xl border border-slate-800">
        <div className="flex flex-col md:flex-row items-center md:items-start gap-8">
          <div className="relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full blur opacity-20 group-hover:opacity-40 transition-opacity" />
            <img 
              src={profile.avatarUrl} 
              alt={profile.userName} 
              className="w-32 h-32 sm:w-40 sm:h-40 rounded-full object-cover border-4 border-slate-800 relative z-10"
              onError={(e) => { (e.target as HTMLImageElement).src = "https://www.cloudskillsboost.google/images/icons/default-avatar.png"; }}
            />
            <div className="absolute -bottom-2 -right-2 bg-slate-900 rounded-full p-2 border-2 border-slate-800 z-20">
              <BadgeCheck className="w-6 h-6 text-emerald-400" />
            </div>
          </div>
          
          <div className="flex-1 text-center md:text-left space-y-4">
            <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white">
                {profile.userName}
              </h2>
              <div className="flex items-center gap-2">
                <span className="px-4 py-1.5 bg-violet-500/10 text-violet-400 rounded-full text-sm font-medium border border-violet-500/20">
                  {t.verifiedProfile}
                </span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`https://www.skills.google/public_profiles/${profile.profileId}`);
                    setIsCopied(true);
                    setTimeout(() => setIsCopied(false), 2000);
                  }}
                  className="p-1.5 hover:bg-slate-800 rounded-xl transition-colors text-slate-400 hover:text-white"
                  title={t.copyLinkBtn}
                >
                  {isCopied ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-slate-300">
              <div className="flex items-center gap-2 bg-slate-800/50 px-4 py-2 rounded-xl">
                <Trophy className="w-5 h-5 text-amber-400" />
                <span className="font-semibold">{profile.badgesCount} {t.totalBadges}</span>
              </div>
              <div className="flex items-center gap-2 bg-slate-800/50 px-4 py-2 rounded-xl">
                <Activity className="w-5 h-5 text-emerald-400" />
                <span className="font-semibold">{profile.points.toLocaleString()} {t.totalPoints}</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800/50">
              <div className="flex items-center gap-3">
                {tier.icon}
                <span className="text-lg font-medium text-white">{tier.label}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Interactive Scoreboard Banner (Enhanced Bento Style) */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.25 }}
        className="rounded-3xl bg-slate-900/45 border border-slate-800 p-6 sm:p-8 shadow-2xl relative overflow-hidden group"
      >
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-violet-600/10 to-transparent pointer-events-none group-hover:from-violet-600/15 transition-all duration-300" />
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          <div className="lg:col-span-4 flex flex-col items-center justify-center text-center p-6 bg-slate-950/80 border border-slate-800 rounded-2xl relative overflow-hidden group/points shadow-lg min-h-[190px]">
            <div className="absolute -left-4 -bottom-4 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl group-hover/points:bg-emerald-500/10 transition-all"></div>
            <span className="text-xs text-slate-400 font-mono uppercase tracking-widest mb-1.5">{t.totalPoints}</span>
            <div className="relative">
              <div className="text-6xl sm:text-7xl font-display font-black text-transparent bg-clip-text bg-gradient-to-r from-violet-400 via-violet-300 to-emerald-400 select-none">
                {currentStats.points}
              </div>
              <div className="absolute -top-1 -right-3">
                <span className="flex h-3 w-3 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-violet-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-violet-500"></span>
                </span>
              </div>
            </div>
            <div className="mt-4 px-3 py-1 bg-violet-600/20 text-violet-300 font-semibold border border-violet-500/20 rounded-full text-xs font-mono">
              {currentStats.tierName}
            </div>
            
            {xpChartData.length > 0 && (
              <div className="w-full h-24 mt-6">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={xpChartData}>
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '8px', fontSize: '10px' }} 
                      itemStyle={{ color: '#a78bfa' }} 
                      labelStyle={{ color: '#94a3b8', marginBottom: '4px' }} 
                    />
                    <Line 
                      type="monotone" 
                      dataKey="xp" 
                      stroke="#8b5cf6" 
                      strokeWidth={2} 
                      dot={false} 
                      activeDot={{ r: 4, fill: "#34d399", stroke: "#0f172a", strokeWidth: 2 }} 
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-8 space-y-5">
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <BookmarkCheck className="w-5 h-5 text-violet-400" />
              <span>{t.classificationTitle}</span>
            </h3>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="p-3.5 bg-slate-950/65 border border-slate-800/80 rounded-xl hover:border-slate-700/80 transition-colors">
                <span className="text-[10px] text-zinc-500 uppercase font-semibold font-mono tracking-wider block">{t.categoryAi}</span>
                <div className="text-xl font-bold font-mono text-slate-100 mt-1">{currentStats.aiCount}</div>
                <span className="text-[10px] text-violet-400 mt-0.5 block">{t.categoryAiDesc}</span>
              </div>
              
              <div className="p-3.5 bg-slate-950/65 border border-slate-800/80 rounded-xl hover:border-slate-700/80 transition-colors">
                <span className="text-[10px] text-zinc-500 uppercase font-semibold font-mono tracking-wider block">{t.categoryInfra}</span>
                <div className="text-xl font-bold font-mono text-slate-100 mt-1">{currentStats.infraCount}</div>
                <span className="text-[10px] text-violet-400 mt-0.5 block">{t.categoryInfraDesc}</span>
              </div>

              <div className="p-3.5 bg-slate-950/65 border border-slate-800/80 rounded-xl hover:border-slate-700/80 transition-colors">
                <span className="text-[10px] text-zinc-500 uppercase font-semibold font-mono tracking-wider block">{t.categoryDbValue}</span>
                <div className="text-xl font-bold font-mono text-slate-100 mt-1">{currentStats.dbCount}</div>
                <span className="text-[10px] text-slate-400 mt-0.5 block">{t.categoryDbDesc}</span>
              </div>

              <div className="p-3.5 bg-slate-950/65 border border-slate-800/80 rounded-xl hover:border-slate-700/80 transition-colors">
                <span className="text-[10px] text-zinc-500 uppercase font-semibold font-mono tracking-wider block">{t.categoryOtherValue}</span>
                <div className="text-xl font-bold font-mono text-emerald-400 mt-1">{currentStats.generalCount}</div>
                <span className="text-[10px] text-emerald-500 mt-0.5 block">{t.categoryOtherDesc}</span>
              </div>
            </div>

            <div className="pt-2">
              <div className="flex justify-between text-xs text-slate-400 mb-1.5 font-sans">
                <span>{t.progressLabel}</span>
                <span className="font-mono text-violet-300">{Math.min(100, (currentStats.total * 10))}%</span>
              </div>
              <div className="h-2 bg-slate-950 border border-slate-850 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(10, currentStats.total * 10))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      <div className="bg-slate-900/40 backdrop-blur-xl rounded-3xl p-6 sm:p-10 shadow-xl border border-slate-800">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-2xl font-display font-semibold text-white flex items-center gap-2">
              <BadgeCheck className="w-6 h-6 text-violet-400" />
              {t.foundBadgesTitle}
            </h3>
            <p className="text-slate-400 mt-1">{profile.badges.length} {t.foundBadgesSub}</p>
          </div>
        </div>
        
        {profile.badges.length > 0 ? (
          <div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {displayedBadges.map((badge, idx) => (
                <div key={idx} className="bg-slate-800/50 border border-slate-700 rounded-2xl p-4 flex flex-col items-center text-center group hover:bg-slate-800 transition-colors">
                  <div className="relative mb-4">
                    <img src={badge.image} alt={badge.title} className="w-24 h-24 object-contain group-hover:scale-110 transition-transform duration-300" />
                  </div>
                  <h4 className="text-sm font-semibold text-white mb-2 line-clamp-2" title={badge.title}>
                    {badge.title}
                  </h4>
                  <p className="text-xs text-slate-400 mt-auto">{badge.earnedDate || t.noEarnedDate}</p>
                </div>
              ))}
            </div>
            
            {hasMoreBadges && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={() => setShowAllBadges(!showAllBadges)}
                  className="flex items-center gap-2 px-6 py-3 bg-slate-800 hover:bg-slate-700 text-white font-medium rounded-full transition-colors"
                >
                  {showAllBadges ? (
                    <><ChevronUp className="w-5 h-5" /> {t.seeLess}</>
                  ) : (
                    <><ChevronDown className="w-5 h-5" /> {t.seeMore} ({profile.badges.length - displayedBadgesCount})</>
                  )}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-12">
            <BadgeCheck className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <p className="text-slate-400 text-lg">Bu profildə heç bir nişan tapılmadı.</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
