// Browser-only benchmark entry. Bundled from the current assets/scripts snapshot
// with esbuild; imports nothing from tools/ and is not part of the game build.
import { createGame } from '../../../../assets/scripts/Game';
import { Art } from '../../../../assets/scripts/Art';

declare global {
  interface Window {
    createBenchGame: (
      cv: HTMLCanvasElement,
      A: Art,
      makeCanvas: (w: number, h: number) => HTMLCanvasElement
    ) => ReturnType<typeof createGame>;
  }
}

window.createBenchGame = (cv, A, makeCanvas) => createGame(cv, A, makeCanvas, () => {});

export {};
