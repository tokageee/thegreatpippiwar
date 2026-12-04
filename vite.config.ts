import { defineConfig } from 'vite';

export default defineConfig({
  // 相対パスで出力する。GitHub Pages（/thegreatpippiwar/ 配下）でも
  // itch.io でも、そのまま動くようにするため。
  base: './',
});
