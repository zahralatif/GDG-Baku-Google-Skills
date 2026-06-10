import React, { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { Trophy, Plus, RefreshCw, User, Calendar, Award, Trash2, LogIn } from "lucide-react";
import { LeaderboardParticipant, ParticipantSnapshot } from "../types";
import { auth, db, googleProvider, signInWithPopup } from "../firebase";
import { collection, query, onSnapshot, doc, setDoc, deleteDoc } from "firebase/firestore";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";

import { LEADERBOARD_TRANSLATIONS } from "../translations";
import { GDGLoading } from "./GDGLoading";

const LOCAL_STORAGE_PARTICIPANTS = "cloud_skills_participants";
const LOCAL_STORAGE_SNAPSHOTS = "cloud_skills_snapshots";

// Standard ISO date string YYYY-MM-DD
const getTodayDateString = () => new Date().toISOString().split("T")[0];

interface LeaderboardTrackerProps {
  language: "aze" | "eng" | "rus";
}

export default function LeaderboardTracker({ language }: LeaderboardTrackerProps) {
  const t = LEADERBOARD_TRANSLATIONS[language] || LEADERBOARD_TRANSLATIONS["eng"];

  const [participants, setParticipants] = useState<LeaderboardParticipant[]>([]);
  const [snapshots, setSnapshots] = useState<ParticipantSnapshot[]>([]);

  const [startDate, setStartDate] = useState("2026-06-10");
  const [endDate, setEndDate] = useState(getTodayDateString());

  const [newFullName, setNewFullName] = useState("");
  const [newProfileId, setNewProfileId] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const itemsPerPage = 10;
  const [user, setUser] = useState<FirebaseUser | null>(null);

  const formatDateLabel = (dateStr: string) => {
    if (!dateStr) return "";
    const [year, month, day] = dateStr.split("-");
    const d = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  // Listen for Auth State Changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setParticipants([]);
        setSnapshots([]);
      }
    });
    return () => unsub();
  }, []);

  // Sync data from Firestore
  useEffect(() => {
    if (!user) return;
    
    const qPart = query(collection(db, `users/${user.uid}/participants`));
    const unsubPart = onSnapshot(qPart, (snap) => {
      const p = snap.docs.map(doc => doc.data() as LeaderboardParticipant);
      setParticipants(p);
    }, (error) => {
      console.error("Firestore participants error", error);
    });

    const qSnaps = query(collection(db, `users/${user.uid}/snapshots`));
    const unsubSnaps = onSnapshot(qSnaps, (snap) => {
      const s = snap.docs.map(doc => {
        const data = doc.data() as ParticipantSnapshot;
        return { ...data, docId: doc.id };
      });
      setSnapshots(s);
    }, (error) => {
      console.error("Firestore snapshots error", error);
    });

    return () => {
      unsubPart();
      unsubSnaps();
    };
  }, [user]);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      console.error("Login failed", e);
    }
  };

  const extractProfileId = (input: string) => {
    let profileId = input.trim().replace(/\s/g, "");
    if (profileId.includes("/public_profiles/")) {
      const parts = profileId.split("/public_profiles/");
      profileId = parts[parts.length - 1].split("?")[0].split("/")[0];
    } else if (profileId.includes("/")) {
      const parts = profileId.split("/");
      profileId = parts[parts.length - 1].split("?")[0];
    }
    return profileId;
  };

  const fetchProfileData = async (profileId: string) => {
    const res = await fetch(`/api/fetch-profile/${encodeURIComponent(profileId)}`);
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.message || t.fetchFailed);
    }
    return await res.json();
  };

  const addParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFullName || !newProfileId) return;

    setErrorMsg("");
    setSuccessMsg("");
    setIsAdding(true);

    try {
      const extractedId = extractProfileId(newProfileId);
      
      // Don't add duplicate profiles
      if (participants.some(p => p.profileId === extractedId)) {
        throw new Error(t.profileExists);
      }

      const profileData = await fetchProfileData(extractedId);
      
      const newParticipant: LeaderboardParticipant = {
        id: crypto.randomUUID(),
        userId: user?.uid,
        fullName: newFullName.trim(),
        profileId: profileData.profileId,
        addedAt: Date.now()
      };

      const newSnapshot: ParticipantSnapshot = {
        participantId: newParticipant.id,
        userId: user?.uid,
        timestamp: Date.now(),
        date: getTodayDateString(),
        points: profileData.points || 0,
        badgesCount: profileData.badgesCount || 0
      };

      const docId = `${newParticipant.id}_${Date.now()}`;

      if (user) {
        await setDoc(doc(db, `users/${user.uid}/participants/${newParticipant.id}`), newParticipant);
        await setDoc(doc(db, `users/${user.uid}/snapshots/${docId}`), newSnapshot);
      } else {
        throw new Error(t.mustLogin);
      }
      
      setNewFullName("");
      setNewProfileId("");
    } catch (err: any) {
      setErrorMsg(err.message || t.error);
    } finally {
      setIsAdding(false);
    }
  };

  const syncAllData = async () => {
    if (participants.length === 0) return;
    setIsSyncing(true);
    setErrorMsg("");
    setSuccessMsg("");

    let updatedCount = 0;
    const today = getTodayDateString();

    for (const p of participants) {
      try {
        const profileData = await fetchProfileData(p.profileId);
        
        // Find the latest snapshot for this participant
        const pSnaps = snapshots.filter(s => s.participantId === p.id).sort((a,b) => b.timestamp - a.timestamp);
        const lastSnap = pSnaps[0]; // latest because we sorted descending

        const currentPoints = profileData.points || 0;
        const currentBadges = profileData.badgesCount || 0;

        const needsNewSnapshot = !lastSnap || lastSnap.date !== today || lastSnap.points !== currentPoints || lastSnap.badgesCount !== currentBadges;

        if (needsNewSnapshot) {
          const snap: ParticipantSnapshot = {
            participantId: p.id,
            userId: user?.uid,
            timestamp: Date.now(),
            date: today,
            points: currentPoints,
            badgesCount: currentBadges
          };

          if (user) {
            await setDoc(doc(db, `users/${user.uid}/snapshots/${p.id}_${Date.now()}`), snap);
          }
          updatedCount++;
        }
      } catch (err) {
        console.error(`Failed to sync ${p.profileId}:`, err);
      }
    }

    if (updatedCount > 0) {
      setSuccessMsg(t.syncSuccess);
      setTimeout(() => setSuccessMsg(""), 3000);
    } else {
      setSuccessMsg(t.upToDate);
      setTimeout(() => setSuccessMsg(""), 3000);
    }
    setIsSyncing(false);
  };

  const removeParticipant = async (id: string) => {
    if (!user) return;
    if (window.confirm(t.confirmDelete)) {
      try {
        await deleteDoc(doc(db, `users/${user.uid}/participants/${id}`));
        const userSnaps = snapshots.filter(s => s.participantId === id);
        for (const s of userSnaps) {
           const docId = (s as any).docId || `${s.participantId}_${s.date}`;
           await deleteDoc(doc(db, `users/${user.uid}/snapshots/${docId}`));
        }
      } catch (e) {
        console.error("Delete failed", e);
      }
    }
  };

  const leaderboardData = useMemo(() => {
    return participants.map(p => {
      // Find snapshots for this user
      const userSnaps = snapshots.filter(s => s.participantId === p.id).sort((a, b) => a.timestamp - b.timestamp);
      
      if (userSnaps.length === 0) {
        return { participant: p, startPoints: 0, endPoints: 0, gained: 0 };
      }

      // Start snapshot logic:
      // We want the most recent point strictly before the startDate as baseline.
      // If there are none before the startDate, it means they started ON or AFTER the startDate.
      // So we pick their earliest available snapshot on the startDate, or just the earliest overall.
      const snapsBeforeStart = userSnaps.filter(s => s.date < startDate);
      let startSnap;
      if (snapsBeforeStart.length > 0) {
        startSnap = snapsBeforeStart[snapsBeforeStart.length - 1]; // latest before startDate
      } else {
        const snapsOnStart = userSnaps.filter(s => s.date === startDate);
        if (snapsOnStart.length > 0) {
           startSnap = snapsOnStart[0]; // earliest on the exact startDate
        } else {
           startSnap = userSnaps[0]; // earliest available
        }
      }

      // End snapshot logic:
      // We want the absolute latest point up to the end of the endDate.
      const snapsBeforeOrOnEnd = userSnaps.filter(s => s.date <= endDate);
      const endSnap = snapsBeforeOrOnEnd.length > 0 
        ? snapsBeforeOrOnEnd[snapsBeforeOrOnEnd.length - 1] 
        : startSnap;

      const startPoints = startSnap.points;
      const endPoints = endSnap.points;
      // Points can decrease if a badge/quest is revoked, but gained shouldn't be negative generally.
      const gained = Math.max(0, endPoints - startPoints);

      return {
        participant: p,
        startPoints,
        endPoints,
        gained
      };
    }).filter(item => {
      if (!searchQuery.trim()) return true;
      const term = searchQuery.toLowerCase();
      const n1 = item.participant.fullName?.toLowerCase() || "";
      const n2 = (item.participant as any).name?.toLowerCase() || "";
      const n3 = (item.participant as any).surname?.toLowerCase() || "";
      return n1.includes(term) || n2.includes(term) || n3.includes(term);
    }).sort((a, b) => {
      if (b.gained !== a.gained) return b.gained - a.gained;
      return b.endPoints - a.endPoints;
    }); // Sort by gained points descending, then end points
  }, [participants, snapshots, startDate, endDate, searchQuery]);


  const totalPages = Math.ceil(leaderboardData.length / itemsPerPage);
  
  const getPaginationOptions = () => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);
    
    if (page <= 3) return [1, 2, 3, 4, "...", totalPages];
    if (page >= totalPages - 2) return [1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    return [1, "...", page - 1, page, page + 1, "...", totalPages];
  };

  return (
    <div className="w-full relative z-30 mb-20 space-y-8 animate-fade-in">
      <div className="bg-slate-900/40 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-slate-800 flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white flex items-center gap-3">
            <Trophy className="w-8 h-8 text-violet-500" />
            {t.title}
          </h2>
          <p className="text-slate-400 mt-2 font-medium">{t.desc}</p>
        </div>
        
        {user ? (
          <button
            type="button"
            onClick={syncAllData}
            disabled={isSyncing || participants.length === 0}
            className="flex items-center gap-2 px-6 py-3.5 bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-semibold rounded-2xl shadow-lg shadow-indigo-200/50 hover:shadow-xl hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSyncing ? <GDGLoading className="mr-1" /> : <RefreshCw className="w-5 h-5" />}
            {t.syncBtn}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLogin}
            className="flex items-center gap-2 px-6 py-3.5 bg-slate-950 text-slate-300 font-semibold rounded-2xl shadow border border-slate-800 hover:border-violet-500/40 transition-all cursor-pointer"
          >
            <LogIn className="w-5 h-5 text-violet-500" />
            Google ilə Giriş
          </button>
        )}
      </div>

      {!user ? (
        <div className="bg-slate-900/40 backdrop-blur-xl rounded-3xl p-12 border border-slate-800 text-center flex flex-col items-center justify-center">
          <div className="w-20 h-20 bg-slate-950 border border-slate-800 rounded-full flex items-center justify-center mb-6">
            <Trophy className="w-10 h-10 text-violet-400" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Sistemə daxil olun</h3>
          <p className="text-slate-400 max-w-md">Liderlər cədvəlini izləmək və öz iştirakçılarınızı hər yerdə yaddaşda saxlamaq üçün zəhmət olmasa Google hesabınızla daxil olun.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-3 gap-8">
        {/* ADD PARTICIPANT SIDEBAR */}
        <div className="md:col-span-1 bg-slate-900/40 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-slate-800 h-fit">
          <h3 className="text-xl font-display font-semibold text-white flex items-center gap-2 mb-6">
            <User className="w-6 h-6 text-violet-500" />
            {t.addParticipant}
          </h3>

          <div className="space-y-4">
            <div>
              <input
                type="text"
                placeholder={t.fullNamePlace}
                value={newFullName}
                onChange={e => setNewFullName(e.target.value)}
                className="w-full px-5 py-3.5 rounded-2xl border border-slate-800 focus:outline-none focus:ring-4 focus:ring-violet-500/10 focus:border-violet-500 bg-slate-950 transition-all font-medium text-white placeholder:text-slate-500"
              />
            </div>
            <div>
              <input
                type="text"
                placeholder={t.urlPlace}
                value={newProfileId}
                onChange={e => setNewProfileId(e.target.value)}
                className="w-full px-5 py-3.5 rounded-2xl border border-slate-800 focus:outline-none focus:ring-4 focus:ring-violet-500/10 focus:border-violet-500 bg-slate-950 transition-all font-medium text-white placeholder:text-slate-500"
              />
            </div>
            
            {errorMsg && (
              <div className="px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400 font-medium">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={(e: any) => addParticipant(e)}
              disabled={isAdding || !newFullName || !newProfileId}
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-semibold rounded-2xl shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer mt-2"
            >
              {isAdding ? <GDGLoading /> : <Plus className="w-5 h-5" />}
              {t.addBtn}
            </button>
          </div>

          {successMsg && (
            <div className="mt-4 px-4 py-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-sm text-emerald-400 font-medium">
              {successMsg}
            </div>
          )}
        </div>

        {/* LEADERBOARD VIEW */}
        <div className="md:col-span-2 space-y-6">
          <div className="bg-slate-900/40 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-slate-800">
            <div className="flex flex-col lg:flex-row gap-4 mb-8">
              <div className="flex flex-col lg:flex-row gap-4 lg:items-end bg-slate-950/50 p-4 rounded-2xl border border-slate-800/80 flex-1">
                <div className="flex-1 space-y-2 min-w-[150px]">
                  <label className="text-sm font-semibold text-slate-400 flex items-center gap-1.5 ml-1">
                    <Calendar className="w-4 h-4 text-violet-500" /> {t.startDate}
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    className="w-full px-5 py-3 rounded-xl border border-slate-800 focus:outline-none focus:ring-4 focus:ring-violet-500/10 focus:border-violet-500 transition-all text-white bg-slate-950/60 date-input"
                  />
                </div>
                <div className="flex-1 space-y-2 min-w-[150px]">
                  <label className="text-sm font-semibold text-slate-400 flex items-center gap-1.5 ml-1">
                    <Calendar className="w-4 h-4 text-violet-500" /> {t.endDate}
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={e => setEndDate(e.target.value)}
                    className="w-full px-5 py-3 rounded-xl border border-slate-800 focus:outline-none focus:ring-4 focus:ring-violet-500/10 focus:border-violet-500 transition-all text-white bg-slate-950/60 date-input"
                  />
                </div>
              </div>
              <div className="flex flex-col lg:flex-row gap-4 lg:items-end bg-slate-950/50 p-4 rounded-2xl border border-slate-800/80">
                <div className="space-y-2 lg:w-48">
                  <label className="text-sm font-semibold text-slate-400 flex ml-1">Search</label>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search by name..."
                    className="w-full px-5 py-3 rounded-xl border border-slate-800 focus:outline-none focus:ring-4 focus:ring-violet-500/10 focus:border-violet-500 transition-all text-white bg-slate-950/60 placeholder-slate-600"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const headers = ["Rank", "Name", "Profile ID", "Start Points", "End Points", "Gained Points"];
                    const csvRows = [headers.join(",")];
                    leaderboardData.forEach((row, i) => {
                      const fallbackName = `${(row.participant as any).name || ""} ${(row.participant as any).surname || ""}`.trim();
                      const name = (row.participant.fullName || fallbackName || "").replace(/,/g, " ");
                      csvRows.push([i + 1, name, row.participant.profileId, row.startPoints, row.endPoints, row.gained].join(","));
                    });
                    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `leaderboard_${startDate}_${endDate}.csv`;
                    a.click();
                  }}
                  className="px-5 py-3 rounded-xl font-medium flex items-center justify-center bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all whitespace-nowrap"
                >
                  Download CSV
                </button>
              </div>
            </div>

            {leaderboardData.length === 0 ? (
              <div className="py-16 text-center text-slate-500 bg-slate-950/50 rounded-2xl border border-dashed border-slate-800">
                 <Trophy className="w-16 h-16 mx-auto text-violet-500/30 mb-4" />
                 <p className="text-lg font-medium text-slate-300">{t.noData}</p>
                 <p className="text-sm mt-1 text-slate-500">Reytinqi görmək üçün iştirakçı əlavə edin.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-800 shadow-sm bg-slate-950/30">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-950/80 border-b border-slate-800 text-sm font-bold text-slate-400">
                      <th className="p-4 pl-6">{t.rank}</th>
                      <th className="p-4">{t.participant}</th>
                      <th className="p-4 hidden md:table-cell">
                        <div className="flex flex-col">
                          <span>{t.startPoints}</span>
                          <span className="text-xs font-normal text-slate-500 mt-0.5">{formatDateLabel(startDate)}</span>
                        </div>
                      </th>
                      <th className="p-4 hidden md:table-cell">
                        <div className="flex flex-col">
                          <span>{t.endPoints}</span>
                          <span className="text-xs font-normal text-slate-500 mt-0.5">{formatDateLabel(endDate)}</span>
                        </div>
                      </th>
                      <th className="p-4 text-violet-400">{t.gainedPoints}</th>
                      <th className="p-4 w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {isSyncing ? (
                      [...Array(3)].map((_, i) => (
                        <tr key={`skel-${i}`} className="animate-pulse">
                          <td className="p-4 pl-6"><div className="w-10 h-10 bg-slate-800 rounded-xl"></div></td>
                          <td className="p-4"><div className="w-32 h-5 bg-slate-800 rounded-md mb-2"></div><div className="w-20 h-3 bg-slate-800 rounded-md"></div></td>
                          <td className="p-4 hidden md:table-cell"><div className="w-16 h-4 bg-slate-800 rounded-md mb-2"></div><div className="w-12 h-3 bg-slate-800 rounded-md"></div></td>
                          <td className="p-4 hidden md:table-cell"><div className="w-16 h-4 bg-slate-800 rounded-md mb-2"></div><div className="w-12 h-3 bg-slate-800 rounded-md"></div></td>
                          <td className="p-4"><div className="w-16 h-5 bg-slate-800 rounded-md"></div></td>
                          <td className="p-4 pr-6"></td>
                        </tr>
                      ))
                    ) : (
                      leaderboardData.slice((page - 1) * itemsPerPage, page * itemsPerPage).map((item, index) => {
                        const globalIndex = (page - 1) * itemsPerPage + index;
                        return (
                        <motion.tr 
                          key={item.participant.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.05 }}
                          className="group hover:bg-slate-800/30 transition-colors"
                        >
                        <td className="p-4 pl-6">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-sm ${
                            globalIndex === 0 ? "bg-amber-500/10 text-amber-500 ring-2 ring-amber-500/20" :
                            globalIndex === 1 ? "bg-slate-400/10 text-slate-300 ring-2 ring-slate-400/20" :
                            globalIndex === 2 ? "bg-orange-500/10 text-orange-400 ring-2 ring-orange-500/20" :
                            "bg-slate-900 text-slate-400 font-semibold"
                          }`}>
                            #{globalIndex + 1}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="font-bold text-white text-base">
                            {item.participant.fullName || `${(item.participant as any).name || ""} ${(item.participant as any).surname || ""}`.trim()}
                          </div>
                          <a 
                            href={`https://www.cloudskillsboost.google/public_profiles/${item.participant.profileId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-violet-400 hover:text-violet-300 hover:underline font-medium mt-0.5 inline-block"
                          >
                            {t.viewProfile} ↗
                          </a>
                        </td>
                        <td className="p-4 hidden md:table-cell text-slate-400 font-mono text-sm">
                          {item.startPoints.toLocaleString()} XP
                        </td>
                        <td className="p-4 hidden md:table-cell text-slate-400 font-mono text-sm font-medium">
                          {item.endPoints.toLocaleString()} XP
                        </td>
                        <td className="p-4">
                          <div className="font-mono font-bold text-violet-400 text-base">
                            +{item.gained.toLocaleString()} XP
                          </div>
                          {item.gained > 0 && (
                            <div className="text-[10px] text-emerald-400 font-sans mt-1 whitespace-nowrap bg-emerald-400/10 border border-emerald-400/20 px-2 py-0.5 rounded-md inline-block">
                              {(t as any).newXpGained}
                            </div>
                          )}
                        </td>
                        <td className="p-4 pr-6">
                          <button 
                            type="button"
                            onClick={() => removeParticipant(item.participant.id)}
                            className="text-slate-500 hover:text-red-400 transition-colors p-2 rounded-xl hover:bg-red-500/10 opacity-0 group-hover:opacity-100 cursor-pointer"
                            title={t.delete}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </motion.tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
            
            {/* Pagination Controls */}
            {leaderboardData.length > itemsPerPage && !isSyncing && (
              <div className="flex bg-slate-950/50 p-2 sm:p-4 rounded-b-2xl border border-slate-800 border-t-0 items-center justify-between shadow-sm">
                <span className="text-sm text-slate-500 ml-2 hidden sm:inline">
                  {(t as any).totalLabel || "Total:"} <span className="font-mono text-slate-300 font-semibold">{leaderboardData.length}</span>
                </span>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-center sm:justify-end">
                  <button 
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold transition-all bg-slate-900 border border-slate-700 text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-800"
                  >
                    {(t as any).btnPrev || "Prev"}
                  </button>
                  <div className="flex gap-1 px-1">
                    {getPaginationOptions().map((p, idx) => (
                      p === "..." ? (
                        <span key={`dots-${idx}`} className="w-8 h-8 flex-shrink-0 flex items-center justify-center text-slate-500 font-bold">...</span>
                      ) : (
                        <button
                          key={`page-${p}`}
                          onClick={() => setPage(p as number)}
                          className={`w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-lg text-sm font-bold transition-all ${
                            page === p 
                              ? "bg-violet-600 text-white border border-violet-500/50 shadow-md" 
                              : "bg-slate-900 border border-slate-800 text-slate-400 hover:bg-slate-800"
                          }`}
                        >
                          {p}
                        </button>
                      )
                    ))}
                  </div>
                  <button 
                    onClick={() => setPage(Math.min(Math.ceil(leaderboardData.length / itemsPerPage), page + 1))}
                    disabled={page === Math.ceil(leaderboardData.length / itemsPerPage)}
                    className="px-3 py-1.5 flex-shrink-0 rounded-lg text-sm font-semibold transition-all bg-slate-900 border border-slate-700 text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-800"
                  >
                    {(t as any).btnNext || "Next"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
