import type { IPoint } from '../Fog';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Localizer } from '../Localizer';
import { RouteGuidance } from '../RouteGuidance';

const zh = new Localizer('zh-CN');
const point = (east: number, north = 0): IPoint => ({ longitude: east / 111195, latitude: north / 111195 });
const turn = { segments: [[point(0), point(100), point(100, 100)]], meters: 240, seconds: 120 };
function at(guide: RouteGuidance, position: IPoint, time: number, accuracy = 5) {
  return guide.update(position, { ...position, time, accuracy }, time)!;
}

test('project onto a road, scale the provider estimates and show the next turn', () => {
  const guide = new RouteGuidance(turn);
  const info = at(guide, point(50, 4), 1000);
  assert.equal(info.state, '沿线行进');
  assert.equal(info.cue(zh), '50\u00a0m 后左转');
  assert.equal(info.cue(new Localizer('ja', '', 'imperial')), '164\u00a0ft 先で左折');
  assert.equal(info.cue(new Localizer('ko')), '50\u00a0m 후 좌회전');
  assert.equal(info.cue(new Localizer('en')), 'Turn left in 50\u00a0m');
  assert.equal(Math.round(info.meters), 180);
  assert.equal(Math.round(info.seconds), 90);
  assert.equal(guide.match?.foot.latitude, 0);
  assert.equal(Math.round(at(guide, point(101, 50), 2000).meters), 60);
  assert.equal(at(guide, point(101, 95), 3000).state, '已到达');
  assert.equal(guide.waiting().meters, 0);
  assert.equal(at(guide, point(40), 4000), undefined);
});

test('the approach cue keeps a kilometre distance with its unit on narrow displays', () => {
  const approach = at(new RouteGuidance(turn), point(-1070, -1070), 1000);
  assert.equal(approach.state, '前往路线');
  assert.equal(approach.cue(zh), '向东北 1.51\u00a0km');
  assert.equal(approach.cue(new Localizer('en')), 'Head NE for 1.51\u00a0km');
  assert.equal(approach.cue(new Localizer('de')), '1,51\u00a0km Richtung NO');
  assert.equal(new Localizer('de').units.distance(1234500), '1.234,50\u00a0km');
});

test('far approaches and noisy departures preserve progress until the user rejoins', () => {
  const guide = new RouteGuidance(turn);
  const approach = at(guide, point(50, -100), 1000);
  assert.equal(approach.state, '前往路线');
  assert.match(approach.cue(zh), /北.*100\u00a0m/);
  assert.equal(approach.fraction, 0);
  const along = at(guide, point(40), 2000);
  const away = at(guide, point(60, -30), 3000);
  assert.equal(away.state, '偏离路线');
  assert.equal(away.fraction, along.fraction);
  assert.equal(at(guide, point(60, -23), 4000).state, '偏离路线');
  const rejoined = at(guide, point(70, -4), 5000);
  assert.equal(rejoined.state, '沿线行进');
  assert.ok(rejoined.fraction > along.fraction);
  assert.equal(at(guide, point(67), 6000).fraction, rejoined.fraction);
});

test('stale, inaccurate and reordered positions cannot complete a route', () => {
  const guide = new RouteGuidance(turn);
  const end = point(100, 100);
  const start = at(guide, point(20), 20000);
  assert.equal(guide.update(end, { ...end, time: 21000, accuracy: 5 }, 40000), undefined);
  assert.equal(guide.update(end, { ...end, time: 50000, accuracy: 5 }, 40000), undefined);
  assert.equal(at(guide, end, 40000, 70).state, '等待精准定位');
  assert.equal(at(guide, end, 39000), undefined);
  assert.equal(guide.waiting().fraction, start.fraction);
  assert.equal(guide.waiting().state, '等待定位');
  const uncertain = at(guide, end, 41000, 32);
  assert.equal(uncertain.state, '等待精准定位');
  assert.equal(uncertain.fraction, start.fraction);
});

test('out-and-back follows the outbound edge first and returns along the same road', () => {
  const guide = new RouteGuidance({ segments: [[point(0), point(100), point(0)]], meters: 200, seconds: 0 });
  assert.equal(at(guide, point(0), 1000).fraction, 0);
  assert.equal(at(guide, point(50), 2000).cue(zh), '50\u00a0m 后掉头');
  assert.equal(Math.round(at(guide, point(42), 2500).meters), 150);
  at(guide, point(98), 3000);
  assert.equal(Math.round(at(guide, point(60), 4000).meters), 60);
  assert.equal(at(guide, point(2), 5000).state, '已到达');
});

test('walking backwards or past the endpoint does not report false completion', () => {
  const guide = new RouteGuidance(turn);
  const current = at(guide, point(80), 1000);
  const backwards = at(guide, point(30), 2000);
  assert.equal(backwards.state, '偏离路线');
  assert.match(backwards.cue(zh), /东.*50\u00a0m/);
  assert.equal(backwards.fraction, current.fraction);
  const missed = at(guide, point(100, 124), 3000);
  assert.equal(missed.state, '偏离路线');
  assert.ok(missed.meters > 0);
  assert.equal(at(guide, point(100, 105), 4000).state, '已到达');
});

test('a crossing never skips the next section on first approach', () => {
  const guide = new RouteGuidance({ segments: [[point(-100), point(100), point(0, -100), point(0, 100)]],
    meters: 540, seconds: 0 });
  at(guide, point(-40), 1000);
  const crossing = at(guide, point(0, 4), 2000);
  assert.ok(crossing.fraction < 0.25);
  assert.match(crossing.cue(zh), /右转/);
});

test('snapped gaps are excluded from mileage, progress and route matching', () => {
  const guide = new RouteGuidance({ segments: [[point(0), point(100)], [point(500), point(600)]], meters: 200, seconds: 0 });
  assert.equal(at(guide, point(50), 1000).cue(zh), '50\u00a0m 后前往下一段');
  assert.equal(at(guide, point(300), 2000).state, '偏离路线');
  const info = at(guide, point(510), 3000);
  assert.equal(Math.round(info.meters), 90);
  assert.equal(guide.match?.segment, 1);
});

test('short routes and dateline crossings do not auto-finish at the start', () => {
  const guide = new RouteGuidance({ segments: [[point(0), point(6)]], meters: 6, seconds: 0 });
  assert.equal(at(guide, point(0), 1000).state, '沿线行进');
  assert.equal(at(guide, point(6), 2000).state, '已到达');
  const coast = new RouteGuidance({ segments: [[{ latitude: 10, longitude: 179.99 }, { latitude: 10, longitude: -179.99 }]],
    meters: 2200, seconds: 0 });
  assert.equal(Math.round(at(coast, { latitude: 10, longitude: -180 }, 1000).meters), 1100);
});

test('bus guidance announces boarding and alighting instead of a turn on the bus', () => {
  const route = new RouteGuidance({
    segments: [[point(0), point(100)], [point(100), point(200), point(200, 100)], [point(200, 100), point(300, 100)]],
    transit: [{ kind: '步行', meters: 100 }, { kind: '公交', line: '927路', to: '上海站', meters: 200 },
      { kind: '步行', meters: 100 }],
    meters: 400, seconds: 300
  });
  const walk = at(route, point(20), 1000);
  assert.equal(walk.cue(zh), '步行 80\u00a0m · 乘927路');
  assert.equal(walk.cue(new Localizer('zh-TW')), '步行 80\u00a0m · 搭乘927路');
  const ride = at(route, point(170), 2000);
  assert.equal(ride.cue(zh), '927路 · 上海站下车');
  assert.equal(ride.cue(new Localizer('en')), '927路 · Get off at 上海站');
  assert.equal(at(route, point(250, 100), 3000).cue(zh), '步行 50\u00a0m 至终点');
});
