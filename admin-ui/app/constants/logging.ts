export const LOG_LEVELS = ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR'] as const

export const SERVICE_LOG_LEVELS = [...LOG_LEVELS, 'FATAL', 'OFF']
