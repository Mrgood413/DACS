import './lobby.css';
import { Container, Graphics } from 'pixi.js';
import {
  BORDER_COLOR,
  BUILD_PLAN_ALPHA,
  BUILD_PREVIEW_ALPHA,
  CAMERA_ZOOM_DEFAULT,
  DRONE_SPEED,
  MAP_HEIGHT,
  MAP_WIDTH,
  MATCH_DURATION_SECONDS,
  TILE_SIZE,
  ITEM_COPPER,
  ITEM_IRON,
  LINE_OF_SIGHT_RANGE,
  UNIT_BUG,
} from './config';
import type {
  BuildGhost,
  BuildMenuLayout,
  BuildQueues,
  Bullet,
  Camera,
  ConveyorItems,
  DrillAccumulators,
  CoreResources,
  MoveOrders,
  Point,
} from './types';
import { getTileAt } from './map/getTileAt';
import { getBuildPreview } from './building/getBuildPreview';
import {
  applyActionPlans,
  applyCancelPendingBuildPlansInRect,
  getActionPreviewGhosts,
  getActionTargets,
} from './building/getActionPreview';
import { applyPlacePlans } from './building/applyPlacePlans';
import { applyBuildQueues } from './building/applyBuildQueues';
import { drawBuildGhosts } from './building/drawBuildGhosts';
import { drawHealthBars } from './building/drawHealthBars';
import { applyCancelPlanAt } from './building/applyCancelPlanAt';
import { getAllPlans } from './building/getAllPlans';
import { getPlanGhosts } from './building/getPlanGhosts';
import { getGhostsKey } from './building/getGhostsKey';
import { getBuildableTypes } from './entity/getBuildableTypes';
import { getBuildMenuLayout } from './buildMenu/getBuildMenuLayout';
import { getBuildMenuSlotAt } from './buildMenu/getBuildMenuSlotAt';
import { drawBuildMenu } from './buildMenu/drawBuildMenu';
import {
  drawBuildModeBar,
  getBuildModeBarLayout,
  getBuildModeButtonAt,
  type BuildModeBarLayout,
} from './buildMenu/buildModeBar';
import {
  createDroneToolState,
  exitDroneToolMode,
  selectBuildTypeInMenu,
  selectModeFromBar,
  toggleBuildMode,
  toggleDeconstructMode,
  toggleRepairMode,
} from './buildMenu/droneToolMode';
import { isPointInRect } from './geometry/isPointInRect';
import { createEnvironmentMap } from './map/createEnvironmentMap';
import { createLaneEnvironment } from './map/createLaneEnvironment';
import { getLaneLayout } from './map/getLaneLayout';
import { createApp } from './render/createApp';
import { drawEnvironmentWalls } from './render/drawEnvironmentWalls';
import { drawMapBorder } from './render/drawMapBorder';
import { createMouse } from './input/createMouse';
import { getMouseAction } from './input/getMouseAction';
import { createMouseClicks } from './input/createMouseClicks';
import { clearMouseClicks } from './input/clearMouseClicks';
import { isClickRelease } from './input/isClickRelease';
import { clearToolHotkeys, createToolHotkeys } from './input/createToolHotkeys';
import { getEdgeScrollDirection } from './camera/getEdgeScrollDirection';
import { moveCamera } from './camera/moveCamera';
import { getMouseWorldPosition } from './camera/getMouseWorldPosition';
import { applyCamera } from './camera/applyCamera';
import { zoomCameraAtPoint } from './camera/zoomCamera';
import { drawMinimap } from './minimap/drawMinimap';
import { getMinimapScale } from './minimap/getMinimapScale';
import { getMinimapCameraRect } from './minimap/getMinimapCameraRect';
import { drawMinimapCameraRect } from './minimap/drawMinimapCameraRect';
import { getSelectionRect } from './selection/getSelectionRect';
import { drawSelectionBox } from './selection/drawSelectionBox';
import { getUnitsInScreenRect } from './selection/getUnitsInScreenRect';
import { drawSelectedUnits } from './selection/drawSelectedUnits';
import { applyMoveCommand } from './unit/applyMoveCommand';
import { applyMoveOrders } from './unit/applyMoveOrders';
import { createStartingEntities } from './entity/createStartingEntities';
import { getEntityCenter } from './entity/getEntityCenter';
import { drawEntities } from './entity/drawEntities';
import { drawTerrainSprites } from './render/drawTerrainSprites';
import {
  CONVEYOR_MOVE_TEXTURE_URLS,
  ENTITY_BASE_TEXTURE_URLS,
  ENTITY_TEXTURE_URLS,
  ENV_WALL_TEXTURE_URLS,
  loadEnemyPartTextures,
  loadTextureMap,
} from './render/loadGameTextures';
import { createResourceCounter } from './hud/createResourceCounter';
import { drawBullets } from './logistics/drawBullets';
import { drawConveyorItems } from './logistics/drawConveyorItems';
import { drawPowerLines } from './logistics/drawPowerLines';
import { updateBullets } from './logistics/updateBullets';
import { updateConveyors } from './logistics/updateConveyors';
import { updateDrills } from './logistics/updateDrills';
import { updateJunctions } from './logistics/updateJunctions';
import { isPowerBuilding, updatePowerGrid } from './logistics/updatePowerGrid';
import { updateRouters } from './logistics/updateRouters';
import { updateTurrets } from './logistics/updateTurrets';
import { createWaveTemplates, SPAWN_NODE_GROUPS } from './spawn/waveConfig';
import {
  createWaveRuntime,
  getCurrentGroup,
  getOrCreateGroupRuntime,
  isWaveCompleted,
  updateWave,
} from './spawn/waveManager';
import { createWaveHUD, layoutWaveHUD, updateWaveHUD } from './hud/createWaveHUD';
import { getHudLayout } from './hud/getHudLayout';
import { createSettingsButton } from './hud/createSettingsButton';
import { createSettingsModal } from './hud/createSettingsModal';
import { createGameOverModal, shouldTriggerGameOver, type GameOverStats } from './hud/createGameOverModal';
import { createVictoryModal, shouldTriggerVictory } from './hud/createVictoryModal';
import { updateEnemyAI } from './enemy/enemyAI';
import { getNextWaveIndex } from './spawn/getNextWaveIndex';
import { saveMatchResult, type MatchResult } from './api/matches';
import { createLobbyUI } from './ui/createLobbyUI';
import { getVisibilityMap } from './visibility/getVisibilityMap';
import { getVisibilitySourceKey } from './visibility/getVisibilitySourceKey';
import { getVisibleEnemyIds } from './visibility/getVisibleEnemyIds';
import { drawVisibilityShading } from './visibility/drawVisibilityShading';
import type {
  SpawnGroupRuntime,
  SpawnNodeGroupRuntime,
  Wave,
  WaveRuntime,
} from './spawn/types';

/**
 * Điểm bắt đầu của frontend: map hành lang (hai bên tường đá, giữa là cỏ, đáy có 2 làn quặng),
 * nhà chính và drone; camera, minimap, chọn drone, menu xây dựng, xây công trình.
 */
export async function main(): Promise<void> {
  let gameReady = false;
  let hasStarted = false;
  let currentPlayerName = '';
  let matchElapsedSeconds = 0;
  let matchSavePromise: Promise<void> = Promise.resolve();
  const lobbyUI = createLobbyUI((playerName) => {
    if (!gameReady) {
      return;
    }
    currentPlayerName = playerName;
    matchElapsedSeconds = 0;
    hasStarted = true;
    document.body.dataset.state = 'playing';
  });
  document.body.appendChild(lobbyUI.element);
  lobbyUI.showStart();

  const app = await createApp();
  const map = createLaneEnvironment(createEnvironmentMap(MAP_WIDTH, MAP_HEIGHT));

  // Tải sẵn sprite asset cho thực thể và tường môi trường (thiếu loại nào thì loại đó fallback Graphics).
  const [entityTextures, wallTextures, conveyorMoveTextures, entityBaseTextures, enemyPartTextures] =
    await Promise.all([
      loadTextureMap(ENTITY_TEXTURE_URLS),
      loadTextureMap(ENV_WALL_TEXTURE_URLS),
      loadTextureMap(CONVEYOR_MOVE_TEXTURE_URLS),
      loadTextureMap(ENTITY_BASE_TEXTURE_URLS),
      loadEnemyPartTextures(),
    ]);

  // Lớp 1: thế giới game (di chuyển theo camera): địa hình (sprite asset) → tường môi trường → thực thể → viền map.
  const world = new Container();
  world.addChild(await drawTerrainSprites(map));
  world.addChild(drawEnvironmentWalls(map, (wallId) => wallTextures.get(wallId)));
  const worldVisibilityGraphics = new Graphics();
  world.addChild(worldVisibilityGraphics);
  // Lúc bắt đầu chỉ có nhà chính và drone của người chơi.
  const entities = createStartingEntities(getLaneLayout(map.width, map.height));
  let visibilityTiles = getVisibilityMap(map, entities, LINE_OF_SIGHT_RANGE);
  let visibilitySourceKey = getVisibilitySourceKey(entities);
  let visibleEnemyIds = getVisibleEnemyIds(entities, visibilityTiles, map.width);
  drawVisibilityShading(worldVisibilityGraphics, map, visibilityTiles);
  const entityLayer = drawEntities(
    entities,
    (type) => entityTextures.get(type),
    (type) => conveyorMoveTextures.get(type),
    (type) => entityBaseTextures.get(type),
    (url) => enemyPartTextures.get(url),
  );
  entityLayer.setMapBounds(map.width, map.height);
  entityLayer.setVisibleEnemyIds(visibleEnemyIds);
  // Cắt vùng hiển thị thực thể theo đúng ranh giới map để kẻ địch chỉ lộ hình khi bước ra từ viền đen.
  const entityMapMask = new Graphics()
    .rect(0, 0, map.width * TILE_SIZE, map.height * TILE_SIZE)
    .fill(0xffffff);
  world.addChild(entityMapMask);
  entityLayer.mask = entityMapMask;
  world.addChild(entityLayer);
  // Bóng mờ của công trình đang chờ xây, rồi bóng xem trước dưới con trỏ (chỉ vẽ lại khi thay đổi).
  const planGhosts = new Container();
  world.addChild(planGhosts);
  const previewGhosts = new Container();
  world.addChild(previewGhosts);
  // Vật phẩm trên băng chuyền (vẽ lại mỗi khung hình, nằm trên thực thể).
  const conveyorItemGraphics = new Graphics();
  world.addChild(conveyorItemGraphics);
  // Dây nối mạng điện giữa trụ cột nối điện, cối xay gió và trụ súng điện.
  const powerLineGraphics = new Graphics();
  world.addChild(powerLineGraphics);
  // Đạn do trụ súng bắn ra (vẽ lại mỗi khung hình, nằm trên thực thể).
  const bulletGraphics = new Graphics();
  world.addChild(bulletGraphics);
  // Thanh máu / thanh đạn dưới công trình (vẽ lại mỗi khung hình).
  const healthBars = new Graphics();
  world.addChild(healthBars);
  // Khung xanh đánh dấu đơn vị đang được chọn (toạ độ thế giới, nằm trên thực thể).
  const selectedMarkers = new Graphics();
  world.addChild(selectedMarkers);
  world.addChild(drawMapBorder(map));
  app.stage.addChild(world);

  // Lớp 2: hộp chọn (toạ độ màn hình, không di chuyển theo camera).
  const selection = new Graphics();
  app.stage.addChild(selection);

  // Lớp 3: minimap, nằm trong khung Figma góc trên-trái.
  const minimap = new Container();
  const minimapFrame = new Graphics();
  const minimapContent = new Container();
  const minimapMapContainer = new Container();
  const minimapVisibilityGraphics = new Graphics();
  const minimapCamera = new Graphics();
  minimapContent.addChild(minimapMapContainer, minimapCamera);
  minimap.addChild(minimapFrame, minimapContent);
  app.stage.addChild(minimap);

  // Lớp 4: thanh chế độ (chỉ hiện khi đang chọn unit) & khung thông tin / menu xây dựng góc dưới-phải theo Figma.
  const buildMenu = new Container();
  buildMenu.visible = true;
  app.stage.addChild(buildMenu);
  const buildModeBar = new Container();
  buildModeBar.visible = false;
  app.stage.addChild(buildModeBar);

  // Lớp 5: HUD kho tài nguyên nhà chính, neo góc dưới-trái theo Figma.
  const resourceCounter = createResourceCounter();
  app.stage.addChild(resourceCounter.container);

  // Trạng thái logistics: item trên băng, thời gian sản xuất của máy đào, kho nhà chính, đạn đang bay.
  const conveyorItems: ConveyorItems = new Map();
  const drillAccumulators: DrillAccumulators = new Map();
  const coreResources: CoreResources = new Map();
  const bullets: Bullet[] = [];
  const nextBulletId = { current: 1 };
  // Wave system: 3 wave, mỗi wave đợi 2 phút, mỗi wave 2 group cách nhau 2 giây, mỗi group 2 kẻ.
  const searchParams = new URLSearchParams(window.location.search);
  const hasPreWaveParam = window.location.search.includes('preWave=');
  const preWaveParam = Number(searchParams.get('preWave'));

  function createConfiguredWaveTemplates(): Wave[] {
    const templates = createWaveTemplates();
    if (hasPreWaveParam && Number.isFinite(preWaveParam) && preWaveParam >= 0) {
      for (const template of templates) {
        template.preWaveDelaySeconds = preWaveParam;
      }
    }
    return templates;
  }

  let waveTemplates = createConfiguredWaveTemplates();
  let currentWaveIndex = 0;
  let waveRuntime: WaveRuntime | null = null;
  let waveTemplate: Wave | null = null;
  const groupRuntimes = new Map<number, SpawnGroupRuntime>();
  const nodeGroupRuntimes = new Map<number, SpawnNodeGroupRuntime>();
  const buildableTypes = getBuildableTypes();

  let hudLayout = getHudLayout(app.screen.width, app.screen.height);
  let minimapMaxSize = Math.max(80, Math.min(hudLayout.mapRect.width, hudLayout.mapRect.height) - 8);
  let minimapScale = getMinimapScale(map, minimapMaxSize);
  let minimapOffsetX = 0;
  let minimapOffsetY = 0;

  function updateVisibility(force = false): void {
    const nextSourceKey = getVisibilitySourceKey(entities);
    if (force || nextSourceKey !== visibilitySourceKey) {
      visibilityTiles = getVisibilityMap(map, entities, LINE_OF_SIGHT_RANGE);
      visibilitySourceKey = nextSourceKey;
      drawVisibilityShading(worldVisibilityGraphics, map, visibilityTiles);
      drawVisibilityShading(
        minimapVisibilityGraphics,
        map,
        visibilityTiles,
        TILE_SIZE * minimapScale,
      );
    }
    visibleEnemyIds = getVisibleEnemyIds(entities, visibilityTiles, map.width);
    entityLayer.setVisibleEnemyIds(visibleEnemyIds);
  }

  // Lớp 6: HUD Wave, đặt ngay dưới minimap với chiều rộng bằng khung minimap.
  const waveHUD = createWaveHUD(hudLayout.mapRect.width, hudLayout.mapRect.height, hudLayout.waveRect, hudLayout.scale);
  app.stage.addChild(waveHUD);

  if (waveTemplates.length > 0) {
    waveTemplate = waveTemplates[0];
    waveRuntime = createWaveRuntime(waveTemplate);
  }

  let droneToolState = createDroneToolState();
  let buildMenuLayout: BuildMenuLayout = getBuildMenuLayout(0, app.screen.width, app.screen.height);
  let buildModeBarLayout: BuildModeBarLayout = getBuildModeBarLayout(buildMenuLayout.panel, hudLayout.scale);
  let buildMenuDrawnKey = '';
  let buildModeBarDrawnKey = '';
  let lastHudScreenKey = '';

  function rebuildMinimapAndHudLayout(screenWidth: number, screenHeight: number): void {
    hudLayout = getHudLayout(screenWidth, screenHeight);
    minimap.position.set(hudLayout.mapRect.x, hudLayout.mapRect.y);

    minimapFrame.clear();
    minimapFrame
      .rect(0, 0, hudLayout.mapRect.width, hudLayout.mapRect.height)
      .fill({ color: 0x141519, alpha: 0.94 })
      .stroke({ width: 2, color: BORDER_COLOR });

    minimapMaxSize = Math.max(80, Math.min(hudLayout.mapRect.width, hudLayout.mapRect.height) - 8);
    minimapScale = getMinimapScale(map, minimapMaxSize);
    const minimapInnerW = map.width * TILE_SIZE * minimapScale;
    const minimapInnerH = map.height * TILE_SIZE * minimapScale;
    minimapOffsetX = Math.round((hudLayout.mapRect.width - minimapInnerW) / 2);
    minimapOffsetY = Math.round((hudLayout.mapRect.height - minimapInnerH) / 2);

    for (const child of minimapMapContainer.removeChildren()) {
      if (child !== minimapVisibilityGraphics) {
        child.destroy({ children: true });
      }
    }
    drawVisibilityShading(
      minimapVisibilityGraphics,
      map,
      visibilityTiles,
      TILE_SIZE * minimapScale,
    );
    minimapMapContainer.addChild(drawMinimap(map, minimapMaxSize), minimapVisibilityGraphics);
    minimapContent.position.set(minimapOffsetX, minimapOffsetY);

    layoutWaveHUD(waveHUD, hudLayout.waveRect, hudLayout.scale);
    buildMenuLayout = getBuildMenuLayout(
      droneToolState.mode === 'build' ? buildableTypes.length : 0,
      screenWidth,
      screenHeight,
    );
    buildModeBarLayout = getBuildModeBarLayout(buildMenuLayout.panel, hudLayout.scale);
    lastHudScreenKey = `${screenWidth}x${screenHeight}`;
  }

  function isOverBuildMenu(x: number, y: number): boolean {
    return (
      (buildMenu.visible && isPointInRect(buildMenuLayout.panel, x, y)) ||
      (buildModeBar.visible && isPointInRect(buildModeBarLayout.panel, x, y))
    );
  }

  function isOverWaveHUD(x: number, y: number): boolean {
    return isPointInRect(hudLayout.waveRect, x, y);
  }

  function isOverResourceCounter(x: number, y: number): boolean {
    return isPointInRect(resourceCounter.getRect(app.screen.width, app.screen.height), x, y);
  }

  function isOverMinimap(x: number, y: number): boolean {
    return isPointInRect(hudLayout.mapRect, x, y);
  }

  function isOverUi(x: number, y: number): boolean {
    return (
      isOverMinimap(x, y) ||
      isOverWaveHUD(x, y) ||
      isOverResourceCounter(x, y) ||
      settingsButton.containsPoint(x, y) ||
      isOverBuildMenu(x, y)
    );
  }

  const mouse = createMouse(window);
  const clicks = createMouseClicks(window);
  const toolHotkeys = createToolHotkeys(window);
  // Đơn vị đang được chọn và lệnh di chuyển đang chờ.
  let selectedIds: number[] = [];
  const moveOrders: MoveOrders = new Map();
  // Hàng chờ xây của từng drone, và khoá của lần vẽ bóng gần nhất (để chỉ vẽ lại khi thay đổi).
  const buildQueues: BuildQueues = new Map();
  let planGhostsKey = '';
  let previewGhostsKey = '';
  // Hướng xoay công trình sắp đặt (0–3), đổi bằng phím Space hoặc Shift + lăn chuột.
  let buildRotation = 0;
  // Camera bắt đầu ở tâm nhà chính (thực thể đầu tiên của createStartingEntities), zoom mặc định 1.0.
  const startEntity = entities[0];
  let camera: Camera =
    startEntity !== undefined
      ? getEntityCenter(startEntity)
      : { x: (map.width * TILE_SIZE) / 2, y: (map.height * TILE_SIZE) / 2 };
  let cameraZoom = CAMERA_ZOOM_DEFAULT;

  type GameOutcome = 'playing' | 'defeat' | 'victory';
  let gameOutcome: GameOutcome = 'playing';
  let isSettingsOpen = false;
  let enemiesDefeated = 0;
  document.body.dataset.state = 'playing';

  function getTotalCoreResources(): number {
    let total = 0;
    for (const amount of coreResources.values()) {
      total += amount;
    }
    return total;
  }

  function clearTransientInputAndOverlays(): void {
    clearMouseClicks(clicks);
    clearToolHotkeys(toolHotkeys);
    mouse.leftDown = false;
    mouse.rightDown = false;
    drawSelectionBox(selection, null);
    previewGhostsKey = '';
    drawBuildGhosts(previewGhosts, [], BUILD_PREVIEW_ALPHA);
  }

  function setHudDimmed(dimmed: boolean): void {
    const hudAlpha = dimmed ? 0.45 : 1;
    minimap.alpha = hudAlpha;
    waveHUD.alpha = hudAlpha;
    resourceCounter.container.alpha = hudAlpha;
    buildMenu.alpha = hudAlpha;
    buildModeBar.alpha = hudAlpha;
  }

  function openSettings(): void {
    if (gameOutcome !== 'playing' || isSettingsOpen) {
      return;
    }
    isSettingsOpen = true;
    document.body.dataset.state = 'paused';
    settingsButton.setActive(true);
    settingsModal.show();
    setHudDimmed(true);
    clearTransientInputAndOverlays();
  }

  function closeSettings(): void {
    if (!isSettingsOpen) {
      return;
    }
    isSettingsOpen = false;
    settingsModal.hide();
    settingsButton.setActive(false);
    setHudDimmed(false);
    if (gameOutcome === 'playing') {
      document.body.dataset.state = 'playing';
    }
    clearTransientInputAndOverlays();
    app.canvas.focus?.();
  }

  function finishGame(outcome: 'defeat' | 'victory'): void {
    if (gameOutcome !== 'playing') {
      return;
    }
    isSettingsOpen = false;
    settingsModal.hide();
    settingsButton.setActive(false);
    settingsButton.element.style.display = 'none';
    setHudDimmed(false);

    gameOutcome = outcome;
    document.body.dataset.state = 'gameover';
    clearTransientInputAndOverlays();
    const stats: GameOverStats = {
      waveReached: waveTemplates.length > 0 ? currentWaveIndex + 1 : 0,
      totalWaves: waveTemplates.length,
      enemiesDefeated,
      totalResources: getTotalCoreResources(),
      durationSeconds: Math.floor(matchElapsedSeconds),
    };
    const matchResult: MatchResult = {
      playerName: currentPlayerName,
      outcome,
      durationSeconds: stats.durationSeconds,
      resources: {
        copper: coreResources.get(ITEM_COPPER) ?? 0,
        iron: coreResources.get(ITEM_IRON) ?? 0,
      },
      waveReached: stats.waveReached,
      enemiesDefeated,
    };
    const isOutcomeTest = new URLSearchParams(window.location.search).has('testOutcome');
    if (!isOutcomeTest) {
      gameOverModal.setSaveStatus('Đang lưu kết quả trận đấu...');
      victoryModal.setSaveStatus('Đang lưu kết quả trận đấu...');
      matchSavePromise = saveMatchResult(matchResult)
        .then(() => {
          gameOverModal.setSaveStatus('Đã lưu kết quả vào bảng điểm.');
          victoryModal.setSaveStatus('Đã lưu kết quả vào bảng điểm.');
        })
        .catch((error: unknown) => {
          const message =
            error instanceof Error ? error.message : 'Lỗi không xác định khi lưu kết quả.';
          gameOverModal.setSaveStatus(`Không thể lưu kết quả: ${message}`);
          victoryModal.setSaveStatus(`Không thể lưu kết quả: ${message}`);
        });
    }
    if (outcome === 'defeat') {
      gameOverModal.show(stats);
    } else {
      victoryModal.show(stats);
    }
  }

  function resetGame(): void {
    entityLayer.clear();
    entities.length = 0;
    entities.push(...createStartingEntities(getLaneLayout(map.width, map.height)));
    for (const entity of entities) {
      entityLayer.addEntity(
        entity,
        (type) => entityTextures.get(type),
        (type) => conveyorMoveTextures.get(type),
        (type) => entityBaseTextures.get(type),
        (url) => enemyPartTextures.get(url),
      );
    }
    updateVisibility(true);

    conveyorItems.clear();
    drillAccumulators.clear();
    coreResources.clear();
    bullets.length = 0;
    nextBulletId.current = 1;
    enemiesDefeated = 0;
    matchElapsedSeconds = 0;

    moveOrders.clear();
    buildQueues.clear();
    selectedIds = [];
    droneToolState = createDroneToolState();
    buildRotation = 0;
    buildMenu.visible = true;
    buildModeBar.visible = false;
    buildMenuDrawnKey = '';
    buildModeBarDrawnKey = '';
    rebuildMinimapAndHudLayout(app.screen.width, app.screen.height);

    planGhostsKey = '';
    previewGhostsKey = '';
    drawBuildGhosts(planGhosts, [], BUILD_PLAN_ALPHA);
    drawBuildGhosts(previewGhosts, [], BUILD_PREVIEW_ALPHA);

    groupRuntimes.clear();
    nodeGroupRuntimes.clear();
    waveTemplates = createConfiguredWaveTemplates();
    currentWaveIndex = 0;
    waveTemplate = waveTemplates.length > 0 ? waveTemplates[0] : null;
    waveRuntime = waveTemplate ? createWaveRuntime(waveTemplate) : null;

    const resetCore = entities[0];
    camera =
      resetCore !== undefined
        ? getEntityCenter(resetCore)
        : { x: (map.width * TILE_SIZE) / 2, y: (map.height * TILE_SIZE) / 2 };
    cameraZoom = CAMERA_ZOOM_DEFAULT;
    applyCamera(world, camera, app.screen.width, app.screen.height, cameraZoom);

    entityLayer.updateViews(entities, map);
    drawConveyorItems(conveyorItemGraphics, entities, conveyorItems);
    drawPowerLines(powerLineGraphics, [], entities);
    drawBullets(bulletGraphics, bullets);
    drawHealthBars(healthBars, entities, null, visibleEnemyIds);
    drawSelectedUnits(selectedMarkers, entities, selectedIds);
    resourceCounter.update(coreResources, app.screen.width, app.screen.height);
    updateWaveHUD(waveHUD, waveTemplate, waveRuntime, currentWaveIndex, waveTemplates.length);
    drawMinimapCameraRect(
      minimapCamera,
      getMinimapCameraRect(camera, app.screen.width, app.screen.height, map, minimapMaxSize, cameraZoom),
    );
    drawBuildMenu(buildMenu, buildMenuLayout, [], null);
    drawBuildModeBar(buildModeBar, buildModeBarLayout, droneToolState.mode);

    isSettingsOpen = false;
    settingsModal.hide();
    settingsButton.setActive(false);
    settingsButton.element.style.display = 'inline-flex';
    settingsButton.updateLayout(app.screen.width, app.screen.height);
    setHudDimmed(false);

    gameOverModal.hide();
    victoryModal.hide();
    gameOutcome = 'playing';
    document.body.dataset.state = 'playing';
    clearTransientInputAndOverlays();
    app.canvas.focus?.();
  }

  async function returnToLobby(): Promise<void> {
    await matchSavePromise;
    resetGame();
    hasStarted = false;
    lobbyUI.showLobby();
  }

  const settingsButton = createSettingsButton(() => {
    if (isSettingsOpen) {
      closeSettings();
    } else {
      openSettings();
    }
  });
  const settingsModal = createSettingsModal(closeSettings, resetGame);
  const gameOverModal = createGameOverModal(returnToLobby);
  const victoryModal = createVictoryModal(returnToLobby);
  document.body.append(
    settingsButton.element,
    settingsModal.element,
    gameOverModal.element,
    victoryModal.element,
  );

  rebuildMinimapAndHudLayout(app.screen.width, app.screen.height);
  settingsButton.updateLayout(app.screen.width, app.screen.height);
  resourceCounter.update(coreResources, app.screen.width, app.screen.height);
  updateWaveHUD(waveHUD, waveTemplate, waveRuntime, currentWaveIndex, waveTemplates.length);
  drawBuildMenu(buildMenu, buildMenuLayout, [], null);
  drawBuildModeBar(buildModeBar, buildModeBarLayout, droneToolState.mode);
  drawMinimapCameraRect(
    minimapCamera,
    getMinimapCameraRect(camera, app.screen.width, app.screen.height, map, minimapMaxSize, cameraZoom),
  );
  gameReady = true;
  lobbyUI.setReady(true);

  const testOutcome = searchParams.get('testOutcome');
  if (testOutcome === 'defeat' || testOutcome === 'victory') {
    hasStarted = true;
    currentPlayerName = 'Test Player';
    lobbyUI.hide();
    matchElapsedSeconds = testOutcome === 'victory' ? MATCH_DURATION_SECONDS : 60;
    if (testOutcome === 'defeat' && entities[0] !== undefined) {
      entities[0].hp = 0;
    } else if (testOutcome === 'victory' && waveTemplates.length > 0) {
      currentWaveIndex = waveTemplates.length - 1;
      waveTemplate = waveTemplates[currentWaveIndex];
      waveRuntime = createWaveRuntime(waveTemplate);
      waveRuntime.waitingBeforeFirstWave = false;
      waveRuntime.completed = true;
    }
    applyCamera(world, camera, app.screen.width, app.screen.height, cameraZoom);
    entityLayer.updateViews(entities, map);
    drawHealthBars(healthBars, entities, null, visibleEnemyIds);
    resourceCounter.update(coreResources, app.screen.width, app.screen.height);
    updateWaveHUD(waveHUD, waveTemplate, waveRuntime, currentWaveIndex, waveTemplates.length);
    drawMinimapCameraRect(
      minimapCamera,
      getMinimapCameraRect(camera, app.screen.width, app.screen.height, map, minimapMaxSize, cameraZoom),
    );
    finishGame(testOutcome);
  }

  window.addEventListener(
    'wheel',
    (event) => {
      if (gameOutcome === 'playing' && !isSettingsOpen) {
        event.preventDefault();
      }
    },
    { passive: false },
  );

  window.addEventListener('keydown', (event) => {
    if (
      event.code === 'Space' &&
      !event.repeat &&
      gameOutcome === 'playing' &&
      !isSettingsOpen &&
      droneToolState.mode === 'build'
    ) {
      event.preventDefault();
      buildRotation = (buildRotation + 1) % 4;
    }
  });

  // Thả chuột trái trên minimap → camera DỊCH CHUYỂN TỨC THỜI tới vị trí trên map
  // tương ứng với điểm được thu nhỏ (không chạy mượt dần nữa).
  window.addEventListener('mouseup', (event) => {
    if (gameOutcome !== 'playing' || isSettingsOpen) {
      return;
    }
    const e = event as MouseEvent;
    if (e.button !== 0) {
      return;
    }
    if (!isOverMinimap(e.clientX, e.clientY)) {
      return;
    }
    const localX = e.clientX - (hudLayout.mapRect.x + minimapOffsetX);
    const localY = e.clientY - (hudLayout.mapRect.y + minimapOffsetY);
    camera = {
      x: Math.max(0, Math.min(map.width * TILE_SIZE, localX / minimapScale)),
      y: Math.max(0, Math.min(map.height * TILE_SIZE, localY / minimapScale)),
    };
  });

  app.ticker.add((ticker) => {
    const currentScreenKey = `${app.screen.width}x${app.screen.height}`;
    if (currentScreenKey !== lastHudScreenKey) {
      rebuildMinimapAndHudLayout(app.screen.width, app.screen.height);
      settingsButton.updateLayout(app.screen.width, app.screen.height);
      resourceCounter.update(coreResources, app.screen.width, app.screen.height);
      drawMinimapCameraRect(
        minimapCamera,
        getMinimapCameraRect(camera, app.screen.width, app.screen.height, map, minimapMaxSize, cameraZoom),
      );
    }

    if (gameOutcome !== 'playing') {
      clearMouseClicks(clicks);
      clearToolHotkeys(toolHotkeys);
      return;
    }

    if (isSettingsOpen) {
      if (clicks.escapePressed) {
        closeSettings();
      } else {
        clearMouseClicks(clicks);
        clearToolHotkeys(toolHotkeys);
      }
      return;
    }

    if (!hasStarted) {
      clearMouseClicks(clicks);
      clearToolHotkeys(toolHotkeys);
      return;
    }

    const deltaSeconds = Math.min(ticker.deltaMS / 1000, 0.05);
    matchElapsedSeconds += deltaSeconds;
    entityLayer.updateAnimations(deltaSeconds);

    // Khung thông tin góc dưới-phải luôn hiển thị; thanh chế độ (Xây dựng / Phá bỏ / Sửa chữa) chỉ hiện khi đã chọn unit.
    buildMenu.visible = true;
    buildModeBar.visible = selectedIds.length > 0;

    // Phím tắt Q (xây), E (xóa) và R (sửa) chỉ hoạt động khi đã chọn ít nhất 1 unit.
    if (selectedIds.length > 0) {
      if (toolHotkeys.buildPressed) {
        droneToolState = toggleBuildMode(droneToolState, buildableTypes[0] ?? null);
      }
      if (toolHotkeys.deconstructPressed) {
        droneToolState = toggleDeconstructMode(droneToolState);
      }
      if (toolHotkeys.repairPressed) {
        droneToolState = toggleRepairMode(droneToolState);
      }
    } else {
      droneToolState = exitDroneToolMode(droneToolState);
    }
    clearToolHotkeys(toolHotkeys);

    buildMenuLayout = getBuildMenuLayout(
      droneToolState.mode === 'build' ? buildableTypes.length : 0,
      app.screen.width,
      app.screen.height,
    );
    buildModeBarLayout = getBuildModeBarLayout(buildMenuLayout.panel, hudLayout.scale);

    // Lăn chuột: Shift + lăn chuột ở chế độ xây để xoay hướng công trình; lăn chuột thường để zoom in / out quanh con trỏ.
    if (clicks.rotateDelta !== 0) {
      if (droneToolState.mode === 'build' && mouse.shiftDown) {
        buildRotation = ((buildRotation + clicks.rotateDelta) % 4 + 4) % 4;
      } else {
        const anchor =
          mouse.inside && !isOverUi(mouse.x, mouse.y)
            ? { x: mouse.x, y: mouse.y }
            : { x: app.screen.width / 2, y: app.screen.height / 2 };
        const zoomed = zoomCameraAtPoint(
          camera,
          cameraZoom,
          clicks.rotateDelta,
          anchor,
          app.screen.width,
          app.screen.height,
          map,
        );
        camera = zoomed.camera;
        cameraZoom = zoomed.zoom;
      }
    }

    // Con trỏ đang trên HUD thì không cuộn mép màn hình.
    const direction = isOverUi(mouse.x, mouse.y)
      ? { x: 0, y: 0 }
      : getEdgeScrollDirection(mouse, app.screen.width, app.screen.height);
    camera = moveCamera(camera, direction, deltaSeconds, map, cameraZoom);

    applyCamera(world, camera, app.screen.width, app.screen.height, cameraZoom);

    // Vị trí chuột trong thế giới — null khi chuột không ở trên map (ra ngoài cửa sổ, hoặc trên HUD).
    const mouseWorld: Point | null =
      mouse.inside && !isOverUi(mouse.x, mouse.y) ? getMouseWorldPosition(mouse.x, mouse.y, world) : null;
    const dragStartWorld = getMouseWorldPosition(mouse.dragStartX, mouse.dragStartY, world);
    const dragStartTile = getTileAt(dragStartWorld.x, dragStartWorld.y);

    // Xử lý thả chuột trái bằng vị trí và Shift lúc thả (clicks.left*), không dùng mouse.x vì chuột có thể đã đi tiếp.
    if (clicks.leftReleased) {
      if (isOverBuildMenu(mouse.dragStartX, mouse.dragStartY)) {
        const barMode =
          buildModeBar.visible && selectedIds.length > 0
            ? getBuildModeButtonAt(buildModeBarLayout, clicks.leftX, clicks.leftY)
            : null;
        if (barMode !== null) {
          droneToolState = selectModeFromBar(droneToolState, barMode, buildableTypes[0] ?? null);
        } else if (selectedIds.length > 0 && droneToolState.mode === 'build') {
          // Click ô trong menu → chọn loại công trình đó; click lại ô đang chọn → bỏ chọn.
          const slot = getBuildMenuSlotAt(buildMenuLayout, clicks.leftX, clicks.leftY);
          const type = slot === null ? undefined : buildableTypes[slot];
          if (type !== undefined) {
            droneToolState = selectBuildTypeInMenu(droneToolState, type);
          }
        }
      } else if (!isOverUi(mouse.dragStartX, mouse.dragStartY)) {
        const releaseWorld = getMouseWorldPosition(clicks.leftX, clicks.leftY, world);
        const releaseTile = getTileAt(releaseWorld.x, releaseWorld.y);
        if (droneToolState.mode === 'build' && droneToolState.selectedBuildType !== null) {
          const buildType = droneToolState.selectedBuildType;
          // Click thường lên công trình đã có trong hàng chờ → huỷ nó (đang xây dở thì xoá luôn),
          // vẫn giữ công trình đang chọn để huỷ tiếp.
          const cancel = clicks.leftShift
            ? { cancelled: false, removedEntityId: null }
            : applyCancelPlanAt(buildQueues, entities, releaseTile);
          if (cancel.removedEntityId !== null) {
            entityLayer.removeEntity(cancel.removedEntityId);
          }
          if (!cancel.cancelled) {
            // Chế độ xây: đặt 1 công trình ở ô thả chuột, hoặc cả hàng nếu giữ Shift kéo → vào hàng chờ của drone.
            const ghosts = getBuildPreview(
              map,
              entities,
              getAllPlans(buildQueues),
              buildType,
              clicks.leftShift ? dragStartTile : null,
              releaseTile,
              buildRotation,
            );
            const droneId = selectedIds[0];
            if (droneId !== undefined) {
              const queue = buildQueues.get(droneId) ?? [];
              applyPlacePlans(queue, ghosts);
              buildQueues.set(droneId, queue);
            }
            // Click thường (không giữ Shift) chỉ đặt một công trình rồi thoát chế độ; giữ Shift để xếp tiếp hàng chờ.
            if (!clicks.leftShift) {
              droneToolState = exitDroneToolMode(droneToolState);
            }
          }
        } else if (droneToolState.mode === 'deconstruct') {
          const startTile = clicks.leftShift ? dragStartTile : null;
          applyCancelPendingBuildPlansInRect(buildQueues, startTile, releaseTile);
          const targets = getActionTargets(entities, getAllPlans(buildQueues), 'deconstruct', startTile, releaseTile);
          const droneId = selectedIds[0];
          if (droneId !== undefined && targets.length > 0) {
            const queue = buildQueues.get(droneId) ?? [];
            applyActionPlans(queue, targets, 'deconstruct', buildQueues);
            buildQueues.set(droneId, queue);
          }
          if (!clicks.leftShift) {
            droneToolState = exitDroneToolMode(droneToolState);
          }
        } else if (droneToolState.mode === 'repair') {
          const startTile = clicks.leftShift ? dragStartTile : null;
          const targets = getActionTargets(entities, getAllPlans(buildQueues), 'repair', startTile, releaseTile);
          const droneId = selectedIds[0];
          if (droneId !== undefined && targets.length > 0) {
            const queue = buildQueues.get(droneId) ?? [];
            applyActionPlans(queue, targets, 'repair', buildQueues);
            buildQueues.set(droneId, queue);
          }
          if (!clicks.leftShift) {
            droneToolState = exitDroneToolMode(droneToolState);
          }
        } else {
          // Không ở chế độ thao tác công trình. Thả chuột trái (kéo hộp hoặc click) trên map:
          // trúng drone → chọn; click (không kéo) trúng công trình đang chờ/đang xây → huỷ nó, giữ lựa chọn drone;
          // còn lại → chọn theo hộp (vùng trống thì bỏ chọn).
          const box = getSelectionRect(mouse.dragStartX, mouse.dragStartY, clicks.leftX, clicks.leftY);
          const unitsHit = getUnitsInScreenRect(entities, box, world);
          const isClick = isClickRelease(mouse.dragStartX, mouse.dragStartY, clicks.leftX, clicks.leftY);
          const cancel =
            unitsHit.length === 0 && isClick
              ? applyCancelPlanAt(buildQueues, entities, releaseTile)
              : { cancelled: false, removedEntityId: null };
          if (cancel.removedEntityId !== null) {
            entityLayer.removeEntity(cancel.removedEntityId);
          }
          if (!cancel.cancelled) {
            selectedIds = unitsHit;
          }
        }
      }
    }
    if (droneToolState.mode !== 'none' && (clicks.escapePressed || clicks.rightPressed)) {
      // Đang ở chế độ xây / xóa / sửa: Esc hoặc chuột phải → thoát chế độ (chuột phải lúc này không ra lệnh di chuyển).
      droneToolState = exitDroneToolMode(droneToolState);
    } else if (clicks.escapePressed) {
      openSettings();
      clearMouseClicks(clicks);
      return;
    } else if (clicks.rightPressed && !isOverUi(clicks.rightX, clicks.rightY)) {
      // Bấm chuột phải trên map → drone đang chọn bay tới điểm bấm.
      const target = getMouseWorldPosition(clicks.rightX, clicks.rightY, world);
      applyMoveCommand(moveOrders, entities, selectedIds, target.x, target.y, map);
    }
    clearMouseClicks(clicks);

    applyMoveOrders(entities, moveOrders, DRONE_SPEED, deltaSeconds);
    // Drone làm hàng chờ (xây / xóa / sửa); công trình vừa bắt đầu xây thì vẽ thêm, công trình bị xóa thì gỡ bỏ.
    const removedBuildEntityIds: number[] = [];
    for (const site of applyBuildQueues(
      buildQueues,
      entities,
      moveOrders,
      map,
      DRONE_SPEED,
      deltaSeconds,
      removedBuildEntityIds,
    )) {
      entityLayer.addEntity(
        site,
        (type) => entityTextures.get(type),
        (type) => conveyorMoveTextures.get(type),
        (type) => entityBaseTextures.get(type),
        (url) => enemyPartTextures.get(url),
      );
    }
    for (const removedId of removedBuildEntityIds) {
      entityLayer.removeEntity(removedId);
      conveyorItems.delete(removedId);
      drillAccumulators.delete(removedId);
    }
    entityLayer.updateViews(entities, map);

    // Logistics: máy đào → băng chuyền / junction / router → kho / trụ súng; cối xay gió + trụ cột nối điện nạp điện cho trụ điện.
    updateDrills(entities, map, drillAccumulators, conveyorItems, deltaSeconds);
    updateConveyors(entities, conveyorItems, coreResources, deltaSeconds);
    updateJunctions(entities, conveyorItems, coreResources, deltaSeconds);
    updateRouters(entities, conveyorItems, deltaSeconds, coreResources);
    const powerGrid = updatePowerGrid(entities, deltaSeconds);
    updateTurrets(entities, deltaSeconds, bullets, nextBulletId);
    const deadEnemyIds = updateBullets(bullets, entities, deltaSeconds);
    enemiesDefeated += deadEnemyIds.length;
    for (const deadEnemyId of deadEnemyIds) {
      entityLayer.removeEntity(deadEnemyId);
    }
    // Wave system: spawn enemy theo Wave → SpawnGroup → SpawnNodeGroup → SpawnNode.
    if (matchElapsedSeconds < MATCH_DURATION_SECONDS && waveRuntime && waveTemplate) {
      if (!isWaveCompleted(waveRuntime)) {
        const countBeforeWave = entities.length;
        updateWave(
          waveTemplate,
          waveRuntime,
          entities,
          map,
          SPAWN_NODE_GROUPS as import('./spawn/types').SpawnNodeGroup[],
          groupRuntimes,
          nodeGroupRuntimes,
          deltaSeconds,
        );
        for (let i = countBeforeWave; i < entities.length; i++) {
          entityLayer.addEntity(
            entities[i],
            (type) => entityTextures.get(type),
            (type) => conveyorMoveTextures.get(type),
            (type) => entityBaseTextures.get(type),
            (url) => enemyPartTextures.get(url),
          );
        }
      } else if (waveTemplates.length > 0) {
        waveRuntime.interWaveAccumulator += deltaSeconds;
        if (waveRuntime.interWaveAccumulator >= waveTemplate.interWaveIntervalSeconds) {
          currentWaveIndex = getNextWaveIndex(currentWaveIndex, waveTemplates.length);
          waveTemplate = waveTemplates[currentWaveIndex];
          waveRuntime = createWaveRuntime(waveTemplate);
          waveRuntime.waitingBeforeFirstWave = false;
          groupRuntimes.clear();
          nodeGroupRuntimes.clear();
        }
      }
    }

    // Enemy AI: cập nhật di chuyển và tấn công cho mọi kẻ địch đang sống; gỡ công trình bị phá khỏi lớp hiển thị.
    for (const enemy of [...entities]) {
      if (enemy.type === UNIT_BUG && entities.includes(enemy)) {
        const destroyedId = updateEnemyAI(enemy, entities, map, deltaSeconds);
        if (destroyedId !== null) {
          entityLayer.removeEntity(destroyedId);
          conveyorItems.delete(destroyedId);
          drillAccumulators.delete(destroyedId);
        }
      }
    }
    updateVisibility();
    entityLayer.updateViews(entities, map);
    drawConveyorItems(conveyorItemGraphics, entities, conveyorItems);
    drawPowerLines(powerLineGraphics, powerGrid.links, entities);
    drawBullets(bulletGraphics, bullets);
    resourceCounter.update(coreResources, app.screen.width, app.screen.height);

    // Cập nhật HUD Wave.
    updateWaveHUD(waveHUD, waveTemplate, waveRuntime, currentWaveIndex, waveTemplates.length);

    drawHealthBars(healthBars, entities, mouseWorld, visibleEnemyIds);
    drawSelectedUnits(selectedMarkers, entities, selectedIds);

    // Bóng mờ: hàng chờ xây, và bóng xem trước dưới con trỏ ở chế độ xây (một cái, hoặc cả hàng khi giữ Shift kéo).
    const planGhostList = getPlanGhosts(buildQueues);
    const planKey = getGhostsKey(planGhostList);
    if (planKey !== planGhostsKey) {
      drawBuildGhosts(
        planGhosts,
        planGhostList,
        BUILD_PLAN_ALPHA,
        (type) => entityTextures.get(type),
        (type) => entityBaseTextures.get(type),
      );
      planGhostsKey = planKey;
    }
    let previewList: BuildGhost[] = [];
    if (mouseWorld !== null) {
      const draggingLine = mouse.leftDown && mouse.shiftDown && !isOverUi(mouse.dragStartX, mouse.dragStartY);
      const startTile = draggingLine ? dragStartTile : null;
      const endTile = getTileAt(mouseWorld.x, mouseWorld.y);
      if (droneToolState.mode === 'build' && droneToolState.selectedBuildType !== null) {
        previewList = getBuildPreview(
          map,
          entities,
          getAllPlans(buildQueues),
          droneToolState.selectedBuildType,
          startTile,
          endTile,
          buildRotation,
        );
      } else if (droneToolState.mode === 'deconstruct' || droneToolState.mode === 'repair') {
        previewList = getActionPreviewGhosts(
          entities,
          getAllPlans(buildQueues),
          droneToolState.mode,
          startTile,
          endTile,
        );
      }
    }
    const previewHasPower = previewList.some(
      (ghost) => ghost.action !== 'deconstruct' && ghost.action !== 'repair' && isPowerBuilding(ghost.type),
    );
    const previewPowerIds = previewHasPower
      ? entities
          .filter((e) => !e.constructing && isPowerBuilding(e.type))
          .map((e) => e.id)
          .join(',')
      : '';
    const previewKey = `${getGhostsKey(previewList)}|${previewPowerIds}`;
    if (previewKey !== previewGhostsKey) {
      drawBuildGhosts(
        previewGhosts,
        previewList,
        BUILD_PREVIEW_ALPHA,
        (type) => entityTextures.get(type),
        (type) => entityBaseTextures.get(type),
        true,
        entities,
      );
      previewGhostsKey = previewKey;
    }

    drawMinimapCameraRect(
      minimapCamera,
      getMinimapCameraRect(camera, app.screen.width, app.screen.height, map, minimapMaxSize, cameraZoom),
    );

    // Bỏ chọn unit thì ẩn thanh chế độ & thoát chế độ thao tác hiện tại (vẫn giữ khung dưới-phải theo bố cục Figma).
    if (selectedIds.length === 0) {
      droneToolState = exitDroneToolMode(droneToolState);
    }
    buildModeBar.visible = selectedIds.length > 0;
    buildMenuLayout = getBuildMenuLayout(
      droneToolState.mode === 'build' ? buildableTypes.length : 0,
      app.screen.width,
      app.screen.height,
    );
    buildModeBarLayout = getBuildModeBarLayout(buildMenuLayout.panel, hudLayout.scale);

    const activeBuildType = droneToolState.mode === 'build' ? droneToolState.selectedBuildType : null;
    const menuItems = droneToolState.mode === 'build' ? buildableTypes : [];
    const buildMenuKey = `${app.screen.width}x${app.screen.height}:${droneToolState.mode}:${activeBuildType}`;
    if (buildMenuKey !== buildMenuDrawnKey) {
      drawBuildMenu(
        buildMenu,
        buildMenuLayout,
        menuItems,
        activeBuildType,
        (type) => entityTextures.get(type),
        (type) => entityBaseTextures.get(type),
      );
      buildMenuDrawnKey = buildMenuKey;
    }
    const buildModeBarKey = `${app.screen.width}x${app.screen.height}:${droneToolState.mode}`;
    if (buildModeBarKey !== buildModeBarDrawnKey) {
      drawBuildModeBar(buildModeBar, buildModeBarLayout, droneToolState.mode);
      buildModeBarDrawnKey = buildModeBarKey;
    }

    // Hộp chọn chỉ hiện khi bắt đầu kéo trên map (không phải trên minimap hay menu) và không ở chế độ xây/xóa/sửa.
    const action = getMouseAction(mouse);
    if (action === 'DRAGGING' && droneToolState.mode === 'none' && !isOverUi(mouse.dragStartX, mouse.dragStartY)) {
      drawSelectionBox(selection, getSelectionRect(mouse.dragStartX, mouse.dragStartY, mouse.x, mouse.y));
    } else {
      drawSelectionBox(selection, null);
    }

    if (shouldTriggerGameOver(entities)) {
      finishGame('defeat');
    } else if (shouldTriggerVictory(matchElapsedSeconds, MATCH_DURATION_SECONDS, entities)) {
      finishGame('victory');
    }
  });
}

void main();
