import { MAX_INGEST_BYTES } from "../core/mediaContracts";

export const RECORDING_SECONDS = 120;
const SAMPLE_RATE = 16_000;

// Normalize the browser's native recording format to mono, signed 16-bit PCM.
// Two minutes at 16 kHz fits the existing upload limit including the WAV header.
export function encodeVoiceNote(samples: Float32Array): File {
  const size = samples.length * 2;
  if (!size || size + 44 > MAX_INGEST_BYTES) throw new RangeError("Invalid recording length");
  const bytes = new ArrayBuffer(44 + size);
  const view = new DataView(bytes);
  const label = (offset: number, text: string) =>
    new Uint8Array(bytes, offset, text.length).set(new TextEncoder().encode(text));
  label(0, "RIFF");
  view.setUint32(4, size + 36, true);
  label(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  label(36, "data");
  view.setUint32(40, size, true);
  for (let i = 0; i < samples.length; i++) {
    const value = Math.min(1, Math.max(-1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true);
  }
  return new File([bytes], "voice-note.wav", { type: "audio/wav" });
}

export async function decodeVoiceNote(blob: Blob) {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  const mono = decoded.getChannelData(0);
  for (let channel = 1; channel < decoded.numberOfChannels; channel++) {
    const data = decoded.getChannelData(channel);
    for (let i = 0; i < mono.length; i++) mono[i] += data[i];
  }
  if (decoded.numberOfChannels > 1) {
    for (let i = 0; i < mono.length; i++) mono[i] /= decoded.numberOfChannels;
  }
  return encodeVoiceNote(mono);
}
