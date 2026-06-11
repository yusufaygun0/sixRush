import type { Rarity } from "@/lib/game";

export type ScoreRow = {
  id: string;
  nickname: string;
  six_count: number;
  percentage: number;
  rarity: Rarity;
  ip_hash: string | null;
  user_agent_hash: string | null;
  created_at: string;
};

export type PublicScore = Omit<ScoreRow, "ip_hash" | "user_agent_hash">;

export type Database = {
  public: {
    Tables: {
      scores: {
        Row: ScoreRow;
        Insert: {
          id?: string;
          nickname: string;
          six_count: number;
          percentage: number;
          rarity: Rarity;
          ip_hash?: string | null;
          user_agent_hash?: string | null;
          created_at?: string;
        };
        Update: Partial<ScoreRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
