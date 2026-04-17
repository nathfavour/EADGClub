import React from 'react';
import { Terminal as TerminalIcon, Send } from 'lucide-react';

interface TerminalProps {
  onCommand: (cmd: string) => void;
  logs: { text: string; type: 'ai' | 'user' | 'system' }[];
}

export const Terminal: React.FC<TerminalProps> = ({ onCommand, logs }) => {
  const [input, setInput] = React.useState('');
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      onCommand(input);
      setInput('');
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-panel)] border border-[var(--border-hard)] rounded-none overflow-hidden font-mono text-sm shadow-[var(--depth-shadow)]">
      <div className="flex items-center gap-2 px-3 py-2 bg-[var(--bg-active)] border-b border-[var(--border-hard)]">
        <TerminalIcon size={14} className="text-[var(--text-dim)]" />
        <span className="text-[var(--text-dim)] text-xs uppercase tracking-widest">Command Interface</span>
      </div>
      
      <div 
        ref={scrollRef}
        className="flex-1 p-4 overflow-y-auto space-y-2"
      >
        {logs.map((log, i) => (
          <div key={i} className={`flex gap-2 ${log.type === 'user' ? 'text-[var(--text-main)]' : log.type === 'ai' ? 'text-[var(--accent-sand)]' : 'text-[var(--text-dim)]'}`}>
            <span className="opacity-50 min-w-[20px]">{log.type === 'user' ? '>' : log.type === 'ai' ? '◈' : '•'}</span>
            <span className="whitespace-pre-wrap">{log.text}</span>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="p-3 bg-[var(--bg-panel)] border-t border-[var(--border-hard)] flex gap-2">
        <input 
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Describe your sound..."
          className="flex-1 bg-[var(--bg-deep)] border border-[var(--border-hard)] outline-none text-[var(--text-main)] p-2"
        />
        <button type="submit" className="text-[var(--text-dim)] hover:text-[var(--accent-sand)] transition-colors">
          <Send size={18} />
        </button>
      </form>
    </div>
  );
};
