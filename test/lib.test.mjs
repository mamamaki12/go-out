import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDates, dateWindow, matches } from '../docs/lib.js';
test('Explicit year date ranges, separate dates, and unknown annual dates', () => {
  assert.deepEqual(parseDates('2026年10月24日（土）～10月25日（日）'), [
    { start: '2026-10-24', end: '2026-10-25' },
  ]);
  assert.deepEqual(parseDates('2026年10月3日、10月10日'), [
    { start: '2026-10-03', end: '2026-10-03' },
    { start: '2026-10-10', end: '2026-10-10' },
  ]);
  assert.deepEqual(parseDates('毎年10月'), []);
});
test('Upcoming weekend includes Sunday when today is Sunday', () => {
  assert.deepEqual(dateWindow('weekend', '', '2026-10-09'), {
    start: '2026-10-10',
    end: '2026-10-11',
  });
  assert.deepEqual(dateWindow('weekend', '', '2026-10-11'), {
    start: '2026-10-11',
    end: '2026-10-11',
  });
});
test('Previous winter events do not become new events from footnote dates', () => {
  assert.deepEqual(parseDates('2025年12月12日～2026年2月15日 ※12月31日（休園）'), [
    { start: '2025-12-12', end: '2026-02-15' },
  ]);
  assert.deepEqual(parseDates('2026年10月17（土）～10月18日（日）'), [
    { start: '2026-10-17', end: '2026-10-18' },
  ]);
});
test('Date filter excludes unknown events but retains spots without claiming opening', () => {
  const f = {
    type: 'all',
    transport: 'any',
    today: '2026-10-09',
    window: { start: '2026-10-10', end: '2026-10-11' },
  };
  const event = { type: 'event', ranges: [], genres: [] };
  assert.equal(matches(event, f), false);
  assert.equal(matches({ ...event, type: 'spot' }, f), true);
  assert.equal(
    matches({ ...event, ranges: [{ start: '2026-10-09', end: '2026-10-12' }] }, f),
    true,
  );
  assert.equal(
    matches({ ...event, type: 'spot', transit: false }, { ...f, transport: 'transit' }),
    false,
  );
});
import { cancelledEvent, endedEvent, searchText, EVENT_LINK, GUIDE_LINK } from '../docs/lib.js';
test('令和の日付も読む（終わったイベントを外せるように）', () => {
  assert.deepEqual(
    parseDates('令和8年10月17日（土）～18日（日） / ※まもなく申込エントリー開始です。'),
    [{ start: '2026-10-17', end: '2026-10-18' }],
  );
  assert.deepEqual(parseDates('令和８年３月２１日（土）'), [
    { start: '2026-03-21', end: '2026-03-21' },
  ]);
  assert.deepEqual(parseDates('令和元年5月1日'), [{ start: '2019-05-01', end: '2019-05-01' }]);
  assert.deepEqual(parseDates('毎年11月23日'), []);
});
test('開催日がすべて過ぎたイベントは、更新の前でも出さない', () => {
  const f = { type: 'all', transport: 'any', today: '2026-11-05' };
  const ev = (r) => ({ type: 'event', genres: [], ranges: r });
  assert.equal(matches(ev([{ start: '2026-10-17', end: '2026-10-18' }]), f), false);
  assert.equal(matches(ev([{ start: '2026-10-17', end: '2026-11-05' }]), f), true);
  assert.equal(
    matches(
      ev([
        { start: '2026-10-01', end: '2026-10-01' },
        { start: '2026-12-01', end: '2026-12-01' },
      ]),
      f,
    ),
    true,
  );
  assert.equal(matches(ev([]), f), true);
  assert.equal(matches({ type: 'spot', genres: [], ranges: [] }, f), true);
  assert.equal(endedEvent({ type: 'spot', ranges: [] }, '2026-11-05'), false);
  assert.equal(
    matches(
      { ...ev([]), cancelled: true },
      { ...f, window: { start: '2026-11-05', end: '2026-11-05' } },
    ),
    false,
  );
});
test('中止・延期・休止のイベント', () => {
  assert.equal(cancelledEvent('2026休止 垂水カンパチ祭り', '2026年はGWの開催休止'), true);
  assert.equal(cancelledEvent('夏祭り', '2026年8月1日 ※雨天中止'), false);
  assert.equal(cancelledEvent('【中止】秋祭り', '2026年10月1日'), true);
  assert.equal(cancelledEvent('朝市', '2026年10月1日 / 火曜日は休止'), false);
});
test('検索は全角・半角、ひらがな・カタカナ、空白の違いを気にしない', () => {
  const f = { type: 'all', transport: 'any', today: '2026-11-05' };
  const spot = {
    type: 'spot',
    genres: [],
    ranges: [],
    title: 'カフェ　しろやま',
    address: '鹿児島県鹿児島市',
    intro: '２０２６年オープン',
    venue: '',
  };
  for (const q of ['かふぇ', 'ｶﾌｪ', 'カフェしろやま', 'カフェ しろやま', '2026年'])
    assert.equal(matches(spot, { ...f, query: q }), true, q);
  assert.equal(matches({ ...spot, venue: '城山展望所' }, { ...f, query: '城山展望' }), true);
  assert.equal(matches(spot, { ...f, query: '温泉' }), false);
});
test('公式サイトの詳しいページのURLだけを集める', () => {
  assert.equal(EVENT_LINK.test('https://www.kagoshima-kankou.com/event/52289'), true);
  assert.equal(GUIDE_LINK.test('https://www.kagoshima-kankou.com/guide/10123'), true);
  for (const u of [
    'https://www-kagoshima-kankou.com/event/1',
    'https://wwwxkagoshima-kankou.com/event/1',
    'https://www.kagoshima-kankouXcom/event/1',
    'http://www.kagoshima-kankou.com/event/1',
    'https://www.kagoshima-kankou.com/event/1?x',
  ])
    assert.equal(EVENT_LINK.test(u), false, u);
});
