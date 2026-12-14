import { contextBridge } from 'electron'

contextBridge.exposeInMainWorld('arev', {
  platform: process.platform
})
