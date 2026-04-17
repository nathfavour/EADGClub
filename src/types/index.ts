export interface ProjectMetadata {
  name: string;
  bpm: number;
  key: string;
  ai_state: any;
  created_at: string;
  updated_at: string;
}

export type FileSystemNode = {
  path: string;
  content: string;
  type: 'file' | 'dir';
};
