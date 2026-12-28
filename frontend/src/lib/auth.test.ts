import { expect, test } from 'vitest'
import { canSee } from './auth'

test.each([
  ['/', true, true, true],
  ['/map', true, true, true],
  ['/history', true, true, true],
  ['/alerts', true, true, true],
  ['/reports', true, false, true],
  ['/manage', true, false, true],
  ['/users', true, false, true],
  ['/cameras/3/draw', true, false, true],
])('%s theo vai trò', (path, admin, staff, manager) => {
  expect([canSee('ADMIN', path), canSee('STAFF', path), canSee('MANAGER', path)]).toEqual([admin, staff, manager])
})
