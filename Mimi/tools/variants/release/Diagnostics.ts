// Release variant: compiled in for review/release builds. It has no global
// aliases, no command polling, no storage writes and no diagnostics API.
import type { Attack } from './Session';
import type { DiagnosticsApi, DiagnosticsHost } from './DiagnosticsTypes';

class ReleaseDiagnostics implements DiagnosticsApi {
  readonly enabled = false;
  boot() {}
  expose() {}
  trace(_event: string, _data?: any) {}
  poll() {}
  publish(_force = false) {}
  holdFrame(_now: number) {
    return false;
  }
  sample(
    _before: Attack | null,
    _after: Attack | null,
    _interval: number,
    _tickMs: number,
    _renderMs: number,
    _uploadMs: number,
    _dtMs: number
  ) {}
  capture(_after: Attack | null) {}
  destroy() {}
}

export function createDiagnostics(_host: DiagnosticsHost): DiagnosticsApi {
  return new ReleaseDiagnostics();
}
