import { createSign } from 'node:crypto'
import type { Product } from './products'

/**
 * Walmart Affiliate Marketing API (developer.walmart.com).
 * Each call carries an RSA-SHA256 signature that expires after 180 seconds.
 * Docs: https://walmart.io/docs/affiliates/v1/additional-headers
 */
const BASE_URL = 'https://developer.api.walmart.com/api-proxy/service/affil/product/v2'

export function isWalmartConfigured(): boolean {
  return Boolean(process.env.WALMART_CONSUMER_ID && process.env.WALMART_PRIVATE_KEY)
}

/** Env files keep a PEM on one line, so turn "\n" back into real line breaks. */
function privateKey(): string {
  return (process.env.WALMART_PRIVATE_KEY ?? '').replace(/\\n/g, '\n')
}

export function walmartAuthHeaders(now: number = Date.now()): Record<string, string> {
  const consumerId = process.env.WALMART_CONSUMER_ID ?? ''
  const keyVersion = process.env.WALMART_KEY_VERSION ?? '1'
  const timestamp = String(now)

  const signer = createSign('RSA-SHA256')
  signer.update(`${consumerId}\n${timestamp}\n${keyVersion}\n`)
  signer.end()

  return {
    'WM_SEC.AUTH_SIGNATURE': signer.sign(privateKey(), 'base64'),
    'WM_SEC.KEY_VERSION': keyVersion,
    'WM_CONSUMER.ID': consumerId,
    'WM_CONSUMER.INTIMESTAMP': timestamp,
    Accept: 'application/json',
  }
}

interface WalmartItem {
  upc?: string
  name?: string
  brandName?: string
  salePrice?: number
  msrp?: number
  categoryPath?: string
  shortDescription?: string
  largeImage?: string
  mediumImage?: string
  thumbnailImage?: string
  productUrl?: string
}

export function mapWalmartItem(item: WalmartItem, barcode: string): Product {
  const price = Number(item.salePrice ?? item.msrp)

  return {
    barcode: item.upc || barcode,
    name: item.name?.trim() || 'Product name not available',
    brand: item.brandName?.trim() || 'Brand not listed',
    price: Number.isFinite(price) && price > 0 ? `$${price.toFixed(2)}` : 'Price not available',
    image: item.largeImage || item.mediumImage || item.thumbnailImage || '/placeholder.svg?height=120&width=120',
    category: item.categoryPath?.split('/').filter(Boolean).pop()?.trim() || 'General',
    description: item.shortDescription?.trim() || '',
    productUrl: item.productUrl,
    source: 'walmart',
    updatedAt: new Date(),
  }
}

export async function lookupWalmartProduct(barcode: string): Promise<Product | null> {
  const url = new URL(`${BASE_URL}/items`)
  url.searchParams.set('upc', barcode)
  if (process.env.WALMART_PUBLISHER_ID) {
    url.searchParams.set('publisherId', process.env.WALMART_PUBLISHER_ID)
  }

  const response = await fetch(url, {
    headers: walmartAuthHeaders(),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) {
    throw new Error(`Walmart lookup failed with status ${response.status}`)
  }

  const data = await response.json()
  const item: WalmartItem | undefined = data?.items?.[0]
  return item ? mapWalmartItem(item, barcode) : null
}
