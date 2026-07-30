import AdmZip from 'adm-zip'
import fs from 'node:fs'

/**
 * 解压 zip 内容到目标目录
 * 不清理 targetDir 本身，只覆盖同名文件
 */
export async function extractZip(zipPath: string, targetDir: string): Promise<void> {
  fs.mkdirSync(targetDir, { recursive: true })

  const zip = new AdmZip(zipPath)
  zip.extractAllTo(targetDir, true)
}
