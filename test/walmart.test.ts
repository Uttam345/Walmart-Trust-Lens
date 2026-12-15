import { generateKeyPairSync, verify } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mapWalmartItem, walmartAuthHeaders } from '@/lib/walmart'

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
})

const saved: Record<string, string | undefined> = {}

beforeEach(() => {
  for (const key of ['WALMART_CONSUMER_ID', 'WALMART_KEY_VERSION', 'WALMART_PRIVATE_KEY']) {
    saved[key] = process.env[key]
  }
  process.env.WALMART_CONSUMER_ID = 'consumer-123'
  process.env.WALMART_KEY_VERSION = '2'
  process.env.WALMART_PRIVATE_KEY = privateKey
})

afterEach(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
})

describe('walmartAuthHeaders', () => {
  it('signs consumer id, timestamp and key version with RSA-SHA256', () => {
    const headers = walmartAuthHeaders(1700000000000)
    const signed = Buffer.from('consumer-123\n1700000000000\n2\n')
    const signature = Buffer.from(headers['WM_SEC.AUTH_SIGNATURE'], 'base64')

    expect(headers['WM_CONSUMER.ID']).toBe('consumer-123')
    expect(headers['WM_CONSUMER.INTIMESTAMP']).toBe('1700000000000')
    expect(headers['WM_SEC.KEY_VERSION']).toBe('2')
    expect(verify('RSA-SHA256', signed, publicKey, signature)).toBe(true)
  })
})

describe('mapWalmartItem', () => {
  it('maps a Walmart item into the product shape', () => {
    const product = mapWalmartItem(
      {
        upc: '035000521019',
        name: ' Great Value Whole Milk ',
        brandName: 'Great Value',
        salePrice: 3.98,
        categoryPath: 'Home Page/Food/Dairy',
        shortDescription: 'One gallon.',
        largeImage: 'https://example.com/milk.jpg',
      },
      '035000521019',
    )

    expect(product.name).toBe('Great Value Whole Milk')
    expect(product.price).toBe('$3.98')
    expect(product.category).toBe('Dairy')
    expect(product.brand).toBe('Great Value')
    expect(product.source).toBe('walmart')
  })

  it('uses plain words when the price is missing', () => {
    const product = mapWalmartItem({ name: 'Chips' }, '0001')

    expect(product.price).toBe('Price not available')
    expect(product.brand).toBe('Brand not listed')
    expect(product.barcode).toBe('0001')
  })
})
