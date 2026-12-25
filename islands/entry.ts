import { figures } from '@/content/loaders'
import { start } from './islands'

// The one script a built page loads. scripts/islands.mjs bundles it. A lab build uses entry.lab.ts instead.
start(figures)
