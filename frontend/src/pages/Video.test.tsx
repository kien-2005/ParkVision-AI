import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { canSee } from '../lib/auth'
import Video from './Video'

test('shows the AI stream and explains when it is off', () => {
  render(<Video />)
  const image = screen.getByAltText('Video phân tích')
  expect(image.getAttribute('src')).toBe('http://127.0.0.1:8000/stream')
  fireEvent.error(image)
  expect(screen.getByRole('alert').textContent).toContain('service.py')
})

test('every role can watch', () => {
  expect(canSee('STAFF', '/video') && canSee('MANAGER', '/video')).toBe(true)
})
