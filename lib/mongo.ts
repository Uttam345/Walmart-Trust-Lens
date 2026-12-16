import { MongoClient, type Db } from 'mongodb'

/**
 * One MongoDB client per process, reused across requests and hot reloads.
 * The client connects on first use, so a build without MONGODB_URI still works.
 */
const state = globalThis as unknown as {
  mongoClient?: Promise<MongoClient>
  mongoIndexes?: Promise<void>
}

const DEFAULT_DB = 'trustlens'

/** Read on each call: serverless hosts may fill process.env after modules load. */
function dbName(): string {
  return process.env.MONGODB_DB || DEFAULT_DB
}

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI)
}

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error('MONGODB_URI is not configured')
  }

  if (!state.mongoClient) {
    const connecting = new MongoClient(uri, {
      serverSelectionTimeoutMS: 10_000,
      connectTimeoutMS: 10_000,
      socketTimeoutMS: 60_000,
    }).connect()
    state.mongoClient = connecting
    // A failed first connect must not poison later requests.
    connecting.catch(() => {
      if (state.mongoClient === connecting) state.mongoClient = undefined
    })
  }

  const client = await state.mongoClient
  const db = client.db(dbName())

  if (!state.mongoIndexes) {
    state.mongoIndexes = createIndexes(db).catch((error) => {
      state.mongoIndexes = undefined
      throw error
    })
  }
  await state.mongoIndexes

  return db
}

async function createIndexes(db: Db): Promise<void> {
  await db.collection('users').createIndex({ email: 1 }, { unique: true })
  await db.collection('sessions').createIndex({ tokenHash: 1 }, { unique: true })
  // Mongo removes a session document when expiresAt passes.
  await db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
  await db.collection('products').createIndex({ barcode: 1 }, { unique: true })
  await db.collection('scans').createIndex({ userId: 1, barcode: 1 }, { unique: true })
  await db.collection('scans').createIndex({ userId: 1, scannedAt: -1 })
}
