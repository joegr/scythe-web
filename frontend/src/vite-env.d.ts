/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The team's Scythe API, e.g. https://scythe-team-<team>.<domain> */
  readonly VITE_API_URL?: string
  /** The domain the teams' servers are under (fly.dev by default): a team is at https://scythe-team-<team>.<domain>. */
  readonly VITE_SCYTHE_DOMAIN?: string
  /** Sign in with Apple Services ID; Apple sign-in is hidden without it. */
  readonly VITE_APPLE_CLIENT_ID?: string
}
