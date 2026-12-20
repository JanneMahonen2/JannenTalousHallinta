import { optimize } from './engine'

self.onmessage = ({ data }: MessageEvent<Parameters<typeof optimize>>) => {
  self.postMessage(optimize(...data))
}
