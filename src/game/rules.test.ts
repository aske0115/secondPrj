import { expect, test } from 'vitest';
import { bossKnock, dayNumber, dailyStage, seeded, WEATHER_AT, WEATHER_SECONDS, WEATHER_PUSH, BOSS_AT, BOSS_WARN, pickKind, ATTACKS, xpNeed, BONUS_AT, BONUS_SECONDS, DROPS, DROP_FALL, FIRST_DROP, STAGES, pickDrop, dashSpeed, hammerArc, hammerCooldown, logInterval, pumpkinInterval, FALL_CHARGE, ISLAND_R, KILL_CHARGE, MAX_LEVEL, RUN_SECONDS, UPGRADES, crumbleWarning, fallXp, islandRadius, killXp, pickUpgrades, spawnBatch, spawnInterval, startLevels, sweepCost, SUBS, WEAPON_STATS, WEAPON_MAX_ARC, weaponArc, weaponCooldown, weaponRadius, hammerRadius, weaponCycle, weaponWind, masteryMods, masteryLevel, masteryGain, MASTERY_MAX, clumpSize, CLUMP_EVERY } from './rules';
import { WEAPONS, type WeaponId } from './meta';

test('시간이 갈수록 적이 더 자주·더 많이 나오고, 간격은 0이 되지 않는다', () => {
  for (let t = 1; t <= RUN_SECONDS; t++) {
    expect(spawnInterval(t)).toBeLessThanOrEqual(spawnInterval(t - 1));
    expect(spawnBatch(t)).toBeGreaterThanOrEqual(spawnBatch(t - 1));
    expect(spawnInterval(t)).toBeGreaterThan(0);
  }
});

test('레벨업 선택지는 서로 다른 3개이고, 다 올린 강화와 필요 없는 회복은 나오지 않는다', () => {
  const lv = startLevels();
  const first = pickUpgrades(lv, true);
  expect(new Set(first).size).toBe(3);
  expect(first).not.toContain('heart');

  for (const id of UPGRADES) lv[id] = MAX_LEVEL;
  expect(pickUpgrades(lv, true)).toEqual([]);
  expect(pickUpgrades(lv, false)).toEqual(['heart']);
});

test('쾅!(내려찍기) 충전량은 끝까지 올려도 양수다', () => {
  expect(sweepCost(MAX_LEVEL)).toBeGreaterThan(0);
});

test.each(STAGES.map((st, i) => [i, st] as const))('섬 %i: 처음 크기에서 줄어들기만 하고, 끝까지 싸울 자리가 남고, 무너짐 전에 경고한다', (_, st) => {
  const cs = st.crumbles;
  expect(st.r).toBeLessThanOrEqual(ISLAND_R);
  expect(islandRadius(0, st)).toBe(st.r);
  for (let t = 1; t <= RUN_SECONDS; t++) expect(islandRadius(t, st)).toBeLessThan(islandRadius(t - 1, st) + 1e-9);
  expect(islandRadius(RUN_SECONDS, st)).toBeGreaterThanOrEqual(8);
  cs.forEach((c, k) => {
    expect(c.r).toBeLessThan(k ? cs[k - 1].r : st.r);
    expect(c.at).toBeLessThan(RUN_SECONDS);
    expect(crumbleWarning(c.at - 1, st)).toBe(k);
    expect(crumbleWarning(c.at, st)).toBe(-1);
    if (k) expect(c.at - cs[k - 1].at).toBeGreaterThan(10);
  });
  expect(crumbleWarning(cs[0].at - 10, st)).toBe(-1);
});

test('뒤 섬일수록 좁다(떨어뜨리기가 늘어난다)', () => {
  for (let i = 1; i < STAGES.length; i++) expect(STAGES[i].r).toBeLessThan(STAGES[i - 1].r);
});

test('뒤 섬일수록 어렵다', () => {
  for (let i = 1; i < STAGES.length; i++)
    for (const k of ['spawn', 'big', 'hp', 'speed', 'dmg'] as const) expect(STAGES[i][k]).toBeGreaterThanOrEqual(STAGES[i - 1][k]);
});

test('떨어뜨리기가 그냥 처치보다 보상이 크다', () => {
  expect(FALL_CHARGE).toBeGreaterThan(KILL_CHARGE);
  for (const big of [false, true]) expect(fallXp(big)).toBeGreaterThan(killXp(big));
});

test('스킬은 레벨이 오를수록 자주·넓게, 망치는 반원을 넘지 않는다', () => {
  for (let lv = 2; lv <= MAX_LEVEL; lv++) {
    expect(hammerCooldown(lv)).toBeLessThan(hammerCooldown(lv - 1));
    expect(logInterval(lv)).toBeLessThan(logInterval(lv - 1));
    expect(pumpkinInterval(lv)).toBeLessThan(pumpkinInterval(lv - 1));
  }
  expect(hammerArc(MAX_LEVEL)).toBeLessThanOrEqual(Math.PI);
});

test('보너스는 판 안에서 끝나고, 무너짐 경고와 겹치지 않는다', () => {
  expect(BONUS_AT).toBeLessThan(RUN_SECONDS);
  for (const st of STAGES) for (const c of st.crumbles) expect(Math.abs(c.at - BONUS_AT)).toBeGreaterThan(3);
  expect(BONUS_SECONDS).toBeGreaterThan(5);
});

test('짧게 스친 손가락은 돌진이 아니고, 길게 튕길수록 빠르되 상한이 있다', () => {
  expect(dashSpeed(5)).toBe(0);
  expect(dashSpeed(100)).toBeGreaterThan(dashSpeed(40));
  expect(dashSpeed(5000)).toBe(24);
});

test('낙하산: 체력이 가득이면 회복은 안 나오고, 아니면 모든 종류가 나올 수 있다', () => {
  const seen = (hpFull: boolean) => new Set(Array.from({ length: 40 }, (_, i) => pickDrop(hpFull, () => (i % 10) / 10)));
  expect(seen(true).has('heart')).toBe(false);
  expect(seen(false).size).toBe(DROPS.length);
  expect(FIRST_DROP + DROP_FALL).toBeLessThan(BONUS_AT);
  const used = new Set(Array.from({ length: 40 }, (_, i) => pickDrop(false, () => (i % 10) / 10, true)));
  expect(used.has('helper')).toBe(false); // 도우미는 판당 1번
  expect(Array.from({ length: 10 }, (_, i) => pickDrop(false, () => i / 10, false, true)).every((d) => d === 'heart')).toBe(true); // 체력 절반 아래면 반드시 회복
});

test('레벨업은 공격 스킬 위주: 매번 하나 이상, 전체로는 패시브보다 훨씬 자주', () => {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let attack = 0, passive = 0;
  for (let i = 0; i < 2000; i++) {
    const picks = pickUpgrades(startLevels(), true, rand);
    expect(picks.some((id) => ATTACKS.includes(id as never))).toBe(true);
    for (const id of picks) ATTACKS.includes(id as never) ? attack++ : passive++;
  }
  expect(attack).toBeGreaterThan(passive * 2.5);
});

test('필요 경험치는 레벨마다 더 크게 는다', () => {
  for (let l = 2; l < 40; l++) expect(xpNeed(l) - xpNeed(l - 1)).toBeGreaterThanOrEqual(xpNeed(l - 1) - xpNeed(l - 2));
});

test('왕좀비는 보너스·무너짐 경고와 겹치지 않고, 판이 끝나기 전에 온다', () => {
  expect(BOSS_AT).toBeLessThan(RUN_SECONDS - 10);
  expect(Math.abs(BOSS_AT - BONUS_AT)).toBeGreaterThan(BONUS_SECONDS);
  for (const st of STAGES) for (const c of st.crumbles) expect(Math.abs(c.at - BOSS_AT)).toBeGreaterThan(BOSS_WARN);
});

test('새 적은 정해진 시간 뒤에만 나온다(90초 판 시각, 결정 094)', () => {
  for (let i = 0; i < 100; i++) {
    expect(pickKind(7, false, () => i / 100)).toBe('');
    expect(pickKind(30, true, () => i / 100)).toBe('');
  }
  const later = new Set(Array.from({ length: 100 }, (_, i) => pickKind(45, false, () => i / 100)));
  expect(later.has('balloon') && later.has('bomb')).toBe(true);
  expect(new Set(Array.from({ length: 100 }, (_, i) => pickKind(45, true, () => i / 100))).has('shield')).toBe(true);
});

test('날씨는 보너스 판과 겹치지 않고 판 안에서 끝난다', () => {
  expect(WEATHER_AT + WEATHER_SECONDS).toBeLessThan(BONUS_AT);
  expect(WEATHER_PUSH / 4.5).toBeGreaterThan(2); // 넉백이 계속 쌓이면 가장자리 적이 떨어질 만큼(감쇠 4.5/초)
  for (const st of STAGES) expect(['spring', 'barrel', 'lantern']).toContain(st.gadget);
});

test('오늘의 섬: 같은 날은 같은 섬·같은 수열, 다른 날은 다름', () => {
  const d = dayNumber(Date.UTC(2026, 10, 17, 3)); // 한국 시간 11월 17일 낮
  expect(dayNumber(Date.UTC(2026, 10, 17, 14))).toBe(d); // 같은 날 밤 11시
  expect(dayNumber(Date.UTC(2026, 10, 17, 15))).toBe(d + 1); // 한국 자정 = UTC 15시
  const a = seeded(d), b = seeded(d), c = seeded(d + 1);
  const xs = [a(), a(), a()];
  expect([b(), b(), b()]).toEqual(xs);
  expect(c()).not.toBe(xs[0]);
  for (const x of xs) expect(x >= 0 && x < 1).toBe(true);
  expect(dailyStage(d)).toBeGreaterThanOrEqual(0);
});

test('왕좀비는 때릴수록 더 멀리 날아간다', () => {
  expect(bossKnock(0)).toBeCloseTo(0.35);
  expect(bossKnock(100)).toBeGreaterThan(1);
  expect(bossKnock(200)).toBeGreaterThan(bossKnock(100));
});

import { cardNeed, calmSpawn, BONUS_CALM, CARD_GAP, XP_WINDOW } from './rules';
test('카드 간격: 첫 두 장은 고정 표, 그 뒤는 최근 경험치 속도로 늘어난다(결정 078)', () => {
  expect(cardNeed(0, 999)).toBe(xpNeed(0));
  expect(cardNeed(1, 999)).toBe(xpNeed(1));
  expect(cardNeed(5, 0)).toBe(xpNeed(5)); // 느린 판은 표대로
  expect(cardNeed(5, 100 * XP_WINDOW)).toBe(100 * CARD_GAP); // 초당 100이면 CARD_GAP초어치
});
test('보너스 뒤 숨 고르기: 적 생성이 4분의 1에서 시작해 원래대로', () => {
  expect(calmSpawn(BONUS_CALM)).toBe(0.25);
  expect(calmSpawn(0)).toBe(1);
  expect(calmSpawn(-1)).toBe(1);
  expect(calmSpawn(BONUS_CALM / 2)).toBeCloseTo(0.5);
});

test('주무기 8종: 각도 240° 이하, 한 바퀴는 레벨마다 줄고, Lv1 초당 피해는 망치의 0.85~1.15배(부채 0.4~0.6)', () => {
  const dps = (id: WeaponId) => (WEAPON_STATS[id].damage * WEAPON_STATS[id].knocks.length) / weaponCooldown(id, 1);
  for (const id of WEAPONS) {
    for (let lv = 1; lv <= MAX_LEVEL; lv++) expect(weaponArc(id, lv)).toBeLessThanOrEqual(WEAPON_MAX_ARC + 1e-9);
    for (let lv = 2; lv <= MAX_LEVEL; lv++) expect(weaponCooldown(id, lv)).toBeLessThan(weaponCooldown(id, lv - 1));
    const lo = id === 'fan' ? 0.4 : 0.85, hi = id === 'fan' ? 0.6 : 1.15; // 부채는 밀기 전용(결정 085)
    expect(dps(id) / dps('hammer')).toBeGreaterThanOrEqual(lo);
    expect(dps(id) / dps('hammer')).toBeLessThanOrEqual(hi);
  }
  expect(weaponRadius('hammer', 3)).toBe(hammerRadius(3));
});

test('보조 무기 보장: 통나무·호박이 없으면 3장 중 하나는 꼭 그 둘 중 하나, 하나라도 있으면 보장 없음', () => {
  for (let s = 1; s < 300; s++) {
    const r = seeded(s), picks = pickUpgrades({ ...startLevels(), speed: 2 }, s % 2 === 0, r);
    expect(picks.some((id) => SUBS.includes(id as never))).toBe(true);
    expect(new Set(picks).size).toBe(picks.length);
  }
  let none = 0;
  for (let s = 1; s < 300; s++) if (!pickUpgrades({ ...startLevels(), log: 1 }, true, seeded(s)).some((id) => SUBS.includes(id as never))) none++;
  expect(none).toBeGreaterThan(0);
});

test('박자: 레벨이 올라도 대형 해머는 쌍검보다 훨씬 느리고, 해머 준비는 숙련으로도 하한 아래로 안 내려간다', () => {
  expect(weaponCycle('sledge', MAX_LEVEL) / weaponCycle('twin', MAX_LEVEL)).toBeGreaterThan(3);
  expect(weaponWind('sledge', 1, masteryMods('sledge', MASTERY_MAX))).toBeCloseTo(0.33); // 0.45 − 0.04×3, 하한 0.30 위
  expect(weaponCycle('hammer', 1)).toBeCloseTo(0.9);
});

test('숙련: 단계 경계(30·n²), 10단계 상한, 줄은 A→B→C 순서, ★는 10단계, 뒤처지면 2배, 장으로 나눔', () => {
  expect([29, 30, 749, 750, 2999, 3000, 1e6].map(masteryLevel)).toEqual([0, 1, 4, 5, 9, 10, 10]);
  expect(masteryMods('hammer', 1).range).toBeCloseTo(1.04);
  expect(masteryMods('hammer', 1).rest).toBe(1);
  expect(masteryMods('hammer', 2).rest).toBeCloseTo(0.96);
  expect(masteryMods('hammer', 3).charge).toBeCloseTo(1.05);
  expect(masteryMods('pole', 9).pierce).toBe(3);
  expect(masteryMods('hammer', 9).star).toBe(false);
  expect(masteryMods('hammer', 10).star).toBe(true);
  expect(masteryGain(10, 0, 2, 5)).toBe(20);
  expect(masteryGain(10, 0, 3, 5)).toBe(10);
  expect(masteryGain(300, 2, 5, 5)).toBe(100); // 뒤 장은 장 번호+1로 나눔
});

test('처음 간격 상한(결정 091): cap이 있으면 처음엔 그 이하, 상한이 풀린 뒤(약 73초~)엔 cap 없는 값과 같다', () => {
  for (let t = 0; t < 73; t++) expect(spawnInterval(t, 0.45)).toBeLessThanOrEqual(0.45);
  for (let t = 74; t <= RUN_SECONDS; t++) expect(spawnInterval(t, 0.45)).toBe(spawnInterval(t));
});

test('덩어리 크기(결정 095): 적게 나오면 약 4초 치만 모아(최소 2) 첫 적이 늦지 않게, 많이 나오면 최대값', () => {
  expect(clumpSize(12, 0.3)).toBe(2); // 앞 장 떼 섬: 12마리를 모으느라 18초 비던 곳
  expect(clumpSize(12, 1)).toBe(CLUMP_EVERY);
  expect(clumpSize(12, 10)).toBe(12); // 뒤 장은 예전 그대로
  expect(clumpSize(8, 10)).toBe(8);
});
