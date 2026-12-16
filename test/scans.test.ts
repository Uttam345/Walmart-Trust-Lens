import { ObjectId } from 'mongodb'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type ScanRow = {
  userId: ObjectId
  barcode: string
  name: string
  price?: string
  scannedAt: Date
}

const mocks = vi.hoisted(() => {
  const updateOne = vi.fn(
    async (
      _filter: Record<string, unknown>,
      _update: { $set: Record<string, unknown>; $setOnInsert: Record<string, unknown> },
      _options: { upsert: boolean },
    ) => ({ acknowledged: true }),
  )
  const toArray = vi.fn(async (): Promise<ScanRow[]> => [])
  const limit = vi.fn((_count: number) => ({ toArray }))
  const sort = vi.fn((_order: { scannedAt: number }) => ({ limit }))
  const find = vi.fn((_query: { userId: ObjectId }) => ({ sort }))
  const collection = vi.fn((name: string) => {
    if (name !== 'scans') throw new Error(`unexpected collection ${name}`)
    return { updateOne, find }
  })
  return { updateOne, toArray, limit, sort, find, collection, getDb: vi.fn(async () => ({ collection })) }
})

vi.mock('@/lib/mongo', () => ({
  getDb: mocks.getDb,
  isMongoConfigured: () => true,
}))

import { listScans, recordScan } from '@/lib/scans'

const userId = new ObjectId('507f1f77bcf86cd799439011')

beforeEach(() => {
  vi.clearAllMocks()
})

describe('recordScan', () => {
  it('upserts one row per user and barcode and moves it to the top', async () => {
    await recordScan(userId, { barcode: '111', name: 'Milk', price: '$3.98' })

    expect(mocks.collection).toHaveBeenCalledWith('scans')
    expect(mocks.updateOne).toHaveBeenCalledOnce()
    const [filter, update, options] = mocks.updateOne.mock.calls[0]
    expect(filter).toEqual({ userId, barcode: '111' })
    expect(update.$set).toEqual({ name: 'Milk', price: '$3.98', scannedAt: expect.any(Date) })
    expect(update.$setOnInsert).toEqual({ userId, barcode: '111' })
    expect(options).toEqual({ upsert: true })
  })

  it('keeps the price out when the product has none', async () => {
    await recordScan(userId, { barcode: '222', name: 'Bread' })

    const [, update] = mocks.updateOne.mock.calls[0]
    expect(update.$set.price).toBeUndefined()
    expect(update.$set.name).toBe('Bread')
  })
})

describe('listScans', () => {
  it('returns the newest scans for one account as ISO dates', async () => {
    const date = new Date('2026-02-03T04:05:06.000Z')
    mocks.toArray.mockResolvedValueOnce([
      { userId, barcode: '111', name: 'Milk', price: '$3.98', scannedAt: date },
      { userId, barcode: '222', name: 'Bread', scannedAt: date },
    ])

    const scans = await listScans(userId)

    expect(mocks.find).toHaveBeenCalledWith({ userId })
    expect(mocks.sort).toHaveBeenCalledWith({ scannedAt: -1 })
    expect(mocks.limit).toHaveBeenCalledWith(10)
    expect(scans).toEqual([
      { barcode: '111', name: 'Milk', price: '$3.98', scannedAt: date.toISOString() },
      { barcode: '222', name: 'Bread', price: undefined, scannedAt: date.toISOString() },
    ])
  })

  it('uses the limit it is given', async () => {
    await listScans(userId, 3)

    expect(mocks.limit).toHaveBeenCalledWith(3)
  })
})
