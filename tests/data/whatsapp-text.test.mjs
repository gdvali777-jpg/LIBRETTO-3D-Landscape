import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTACT, whatsappHref, whatsappMessage } from '../../src/data/adapter.js';

const unit = { block: 'GD', floor: 5, number: '501' };
const expected = {
  ka: {
    project: 'გამარჯობა, Gardani 3D ტურიდან გწერთ. [GARDANI-3D]',
    unit: 'გამარჯობა, Gardani 3D ტურიდან გწერთ (ბლოკი GD, სართული 5, ბინა 501). [GARDANI-3D]',
  },
  en: {
    project: "Hello, I'm writing from the Gardani 3D tour. [GARDANI-3D]",
    unit: "Hello, I'm writing from the Gardani 3D tour (block GD, floor 5, apt 501). [GARDANI-3D]",
  },
  ru: {
    project: 'Здравствуйте, пишу из 3D-тура Gardani. [GARDANI-3D]',
    unit: 'Здравствуйте, пишу из 3D-тура Gardani (блок GD, этаж 5, кв. 501). [GARDANI-3D]',
  },
};

test('whatsapp text is the project line or the unit line, with no price or id', () => {
  for (const lang of ['ka', 'en', 'ru']) {
    const project = whatsappMessage(lang, null);
    const named = whatsappMessage(lang, unit);
    assert.equal(project, expected[lang].project);
    assert.equal(named, expected[lang].unit);
    assert.equal(named.includes('[GARDANI-3D]'), true);
    assert.equal(/\$|GD-\d{2}-/.test(named), false);
    const href = whatsappHref(lang, unit);
    const url = new URL(href);
    assert.equal(url.searchParams.get('phone'), '995577353581');
    assert.equal(url.searchParams.get('text'), named);
    assert.equal(href.startsWith(`${CONTACT.whatsapp}&text=`), true);
    assert.equal(href.includes('tel:'), false);
  }
  const noBlock = whatsappMessage('en', { floor: 5, number: '501' });
  assert.equal(noBlock, "Hello, I'm writing from the Gardani 3D tour (floor 5, apt 501). [GARDANI-3D]");
});
