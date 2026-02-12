export interface RatingRecord {
  id: string;
  user_id: string;
  url: string;
  title: string;
  score: number;
  rated_at: string;
  created_at: string;
}

export interface UserProfile {
  userId: string;
  totalRatings: number;
  averageScore: number;
  categories: CategoryScore[];
  domains: DomainScore[];
  timePatterns: TimePattern;
  interests: InterestTag[];
  sentiment: SentimentAnalysis;
}

export interface CategoryScore {
  category: string;
  count: number;
  averageScore: number;
  weight: number;
}

export interface DomainScore {
  domain: string;
  count: number;
  averageScore: number;
  lastVisited: string;
}

export interface TimePattern {
  hourlyDistribution: Record<number, number>;
  weekdayDistribution: Record<number, number>;
  peakHours: number[];
}

export interface InterestTag {
  tag: string;
  weight: number;
  frequency: number;
}

export interface SentimentAnalysis {
  positive: number; // 7-10分的比例
  neutral: number;  // 4-6分的比例
  negative: number; // 1-3分的比例
  overallSentiment: 'positive' | 'neutral' | 'negative';
}
