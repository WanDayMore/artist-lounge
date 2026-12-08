import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const artworks = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/artworks' }),
  schema: z.object({
    title: z.string().min(1),
    date: z.coerce.date(),
    category: z.enum(['character-design', 'illustration', 'animation', 'study']),
    tags: z.array(z.string().min(1)),
    cloudinaryId: z.string().min(1),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    alt: z.string().min(1),
    featured: z.boolean().default(false),
    tools: z.array(z.string().min(1)),
    order: z.number().int().optional(),
  }),
});

export const collections = { artworks };
