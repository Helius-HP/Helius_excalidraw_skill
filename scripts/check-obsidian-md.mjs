#!/usr/bin/env node
// Obsidian .excalidraw.md export checks — pure Node, no canvas server.
// Run after `npm run build:server`: node scripts/check-obsidian-md.mjs

import assert from 'node:assert/strict';
import { wrapSceneAsObsidianMd, extractSceneJsonFromObsidianMd } from '../dist/core/obsidian-md.js';

const failures = [];
function check(name, fn) {
  try { fn(); process.stdout.write(`ok   ${name}\n`); }
  catch (error) { failures.push(name); process.stdout.write(`FAIL ${name}\n     ${error.message}\n`); }
}

// The Obsidian Excalidraw plugin's own reader for "## Text Elements"
// (ExcalidrawData.loadData): a block id is exactly 8 characters.
function pluginRead(md) {
  const section = md.slice(md.indexOf('## Text Elements\n') + '## Text Elements\n'.length, md.indexOf('\n%%\n## Drawing'));
  const out = new Map();
  let pos = 0;
  for (const m of section.matchAll(/\s\^(.{8})[\n]+/g)) {
    out.set(m[1], section.slice(pos, m.index));
    pos = m.index + m[0].length;
  }
  return out;
}

const text = (id, value, extra = {}) => ({ id, type: 'text', x: 0, y: 0, text: value, originalText: value, ...extra });

function scene() {
  return {
    elements: [
      text('title', 'Title'),
      text('l-vqd', 'Vqd'),
      text('abcdefgh', 'eight'),
      text('a_b_c_d_', 'underscore'),
      text('much-longer-than-eight', 'long'),
      { id: 'box', type: 'rectangle', x: 0, y: 0, boundElements: [{ type: 'text', id: 'lbl' }] },
      text('lbl', 'Label\nline 2', { containerId: 'box' }),
      { id: 'arrow', type: 'arrow', x: 0, y: 0, startBinding: { elementId: 'title' }, endBinding: { elementId: 'l-vqd' } },
    ],
  };
}

const md = wrapSceneAsObsidianMd(scene());
const out = JSON.parse(extractSceneJsonFromObsidianMd(md));
const texts = out.elements.filter((el) => el.type === 'text');
const byText = Object.fromEntries(texts.map((el) => [el.rawText, el]));

check('every text element id is exactly 8 block-id characters', () => {
  for (const el of texts) assert.match(el.id, /^[A-Za-z0-9-]{8}$/, `id "${el.id}" of "${el.rawText}"`);
});

check('an id that is already valid is kept', () => {
  assert.equal(byText.eight.id, 'abcdefgh');
});

check('the plugin regex reads back every text with its own id', () => {
  const read = pluginRead(md);
  assert.equal(read.size, texts.length);
  for (const el of texts) assert.equal(read.get(el.id), el.rawText);
});

check('renamed ids are unique and references follow the rename', () => {
  assert.equal(new Set(out.elements.map((el) => el.id)).size, out.elements.length);
  const box = out.elements.find((el) => el.id === 'box');
  const arrow = out.elements.find((el) => el.id === 'arrow');
  assert.equal(box.boundElements[0].id, byText['Label\nline 2'].id);
  assert.equal(byText['Label\nline 2'].containerId, 'box');
  assert.equal(arrow.startBinding.elementId, byText.Title.id);
  assert.equal(arrow.endBinding.elementId, byText.Vqd.id);
});

check('the same scene exports to the same ids', () => {
  assert.equal(wrapSceneAsObsidianMd(scene()), md);
});

if (failures.length) { process.stdout.write(`\n${failures.length} check(s) failed\n`); process.exit(1); }
process.stdout.write('\nall obsidian-md checks passed\n');
