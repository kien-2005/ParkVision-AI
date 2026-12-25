/** Dữ liệu mẫu cho phần chưa có backend (lượt xe theo giờ, loại xe). Luôn hiện kèm nhãn "Dữ liệu mẫu". */
export const MOCK_FLOW = [
  [6, 18, 7], [7, 46, 19], [8, 72, 31], [9, 58, 40], [10, 41, 37], [11, 49, 44], [12, 63, 57],
  [13, 52, 55], [14, 38, 42], [15, 44, 39], [16, 61, 58], [17, 79, 74], [18, 66, 81], [19, 40, 62],
].map(([hour, vao, ra]) => ({ hour: `${hour}h`, vao, ra }))

export const MOCK_KINDS = [
  { kind: 'Ô tô', count: 642 }, { kind: 'Xe tải', count: 71 }, { kind: 'Xe buýt', count: 48 }, { kind: 'Xe máy', count: 23 },
]
