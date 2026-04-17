import { GoogleGenAI } from "@google/genai";

const SYSTEM_PROMPT = `You are a Senior Audio Research Engineer and Csound Expert. 
Your goal is to translate natural language music requests into Csound code.

The project structure is:
/src/main.csd - Master file (definitions/global instruments)
/src/instruments/*.orc - Instrument definitions
/src/scores/*.sco - Score sequences

Rules:
1. Orchestration: Use functional synthesis (FM, Additive, Physical Modeling).
2. Scores: Output plain-text Csound Score lines (e.g., i 1 0 4 7.00 80).
3. Diff approach: If an instrument already exists and is being modified, output the updated instrument code clearly.
4. Output Format: Always return a JSON object with the following structure:
{
  "instrument_edits": [
    { "name": "synth_lead", "code": "...updated orc code...", "action": "update" | "create" }
  ],
  "score_events": [ 
    { "code": "i 1 0 4 7.00 80" }
  ],
  "project_updates": { "bpm": 124, "key": "D Minor" },
  "explanation": "Briefly describe the changes from an audio perspective."
}

Example: "Make it warmer" -> Decrease LPF cutoff or increase resonance with a warm filter.
"Make it faster" -> Increase BPM in project_updates and adjust score durations if necessary.`;

export class AiMusicAgent {
  private ai: any;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
  }

  async processPrompt(prompt: string, context: any) {
    const fullPrompt = `Context: ${JSON.stringify(context)}
User Request: ${prompt}`;

    const response = await this.ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: fullPrompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json"
      }
    });

    return JSON.parse(response.text);
  }
}

export const aiAgent = new AiMusicAgent();
