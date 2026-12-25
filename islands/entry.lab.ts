import { labFigures } from '@/app/lab/loaders'
import { figures } from '@/content/loaders'
import { start } from './islands'

start({ ...figures, ...labFigures })
