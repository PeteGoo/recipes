// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkObsidian from './src/plugins/remark-obsidian.mjs';
import rehypeRecipe from './src/plugins/rehype-recipe.mjs';

export default defineConfig({
  site: 'https://recipes.petegoo.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  markdown: {
    processor: unified({
      remarkPlugins: [remarkObsidian],
      rehypePlugins: [rehypeRecipe],
    }),
  },
});
