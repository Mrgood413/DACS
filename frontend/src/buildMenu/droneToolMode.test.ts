import type { DroneToolState } from './droneToolMode';
import type { EntityType } from '../types';
import { describe, expect, it } from 'vitest';
import { BUILDING_DRILL, BUILDING_IRON_WALL } from '../config';
import {
  createDroneToolState,
  exitDroneToolMode,
  selectBuildTypeInMenu,
  toggleBuildMode,
  toggleDeconstructMode,
  toggleInteractMode,
  stepBuildSelection
} from './droneToolMode';

describe('droneToolMode', () => {
  it('nhấn Q → bật/tắt chế độ build và nhớ công trình đã chọn trước đó', () => {
    let state = createDroneToolState();
    state = toggleBuildMode(state, BUILDING_IRON_WALL);
    expect(state.mode).toBe('build');
    expect(state.selectedBuildType).toBe(BUILDING_IRON_WALL);

    state = selectBuildTypeInMenu(state, BUILDING_DRILL);
    expect(state.selectedBuildType).toBe(BUILDING_DRILL);

    state = toggleBuildMode(state, BUILDING_IRON_WALL);
    expect(state.mode).toBe('none');
    expect(state.selectedBuildType).toBeNull();
    expect(state.lastBuildType).toBe(BUILDING_DRILL);

    state = toggleBuildMode(state, BUILDING_IRON_WALL);
    expect(state.mode).toBe('build');
    expect(state.selectedBuildType).toBe(BUILDING_DRILL);
  });

  it('nhấn E → bật/tắt chế độ deconstruct và chuyển mượt từ build hoặc repair', () => {
    let state = selectBuildTypeInMenu(createDroneToolState(), BUILDING_DRILL);
    state = toggleDeconstructMode(state);
    expect(state.mode).toBe('deconstruct');
    expect(state.selectedBuildType).toBeNull();
    expect(state.lastBuildType).toBe(BUILDING_DRILL);

    state = toggleDeconstructMode(state);
    expect(state.mode).toBe('none');
    expect(state.lastBuildType).toBe(BUILDING_DRILL);
  });

  it('nhấn R → bật chế độ repair; nhấn R lần nữa → tắt về none', () => {
    let state = selectBuildTypeInMenu(createDroneToolState(), BUILDING_DRILL);
    state = toggleInteractMode(state);
    expect(state.mode).toBe('interact');
    expect(state.selectedBuildType).toBeNull();
    expect(state.lastBuildType).toBe(BUILDING_DRILL);

    state = toggleInteractMode(state);
    expect(state.mode).toBe('none');
    expect(state.selectedBuildType).toBeNull();
    expect(state.lastBuildType).toBe(BUILDING_DRILL);
  });

  it('chuyển trực tiếp giữa Q (build), E (deconstruct), R (repair)', () => {
    let state = toggleBuildMode(createDroneToolState(), BUILDING_IRON_WALL);
    expect(state.mode).toBe('build');

    state = toggleDeconstructMode(state);
    expect(state.mode).toBe('deconstruct');

    state = toggleInteractMode(state);
    expect(state.mode).toBe('interact');

    state = toggleBuildMode(state, BUILDING_DRILL);
    expect(state.mode).toBe('build');
    expect(state.selectedBuildType).toBe(BUILDING_IRON_WALL);
  });

  it('chọn công trình trong menu → bật build; click lại cùng công trình → tắt về none', () => {
    let state = createDroneToolState();
    state = selectBuildTypeInMenu(state, BUILDING_DRILL);
    expect(state).toEqual({
      mode: 'build',
      selectedBuildType: BUILDING_DRILL,
      lastBuildType: BUILDING_DRILL,
    });

    state = selectBuildTypeInMenu(state, BUILDING_DRILL);
    expect(state).toEqual({
      mode: 'none',
      selectedBuildType: null,
      lastBuildType: BUILDING_DRILL,
    });
  });

  it('exitDroneToolMode → đưa về none nhưng giữ lastBuildType', () => {
    const building = selectBuildTypeInMenu(createDroneToolState(), BUILDING_DRILL);
    expect(exitDroneToolMode(building)).toEqual({
      mode: 'none',
      selectedBuildType: null,
      lastBuildType: BUILDING_DRILL,
    });
  });
});

describe('stepBuildSelection', () => {
  // 10 loại → menu 2 hàng: 6 ô trên, 4 ô dưới.
  const types = Array.from({ length: 10 }, (_, index) => (index + 1) as EntityType);
  const at = (index: number): DroneToolState => ({ mode: 'build', selectedBuildType: types[index], lastBuildType: types[index] });
  const step = (index: number, dx: number, dy: number) => types.indexOf(stepBuildSelection(at(index), types, dx, dy).selectedBuildType!);

  it('A/D đi lần lượt và quay vòng', () => {
    expect(step(0, 1, 0)).toBe(1);
    expect(step(0, -1, 0)).toBe(9);
    expect(step(9, 1, 0)).toBe(0);
  });

  it('W/S lên xuống một hàng; không có ô ở đó thì giữ nguyên', () => {
    expect(step(1, 0, 1)).toBe(7);
    expect(step(7, 0, -1)).toBe(1);
    expect(step(5, 0, 1)).toBe(5);
    expect(step(1, 0, -1)).toBe(1);
  });

  it('không ở chế độ xây thì không đổi gì', () => {
    const idle = createDroneToolState();
    expect(stepBuildSelection(idle, types, 1, 0)).toBe(idle);
  });
});
