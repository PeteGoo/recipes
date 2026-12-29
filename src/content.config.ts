import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const text = z.union([z.string().min(1), z.number()]).transform(String);
const amount = z.number().int().nonnegative();

// Recipes are copied here by the sync in the private vault repo. The schema
// is strict, so an unexpected field fails the build instead of going live.
const recipes = defineCollection({
  loader: glob({
    base: './src/content/recipes',
    pattern: '*.md',
    // Keep the file name exactly as the URL slug.
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: ({ image }) =>
    z
      .object({
        type: z.literal('recipe'),
        title: z.string().min(1),
        description: z.string().min(1).optional(),
        servings: text.optional(),
        prep_time: text.optional(),
        cook_time: text.optional(),
        source: z.url({ protocol: /^https?$/ }).optional(),
        tags: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)).default([]),
        image: image().optional(),
        image_alt: z.string().optional(),
        // Estimated per serving; the sync only lets these eight numbers through.
        nutrition: z
          .object({
            energy_kj: amount,
            protein_g: amount,
            carbs_g: amount,
            sugars_g: amount,
            fat_g: amount,
            saturated_fat_g: amount,
            fibre_g: amount,
            sodium_mg: amount,
          })
          .strict()
          .optional(),
        timestamp: z.coerce.date(),
      })
      .strict(),
});

export const collections = { recipes };
