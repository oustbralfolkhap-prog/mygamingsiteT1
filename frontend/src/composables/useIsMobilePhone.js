// True for phone-class devices only (iPhone, Android phones) -- excludes
// tablets (iPad reports as "Macintosh" on modern iPadOS anyway; Android
// tablets include "Android" without the "Mobile" token) and desktop/laptop
// browsers, which should keep their notification sound.
export function isMobilePhone() {
  return /iphone|ipod|android.*mobile|windows phone/i.test(window.navigator.userAgent)
}
