import { DatabaseSync } from 'node:sqlite'

const db = new DatabaseSync('prayertimes.db', { readOnly: true })
export default db
