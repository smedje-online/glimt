/**
 * Role detection for Presenter / Audience View selection.
 *
 * Role is determined by the `role` query parameter:
 * - `?role=presenter` — Presenter View
 * - `?role=audience` — Audience View
 * - No parameter or unknown value — defaults to Presenter View
 */

export type Role = 'presenter' | 'audience'

export function detectRole(search?: string): Role {
    const params = new URLSearchParams(search ?? window.location.search)
    const role = params.get('role')
    if (role === 'audience') {
        return 'audience'
    }
    return 'presenter'
}
