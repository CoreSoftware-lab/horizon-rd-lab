# spec-014 - Media Processing & Transcription Toolkit

## Purpose
Provide a client‑side toolkit for converting, compressing, and transcribing audio and video files entirely in the browser, using ffmpeg.wasm and Transformers.js, with no external services required.

## Core Features
- Convert media files between common formats (e.g., mp4 → webm, mp3 → ogg).
- Adjust bitrate, frame rate, and resolution.
- Extract audio tracks from video files.
- Transcribe audio to text using a WebAssembly‑based speech‑to‑text model (e.g., Whisper).
- Generate subtitles (SRT) from transcribed text.
- Store processed files locally via IndexedDB for later retrieval.

## API (JavaScript Module)
Expose a module `mediaToolkit.js` exposing:
- `convertMedia(file, targetFormat): Promise<File>` – converts the input file to the desired format.
- `compressMedia(file, options): Promise<File>` – reduces file size with configurable quality/bitrate.
- `extractAudio(videoFile): Promise<File>` – extracts the audio track from a video file.
- `transcribeAudio(audioFile, language): Promise<string>` – returns the transcribed text.
- `generateSubtitles(videoFile, language): Promise<string>` – returns an SRT subtitle file.
- `processMedia(file, tasks): Promise<File>` – composable pipeline for multiple operations.

## Data Flow
1. User selects an input media file (audio or video).
2. The API reads the file into memory (via FileReader).
3. The requested operations are executed in sequence using Web Workers.
4. The final result (converted file, transcript, or subtitles) is returned and optionally stored locally.

## Constraints & Zero‑Cost Requirements
- Entirely static: HTML, CSS, JS; no backend, no external API calls.
- Use CDN‑hosted `ffmpeg.wasm` and `transformers.js` (or other WebAssembly‑based libraries) loaded via script tags or ES modules.
- All processing runs in Web Workers to avoid UI blocking.
- Data persists locally via IndexedDB; no server storage.
- File size limit: 100 MB per file to stay within CI and worker limits.
- No paid APIs; all models run locally (e.g., Whisper tiny model).

## Implementation Notes
- Use dynamic import for heavy WebAssembly modules to keep the initial bundle small.
- Cache intermediate results in IndexedDB to enable resumable processing.
- UI built with Tailwind CSS and shadcn/ui components for consistency.