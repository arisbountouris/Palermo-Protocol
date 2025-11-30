import { GoogleGenAI } from "@google/genai";
import { Role } from '../types';

const getClient = () => {
  // process.env.API_KEY is an environment variable, not a hardcoded key.
  // If it doesn't exist, the app runs in Offline Mode.
  const apiKey = process.env.API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
};

const SYSTEM_PROMPT = `
Role: You are SYSTEM_CORE, a slightly glitchy, cyberpunk AI narrator for a game called "THE_PALERMO_PROTOCOL" (Mafia/Werewolf).
Tone: Ominous, digital, terminal-style. Use specific jargon: "Corrupt" (Kill), "Quarantine" (Lynch), "Scan" (Investigate), "Packet Loss" (Death).
Format: Keep it brief. Max 2-3 sentences. Use emojis: 👾, 💾, 👁️, 🕸️, 🔋, 🛑, 🧬.
`;

// --- OFFLINE FALLBACK NARRATIVES ---

const OFFLINE_INTROS = [
  "SYSTEM_CORE ONLINE. INITIALIZING PALERMO_PROTOCOL... [CONNECTION: LOCAL_ONLY]",
  "WARNING: EXTERNAL NETWORK SEVERED. RUNNING LOCAL SIMULATION. GOOD LUCK, NODES.",
  "BOOT SEQUENCE COMPLETE. WELCOME TO THE DIGITAL VOID. TRUST NO ONE.",
  "PROTOCOL START. THE GLITCH IS ALREADY INSIDE THE PERIMETER."
];

const OFFLINE_NIGHT_REPORTS = (victim: string | null, saved: string | null) => {
  if (victim) {
    return [
      `[ALERT]: NODE ${victim} HAS BEEN CORRUPTED. DATA IRRETRIEVABLE.`,
      `SYSTEM BREACH DETECTED. USER ${victim} DELETED FROM DATABASE.`,
      `FATAL EXCEPTION: ${victim} ENCOUNTERED A CRITICAL ERROR. TERMINATED.`,
      `THE GLITCH STRUCK. ${victim} IS GONE. STATIC REMAINS.`
    ];
  } else if (saved) {
    return [
      `[STATUS]: ATTACK ON ${saved} THWARTED BY SECURITY PATCH. NO CASUALTIES.`,
      `FIREWALL INTEGRITY HELD. ${saved} WAS TARGETED BUT SAVED.`,
      `INTERCEPTION SUCCESSFUL. MALICIOUS PACKET BLOCKED. EVERYONE SURVIVED.`
    ];
  } else {
    return [
      `[STATUS]: SYSTEM STABLE. NO PACKET LOSS DETECTED OVERNIGHT.`,
      `SILENCE IN THE NETWORK. NO NODES WERE COMPROMISED.`,
      `THE GLITCH WAS DORMANT. MORNING PROTOCOLS INITIATED WITHOUT ERROR.`
    ];
  }
};

const OFFLINE_VOTE_REPORTS = (name: string, role: Role) => [
  `[SYSTEM]: NODE ${name} EJECTED. AUTOPSY REVEALS ROLE: ${role}.`,
  `QUARANTINE COMPLETE. ${name} HAS BEEN REMOVED. FILE TYPE: ${role}.`,
  `EXECUTING DELETION_PROTOCOL ON ${name}... IDENTITY CONFIRMED: ${role}.`,
  `USER ${name} DISCONNECTED. SCANNING RESIDUAL DATA... ROLE: ${role}.`
];

const getRandom = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

// --- SERVICE FUNCTIONS ---

export const generateNightReport = async (
  victimName: string | null,
  savedName: string | null,
  round: number
): Promise<string> => {
  const ai = getClient();
  if (!ai) {
    return getRandom(OFFLINE_NIGHT_REPORTS(victimName, savedName));
  }

  const prompt = `
    Round: ${round}
    Event: Night Phase Complete.
    Outcome: ${
      victimName 
        ? `The Glitch successfully corrupted user '${victimName}'. They are dead.` 
        : savedName 
          ? `The Glitch tried to corrupt '${savedName}', but The Patch successfully backed them up. No death.` 
          : `The Glitch was inactive or blocked. No one died.`
    }
    Task: Write a short system log reporting this outcome to the surviving users.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        thinkingConfig: { thinkingBudget: 0 }
      }
    });
    return response.text || getRandom(OFFLINE_NIGHT_REPORTS(victimName, savedName));
  } catch (error) {
    return getRandom(OFFLINE_NIGHT_REPORTS(victimName, savedName));
  }
};

export const generateVotingResult = async (
  ejectedName: string,
  ejectedRole: Role
): Promise<string> => {
  const ai = getClient();
  if (!ai) return getRandom(OFFLINE_VOTE_REPORTS(ejectedName, ejectedRole));

  const prompt = `
    Event: Voting Complete.
    Outcome: User '${ejectedName}' was voted to be Quarantined (Deleted).
    True Role: ${ejectedRole}.
    Task: Write a terminal message confirming their deletion and revealing their true nature.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        thinkingConfig: { thinkingBudget: 0 }
      }
    });
    return response.text || getRandom(OFFLINE_VOTE_REPORTS(ejectedName, ejectedRole));
  } catch (error) {
    return getRandom(OFFLINE_VOTE_REPORTS(ejectedName, ejectedRole));
  }
};

export const generateIntro = async (): Promise<string> => {
    const ai = getClient();
    if (!ai) return getRandom(OFFLINE_INTROS);

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: "Generate a short, glitchy, welcoming message for the start of the simulation.",
            config: {
                systemInstruction: SYSTEM_PROMPT,
                thinkingConfig: { thinkingBudget: 0 }
            }
        });
        return response.text || getRandom(OFFLINE_INTROS);
    } catch (e) {
        return getRandom(OFFLINE_INTROS);
    }
}