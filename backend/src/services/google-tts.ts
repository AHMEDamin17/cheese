import * as googleTTS from 'google-tts-api';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getUserLanguages } from '../utils/getUserLanguages';
import { AudioGenerationRequest, AudioGenerationResponse } from './elevenlabs'; // Reuse interfaces

export class GoogleTtsService {
  private cacheDir: string;

  constructor() {
    this.cacheDir = path.join(process.cwd(), 'audio-cache');
    if (!fs.existsSync(this.cacheDir)) {
      fs.mkdirSync(this.cacheDir, { recursive: true });
    }
  }

  private generateCacheKey(text: string, voice: string, speed: number): string {
    const content = `${text}-${voice}-${speed}`;
    return crypto.createHash('md5').update(content).digest('hex');
  }

  private getCachedFilePath(cacheKey: string): string {
    return path.join(this.cacheDir, `${cacheKey}.mp3`);
  }

  private isAudioCached(cacheKey: string): boolean {
    return fs.existsSync(this.getCachedFilePath(cacheKey));
  }

  public getCachedAudio(cacheKey: string): Buffer | null {
    try {
      if (this.isAudioCached(cacheKey)) {
        return fs.readFileSync(this.getCachedFilePath(cacheKey));
      }
      return null;
    } catch (error) {
      console.error(`Error reading cached audio ${cacheKey}:`, error);
      return null;
    }
  }

  public async generateAudio(request: AudioGenerationRequest): Promise<AudioGenerationResponse> {
    const { text, speed = 1.0, userId } = request;
    
    // Determine target language
    let targetLang = request.language || 'en';
    if (!request.language && userId) {
      try {
        const prefs = await getUserLanguages(userId);
        targetLang = prefs.targetLanguage;
      } catch (err) {
        console.warn('Failed to fetch user languages for TTS:', err);
      }
    }

    // Google TTS only needs language code, not voice id
    const cacheKey = this.generateCacheKey(text, targetLang, speed);
    const audioUrl = `/api/audio/cache/${cacheKey}`;

    if (this.isAudioCached(cacheKey)) {
      return {
        audioUrl,
        cacheKey,
        voice: targetLang
      };
    }

    try {
      // Chunk text if it's too long (Google TTS has a 200 char limit per request)
      if (text.length > 200) {
        const results = await googleTTS.getAllAudioBase64(text, {
          lang: targetLang,
          slow: speed < 1.0,
          host: 'https://translate.google.com',
          splitPunct: ',.?'
        });
        
        // Combine base64 buffers
        const buffers = results.map(res => Buffer.from(res.shortText || res.base64, 'base64'));
        // Wait, getAllAudioBase64 returns { shortText, base64 } array.
        const validBuffers = results.filter(r => r.base64).map(res => Buffer.from(res.base64, 'base64'));
        const combinedBuffer = Buffer.concat(validBuffers);
        
        fs.writeFileSync(this.getCachedFilePath(cacheKey), combinedBuffer);
      } else {
        const base64Audio = await googleTTS.getAudioBase64(text, {
          lang: targetLang,
          slow: speed < 1.0,
          host: 'https://translate.google.com',
        });
        
        fs.writeFileSync(this.getCachedFilePath(cacheKey), Buffer.from(base64Audio, 'base64'));
      }

      return {
        audioUrl,
        cacheKey,
        voice: targetLang
      };
    } catch (err) {
      console.error('Google TTS Generation failed:', err);
      throw new Error('Failed to generate Google TTS audio');
    }
  }

  public async getAvailableVoices(language?: string) {
    return [];
  }
}

export const googleTtsService = new GoogleTtsService();
