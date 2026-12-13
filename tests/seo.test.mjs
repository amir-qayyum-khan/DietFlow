import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { recipesData } from '../src/data/recipesData.js';
import {
  SITE_URL,
  buildJsonLd,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildNoscriptHtml,
  buildRobotsTxt,
  buildSitemapXml,
  collectMeals,
  toIsoDuration,
} from '../scripts/generate-seo.mjs';

describe('DietFlow SEO & GEO generator', () => {
  it('collects all 93 recipes across 31 days', () => {
    const meals = collectMeals(recipesData);
    assert.equal(recipesData.length, 31);
    assert.equal(meals.length, 93);
  });

  it('converts every prepTime and cookTime in recipesData to valid ISO 8601 duration', () => {
    for (const { meal } of collectMeals(recipesData)) {
      for (const raw of [meal.prepTime, meal.cookTime]) {
        const iso = toIsoDuration(raw);
        assert.match(iso, /^PT(\d+H)?(\d+M)?$/);
        assert.notEqual(iso, 'PT');
      }
    }
    assert.equal(toIsoDuration('0 mins (No Cook)'), 'PT0M');
    assert.equal(toIsoDuration('70 mins'), 'PT1H10M');
    assert.equal(toIsoDuration('60 mins'), 'PT1H');
  });

  it('builds valid JSON-LD with WebApplication and 93 Recipe items', () => {
    const graph = buildJsonLd(recipesData);
    const serialized = JSON.stringify(graph);
    const parsed = JSON.parse(serialized);
    assert.equal(parsed['@context'], 'https://schema.org');
    assert.equal(parsed['@graph'][0]['@type'], 'WebApplication');
    const itemList = parsed['@graph'][1];
    assert.equal(itemList['@type'], 'ItemList');
    assert.equal(itemList.numberOfItems, 93);
    assert.equal(itemList.itemListElement.length, 93);
    assert.equal(itemList.itemListElement[0].item['@type'], 'Recipe');
  });

  it('builds llms.txt, llms-full.txt, and noscript HTML covering all 93 recipes', () => {
    const llms = buildLlmsTxt(recipesData);
    const llmsFull = buildLlmsFullTxt(recipesData);
    const noscript = buildNoscriptHtml(recipesData);

    assert.ok(llms.includes(`${SITE_URL}/llms-full.txt`));
    assert.ok(llms.includes('Day 31:'));
    assert.equal((llmsFull.match(/^## Day \d+/gm) ?? []).length, 93);
    assert.equal((noscript.match(/<li><strong>Day \d+:/g) ?? []).length, 31);
  });

  it('builds valid robots.txt and sitemap.xml', () => {
    const robots = buildRobotsTxt();
    assert.ok(robots.includes('User-agent: GPTBot'));
    assert.ok(robots.includes('User-agent: ClaudeBot'));
    assert.ok(robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`));

    const sitemap = buildSitemapXml('2026-12-13');
    assert.ok(sitemap.includes(`<loc>${SITE_URL}/</loc>`));
    assert.ok(sitemap.includes('<lastmod>2026-12-13</lastmod>'));
  });
});
