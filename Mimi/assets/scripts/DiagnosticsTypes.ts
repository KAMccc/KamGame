import type { AppApi } from './App';
import type { GardenLayout } from './GardenLayout';
import type { HomeLayout } from './HomeLayout';
import type { LaunchLayout } from './LaunchLayout';
import type { GameLayout } from './Layout';
import type { Attack } from './Session';

/** Callbacks the WeChat host owns; diagnostics never reach into private fields. */
export interface DiagnosticsHost {
  game(): AppApi | undefined;
  layout(): GameLayout | undefined;
  garden(): GardenLayout | undefined;
  home(): HomeLayout | undefined;
  launch(): LaunchLayout | undefined;
  font(): string | undefined;
  fontWeight(): string | undefined;
  bootMs(): number;
  audio(): any;
  renderScale(): number;
  nativeHud(): boolean | null;
  resetFrameClock(): void;
}

/**
 * Dev/experience diagnostics surface. The release variant of Diagnostics.ts
 * implements the same interface as a no-op, so the host never has to branch on
 * envVersion and no release code path can reach the command/diag channels.
 */
export interface DiagnosticsApi {
  readonly enabled: boolean;
  boot(): void;
  expose(): void;
  trace(event: string, data?: any): void;
  poll(): void;
  publish(force?: boolean): void;
  holdFrame(now: number): boolean;
  sample(
    before: Attack | null,
    after: Attack | null,
    interval: number,
    tickMs: number,
    renderMs: number,
    uploadMs: number,
    dtMs: number
  ): void;
  capture(after: Attack | null): void;
  destroy(): void;
}
