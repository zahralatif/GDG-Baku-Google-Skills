export interface Badge {
  title: string;
  image: string;
  earnedDate: string;
  type?: "skill" | "trivia" | "game" | "course";
  points?: number;
}

export interface ProfileData {
  profileId: string;
  userName: string;
  avatarUrl: string;
  badgesCount: number;
  badges: Badge[];
  points?: number;
}

export interface CalculationBreakdown {
  triviaPoints: number;
  gamePoints: number;
  skillMilestonePoints: number;
  totalPoints: number;
}

export interface LeaderboardParticipant {
  id: string;
  userId?: string;
  fullName: string;
  profileId: string;
  addedAt: number;
}

export interface ParticipantSnapshot {
  participantId: string;
  userId?: string;
  timestamp: number;
  date: string; // YYYY-MM-DD
  points: number;
  badgesCount: number;
}
