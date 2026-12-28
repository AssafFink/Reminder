/** Browsers on iPhone that also carry Safari's "Version/" token. */
const OTHER_BROWSERS = /CriOS|FxiOS|EdgiOS|OPT\/|Ddg\//

/** In-app browsers do not identify as Safari, and cannot add to the home screen. */
export function shouldSuggestInstall(userAgent: string, isStandalone: boolean): boolean {
  const isIPhoneSafari =
    userAgent.includes('iPhone') &&
    userAgent.includes('Version/') &&
    userAgent.includes('Safari/') &&
    !OTHER_BROWSERS.test(userAgent)
  return isIPhoneSafari && !isStandalone
}

/** navigator.standalone exists only on iOS. */
export const isInstalledOnIOS = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true
