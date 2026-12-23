/** Tournaments between the team's members (features/27): the draw and who won, kept in the team's record by its server.
 *  A match is a round like any other, run on the timer (lib/round.ts). */
import { api } from './api'
import { FORMATS } from './round'

export interface Match { id: string; sides: [number | null, number | null]; bye: boolean; winner: number | null; round: number | null; by: string | null; ready: boolean }
export interface Tournament {
  id: number; title: string; resolution: string; format: string; organizer: string; drawn: string; called_off: boolean
  entrants: string[][]; rounds: { name: string; matches: Match[] }[]; champion: number | null
}
export interface TournamentRef { id: number; title: string; format: string; organizer: string; drawn: string; called_off: boolean; entrants: number; champion: string[] | null }

export const named = (entrant: string[]) => entrant.join(' and ')
export const partners = (format: string) => (format === 'LD' ? 1 : 2)
export const formatOf = (name: string) => FORMATS.find((f) => f.name === name)!

export const listTournaments = () => api<TournamentRef[]>('GET', '/tournaments')
export const teamHandles = () => api<string[]>('GET', '/tournaments/members')
export const getTournament = (n: number) => api<Tournament>('GET', `/tournaments/${n}`)
export const draw = (t: { title: string; resolution: string; format: string; entrants: string[][] }) => api<Tournament>('POST', '/tournaments', t)
export const decide = (n: number, match: string, winner: number | null, round: number | null = null) =>
  api<Tournament>('PUT', `/tournaments/${n}/matches/${match}`, { winner, round })
export const callOff = (n: number) => api<Tournament>('POST', `/tournaments/${n}/call-off`)
