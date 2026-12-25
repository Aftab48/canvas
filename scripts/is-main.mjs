import { realpathSync } from 'node:fs'

/**
 * Whether Node was started with the file whose import.meta this is. Node resolves symbolic links in one of the two
 * paths and not in the other, so without realpath a script reached through a link would do nothing and report success.
 */
export const isMain = ({ filename }) => Boolean(process.argv[1]) && realpathSync(process.argv[1]) === filename
