/** Rendering budget only. No personal inputs or preference fingerprint is
 * persisted or transmitted. Mobile or reduced-data users never request 8K. */
export type CinematicVistaInputs = {
  wideDisplay: boolean;
  finePointer: boolean;
  reducedData: boolean;
  highContrast: boolean;
  visible: boolean;
};
export function permitsUltraVista(input: CinematicVistaInputs): boolean {
  return input.wideDisplay && input.finePointer && !input.reducedData && !input.highContrast && input.visible;
}
