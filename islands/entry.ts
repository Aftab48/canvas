import { figures } from '@/content/loaders'
import { start } from './islands'

// Everything a built page runs apart from the inline scripts. shell.ts starts it. A lab build uses entry.lab.ts instead.
start(figures)
