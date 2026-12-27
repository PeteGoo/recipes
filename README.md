# Recipes

The source of [recipes.petegoo.com](https://recipes.petegoo.com), a small recipe
book built with [Astro](https://astro.build) and searched with
[Pagefind](https://pagefind.app).

## Don't edit recipes here

Everything in `src/content/recipes/` is copied here automatically from a
private notes vault. Any change made in this repo will be overwritten by the
next sync. Edit the recipe at its source instead.

Changes to the site itself (layout, styles, pages) belong here as normal.

## Working on the site

```sh
npm ci
npm run dev       # local dev server
npm run check     # type checks
npm run build     # static build plus search index, in dist/
npm run preview   # serve dist/
```

Pushes to `main` build and deploy to GitHub Pages. Pull requests run the
type checks and the build without deploying.

Settings live in `src/config.ts`, including `NOINDEX`, which asks search
engines not to list the site.
