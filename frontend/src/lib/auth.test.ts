import { expect, test } from 'vitest'
import { canSee } from './auth'

test.each([
  ['/', true, true, true],
  ['/map', true, true, true],
  ['/history', true, true, true],
  ['/alerts', true, true, true],
  ['/reports', true, false, true],
  ['/manage', true, false, false],
  ['/users', true, false, false],
  ['/cameras/3/draw', true, false, false],
])('%s theo vai trò', (path, admin, staff, manager) => {
  expect([canSee('ADMIN', path), canSee('STAFF', path), canSee('MANAGER', path)]).toEqual([admin, staff, manager])
})
