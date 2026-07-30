import axios from 'axios'
import fs from 'node:fs'
import path from 'node:path'

/** 下载文件到本地 */
export async function downloadFile(url: string, destPath: string): Promise<void> {
  const response = await axios.get(url, { responseType: 'arraybuffer' })
  fs.mkdirSync(path.dirname(destPath), { recursive: true })
  fs.writeFileSync(destPath, Buffer.from(response.data as ArrayBuffer))
}
