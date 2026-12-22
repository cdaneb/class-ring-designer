import { bakeDetail, type DieInput } from './dieDetail'

self.onmessage = ({ data }: MessageEvent<DieInput>) => {
  const detail = bakeDetail(data)
  self.postMessage(detail, { transfer: [detail.buffer] })
}
