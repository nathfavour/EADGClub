import { Csound } from '@csound/browser';

class CsoundManager {
  private csound: any = null;
  private isStarted = false;

  async init() {
    if (this.csound) return;
    this.csound = await Csound();
  }

  async start(csdString: string) {
    if (!this.csound) await this.init();
    
    // Stop if already running
    if (this.isStarted) {
      await this.csound.stop();
    }

    // Write CSD to temporary file in Csound's internal FS if needed, 
    // or just compile from string
    await this.csound.compileCsdText(csdString);
    await this.csound.start();
    this.isStarted = true;
  }

  async stop() {
    if (this.csound && this.isStarted) {
      await this.csound.stop();
      this.isStarted = false;
    }
  }

  async sendEvent(message: string) {
    if (this.csound && this.isStarted) {
      // Message format: "i 1 0 4 7.00 80"
      await this.csound.inputMessage(message);
    }
  }

  async setControlValue(channel: string, value: number) {
    if (this.csound && this.isStarted) {
      await this.csound.setControlChannel(channel, value);
    }
  }

  // Phase 2 Req 4: Offline render
  async renderToWav(csdString: string) {
    // This typically requires running Csound with -o output.wav
    // In @csound/browser, we can capture the output buffer or use a worker
    // For now, we'll provide a placeholder or minimal implementation
    console.log('Rendering to WAV...');
    // Real implementation involves csound.compileCsdText and then manual buffer processing
  }
}

export const csoundManager = new CsoundManager();
