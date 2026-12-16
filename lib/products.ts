import type { WithId } from 'mongodb'
import { getDb, isMongoConfigured } from './mongo'

/** The shape the scanner page reads. */
export interface Product {
  barcode: string
  name: string
  brand: string
  price: string
  image: string
  category: string
  description: string
  productUrl?: string
  source: 'walmart' | 'manual' | 'barcode-service'
  updatedAt: Date
}

function toProduct(doc: WithId<Product>): Product {
  return {
    barcode: doc.barcode,
    name: doc.name,
    brand: doc.brand,
    price: doc.price,
    image: doc.image,
    category: doc.category,
    description: doc.description,
    productUrl: doc.productUrl,
    source: doc.source,
    updatedAt: doc.updatedAt,
  }
}

export async function findProductByBarcode(barcode: string): Promise<Product | null> {
  const db = await getDb()
  const doc = await db.collection<Product>('products').findOne({ barcode })
  return doc ? toProduct(doc) : null
}

/** Upsert, so a repeat lookup refreshes the cached row instead of adding one. */
export async function saveProduct(product: Product): Promise<void> {
  const db = await getDb()
  await db.collection<Product>('products').updateOne(
    { barcode: product.barcode },
    { $set: product },
    { upsert: true },
  )
}

export function productsAvailable(): boolean {
  return isMongoConfigured()
}
