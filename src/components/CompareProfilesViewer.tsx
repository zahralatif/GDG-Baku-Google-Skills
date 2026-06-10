import { motion } from "motion/react";
import { Trophy, Swords, Zap, Medal } from "lucide-react";
import { Badge, ProfileData } from "../types";

interface CompareProfilesViewerProps {
  t: any;
  liveProfiles: any[];
}

export default function CompareProfilesViewer({ t, liveProfiles }: CompareProfilesViewerProps) {
  if (liveProfiles.length < 2) return null;

  const profileA = liveProfiles[0];
  const profileB = liveProfiles[1];

  const p1Winner = profileA.points > profileB.points;
  const p2Winner = profileB.points > profileA.points;
  const isDraw = profileA.points === profileB.points;

  const renderProfileCol = (p: ProfileData, isWinner: boolean, label: string) => (
    <div className={`p-6 sm:p-8 rounded-3xl border ${isWinner ? 'bg-violet-900/20 border-violet-500/30 shadow-[0_0_40px_rgba(139,92,246,0.1)]' : 'bg-slate-900/40 border-slate-800'}`}>
      <div className="flex flex-col items-center text-center">
        {isWinner && (
          <div className="mb-4 inline-flex items-center gap-1.5 px-3 py-1 bg-violet-500/10 text-violet-400 rounded-full text-xs font-bold border border-violet-500/20 uppercase tracking-wider">
            <Trophy className="w-3.5 h-3.5" />
            {t.winnerLabel}
          </div>
        )}
        <div className="relative mb-4">
          <img src={p.avatarUrl} alt={p.userName} className={`w-24 h-24 sm:w-32 sm:h-32 rounded-full object-cover border-4 ${isWinner ? 'border-violet-500' : 'border-slate-800'}`} />
          {isWinner && (
            <div className="absolute -bottom-2 -right-2 bg-slate-900 rounded-full p-2 border-2 border-slate-800">
              <Medal className="w-5 h-5 text-violet-400" />
            </div>
          )}
        </div>
        <div className="text-sm font-medium text-slate-400 mb-1">{label}</div>
        <h3 className="text-xl sm:text-2xl font-bold text-white mb-6 leading-tight">{p.userName}</h3>
        
        <div className="w-full space-y-3">
          <div className="bg-slate-950/50 rounded-2xl p-4 border border-slate-800/80">
            <div className="text-slate-400 text-sm mb-1">{t.totalPoints}</div>
            <div className={`text-3xl font-mono font-bold ${isWinner ? 'text-violet-400' : 'text-white'}`}>
              {p.points.toLocaleString()}
            </div>
          </div>
          <div className="bg-slate-950/50 rounded-2xl p-4 border border-slate-800/80">
            <div className="text-slate-400 text-sm mb-1">{t.totalBadges}</div>
            <div className="text-2xl font-bold text-white">
              {p.badgesCount}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 mb-20 animate-fade-in relative z-30">
      
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 rounded-full border border-slate-800 text-slate-300 font-medium tracking-tight mb-4 shadow-sm">
          <Swords className="w-5 h-5 text-violet-500" />
          {t.compareTitle}
        </div>
        <h2 className="text-3xl sm:text-4xl font-display font-semibold text-white tracking-tight">
          Epic Showdown
        </h2>
      </div>

      <div className="grid md:grid-cols-2 gap-8 relative">
        <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 bg-slate-950 border-4 border-slate-900 rounded-full items-center justify-center z-10 shadow-xl">
          <span className="font-display font-bold text-slate-500 text-xl">VS</span>
        </div>
        {renderProfileCol(profileA, p1Winner, t.profileOneTitle)}
        {renderProfileCol(profileB, p2Winner, t.profileTwoTitle)}
      </div>

      {/* Delta stats */}
      <div className="mt-8 bg-slate-900/40 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-slate-800">
        <h3 className="text-lg font-bold text-white mb-6 text-center">{t.compareStatsTitle}</h3>
        <div className="grid grid-cols-2 gap-4 max-w-2xl mx-auto">
          <div className="bg-slate-950/50 rounded-2xl p-4 text-center border border-slate-800/80">
            <div className="text-slate-400 text-sm mb-2">{t.pointsDiff}</div>
            <div className="text-2xl font-mono font-bold text-emerald-400">
              {Math.abs(profileA.points - profileB.points).toLocaleString()} XP
            </div>
            <div className="text-xs text-slate-500 mt-1">fərq</div>
          </div>
          <div className="bg-slate-950/50 rounded-2xl p-4 text-center border border-slate-800/80">
            <div className="text-slate-400 text-sm mb-2">{t.badgesDiff}</div>
            <div className="text-2xl font-bold text-emerald-400">
              {Math.abs(profileA.badgesCount - profileB.badgesCount)}
            </div>
            <div className="text-xs text-slate-500 mt-1">fərq</div>
          </div>
        </div>
      </div>
      
    </motion.div>
  );
}
