// For an uptime monitor: 200 when all is well, 503 with the reason when a person should look.
export { health as GET } from '../../keeper/src/hosted.ts'
