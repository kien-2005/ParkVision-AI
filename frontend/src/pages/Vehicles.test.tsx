import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { canSee } from '../lib/auth'
import { mockFetch } from '../test/fetch'
import Vehicles from './Vehicles'

const list = [
  { id: 7, kind: 'bus', state: 'moving', still_s: 0, seen_s: 12 },
  { id: 9, kind: 'car', state: 'parked', still_s: 75, seen_s: 130 },
]

const routes = () => mockFetch({
  'GET /ai/health': [200, { ok: true, loading: false, camera: 'a' }],
  'GET /ai/cameras': [200, { cameras: [{ id: 'a', name: 'Cam A' }] }],
  'GET /ai/status': [200, { list, vehicles: {}, totals: {}, slots: {} }],
})

test('lists the vehicles in view and filters by state', async () => {
  routes()
  render(<Vehicles />)
  expect(await screen.findByText('#7')).toBeTruthy()
  expect(screen.getByText('#9')).toBeTruthy()
  await userEvent.selectOptions(screen.getByLabelText('Trạng thái'), 'parked')
  expect(screen.queryByText('#7')).toBeNull()
  expect(screen.getByText('1 phút 15 giây')).toBeTruthy()
})

test('says so when the AI is off', async () => {
  mockFetch({})
  render(<Vehicles />)
  expect((await screen.findByRole('alert')).textContent).toContain('service.py')
})

test('every role can see vehicles', () => {
  expect(canSee('STAFF', '/vehicles') && canSee('MANAGER', '/vehicles')).toBe(true)
})
