// iOS WebKit (Safari, and Chrome on iOS -- Apple requires every iOS browser
// to use the same WebKit engine, so this applies to both identically) blocks
// Audio.play() unless it happens inside, or has previously succeeded inside,
// a direct user gesture. Our notification chimes are always triggered from
// an async socket event, never a tap, so on iOS they silently fail every
// single time without this -- not an intermittent glitch.
//
// Call once per Audio instance, right after creating it. On the user's very
// first tap/touch anywhere on the page, this "primes" that exact element
// (play+immediately pause+rewind) so later programmatic play() calls from
// socket handlers are then allowed to actually produce sound.
export function useUnlockAudio(audio) {
  function unlock() {
    audio.play().then(() => {
      audio.pause()
      audio.currentTime = 0
    }).catch(() => {})
    document.removeEventListener('pointerdown', unlock)
  }
  document.addEventListener('pointerdown', unlock)
  return () => document.removeEventListener('pointerdown', unlock)
}
