import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pages = process.env.GITHUB_PAGES === '1'

export default defineConfig({
  plugins: [react()],
  base: pages ? '/dienasty-history/' : '/',
})
