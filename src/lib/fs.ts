import FS from '@isomorphic-git/lightning-fs';
import * as git from 'isomorphic-git';
import { Buffer } from 'buffer';

// Ensure Buffer is available globally for isomorphic-git
if (typeof window !== 'undefined') {
  (window as any).Buffer = Buffer;
}

const fs = new FS('cosc-fs');
const dir = '/cosc-project';

export const initFileSystem = async () => {
  const safeMkdir = async (path: string) => {
    try {
      await fs.promises.mkdir(path);
    } catch (err: any) {
      if (err.code !== 'EEXIST') throw err;
    }
  };

  try {
    // Check if both the directory and project.json exist
    await fs.promises.stat(dir);
    await fs.promises.stat(`${dir}/project.json`);
  } catch (e) {
    // If anything is missing, perform a clean initialization
    await safeMkdir(dir);
    
    // Initialize git repo if .git doesn't exist
    try {
      await fs.promises.stat(`${dir}/.git`);
    } catch {
      await git.init({ fs, dir });
    }
    
    // Ensure structure
    const folders = ['/src', '/src/instruments', '/src/scores'];
    for (const folder of folders) {
      await safeMkdir(`${dir}${folder}`);
    }

    try {
      await readFile('/src/main.csd');
    } catch {
      await writeFile('/src/main.csd', INITIAL_CSD);
    }

    try {
      await readFile('/project.json');
    } catch {
      await writeFile('/project.json', JSON.stringify({
        name: 'Untitled Project',
        bpm: 120,
        key: 'C Major',
        ai_state: {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, null, 2));
    }

    try {
      await commit('Project structure verified/initialized');
    } catch (err) {
      console.warn('Initial commit failed, skipping:', err);
    }
  }
};

export const writeFile = async (path: string, content: string) => {
  const fullPath = `${dir}${path.startsWith('/') ? '' : '/'}${path}`;
  await fs.promises.writeFile(fullPath, content, 'utf8');
};

export const readFile = async (path: string): Promise<string> => {
  const fullPath = `${dir}${path.startsWith('/') ? '' : '/'}${path}`;
  return await fs.promises.readFile(fullPath, 'utf8') as string;
};

export const listDir = async (path: string) => {
  const fullPath = `${dir}${path.startsWith('/') ? '' : '/'}${path}`;
  return await fs.promises.readdir(fullPath);
};

export const commit = async (message: string) => {
  // Add all changes
  const files = await listFilesRecursive('/');
  for (const file of files) {
    if (file.includes('.git')) continue;
    await git.add({ fs, dir, filepath: file.replace(/^\//, '') });
  }

  await git.commit({
    fs,
    dir,
    author: {
      name: 'Cosc AI',
      email: 'ai@cosc.audio'
    },
    message
  });
};

export const pushToGithub = async (token: string, repoUrl: string) => {
  await git.push({
    fs,
    dir,
    http: (await import('isomorphic-git/http/web')).default,
    url: repoUrl,
    onAuth: () => ({ username: token, password: '' }),
  });
};

const listFilesRecursive = async (path: string): Promise<string[]> => {
  const entries = await fs.promises.readdir(`${dir}${path}`);
  let files: string[] = [];
  for (const entry of entries) {
    const entryPath = `${path}${path.endsWith('/') ? '' : '/'}${entry}`;
    const stats = await fs.promises.stat(`${dir}${entryPath}`);
    if (stats.isDirectory()) {
      if (entry !== '.git') {
        const subFiles = await listFilesRecursive(entryPath);
        files = [...files, ...subFiles];
      }
    } else {
      files.push(entryPath);
    }
  }
  return files;
};

const INITIAL_CSD = `<CsoundSynthesizer>
<CsOptions>
-odac -d
</CsOptions>
<CsInstruments>
sr = 44100
ksmps = 32
nchnls = 2
0dbfs = 1

; Global Reverb
gaSendL init 0
gaSendR init 0

instr 100 ; Global Reverb
  aL, aR reverbsc gaSendL, gaSendR, 0.85, 12000
  outs aL, aR
  gaSendL = 0
  gaSendR = 0
endin

</CsInstruments>
<CsScore>
i 100 0 3600 ; Keep reverb alive
</CsScore>
</CsoundSynthesizer>
`;
