import { describe, expect, it } from 'vitest';
import { BUILDING_DRILL, BUILDING_IRON_WALL } from '../config';
import {
  createDroneToolState,
  exitDroneToolMode,
  selectBuildTypeInMenu,
  selectModeFromBar,
  toggleBuildMode,
  toggleDeconstructMode,
  toggleRepairMode,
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
    state = toggleRepairMode(state);
    expect(state.mode).toBe('repair');
    expect(state.selectedBuildType).toBeNull();
    expect(state.lastBuildType).toBe(BUILDING_DRILL);

    state = toggleRepairMode(state);
    expect(state.mode).toBe('none');
    expect(state.selectedBuildType).toBeNull();
    expect(state.lastBuildType).toBe(BUILDING_DRILL);
  });

  it('chuyển trực tiếp giữa Q (build), E (deconstruct), R (repair)', () => {
    let state = toggleBuildMode(createDroneToolState(), BUILDING_IRON_WALL);
    expect(state.mode).toBe('build');

    state = toggleDeconstructMode(state);
    expect(state.mode).toBe('deconstruct');

    state = toggleRepairMode(state);
    expect(state.mode).toBe('repair');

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

  it('selectModeFromBar → chuyển chế độ trực tiếp và tắt khi click lại chế độ đang bật', () => {
    let state = createDroneToolState();
    state = selectModeFromBar(state, 'deconstruct', BUILDING_IRON_WALL);
    expect(state.mode).toBe('deconstruct');

    state = selectModeFromBar(state, 'repair', BUILDING_IRON_WALL);
    expect(state.mode).toBe('repair');

    state = selectModeFromBar(state, 'repair', BUILDING_IRON_WALL);
    expect(state.mode).toBe('none');

    state = selectModeFromBar(state, 'build', BUILDING_IRON_WALL);
    expect(state.mode).toBe('build');
    expect(state.selectedBuildType).toBe(BUILDING_IRON_WALL);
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
