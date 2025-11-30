export enum Role {
  GLITCH = 'THE_GLITCH',
  FIREWALL = 'THE_FIREWALL',
  PATCH = 'THE_PATCH',
  NODE = 'NODE'
}

export enum Phase {
  START = 'START',
  SETUP = 'SETUP',
  ROLE_REVEAL = 'ROLE_REVEAL',
  NIGHT_INTRO = 'NIGHT_INTRO',
  NIGHT_ACTION = 'NIGHT_ACTION',
  DAY_REVEAL = 'DAY_REVEAL',
  DISCUSSION = 'DISCUSSION',
  VOTING = 'VOTING',
  GAME_OVER = 'GAME_OVER'
}

export interface Player {
  id: string;
  name: string;
  role: Role;
  isAlive: boolean;
  isProtected?: boolean; // For the current night
}

export interface GameState {
  players: Player[];
  phase: Phase;
  round: number;
  logs: string[];
  currentActorIndex: number; // For role reveal and night actions
  nightActions: {
    targetId: string | null;
    scanId: string | null;
    scanResult: string | null;
    protectedId: string | null;
  };
  winner: 'GLITCH' | 'NODES' | null;
  narrative: string | null; // AI generated flavor text
}

export interface LogEntry {
  timestamp: string;
  message: string;
  type: 'info' | 'alert' | 'success' | 'error';
}