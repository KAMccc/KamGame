import { Sound } from '../assets/scripts/Sound';

declare const audioFiles: Record<string, string>;

// The offline player has no fetch/file permissions. Only unpack a master on demand.
export function browserSound() {
  const audio = new Sound(
    () => new AudioContext(),
    (id) => {
      const data = atob(audioFiles[id]);
      const bytes = new Uint8Array(data.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = data.charCodeAt(i);
      return bytes.buffer;
    }
  );
  document.addEventListener('visibilitychange', () => audio.setSuspended(document.hidden));
  return audio;
}
