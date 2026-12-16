import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { currentUser } from '@/lib/auth'
import { findProductByBarcode, productsAvailable, saveProduct, type Product } from '@/lib/products'
import { isWalmartConfigured, lookupWalmartProduct } from '@/lib/walmart'
import { recordScan } from '@/lib/scans'
import { clientIp, rateLimit } from '@/lib/rate-limit'

// UPC and EAN codes are digits, up to 14 of them. A few formats add a letter or a dash.
const BARCODE_PATTERN = /^[0-9A-Za-z-]{4,32}$/

function priceText(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return `$${value.toFixed(2)}`
  }
  if (typeof value === 'string' && value.trim()) {
    return value.trim()
  }
  return 'Price not available'
}

/**
 * Product lookup, in order of trust:
 * 1. our MongoDB catalogue (filled from Walmart)
 * 2. the Walmart Affiliate API, cached into MongoDB
 * 3. the barcode lookup service, if a key is set
 * No data is invented: when nothing matches, the route returns 404.
 * Every hit is saved to the signed-in user's scan history.
 */
export async function GET(request: NextRequest) {
  // Only a signed-in user may spend the API keys.
  const user = await currentUser()
  if (!user) {
    return NextResponse.json({ error: 'Sign in to look up a barcode' }, { status: 401 })
  }

  if (!ObjectId.isValid(user.id)) {
    return NextResponse.json({ error: 'Sign in again to look up a barcode' }, { status: 401 })
  }

  const limit = rateLimit(`barcode:${user.id}:${clientIp(request)}`, { max: 30, windowMs: 60_000 })
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many lookups. Wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  const { searchParams } = new URL(request.url)
  const barcode = searchParams.get('barcode')?.trim()

  if (!barcode) {
    return NextResponse.json({ error: 'Barcode parameter is required' }, { status: 400 })
  }

  if (!BARCODE_PATTERN.test(barcode)) {
    return NextResponse.json({ error: 'This is not a valid barcode' }, { status: 400 })
  }

  const userId = new ObjectId(user.id)

  async function found(product: Product) {
    // A failed history write must not hide the product from the shopper.
    await recordScan(userId, {
      barcode: product.barcode,
      name: product.name,
      price: product.price,
    }).catch((error) => console.error('Scan history write failed:', error))

    return NextResponse.json({ product })
  }

  if (productsAvailable()) {
    try {
      const stored = await findProductByBarcode(barcode)
      if (stored) return found(stored)
    } catch (error) {
      console.error('Product database read failed:', error)
    }
  }

  if (isWalmartConfigured()) {
    try {
      const product = await lookupWalmartProduct(barcode)
      if (product) {
        if (productsAvailable()) {
          await saveProduct(product).catch((error) => console.error('Product cache write failed:', error))
        }
        return found(product)
      }
    } catch (error) {
      console.error('Walmart lookup error:', error)
    }
  }

  // BARCODE_API_KEY is the server-side name. The NEXT_PUBLIC_ name is kept so
  // existing deployments keep working; new setups should use BARCODE_API_KEY.
  const apiKey = process.env.BARCODE_API_KEY || process.env.NEXT_PUBLIC_BARCODE_API_KEY

  if (apiKey) {
    try {
      const response = await fetch(
        `https://api.barcodelookup.com/v3/products?barcode=${encodeURIComponent(barcode)}&formatted=y&key=${encodeURIComponent(apiKey)}`,
        { cache: 'no-store', signal: AbortSignal.timeout(15_000) },
      )

      if (!response.ok) {
        throw new Error(`Barcode service failed with status ${response.status}`)
      }

      const data = await response.json()
      const item = data.products?.[0]

      if (item) {
        const product: Product = {
          barcode: item.barcode_number || barcode,
          name: item.title || 'Product name not available',
          price: priceText(item.stores?.[0]?.store_price),
          image: item.images?.[0] || '/placeholder.svg?height=120&width=120',
          brand: item.brand || 'Brand not listed',
          category: item.category || 'General',
          description: item.description || '',
          source: 'barcode-service',
          updatedAt: new Date(),
        }

        if (productsAvailable()) {
          await saveProduct(product).catch((error) => console.error('Product cache write failed:', error))
        }
        return found(product)
      }
    } catch (error) {
      console.error('Barcode lookup error:', error)
    }
  }

  return NextResponse.json(
    { error: 'No product found for this barcode' },
    { status: 404 },
  )
}
