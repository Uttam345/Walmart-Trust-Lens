import { ObjectId } from 'mongodb'
import { getDb } from './mongo'

/** One product lookup, kept against the account that made it. */
export interface ScanDoc {
  userId: ObjectId
  barcode: string
  name: string
  price?: string
  scannedAt: Date
}

export interface ScanRecord {
  barcode: string
  name: string
  price?: string
  scannedAt: string
}

/** Save a lookup. A repeat of the same barcode moves it to the top instead of adding a row. */
export async function recordScan(
  userId: ObjectId,
  scan: { barcode: string; name: string; price?: string },
): Promise<void> {
  const db = await getDb()

  await db.collection<ScanDoc>('scans').updateOne(
    { userId, barcode: scan.barcode },
    {
      $set: { name: scan.name, price: scan.price, scannedAt: new Date() },
      $setOnInsert: { userId, barcode: scan.barcode },
    },
    { upsert: true },
  )
}

/** The newest scans for one account. */
export async function listScans(userId: ObjectId, limit = 10): Promise<ScanRecord[]> {
  const db = await getDb()
  const docs = await db
    .collection<ScanDoc>('scans')
    .find({ userId })
    .sort({ scannedAt: -1 })
    .limit(limit)
    .toArray()

  return docs.map((doc) => ({
    barcode: doc.barcode,
    name: doc.name,
    price: doc.price,
    scannedAt: doc.scannedAt.toISOString(),
  }))
}
