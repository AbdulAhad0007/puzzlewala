import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import {
  APP_SPEECH_PITCH, APP_SPEECH_RATE, nativeLanguageFor, pickVoiceForLanguage,
} from '../utils/speechVoice';

export type SoundName = 'tap' | 'snap' | 'chime' | 'oops' | 'star' | 'victory' | 'applause';

/** The device-facing half of sound. Swap it out in tests with `SoundService.useBackend`. */
export interface AudioBackend {
  init(): Promise<void>;
  playEffect(name: SoundName): void;
  setMusicPlaying(playing: boolean): void;
  speak(text: string, language: string): void;
  stopSpeaking(): void;
  haptic(kind: 'light' | 'success'): void;
}

const SOURCES: Record<SoundName | 'music', number> = {
  tap: require('../../assets/audio/tap.wav'),
  snap: require('../../assets/audio/snap.wav'),
  chime: require('../../assets/audio/chime.wav'),
  oops: require('../../assets/audio/oops.wav'),
  star: require('../../assets/audio/star.wav'),
  victory: require('../../assets/audio/victory.wav'),
  applause: require('../../assets/audio/applause.wav'),
  music: require('../../assets/audio/music.wav'),
};

const players = new Map<string, AudioPlayer>();

function player(name: SoundName | 'music'): AudioPlayer {
  let p = players.get(name);
  if (!p) {
    p = createAudioPlayer(SOURCES[name]);
    if (name === 'music') {
      p.loop = true;
      p.volume = 0.25;
    }
    players.set(name, p);
  }
  return p;
}

// Sound must never be able to crash a child's game, so device errors are dropped here.
const safely = (fn: () => unknown) => {
  try {
    const result = fn();
    if (result instanceof Promise) result.catch(() => undefined);
  } catch {
    /* no audio on this device */
  }
};

let cachedVoices: Speech.Voice[] | null = null;
let voicesInFlight: Promise<Speech.Voice[]> | null = null;
let speakSeq = 0;

async function loadVoices(): Promise<Speech.Voice[]> {
  if (cachedVoices) return cachedVoices;
  if (!voicesInFlight) {
    voicesInFlight = Speech.getAvailableVoicesAsync()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) cachedVoices = list;
        voicesInFlight = null;
        return list ?? [];
      })
      .catch(() => {
        voicesInFlight = null;
        return [];
      });
  }
  return voicesInFlight;
}

export const expoBackend: AudioBackend = {
  async init() {
    safely(() => setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false }));
    void loadVoices();
  },
  playEffect(name) {
    safely(() => {
      const p = player(name);
      safely(() => p.seekTo(0));
      p.play();
    });
  },
  setMusicPlaying(playing) {
    safely(() => (playing ? player('music').play() : players.get('music')?.pause()));
  },
  speak(text, language) {
    const seq = ++speakSeq;
    safely(async () => {
      await Speech.stop();
      const voices = await loadVoices();
      if (seq !== speakSeq) return;

      const voice = pickVoiceForLanguage(language, voices);
      Speech.speak(text, {
        language: nativeLanguageFor(language),
        rate: APP_SPEECH_RATE,
        pitch: APP_SPEECH_PITCH,
        ...(voice ? { voice } : {}),
      });
    });
  },
  stopSpeaking() {
    speakSeq++;
    safely(() => Speech.stop());
  },
  haptic(kind) {
    safely(() =>
      kind === 'success'
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
    );
  },
};
