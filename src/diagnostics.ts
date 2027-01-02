export interface Diagnostic {
    code: string
    severity: 'warning' | 'error'
    message: string
    location?: {
        line: number
        column?: number
    }
    path?: string
}