import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, StopCircle, Save, GitBranch, RefreshCw, 
  Music, Volume2, Settings, Download, Folder, 
  ChevronRight, HardDrive, Cpu, Mic2, Activity
} from 'lucide-react';
import { Terminal } from './components/Terminal';
import { initFileSystem, writeFile, readFile, listDir, commit, pushToGithub } from './lib/fs';
import { csoundManager } from './lib/csound';
import { aiAgent } from './lib/ai';
import JSZip from 'jszip';

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [logs, setLogs] = useState<{ text: string; type: 'ai' | 'user' | 'system' }[]>([]);
  const [projectMetadata, setProjectMetadata] = useState<any>(null);
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [gitToken, setGitToken] = useState<string | null>(null);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'GIT_AUTH_SUCCESS') {
        setGitToken(event.data.token);
        setLogs(prev => [...prev, { text: 'GitHub Authentication Successful.', type: 'system' }]);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    const startup = async () => {
      setLogs([{ text: 'Initializing Virtual Filesystem (LightningFS)...', type: 'system' }]);
      await initFileSystem();
      setLogs(prev => [...prev, { text: 'Git Environment Ready.', type: 'system' }]);
      
      const meta = await readFile('/project.json');
      setProjectMetadata(JSON.parse(meta));
      
      setLogs(prev => [...prev, { text: 'Starting Csound WASM Audio Engine...', type: 'system' }]);
      await csoundManager.init();
      setLogs(prev => [...prev, { text: 'System Online. Ready for prompts.', type: 'system' }]);
      
      setIsReady(true);
    };
    startup();
  }, []);

  const handleCommand = async (command: string) => {
    setLogs(prev => [...prev, { text: command, type: 'user' }]);
    setIsProcessing(true);
    
    try {
      // 1. Get current context for AI
      const mainCsd = await readFile('/src/main.csd');
      const orcFiles = await listDir('/src/instruments');
      const scoFiles = await listDir('/src/scores');

      const context = {
        metadata: projectMetadata,
        mainCsd,
        instruments: orcFiles,
        scores: scoFiles
      };

      // 2. Call AI Agent
      const aiResponse = await aiAgent.processPrompt(command, context);
      
      setLogs(prev => [...prev, { text: aiResponse.explanation, type: 'ai' }]);

      // 3. Apply changes to FS
      if (aiResponse.instrument_edits) {
        for (const edit of aiResponse.instrument_edits) {
          await writeFile(`/src/instruments/${edit.name}.orc`, edit.code);
          setLogs(prev => [...prev, { text: `✔ Created/Updated instrument: ${edit.name}`, type: 'system' }]);
        }
      }

      if (aiResponse.score_events) {
        for (const event of aiResponse.score_events) {
          // Real-time trigger if playing
          if (isPlaying) {
            await csoundManager.sendEvent(event.code);
          }
        }
      }

      if (aiResponse.project_updates) {
        const newMeta = { ...projectMetadata, ...aiResponse.project_updates };
        setProjectMetadata(newMeta);
        await writeFile('/project.json', JSON.stringify(newMeta, null, 2));
      }

      // 4. Update the Master CSD
      await rebuildMasterCsd();

      // 5. Autocommit
      await commit(`AI Update: ${command}`);

    } catch (error: any) {
      setLogs(prev => [...prev, { text: `Error: ${error.message}`, type: 'system' }]);
    } finally {
      setIsProcessing(false);
    }
  };

  const rebuildMasterCsd = async () => {
    const orcFiles = await listDir('/src/instruments');
    const scoFiles = await listDir('/src/scores');
    
    let combinedOrc = '';
    for (const file of orcFiles) {
      combinedOrc += await readFile(`/src/instruments/${file}`) + '\n';
    }

    let combinedSco = '';
    for (const file of scoFiles) {
      combinedSco += await readFile(`/src/scores/${file}`) + '\n';
    }

    const template = `<CsoundSynthesizer>
<CsOptions>
-odac -d
</CsOptions>
<CsInstruments>
sr = 44100
ksmps = 32
nchnls = 2
0dbfs = 1

${combinedOrc}
</CsInstruments>
<CsScore>
${combinedSco}
</CsScore>
</CsoundSynthesizer>`;

    await writeFile('/src/main.csd', template);
  };

  const togglePlayback = async () => {
    if (isPlaying) {
      await csoundManager.stop();
      setIsPlaying(false);
    } else {
      const csd = await readFile('/src/main.csd');
      await csoundManager.start(csd);
      setIsPlaying(true);
    }
  };

  const handleExport = async () => {
    const zip = new JSZip();
    const files = ['/src/main.csd', '/project.json'];
    // Add instruments/scores too in a more robust loop in production
    for (const f of files) {
      const content = await readFile(f);
      zip.file(f.replace(/^\//, ''), content);
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cosc-project-${Date.now()}.zip`;
    a.click();
  };

  const handleGitSync = async () => {
    if (!gitToken) {
      const resp = await fetch('/api/auth/github');
      const { url } = await resp.json();
      window.open(url, 'github_oauth', 'width=600,height=700');
      return;
    }

    const repoUrl = prompt('Enter GitHub Repository URL (e.g. https://github.com/user/repo):');
    if (repoUrl) {
      setIsProcessing(true);
      try {
        await pushToGithub(gitToken, repoUrl);
        setLogs(prev => [...prev, { text: 'Successfully pushed to GitHub.', type: 'system' }]);
      } catch (e: any) {
        setLogs(prev => [...prev, { text: `Push Failed: ${e.message}`, type: 'system' }]);
      } finally {
        setIsProcessing(false);
      }
    }
  };

  if (!isReady) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center font-mono text-stone-500">
        <motion.div 
          animate={{ rotate: 360 }} 
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          className="mb-8"
        >
          <Activity size={48} className="text-stone-700" />
        </motion.div>
        <p className="animate-pulse tracking-widest text-xs uppercase">Booting Architecture...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-deep)] text-[var(--text-main)] font-sans">
      {/* Header / Transport */}
      <nav className="h-16 border-b-2 border-[var(--border-hard)] bg-[var(--bg-panel)] flex items-center justify-between px-6 z-50 sticky top-0">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 bg-[var(--bg-active)] border border-[var(--border-hard)] flex items-center justify-center">
            <Music size={16} className="text-[var(--accent-sand)]" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-[var(--text-main)] uppercase italic">Cosc DAW</h1>
            <p className="text-[10px] text-[var(--text-dim)] font-mono">v0.1.0-alpha / {projectMetadata?.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-[var(--bg-deep)] p-1 border border-[var(--border-hard)]">
          <button 
            onClick={togglePlayback}
            className={`w-10 h-10 flex items-center justify-center transition-all shadow-[var(--depth-shadow)] border border-[var(--border-hard)] ${isPlaying ? 'bg-[var(--accent-clay)] text-white' : 'bg-[var(--bg-active)] text-[var(--text-main)] hover:text-white'}`}
          >
            {isPlaying ? <StopCircle size={20} /> : <Play size={20} className="ml-1" />}
          </button>
          <div className="px-4 py-2 border-l border-[var(--border-hard)] space-y-0.5">
            <div className="text-[9px] text-[var(--text-dim)] uppercase font-bold tracking-tighter">Engine State</div>
            <div className={`text-[11px] font-mono ${isPlaying ? 'text-[var(--accent-sand)]' : 'text-[var(--text-dim)]'}`}>
              {isPlaying ? 'ACTIVE // 44.1kHz' : 'IDLE'}
            </div>
          </div>
          <div className="px-4 py-2 border-l border-[var(--border-hard)] space-y-0.5">
            <div className="text-[9px] text-[var(--text-dim)] uppercase font-bold tracking-tighter">Tempo</div>
            <div className="text-[11px] font-mono text-[var(--text-main)]">{projectMetadata?.bpm} BPM</div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button onClick={handleExport} className="text-stone-500 hover:text-white transition-colors" title="Export Structure">
            <Download size={18} />
          </button>
          <button onClick={handleGitSync} className={`${gitToken ? 'text-amber-400' : 'text-stone-500'} hover:text-white transition-colors`} title="Git Sync">
            <GitBranch size={18} />
          </button>
          <button className="text-stone-500 hover:text-white transition-colors">
            <Settings size={18} />
          </button>
        </div>
      </nav>

      <main className="grid grid-cols-12 h-[calc(100vh-64px)] p-6 gap-6">
        {/* Left Column: Explorer & Utils */}
        <div className="col-span-3 flex flex-col gap-6">
          <div className="flex-1 bg-[var(--bg-panel)] border border-[var(--border-hard)] p-4 flex flex-col gap-4 shadow-[var(--depth-shadow)]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[var(--accent-sand)] uppercase tracking-widest flex items-center gap-2">
                <Folder size={12} /> Project Navigator
              </span>
              <button className="p-1 hover:bg-[var(--bg-active)] transition-colors text-[var(--text-dim)]">
                <RefreshCw size={12} />
              </button>
            </div>
            
            <div className="space-y-1">
              <FileItem name="main.csd" active={activeFile === 'main.csd'} />
              <div className="py-2 pl-2">
                <div className="text-[9px] text-[var(--text-dim)] uppercase mb-2">Instruments</div>
                <FileItem name="classic_fm.orc" />
                <FileItem name="drone_pad.orc" />
              </div>
              <div className="py-2 pl-2">
                <div className="text-[9px] text-[var(--text-dim)] uppercase mb-2">Scores</div>
                <FileItem name="main_seq.sco" />
              </div>
            </div>

            <div className="mt-auto pt-4 border-t border-[var(--border-hard)]">
              <div className="bg-[var(--bg-deep)] p-3 flex items-center justify-between border border-[var(--border-hard)]">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-[var(--bg-active)] flex items-center justify-center text-[var(--text-dim)]">
                    <Cpu size={14} />
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-main)] font-bold tracking-tight">Git Revision</div>
                    <div className="text-[9px] text-[var(--text-dim)] font-mono uppercase">a7d2f9e // AI_GEN</div>
                  </div>
                </div>
                <GitBranch size={14} className="text-[var(--accent-moss)]" />
              </div>
            </div>
          </div>

          <div className="h-48 bg-[var(--bg-panel)] border border-[var(--border-hard)] p-4 flex flex-col justify-between relative shadow-[var(--depth-shadow)]">
             <div className="flex justify-between items-start">
               <span className="text-[10px] font-bold text-[var(--accent-sand)] uppercase tracking-widest">Master Mix</span>
               <Volume2 size={12} className="text-[var(--text-dim)]" />
             </div>
             
             {/* Viz placeholder */}
             <div className="flex items-end gap-[2px] h-20 opacity-30">
               {Array.from({ length: 40 }).map((_, i) => (
                 <motion.div 
                    key={i}
                    animate={isPlaying ? { height: [2, Math.random() * 80, 2] } : { height: 2 }}
                    transition={{ duration: 0.5, repeat: Infinity }}
                    className="flex-1 bg-[var(--accent-sand)]"
                 />
               ))}
             </div>

             <div className="flex justify-between items-center text-[9px] font-mono text-[var(--text-dim)]">
               <span>-INF</span>
               <span>0.0 DB</span>
             </div>
             
             {/* Hardware details */}
             <div className="absolute top-0 right-0 p-1 opacity-5">
               <span className="text-[40px] font-bold select-none">COSC-X1</span>
             </div>
          </div>
        </div>

        {/* Center/Right: Console & Terminal */}
        <div className="col-span-9 flex flex-col gap-6">
          <div className="flex-1">
            <Terminal 
              logs={logs} 
              onCommand={handleCommand} 
            />
          </div>

          <div className="h-24 grid grid-cols-4 gap-4">
            <StatCard label="LLM Throughput" value={isProcessing ? "PROCESSING..." : "READY"} sub="Gemini Flash 3.0" active={isProcessing} />
            <StatCard label="WASM Memory" value="128MB" sub="Limit: 1024MB" />
            <StatCard label="IO Buffers" value="1024" sub="Latency: ~23ms" />
            <StatCard label="Git Mode" value="AUTO" sub="Diff-on-Save" />
          </div>
        </div>
      </main>
      
      {/* Background Architectural Elements */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.02] mix-blend-overlay z-0 overflow-hidden">
        <div className="absolute top-1/4 -left-1/4 w-[1000px] h-[1000px] border border-white rotate-45" />
        <div className="absolute -bottom-1/4 -right-1/4 w-[800px] h-[800px] border border-white -rotate-12" />
      </div>
    </div>
  );
}

function FileItem({ name, active = false }: { name: string; active?: boolean }) {
  return (
    <div className={`group flex items-center justify-between py-1.5 px-3 cursor-pointer transition-all ${active ? 'bg-[var(--bg-active)] text-[var(--accent-sand)]' : 'hover:bg-[var(--bg-active)] text-[var(--text-dim)] hover:text-[var(--text-main)]'}`}>
      <div className="flex items-center gap-2">
        <ChevronRight size={10} className={`${active ? 'text-[var(--accent-sand)]' : 'opacity-20 group-hover:opacity-100'}`} />
        <span className="text-[11px] font-mono">{name}</span>
      </div>
      <div className="w-1 h-1 rounded-full bg-[var(--border-hard)]" />
    </div>
  )
}

function StatCard({ label, value, sub, active = false }: { label: string; value: string; sub: string; active?: boolean }) {
  return (
    <div className="bg-[var(--bg-panel)] border border-[var(--border-hard)] p-3 flex flex-col justify-center gap-1 shadow-[var(--depth-shadow)] relative overflow-hidden">
      {active && <motion.div animate={{ opacity: [0.1, 0.3, 0.1] }} transition={{ repeat: Infinity, duration: 1 }} className="absolute inset-0 bg-[var(--accent-clay)]/10 pointer-events-none" />}
      <div className="text-[9px] font-bold text-[var(--text-dim)] uppercase tracking-tighter">{label}</div>
      <div className={`text-sm font-black tracking-tight ${active ? 'text-[var(--accent-clay)]' : 'text-[var(--text-main)]'}`}>{value}</div>
      <div className="text-[9px] text-[var(--text-dim)] font-mono italic">{sub}</div>
    </div>
  )
}

