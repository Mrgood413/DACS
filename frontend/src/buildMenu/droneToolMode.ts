import type { DroneToolMode, EntityType } from '../types';
import { BUILD_GRID_COLUMNS } from './getBuildMenuLayout';

export type DroneToolState = {
  mode: DroneToolMode;
  selectedBuildType: EntityType | null;
  lastBuildType: EntityType | null;
};

export function createDroneToolState(): DroneToolState {
  return {
    mode: 'none',
    selectedBuildType: null,
    lastBuildType: null,
  };
}

export function toggleBuildMode(
  state: DroneToolState,
  defaultBuildType: EntityType | null,
): DroneToolState {
  if (state.mode === 'build') {
    return exitDroneToolMode(state);
  }
  const buildType = state.lastBuildType ?? defaultBuildType;
  return {
    mode: buildType !== null ? 'build' : 'none',
    selectedBuildType: buildType,
    lastBuildType: buildType,
  };
}

export function toggleDeconstructMode(state: DroneToolState): DroneToolState {
  if (state.mode === 'deconstruct') {
    return exitDroneToolMode(state);
  }
  return {
    mode: 'deconstruct',
    selectedBuildType: null,
    lastBuildType: state.selectedBuildType ?? state.lastBuildType,
  };
}

export function toggleInteractMode(state: DroneToolState): DroneToolState {
  if (state.mode === 'interact') {
    return exitDroneToolMode(state);
  }
  return {
    mode: 'interact',
    selectedBuildType: null,
    lastBuildType: state.selectedBuildType ?? state.lastBuildType,
  };
}

export function selectBuildTypeInMenu(state: DroneToolState, type: EntityType): DroneToolState {
  if (state.mode === 'build' && state.selectedBuildType === type) {
    return {
      mode: 'none',
      selectedBuildType: null,
      lastBuildType: type,
    };
  }
  return {
    mode: 'build',
    selectedBuildType: type,
    lastBuildType: type,
  };
}

export function stepBuildSelection(
  state: DroneToolState,
  types: readonly EntityType[],
  dx: number,
  dy: number,
): DroneToolState {
  if (state.mode !== 'build' || state.selectedBuildType === null || (dx === 0 && dy === 0)) {
    return state;
  }
  const current = types.indexOf(state.selectedBuildType);
  if (current < 0) {
    return state;
  }
  const across = (((current + dx) % types.length) + types.length) % types.length;
  const down = across + dy * BUILD_GRID_COLUMNS;
  const type = types[down >= 0 && down < types.length ? down : across];
  return { mode: 'build', selectedBuildType: type, lastBuildType: type };
}

export function exitDroneToolMode(state: DroneToolState): DroneToolState {
  return {
    mode: 'none',
    selectedBuildType: null,
    lastBuildType: state.selectedBuildType ?? state.lastBuildType,
  };
}
