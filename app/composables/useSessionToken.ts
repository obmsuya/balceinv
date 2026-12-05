// ponytail: the desktop sign-in token lives in the webview's localStorage. Anyone who can read this
// Windows user's profile can read it, the same as the old Stronghold vault (its password was fixed in
// this bundle) and the shop database itself. Upgrade trigger: the token must be hidden from other
// programs running as the same Windows user; then move it to the OS credential store.
const SESSION_TOKEN_KEY = 'balce:session-token'

export const useSessionToken = () => {
  const saveSessionToken = (sessionToken: string) => {
    localStorage.setItem(SESSION_TOKEN_KEY, sessionToken)
  }

  const readSessionToken = (): string | null => {
    try {
      return localStorage.getItem(SESSION_TOKEN_KEY)
    } catch {
      return null
    }
  }

  const forgetSessionToken = () => {
    try {
      localStorage.removeItem(SESSION_TOKEN_KEY)
    } catch {}
  }

  return { saveSessionToken, readSessionToken, forgetSessionToken }
}
