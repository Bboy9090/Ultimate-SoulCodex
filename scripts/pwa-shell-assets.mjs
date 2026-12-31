// Only the explicitly designated, content-hashed ultra-resolution decorative
// panorama is optional. Never exclude JavaScript, CSS, fonts, normal artwork,
// or arbitrary large files: local profile journeys still need the full shell.
export function isOptionalCinematicAsset(relativePath) {
  return /^assets\/cosmic-vista-8k-[A-Za-z0-9_-]+\.webp$/.test(relativePath);
}
