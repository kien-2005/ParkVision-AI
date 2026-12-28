import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { FlowChart } from './charts'

// trang cập nhật mỗi 1-2 giây nên cột phải vẽ ngay, không chờ hiệu ứng
test('cột có ngay khi vừa vẽ', () => {
  const hours = [{ hour: '2026-12-28T01:00:00Z', in: 5, out: 3 }]
  const { container } = render(<FlowChart hours={hours} />)
  expect(container.querySelectorAll('.recharts-bar-rectangle path').length).toBe(2)
})
