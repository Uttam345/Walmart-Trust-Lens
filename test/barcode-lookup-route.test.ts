import { NextRequest } from 'next/server'
import { ObjectId } from 'mongodb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '@/lib/products'

const mocks = vi.hoisted(() => ({
  currentUser: vi.fn(
    async (): Promise<{ id: string; email: string; createdAt: string } | null> => ({
      id: '507f1f77bcf86cd799439011',
      email: 'a@b.co',
      createdAt: '',
    }),
  ),
  productsAvailable: vi.fn(() => true),
  findProductByBarcode: vi.fn(async (_barcode: string): Promise<Product | null> => null),
  saveProduct: vi.fn(async (_product: Product) => undefined),
  isWalmartConfigured: vi.fn(() => false),
  lookupWalmartProduct: vi.fn(async (_barcode: string): Promise<Product | null> => null),
  recordScan: vi.fn(
    async (_userId: unknown, _scan: { barcode: string; name: string; price?: string }) => undefined,
  ),
}))

vi.mock('@/lib/auth', () => ({ currentUser: mocks.currentUser }))
vi.mock('@/lib/products', () => ({
  productsAvailable: mocks.productsAvailable,
  findProductByBarcode: mocks.findProductByBarcode,
  saveProduct: mocks.saveProduct,
}))
vi.mock('@/lib/walmart', () => ({
  isWalmartConfigured: mocks.isWalmartConfigured,
  lookupWalmartProduct: mocks.lookupWalmartProduct,
}))
vi.mock('@/lib/scans', () => ({ recordScan: mocks.recordScan }))

import { GET as lookup } from '@/app/api/barcode-lookup/route'

const USER_ID = '507f1f77bcf86cd799439011'
const BARCODE = '049000042566'

const STORED: Product = {
  barcode: BARCODE,
  name: 'Coca-Cola Original',
  brand: 'Coca-Cola',
  price: '$2.29',
  image: 'https://example.com/cola.jpg',
  category: 'Drinks',
  description: '12 fl oz can',
  source: 'walmart',
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
}

const WALMART_PRODUCT: Product = {
  ...STORED,
  name: 'Coca-Cola Zero Sugar',
  price: '$2.49',
}

const savedEnv: Record<string, string | undefined> = {}
const ENV_KEYS = ['BARCODE_API_KEY', 'NEXT_PUBLIC_BARCODE_API_KEY']
let ipCounter = 0

function nextIp(): string {
  ipCounter += 1
  return `10.3.0.${ipCounter}`
}

function get(barcode?: string, ip: string = nextIp()): NextRequest {
  const url = new URL('http://localhost/api/barcode-lookup')
  if (barcode !== undefined) url.searchParams.set('barcode', barcode)
  return new NextRequest(url, { headers: { 'x-forwarded-for': ip } })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.currentUser.mockResolvedValue({ id: USER_ID, email: 'a@b.co', createdAt: '' })
  mocks.productsAvailable.mockReturnValue(true)
  mocks.findProductByBarcode.mockResolvedValue(null)
  mocks.saveProduct.mockResolvedValue(undefined)
  mocks.isWalmartConfigured.mockReturnValue(false)
  mocks.lookupWalmartProduct.mockResolvedValue(null)
  mocks.recordScan.mockResolvedValue(undefined)
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key]
    delete process.env[key]
  }
})

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = savedEnv[key]
    }
  }
  vi.unstubAllGlobals()
})

describe('/api/barcode-lookup access and input', () => {
  it('answers 401 without a session', async () => {
    mocks.currentUser.mockResolvedValueOnce(null)
    const response = await lookup(get(BARCODE))

    expect(response.status).toBe(401)
    expect(mocks.findProductByBarcode).not.toHaveBeenCalled()
  })

  it('answers 401 when the session user id is not a database id', async () => {
    mocks.currentUser.mockResolvedValueOnce({ id: 'not-an-id', email: 'a@b.co', createdAt: '' })
    const response = await lookup(get(BARCODE))

    expect(response.status).toBe(401)
  })

  it('answers 400 for a missing or malformed barcode', async () => {
    const missing = await lookup(get())
    expect(missing.status).toBe(400)

    const invalid = await lookup(get('not a barcode!'))
    expect(invalid.status).toBe(400)
    expect((await invalid.json()).error).toBe('This is not a valid barcode')
    expect(mocks.findProductByBarcode).not.toHaveBeenCalled()
  })

  it('limits one user to 30 lookups per minute', async () => {
    const ip = '10.7.7.7'
    mocks.findProductByBarcode.mockResolvedValue(STORED)

    for (let index = 0; index < 30; index += 1) {
      const response = await lookup(get(BARCODE, ip))
      expect(response.status).toBe(200)
    }

    const blocked = await lookup(get(BARCODE, ip))
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
  })
})

describe('/api/barcode-lookup sources', () => {
  it('returns a product from the database and records the scan', async () => {
    mocks.findProductByBarcode.mockResolvedValue(STORED)

    const response = await lookup(get(BARCODE))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.product).toMatchObject({ barcode: BARCODE, name: STORED.name, price: '$2.29' })
    expect(mocks.findProductByBarcode).toHaveBeenCalledWith(BARCODE)
    expect(mocks.lookupWalmartProduct).not.toHaveBeenCalled()
    expect(mocks.recordScan).toHaveBeenCalledOnce()
    expect(mocks.recordScan.mock.calls[0][0]).toBeInstanceOf(ObjectId)
    expect(String(mocks.recordScan.mock.calls[0][0])).toBe(USER_ID)
    expect(mocks.recordScan).toHaveBeenCalledWith(expect.any(ObjectId), {
      barcode: BARCODE,
      name: STORED.name,
      price: STORED.price,
    })
  })

  it('asks Walmart when the database has no row, then caches the product', async () => {
    mocks.isWalmartConfigured.mockReturnValue(true)
    mocks.lookupWalmartProduct.mockResolvedValue(WALMART_PRODUCT)

    const response = await lookup(get(BARCODE))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.product.name).toBe(WALMART_PRODUCT.name)
    expect(mocks.lookupWalmartProduct).toHaveBeenCalledWith(BARCODE)
    expect(mocks.saveProduct).toHaveBeenCalledWith(WALMART_PRODUCT)
    expect(mocks.recordScan).toHaveBeenCalledOnce()
  })

  it('skips the database when MongoDB is not configured', async () => {
    mocks.productsAvailable.mockReturnValue(false)
    mocks.isWalmartConfigured.mockReturnValue(true)
    mocks.lookupWalmartProduct.mockResolvedValue(WALMART_PRODUCT)

    const response = await lookup(get(BARCODE))

    expect(response.status).toBe(200)
    expect(mocks.findProductByBarcode).not.toHaveBeenCalled()
    expect(mocks.saveProduct).not.toHaveBeenCalled()
  })

  it('falls back to the barcode service when Walmart fails', async () => {
    process.env.BARCODE_API_KEY = 'test-barcode-key'
    mocks.isWalmartConfigured.mockReturnValue(true)
    mocks.lookupWalmartProduct.mockRejectedValue(new Error('Walmart lookup failed with status 500'))

    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => ({
      ok: true,
      json: async () => ({
        products: [
          {
            barcode_number: BARCODE,
            title: 'Coca-Cola Original',
            brand: 'Coca-Cola',
            category: 'Food',
            description: 'Can',
            images: ['https://example.com/cola.jpg'],
            stores: [{ store_price: 2.5 }],
          },
        ],
      }),
    }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await lookup(get(BARCODE))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.product).toMatchObject({
      barcode: BARCODE,
      name: 'Coca-Cola Original',
      brand: 'Coca-Cola',
      price: '$2.50',
      source: 'barcode-service',
    })
    expect(mocks.saveProduct).toHaveBeenCalledOnce()
    expect(mocks.recordScan).toHaveBeenCalledOnce()

    const url = String(fetchMock.mock.calls[0][0])
    expect(url).toContain(`barcode=${BARCODE}`)
    expect(url).toContain('key=test-barcode-key')
  })

  it('answers 404 when the barcode service fails or has no match', async () => {
    process.env.BARCODE_API_KEY = 'test-barcode-key'
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })),
    )

    const failed = await lookup(get(BARCODE))
    expect(failed.status).toBe(404)

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => ({ products: [] }) })),
    )
    const empty = await lookup(get(BARCODE))
    expect(empty.status).toBe(404)
  })

  it('answers 404 when no source is set and nothing is stored', async () => {
    const response = await lookup(get(BARCODE))
    const body = await response.json()

    expect(response.status).toBe(404)
    expect(body.error).toBe('No product found for this barcode')
    expect(mocks.recordScan).not.toHaveBeenCalled()
  })

  it('still returns the product when saving the scan history fails', async () => {
    mocks.findProductByBarcode.mockResolvedValue(STORED)
    mocks.recordScan.mockRejectedValue(new Error('database write failed'))
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await lookup(get(BARCODE))

    expect(response.status).toBe(200)
    expect((await response.json()).product.name).toBe(STORED.name)
    errorLog.mockRestore()
  })

  it('moves on to Walmart when the database read fails', async () => {
    mocks.findProductByBarcode.mockRejectedValue(new Error('database read failed'))
    mocks.isWalmartConfigured.mockReturnValue(true)
    mocks.lookupWalmartProduct.mockResolvedValue(WALMART_PRODUCT)
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})

    const response = await lookup(get(BARCODE))

    expect(response.status).toBe(200)
    expect((await response.json()).product.name).toBe(WALMART_PRODUCT.name)
    errorLog.mockRestore()
  })
})
