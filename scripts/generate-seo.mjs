import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { recipesData } from '../src/data/recipesData.js';

export const SITE_URL = 'https://dietflow.swiftwf.com';
export const SITE_NAME = 'DietFlow';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner'];

/** Convert human-readable time strings (e.g. "15 mins", "70 mins") to ISO 8601 duration. */
export function toIsoDuration(raw) {
  const match = String(raw ?? '').match(/(\d+)\s*min/i);
  if (!match) return 'PT0M';
  const total = Number.parseInt(match[1], 10);
  if (total >= 60) {
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    return mins > 0 ? `PT${hours}H${mins}M` : `PT${hours}H`;
  }
  return `PT${total}M`;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Collect all meals flattened with day and meal category metadata. */
export function collectMeals(days = recipesData) {
  const meals = [];
  for (const dayEntry of days) {
    for (const category of MEAL_TYPES) {
      const meal = dayEntry[category];
      if (meal) {
        meals.push({ day: dayEntry.day, category, meal });
      }
    }
  }
  return meals;
}

export function buildRobotsTxt() {
  return [
    'User-agent: *',
    'Allow: /',
    '',
    'User-agent: GPTBot',
    'Allow: /',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    'User-agent: Google-Extended',
    'Allow: /',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(lastmod = new Date().toISOString().slice(0, 10)) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url>',
    `    <loc>${SITE_URL}/</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    '    <changefreq>weekly</changefreq>',
    '    <priority>1.0</priority>',
    '  </url>',
    '</urlset>',
    '',
  ].join('\n');
}

export function buildLlmsTxt(days = recipesData) {
  const meals = collectMeals(days);
  const cuisines = [...new Set(meals.map((m) => m.meal.cuisine).filter(Boolean))].sort();
  return [
    `# ${SITE_NAME} — Daily Family Meal Scheduler`,
    '',
    `> A 31-day Halal Family Meal Scheduler featuring ${meals.length} unique recipes (${days.length} breakfasts, ${days.length} lunches, ${days.length} dinners) scaled for a balanced 5-person family with metric measurements, macro breakdowns, family health notes, and automated grocery lists.`,
    '',
    `Web app: ${SITE_URL}/`,
    `Full recipe catalog: ${SITE_URL}/llms-full.txt`,
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
    '## Key Features',
    '',
    '- 31-day rotating halal family meal plan (zero fish, balanced nutrition, senior & expecting-member safety notes)',
    '- Interactive monthly calendar view with meal completion tracking and favorites',
    '- Automated grocery list generator with day-range scaling and aggregated metric quantities',
    `- Cuisines covered: ${cuisines.join(', ')}`,
    '',
    '## Daily Overview',
    '',
    ...days.map(
      (d) =>
        `- Day ${d.day}: Breakfast — ${d.breakfast?.title ?? 'N/A'} | Lunch — ${d.lunch?.title ?? 'N/A'} | Dinner — ${d.dinner?.title ?? 'N/A'}`,
    ),
    '',
  ].join('\n');
}

export function buildLlmsFullTxt(days = recipesData) {
  const meals = collectMeals(days);
  const lines = [
    `# ${SITE_NAME} — Complete 31-Day Recipe Catalog (${meals.length} Recipes)`,
    '',
    `Source: ${SITE_URL}/`,
    'All recipes are halal-friendly and scaled for a 5-person family serving using grams, milliliters/liters, tablespoons, and teaspoons.',
    '',
  ];

  for (const { day, category, meal } of meals) {
    const label = category.charAt(0).toUpperCase() + category.slice(1);
    lines.push(
      `## Day ${day} ${label}: ${meal.title}`,
      `- Cuisine: ${meal.cuisine} | Prep: ${meal.prepTime} | Cook: ${meal.cookTime} | Energy: ${meal.calories}`,
      `- Macros: Protein ${meal.macros?.protein ?? '-'}, Carbs ${meal.macros?.carbs ?? '-'}, Fiber ${meal.macros?.fiber ?? '-'}, Fat ${meal.macros?.fat ?? '-'}`,
      `- Ingredients: ${(meal.ingredients ?? []).join('; ')}`,
      '',
    );
  }

  return lines.join('\n');
}

export function buildJsonLd(days = recipesData) {
  const meals = collectMeals(days);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: `${SITE_NAME} — Daily Family Meal Scheduler`,
        url: `${SITE_URL}/`,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web',
        description:
          '31-day Halal Family Meal Scheduler featuring 93 unique recipes scaled for a 5-person family with macro tracking, health notes, and automated grocery lists.',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'ItemList',
        name: '31-Day Halal Family Meal Plan (93 Recipes)',
        numberOfItems: meals.length,
        itemListElement: meals.map(({ day, category, meal }, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Recipe',
            name: meal.title,
            recipeCuisine: meal.cuisine,
            recipeCategory: category.charAt(0).toUpperCase() + category.slice(1),
            recipeYield: '5 family servings',
            prepTime: toIsoDuration(meal.prepTime),
            cookTime: toIsoDuration(meal.cookTime),
            description: `Day ${day} ${category} from the DietFlow 31-Day Halal Family Meal Plan (${meal.calories}).`,
            nutrition: {
              '@type': 'NutritionInformation',
              calories: meal.calories,
              proteinContent: meal.macros?.protein,
              carbohydrateContent: meal.macros?.carbs,
              fiberContent: meal.macros?.fiber,
              fatContent: meal.macros?.fat,
            },
            recipeIngredient: meal.ingredients ?? [],
            recipeInstructions: (meal.instructions ?? []).map((step) => ({
              '@type': 'HowToStep',
              text: String(step).replace(/^\d+\.\s*/, ''),
            })),
          },
        })),
      },
    ],
  };
}

export function buildNoscriptHtml(days = recipesData) {
  const meals = collectMeals(days);
  const items = days
    .map(
      (d) =>
        `<li><strong>Day ${d.day}:</strong> ${escapeHtml(d.breakfast?.title ?? '')}; ${escapeHtml(d.lunch?.title ?? '')}; ${escapeHtml(d.dinner?.title ?? '')}</li>`,
    )
    .join('\n        ');

  return [
    '<noscript>',
    '      <main style="max-width:56rem;margin:2rem auto;padding:0 1rem;font-family:system-ui,sans-serif;line-height:1.5">',
    `        <h1>${SITE_NAME} — 31-Day Halal Family Meal Scheduler</h1>`,
    `        <p>${meals.length} unique family-scaled halal recipes across ${days.length} days with macro breakdowns, health guidance, and automated grocery lists.</p>`,
    '        <h2>31-Day Meal Schedule</h2>',
    '        <ul>',
    `        ${items}`,
    '        </ul>',
    '      </main>',
    '    </noscript>',
  ].join('\n');
}

export function runGenerate({
  rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  days = recipesData,
} = {}) {
  const publicDir = path.join(rootDir, 'public');
  const distDir = path.join(rootDir, 'dist');

  const files = {
    'robots.txt': buildRobotsTxt(),
    'sitemap.xml': buildSitemapXml(),
    'llms.txt': buildLlmsTxt(days),
    'llms-full.txt': buildLlmsFullTxt(days),
  };

  for (const targetDir of [publicDir, distDir]) {
    if (!fs.existsSync(targetDir)) continue;
    for (const [name, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(targetDir, name), content);
    }
  }

  const distIndex = path.join(distDir, 'index.html');
  if (fs.existsSync(distIndex)) {
    const jsonLd = JSON.stringify(buildJsonLd(days)).replace(/</g, '\\u003c');
    const jsonLdTag = `<script type="application/ld+json">${jsonLd}</script>`;
    const noscriptHtml = buildNoscriptHtml(days);
    let html = fs.readFileSync(distIndex, 'utf8');
    if (html.includes('<!-- SEO:JSONLD -->')) {
      html = html.replace('<!-- SEO:JSONLD -->', jsonLdTag);
    } else {
      html = html.replace('</head>', `  ${jsonLdTag}\n  </head>`);
    }
    if (html.includes('<!-- SEO:NOSCRIPT -->')) {
      html = html.replace('<!-- SEO:NOSCRIPT -->', noscriptHtml);
    } else {
      html = html.replace('<div id="root"></div>', `<div id="root"></div>\n    ${noscriptHtml}`);
    }
    fs.writeFileSync(distIndex, html);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runGenerate();
}
