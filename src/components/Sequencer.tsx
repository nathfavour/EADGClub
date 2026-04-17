import React from 'react';
import { motion } from 'motion/react';
import { Volume2, Mic2, Activity, PlaySquare } from 'lucide-react';

interface Track {
  id: string;
  name: string;
  type: 'synth' | 'sampler' | 'effect';
  isActive: boolean;
}

interface SequencerProps {
  tracks: Track[];
  isPlaying: boolean;
}

export const Sequencer: React.FC<SequencerProps> = ({ tracks, isPlaying }) => {
  return (
    <div className="flex flex-col h-full bg-[var(--bg-panel)] border border-[var(--border-hard)] shadow-[var(--depth-shadow)] overflow-hidden">
      {/* Sequencer Header */}
      <div className="flex items-center px-4 py-2 bg-[var(--bg-active)] border-b border-[var(--border-hard)]">
        <span className="text-[10px] font-bold text-[var(--accent-sand)] uppercase tracking-widest flex items-center gap-2">
          <PlaySquare size={12} /> Arrangement View
        </span>
        <div className="ml-auto flex items-center gap-4 text-[9px] text-[var(--text-dim)] font-mono">
          <span>00:00:00:00</span>
          <span>BAR 1.1</span>
        </div>
      </div>

      <div className="flex-1 overflow-auto flex">
        {/* Track Headers (Fixed Left) */}
        <div className="w-48 bg-[var(--bg-deep)] border-r border-[var(--border-hard)] shrink-0 z-10">
          {tracks.length === 0 ? (
            <div className="p-4 text-[10px] text-[var(--text-dim)] italic">No tracks loaded...</div>
          ) : (
            tracks.map(track => (
              <div key={track.id} className="h-16 border-b border-[var(--border-hard)] p-3 flex flex-col justify-between hover:bg-[var(--bg-active)] transition-colors">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold tracking-tight text-[var(--text-main)] truncate">{track.name}</span>
                  <div className={`w-2 h-2 rounded-full ${track.isActive ? 'bg-[var(--accent-moss)]' : 'bg-[var(--border-hard)]'}`} />
                </div>
                <div className="flex items-center gap-2 opacity-30">
                  <Volume2 size={10} />
                  <div className="flex-1 h-0.5 bg-[var(--border-hard)]" />
                  <Mic2 size={10} />
                </div>
              </div>
            ))
          )}
          <button className="w-full py-4 border-b border-[var(--border-hard)] text-[9px] text-[var(--text-dim)] uppercase tracking-widest hover:text-[var(--text-main)] transition-colors">
            + Add Track
          </button>
        </div>

        {/* Timeline (Scrollable Right) */}
        <div className="flex-1 relative bg-[#0d0c0b] overflow-x-auto">
          {/* Grid Background */}
          <div className="absolute inset-0 pointer-events-none" 
            style={{ 
              backgroundImage: `linear-gradient(to right, #1a1816 1px, transparent 1px), linear-gradient(to bottom, #1a1816 1px, transparent 1px)`,
              backgroundSize: `40px 64px`
            }} 
          />
          
          {isPlaying && (
            <motion.div 
              initial={{ x: 0 }}
              animate={{ x: '1000px' }}
              transition={{ duration: 120, ease: "linear", repeat: Infinity }}
              className="absolute top-0 bottom-0 w-[2px] bg-[var(--accent-clay)] shadow-[0_0_10px_var(--accent-clay)] z-20"
            />
          )}

          {tracks.map(track => (
            <div key={track.id} className="h-16 border-b border-[var(--border-hard)] relative overflow-hidden group">
              {/* Region Placeholder */}
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: 120 + Math.random() * 200 }}
                className="absolute top-2 bottom-2 left-4 bg-[var(--accent-sand)]/20 border border-[var(--accent-sand)]/40 p-1 flex items-center justify-between overflow-hidden"
              >
                <div className="flex items-center gap-2">
                   <Activity size={10} className="text-[var(--accent-sand)] opacity-50" />
                   <span className="text-[8px] font-mono whitespace-nowrap opacity-50">GEN_BLOCK_{track.id.substring(0,4)}</span>
                </div>
              </motion.div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
