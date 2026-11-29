import type { DroneToolMode, EntityType } from '../types';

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

/** Xử lý khi nhấn phím Q lúc đang chọn drone: bật hoặc tắt chế độ xây dựng ('build'). */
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

/** Xử lý khi nhấn phím E lúc đang chọn drone: bật hoặc tắt chế độ xóa công trình ('deconstruct'). */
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

/** Xử lý khi nhấn phím R lúc đang chọn drone: bật hoặc tắt chế độ sửa chữa ('repair'). */
export function toggleRepairMode(state: DroneToolState): DroneToolState {
  if (state.mode === 'repair') {
    return exitDroneToolMode(state);
  }
  return {
    mode: 'repair',
    selectedBuildType: null,
    lastBuildType: state.selectedBuildType ?? state.lastBuildType,
  };
}

/** Khi bấm chọn một ô công trình trong menu xây dựng. */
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

/** Khi bấm trực tiếp vào nút chế độ trên thanh công cụ (Xây / Xóa / Sửa). */
export function selectModeFromBar(
  state: DroneToolState,
  targetMode: Exclude<DroneToolMode, 'none'>,
  defaultBuildType: EntityType | null,
): DroneToolState {
  if (state.mode === targetMode) {
    return exitDroneToolMode(state);
  }
  if (targetMode === 'build') {
    const buildType = state.lastBuildType ?? defaultBuildType;
    return {
      mode: buildType !== null ? 'build' : 'none',
      selectedBuildType: buildType,
      lastBuildType: buildType,
    };
  }
  return {
    mode: targetMode,
    selectedBuildType: null,
    lastBuildType: state.selectedBuildType ?? state.lastBuildType,
  };
}

/** Thoát chế độ thao tác hiện tại (Esc, chuột phải, hoặc sau 1 lần click không giữ Shift). */
export function exitDroneToolMode(state: DroneToolState): DroneToolState {
  return {
    mode: 'none',
    selectedBuildType: null,
    lastBuildType: state.selectedBuildType ?? state.lastBuildType,
  };
}
