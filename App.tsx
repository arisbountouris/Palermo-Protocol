import React, { useState, useEffect, useRef } from 'react';
import { TerminalButton, TerminalCard, GlitchHeader } from './components/TerminalUI';
import { generateNightReport, generateVotingResult, generateIntro } from './services/geminiService';
import { Player, Role, Phase, GameState } from './types';
import { 
  Users, 
  ShieldAlert, 
  Eye, 
  Skull, 
  Activity, 
  Cpu, 
  Power, 
  RotateCcw,
  Play
} from 'lucide-react';

// --- HELPERS ---
const shuffle = <T,>(array: T[]): T[] => {
  return [...array].sort(() => Math.random() - 0.5);
};

const INITIAL_ROLES = [Role.GLITCH, Role.FIREWALL, Role.PATCH]; // Minimum roles

const App: React.FC = () => {
  // --- STATE ---
  const [players, setPlayers] = useState<Player[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [phase, setPhase] = useState<Phase>(Phase.START);
  const [round, setRound] = useState(1);
  const [logs, setLogs] = useState<string[]>([]);
  const [narrative, setNarrative] = useState<string | null>(null);
  
  // Night Action State
  const [currentActorIndex, setCurrentActorIndex] = useState(0);
  const [nightActions, setNightActions] = useState<GameState['nightActions']>({
    targetId: null,
    scanId: null,
    scanResult: null,
    protectedId: null
  });

  // Loading States
  const [isProcessing, setIsProcessing] = useState(false);
  const [showRole, setShowRole] = useState(false);

  // Refs for scrolling logs
  const logsEndRef = useRef<HTMLDivElement>(null);

  // --- EFFECTS ---
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  useEffect(() => {
    if (phase === Phase.START) {
      addLog("SYSTEM_CORE BOOT SEQUENCE INITIATED...");
      generateIntro().then(text => setNarrative(text));
    }
  }, [phase]);

  const addLog = (msg: string) => {
    setLogs(prev => [...prev, `> [${new Date().toLocaleTimeString('en-US', { hour12: false })}]: ${msg}`]);
  };

  const resetGame = () => {
    setPlayers([]);
    setInputValue('');
    setLogs([]);
    setNarrative(null);
    setRound(1);
    setCurrentActorIndex(0);
    setNightActions({ targetId: null, scanId: null, scanResult: null, protectedId: null });
    setIsProcessing(false);
    setShowRole(false);
    setPhase(Phase.START);
  };

  // --- GAME LOGIC: SETUP ---

  const addPlayer = () => {
    if (!inputValue.trim()) return;
    if (players.find(p => p.name.toLowerCase() === inputValue.trim().toLowerCase())) {
        addLog(`ERROR: DUPLICATE_NODE_ID "${inputValue}" DETECTED.`);
        return;
    }
    const newPlayer: Player = {
      id: crypto.randomUUID(),
      name: inputValue.trim(),
      role: Role.NODE, // Placeholder
      isAlive: true
    };
    setPlayers([...players, newPlayer]);
    setInputValue('');
    addLog(`NODE "${newPlayer.name}" REGISTERED.`);
  };

  const startGame = () => {
    if (players.length < 3) {
      addLog("ERROR: INSUFFICIENT NODES. MINIMUM 3 REQUIRED.");
      return;
    }

    // Assign Roles
    let availableRoles = [...INITIAL_ROLES];
    
    // Logic: 
    // Always 1 Glitch.
    // Always 1 Firewall.
    // If >= 4 players, 1 Patch.
    // Rest Nodes.
    
    const roleDeck: Role[] = [Role.GLITCH, Role.FIREWALL];
    if (players.length >= 4) roleDeck.push(Role.PATCH);
    
    while (roleDeck.length < players.length) {
      roleDeck.push(Role.NODE);
    }

    const shuffledRoles = shuffle(roleDeck);
    const assignedPlayers = players.map((p, i) => ({ ...p, role: shuffledRoles[i] }));

    setPlayers(assignedPlayers);
    setPhase(Phase.ROLE_REVEAL);
    setCurrentActorIndex(0);
    setRound(1);
    addLog("ROLES ASSIGNED. INITIATING IDENTITY VERIFICATION PROTOCOL.");
    setNarrative("Pass the device to each player to verify their identity. DO NOT reveal your screen to others.");
  };

  // --- GAME LOGIC: ROLE REVEAL ---

  const nextReveal = () => {
    setShowRole(false);
    if (currentActorIndex + 1 < players.length) {
      setCurrentActorIndex(prev => prev + 1);
    } else {
      setPhase(Phase.NIGHT_INTRO);
      addLog("ALL IDENTITIES VERIFIED. ENTERING STANDBY MODE.");
      setNarrative("The System is entering Standby Mode. All Nodes, deactivate your visual sensors (close your eyes).");
    }
  };

  // --- GAME LOGIC: NIGHT PHASE ---

  const startNightActions = () => {
    setPhase(Phase.NIGHT_ACTION);
    setCurrentActorIndex(0);
    setNightActions({ targetId: null, scanId: null, scanResult: null, protectedId: null });
    // Reset protection status from previous night
    setPlayers(prev => prev.map(p => ({ ...p, isProtected: false })));
  };

  const handleNightAction = (targetId: string | null) => {
    const actor = players[currentActorIndex];
    if (!actor) return; // Should not happen

    // Update nightly actions based on role
    if (actor.role === Role.GLITCH) {
      setNightActions(prev => ({ ...prev, targetId }));
      addLog(`GLITCH TARGET ACQUIRED.`); 
    } else if (actor.role === Role.FIREWALL) {
      // If we are actively scanning (targetId provided)
      if (targetId) {
        const target = players.find(p => p.id === targetId);
        const result = target?.role === Role.GLITCH ? "MALICIOUS CODE DETECTED" : "CLEAN NODE";
        setNightActions(prev => ({ ...prev, scanId: targetId, scanResult: result }));
        // CRITICAL FIX: Return early so the Firewall can see the result. Do not advance yet.
        return;
      }
      // If targetId is null, it means we are skipping OR confirming the result to proceed.
    } else if (actor.role === Role.PATCH) {
      setNightActions(prev => ({ ...prev, protectedId: targetId }));
    }

    // Move to next alive player
    let nextIndex = currentActorIndex + 1;
    let foundNext = false;
    for (let i = nextIndex; i < players.length; i++) {
       if (players[i].isAlive) {
         setCurrentActorIndex(i);
         foundNext = true;
         setShowRole(false);
         break;
       }
    }

    if (!foundNext) {
      // End of Night
      processNightResults();
    } else {
       setShowRole(false);
    }
  };

  const processNightResults = async () => {
    setIsProcessing(true);
    setPhase(Phase.DAY_REVEAL);
    
    // Calculate outcome
    let victimId = nightActions.targetId;
    const protectedId = nightActions.protectedId;
    
    let deadPlayerName: string | null = null;
    let savedPlayerName: string | null = null;

    if (victimId) {
      if (victimId === protectedId) {
        // Saved!
        savedPlayerName = players.find(p => p.id === victimId)?.name || null;
        victimId = null; // No death
      } else {
        // Die
        deadPlayerName = players.find(p => p.id === victimId)?.name || null;
      }
    }

    // Generate Narrative
    const flavorText = await generateNightReport(deadPlayerName, savedPlayerName, round);
    setNarrative(flavorText);

    // Update Player State
    if (victimId) {
       setPlayers(prev => prev.map(p => p.id === victimId ? { ...p, isAlive: false } : p));
       addLog(`NODE ${deadPlayerName} DELETED.`);
    } else {
       addLog(`NO DELETIONS OCCURRED.`);
    }

    checkWinCondition(victimId ? 1 : 0); 
    
    setIsProcessing(false);
  };

  const checkWinCondition = (newDeaths: number = 0) => {
    // Handled in useEffect
  };

  useEffect(() => {
    if (phase === Phase.START || phase === Phase.SETUP) return;

    const aliveGlitch = players.filter(p => p.isAlive && p.role === Role.GLITCH).length;
    const aliveNodes = players.filter(p => p.isAlive && p.role !== Role.GLITCH).length;

    if (aliveGlitch === 0) {
      setPhase(Phase.GAME_OVER);
      setNarrative("SYSTEM PURGE COMPLETE. MALICIOUS CODE ERADICATED. NODES WIN.");
    } else if (aliveGlitch >= aliveNodes) {
      setPhase(Phase.GAME_OVER);
      setNarrative("CRITICAL SYSTEM FAILURE. GLITCH HAS OVERTAKEN THE NETWORK. SYSTEM CRASHING...");
    }
  }, [players, phase]);

  // --- GAME LOGIC: VOTING ---

  const handleVote = async (targetId: string | null) => {
    if (!targetId) {
      // Skip vote
      setPhase(Phase.NIGHT_INTRO);
      setRound(r => r + 1);
      setNarrative("No node was quarantined. The corruption spreads...");
      addLog("VOTE SKIPPED.");
      return;
    }

    setIsProcessing(true);
    const victim = players.find(p => p.id === targetId);
    if (victim) {
      const flavor = await generateVotingResult(victim.name, victim.role);
      setNarrative(flavor);
      setPlayers(prev => prev.map(p => p.id === targetId ? { ...p, isAlive: false } : p));
      addLog(`NODE ${victim.name} QUARANTINED.`);
    }
    setIsProcessing(false);
  };

  // --- RENDER HELPERS ---

  const renderPlayerList = (selectable: boolean, onSelect: (id: string) => void, filter: (p: Player) => boolean = () => true) => (
    <div className="grid grid-cols-2 gap-4 w-full">
      {players.filter(filter).map(p => (
        <button
          key={p.id}
          disabled={!selectable || !p.isAlive}
          onClick={() => onSelect(p.id)}
          className={`
            p-4 border font-mono text-left transition-all
            ${!p.isAlive ? 'border-red-900 text-red-900 opacity-50 cursor-not-allowed decoration-line-through' : 
              selectable ? 'border-green-500/50 bg-green-900/10 hover:bg-green-500/20 hover:border-green-400 text-green-100 cursor-pointer' : 
              'border-gray-700 text-gray-400 cursor-default'}
          `}
        >
          <div className="flex items-center justify-between">
            <span className="truncate">{p.name}</span>
            {!p.isAlive && <Skull className="w-4 h-4" />}
            {p.isAlive && selectable && <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />}
          </div>
        </button>
      ))}
    </div>
  );

  // --- RENDER PHASES ---

  const renderStart = () => (
    <div className="flex flex-col items-center justify-center h-full space-y-8 text-center px-4">
      <div className="space-y-2">
        <GlitchHeader text="THE_PALERMO_PROTOCOL" />
        <p className="text-green-500/80 font-mono text-lg animate-pulse">{narrative}</p>
      </div>
      <TerminalButton onClick={() => setPhase(Phase.SETUP)} variant="primary" className="text-xl px-12 py-6">
        INITIALIZE_SIMULATION
      </TerminalButton>
    </div>
  );

  const renderSetup = () => (
    <div className="w-full max-w-md mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl text-green-400 border-b border-green-900 pb-2">NODE REGISTRATION</h2>
        <p className="text-xs text-gray-500">MINIMUM 3 NODES REQUIRED</p>
      </div>

      <div className="flex space-x-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
          placeholder="ENTER_ID..."
          className="flex-1 bg-black border border-green-800 p-3 text-green-400 placeholder-green-900 focus:outline-none focus:border-green-400 font-mono uppercase"
        />
        <TerminalButton onClick={addPlayer} disabled={!inputValue}>ADD</TerminalButton>
      </div>

      <div className="max-h-64 overflow-y-auto space-y-2 pr-2">
        {players.map((p, i) => (
          <div key={p.id} className="flex justify-between items-center bg-gray-900/50 p-2 border-l-2 border-green-700">
             <span><span className="text-green-600 mr-2">[{String(i+1).padStart(2, '0')}]</span> {p.name}</span>
             <Users className="w-4 h-4 text-green-700" />
          </div>
        ))}
        {players.length === 0 && <div className="text-center text-gray-700 py-8">NO NODES DETECTED</div>}
      </div>

      <TerminalButton 
        onClick={startGame} 
        disabled={players.length < 3} 
        variant={players.length >= 3 ? 'primary' : 'default'}
        className="w-full"
      >
        EXECUTE_PROTOCOL
      </TerminalButton>
    </div>
  );

  const renderRoleReveal = () => {
    const currentPlayer = players[currentActorIndex];
    
    return (
      <div className="w-full max-w-md mx-auto text-center space-y-8">
        <div className="border border-green-900 bg-black p-8 shadow-[0_0_30px_rgba(0,255,0,0.05)]">
          <h3 className="text-gray-500 mb-2">IDENTITY VERIFICATION</h3>
          <h2 className="text-3xl text-white mb-8 uppercase tracking-widest">{currentPlayer.name}</h2>
          
          {!showRole ? (
            <TerminalButton onClick={() => setShowRole(true)} className="w-full py-8">
              <span className="flex items-center justify-center gap-2"><Eye /> REVEAL_ROLE</span>
            </TerminalButton>
          ) : (
            <div className="space-y-6 animate-in fade-in duration-500">
              <div className="space-y-2">
                <p className="text-sm text-gray-400">YOUR DESIGNATION</p>
                <div className={`text-4xl font-bold ${
                  currentPlayer.role === Role.GLITCH ? 'text-pink-500 glitch-text' : 
                  currentPlayer.role === Role.FIREWALL ? 'text-cyan-400' :
                  currentPlayer.role === Role.PATCH ? 'text-yellow-400' : 'text-green-500'
                }`}>
                  {currentPlayer.role.replace('THE_', '')}
                </div>
              </div>
              
              <div className="text-sm text-gray-400 border-t border-gray-800 pt-4">
                {currentPlayer.role === Role.GLITCH && "OBJECTIVE: CORRUPT THE SYSTEM. BLEND IN."}
                {currentPlayer.role === Role.FIREWALL && "OBJECTIVE: IDENTIFY THE GLITCH. SCAN SUSPECTS."}
                {currentPlayer.role === Role.PATCH && "OBJECTIVE: PREVENT DATA LOSS. BACKUP NODES."}
                {currentPlayer.role === Role.NODE && "OBJECTIVE: SURVIVE. IDENTIFY ANOMALIES."}
              </div>

              <TerminalButton onClick={nextReveal} variant="primary" className="w-full">
                ACKNOWLEDGE & HIDE
              </TerminalButton>
            </div>
          )}
        </div>
        <p className="text-xs text-red-900 uppercase">Warning: ensure no other visual sensors are active.</p>
      </div>
    );
  };

  const renderNightIntro = () => (
     <div className="flex flex-col items-center justify-center space-y-6 text-center">
        <div className="w-24 h-24 rounded-full bg-gray-900 border-4 border-gray-800 flex items-center justify-center animate-pulse">
           <Power className="w-10 h-10 text-gray-600" />
        </div>
        <div className="space-y-2">
           <h2 className="text-2xl text-gray-400">SYSTEM STANDBY</h2>
           <p className="text-gray-600 max-w-xs mx-auto">
             Processing night cycles...<br/>
             Prepare to pass device to active nodes.
           </p>
        </div>
        <TerminalButton onClick={startNightActions} variant="default">
           INITIATE_NIGHT_CYCLE
        </TerminalButton>
     </div>
  );

  const renderNightAction = () => {
    const actor = players[currentActorIndex];

    if (!actor.isAlive) {
        return (
            <div className="text-center">
                <p>NODE ERROR. SKIPPING...</p>
                <button onClick={() => handleNightAction(null)}>AUTO_SKIP</button>
            </div>
        )
    }

    return (
      <div className="w-full max-w-md mx-auto text-center space-y-6">
        <div className="border border-green-900/30 bg-black/80 p-6">
          <h3 className="text-gray-600 text-xs mb-1">CURRENT NODE</h3>
          <h2 className="text-2xl text-white mb-6 uppercase">{actor.name}</h2>

          {!showRole ? (
            <TerminalButton onClick={() => setShowRole(true)} className="w-full py-12">
               TAP TO AUTHENTICATE
            </TerminalButton>
          ) : (
             <div className="space-y-6">
                {actor.role === Role.NODE ? (
                   <div className="py-8 space-y-4">
                      <Activity className="w-12 h-12 text-green-800 mx-auto animate-pulse" />
                      <p className="text-green-800">SYSTEM DIAGNOSTIC RUNNING...</p>
                      <p className="text-xs text-gray-700">You are a Node. You have no night actions.</p>
                      <TerminalButton onClick={() => handleNightAction(null)} className="w-full mt-4">
                         COMPLETE
                      </TerminalButton>
                   </div>
                ) : (
                  <>
                     <div className="flex items-center justify-center gap-2 text-sm text-gray-400 mb-4">
                        {actor.role === Role.GLITCH && <><Skull className="w-4 h-4 text-pink-500"/> SELECT TARGET TO CORRUPT</>}
                        {actor.role === Role.FIREWALL && <><Eye className="w-4 h-4 text-cyan-500"/> SELECT TARGET TO SCAN</>}
                        {actor.role === Role.PATCH && <><ShieldAlert className="w-4 h-4 text-yellow-500"/> SELECT TARGET TO BACKUP</>}
                     </div>

                     {/* Action Result Display for Firewall */}
                     {actor.role === Role.FIREWALL && nightActions.scanResult && (
                        <div className="bg-cyan-900/20 border border-cyan-500 p-4 mb-4 text-cyan-400 animate-in zoom-in">
                           RESULT: {nightActions.scanResult}
                        </div>
                     )}

                     {/* FIX: Ensure we show list if we aren't displaying a scan result, OR if we are not the firewall (don't let firewall result block patch) */}
                     {((!nightActions.scanResult) || actor.role !== Role.FIREWALL) && (
                         <div className="max-h-60 overflow-y-auto">
                            {renderPlayerList(true, (id) => {
                                handleNightAction(id);
                            }, 
                            (p) => p.isAlive && (actor.role !== Role.FIREWALL || p.id !== actor.id)
                            )}
                         </div>
                     )}

                     {(actor.role === Role.FIREWALL && nightActions.scanResult) && (
                        <TerminalButton onClick={() => handleNightAction(null)} className="w-full">
                           ACKNOWLEDGE & PROCEED
                        </TerminalButton>
                     )}
                     
                     {/* Skip button - same logic fix */}
                     {((!nightActions.scanResult) || actor.role !== Role.FIREWALL) && (
                       <button onClick={() => handleNightAction(null)} className="text-xs text-gray-600 hover:text-gray-400 mt-2 underline">
                          SKIP ACTION
                       </button>
                     )}
                  </>
                )}
             </div>
          )}
        </div>
      </div>
    );
  };

  const renderDayReveal = () => (
    <div className="flex flex-col items-center justify-center h-full text-center space-y-8 px-4">
       <GlitchHeader text="REBOOT COMPLETE" size="lg" />
       
       <TerminalCard className="w-full max-w-2xl bg-black/90">
          <p className="text-lg md:text-xl font-mono leading-relaxed text-green-100">
             {isProcessing ? <span className="animate-pulse">DECRYPTING SYSTEM LOGS...</span> : narrative}
          </p>
       </TerminalCard>

       {!isProcessing && (
         <TerminalButton onClick={() => setPhase(Phase.DISCUSSION)} variant="primary">
            OPEN DISCUSSION
         </TerminalButton>
       )}
    </div>
  );

  const renderDiscussion = () => (
     <div className="flex flex-col h-full w-full max-w-4xl mx-auto space-y-4">
        <div className="flex justify-between items-center border-b border-gray-800 pb-4">
           <div>
              <h2 className="text-2xl text-green-500">DISCUSSION_PHASE</h2>
              <p className="text-xs text-gray-500">IDENTIFY THE GLITCH</p>
           </div>
           <div className="text-right">
              <div className="text-3xl font-bold text-white">{alivePlayersCount()}</div>
              <div className="text-xs text-gray-600">ACTIVE NODES</div>
           </div>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0">
           {renderPlayerList(false, () => {})}
        </div>

        <div className="pt-4 flex justify-center">
           <TerminalButton onClick={() => setPhase(Phase.VOTING)} variant="danger" className="w-full max-w-md">
              INITIATE VOTE_PROTOCOL
           </TerminalButton>
        </div>
     </div>
  );

  const renderVoting = () => (
     <div className="flex flex-col h-full w-full max-w-2xl mx-auto text-center space-y-6">
        <div className="space-y-2">
           <GlitchHeader text="VOTE_PROTOCOL" size="md" />
           <p className="text-red-500/80">SELECT A NODE TO QUARANTINE (ELIMINATE)</p>
        </div>

        <div className="flex-1 overflow-y-auto">
           {renderPlayerList(true, (id) => handleVote(id), (p) => p.isAlive)}
        </div>

        <button onClick={() => handleVote(null)} className="text-gray-500 hover:text-white transition-colors text-sm uppercase tracking-widest border border-gray-800 py-3 px-6 hover:border-gray-500">
           SKIP VOTING (NO DATA)
        </button>
     </div>
  );

  const renderGameOver = () => (
    <div className="flex flex-col items-center justify-center h-full text-center space-y-8 px-6">
       <GlitchHeader text={narrative?.includes("NODES WIN") ? "SYSTEM SECURE" : "SYSTEM CRITICAL"} size="xl" />
       
       <p className="text-xl text-white max-w-2xl">{narrative}</p>
       
       <div className="w-full max-w-md bg-gray-900/50 p-4 border border-gray-800">
         <h3 className="text-gray-500 mb-4 border-b border-gray-800 pb-2">FINAL SYSTEM STATE</h3>
         <ul className="space-y-2">
            {players.map(p => (
              <li key={p.id} className="flex justify-between text-sm">
                 <span className={p.isAlive ? "text-white" : "text-red-900 line-through"}>{p.name}</span>
                 <span className={`${
                   p.role === Role.GLITCH ? "text-pink-500" : 
                   p.role === Role.FIREWALL ? "text-cyan-500" : "text-green-500"
                 }`}>{p.role.replace("THE_", "")}</span>
              </li>
            ))}
         </ul>
       </div>

       <TerminalButton onClick={resetGame} variant="primary">
          REBOOT SYSTEM
       </TerminalButton>
    </div>
  );

  const alivePlayersCount = () => players.filter(p => p.isAlive).length;

  // --- MAIN RENDER ---

  return (
    <div className="min-h-screen bg-black text-green-500 font-mono relative selection:bg-green-500/30 selection:text-white crt flex flex-col">
      
      {/* HEADER LOGO / STATUS */}
      <header className="p-4 border-b border-gray-900 flex justify-between items-center bg-black/90 backdrop-blur z-40 sticky top-0">
         <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-green-600" />
            <span className="font-bold tracking-widest text-green-700 hidden sm:inline">PALERMO_PROTOCOL v2.0</span>
         </div>
         <div className="flex items-center gap-4 text-xs">
            {phase !== Phase.START && phase !== Phase.SETUP && (
                <div className="flex items-center gap-2 px-3 py-1 bg-gray-900 rounded border border-gray-800">
                   <span className="text-gray-500">ROUND</span>
                   <span className="text-white font-bold">{round}</span>
                </div>
            )}
            <div className="w-2 h-2 rounded-full bg-green-500 animate-ping"></div>
         </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-4 md:p-8 relative z-10 flex flex-col">
         {phase === Phase.START && renderStart()}
         {phase === Phase.SETUP && renderSetup()}
         {phase === Phase.ROLE_REVEAL && renderRoleReveal()}
         {phase === Phase.NIGHT_INTRO && renderNightIntro()}
         {phase === Phase.NIGHT_ACTION && renderNightAction()}
         {phase === Phase.DAY_REVEAL && renderDayReveal()}
         {phase === Phase.DISCUSSION && renderDiscussion()}
         {phase === Phase.VOTING && renderVoting()}
         {phase === Phase.GAME_OVER && renderGameOver()}
      </main>

      {/* FOOTER LOG */}
      <footer className="h-32 border-t border-gray-900 bg-black p-2 overflow-hidden text-xs text-gray-600 font-mono relative">
         <div className="absolute top-0 left-0 bg-green-900/10 px-2 py-1 text-[10px] text-green-800 uppercase">System Log</div>
         <div className="mt-4 h-full overflow-y-auto pb-4 space-y-1">
            {logs.map((log, i) => (
              <div key={i} className="opacity-70 hover:opacity-100 transition-opacity">{log}</div>
            ))}
            <div ref={logsEndRef} />
         </div>
      </footer>
    </div>
  );
};

export default App;