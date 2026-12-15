import { MongoClient, type Db } from 'mongodb'

/**
 * One MongoDB client per process, reused across requests and hot reloads.
 * The client connects on first use, so a build without MONGODB_URI still works.
 */
const state = globalThis as unknown as {
  mongoClient?: Promise<MongoClient>
  mongoIndexes?: Promise<void>
}

const DB_NAME = process.env.MONGODB_DB ?? 'trustlens'

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI)
}

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error('MONGODB_URI is not configured')
  }

  if (!state.mongoClient) {
    state.mongoClient = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 }).connect()
  }

  const client = await state.mongoClient
  const db = client.db(DB_NAME)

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
