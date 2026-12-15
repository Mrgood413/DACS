import './lobby.css';
import { Container, Graphics } from 'pixi.js';
import {
  BORDER_COLOR,
  BUILD_PLAN_ALPHA,
  BUILD_PREVIEW_ALPHA,
  BUILDING_CORE,
  CAMERA_ZOOM_DEFAULT,
  DRONE_SPEED,
  isEnemyType,
  MATCH_DURATION_SECONDS,
  TILE_SIZE,
  UNIT_DRONE,
  ITEM_COPPER,
  ITEM_ICON_URLS,
  ITEM_IRON,
  LINE_OF_SIGHT_RANGE,
  CHEAT_RESOURCE_AMOUNT,
} from './config';
import { isCheatPlayer } from './cheat/isCheatPlayer';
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
  type BuildModeBarLayout,
} from './buildMenu/buildModeBar';
import {
  createDroneToolState,
  exitDroneToolMode,
  selectBuildTypeInMenu,
  stepBuildSelection,
  toggleBuildMode,
  toggleDeconstructMode,
  toggleInteractMode,
} from './buildMenu/droneToolMode';
import { isPointInRect } from './geometry/isPointInRect';
import { loadGameMap, loadGameWaves } from './api/gameMap';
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
import { drawMinimapEntities } from './minimap/drawMinimapEntities';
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
import { ENV_WALL_TEXTURE_URLS, loadArtTextures, loadTextureMap } from './render/loadGameTextures';
import { createResourceCounter } from './hud/createResourceCounter';
import { ART_KEYS } from './render/buildingArt';
import { CombatEffects } from './render/combatEffects';
import { drawCoreIntroEffects, getCoreIntroPose, INTRO_TOTAL_SECONDS } from './render/coreIntro';
import { NanoEffects } from './render/nanoEffects';
import { drawBullets } from './logistics/drawBullets';
import { cancelMining, dropCargo, getOreItem, toggleMinePlan } from './building/mining';
import { getBuildCost, getUnaffordableTypes, limitByResources } from './building/buildCost';
import { CostTooltip } from './building/costTooltip';
import { getHoverInfo } from './hud/getHoverInfo';
import { HoverPanel } from './hud/hoverPanel';
import { glideUnits } from './unit/applyUnitMovement';
import { drawConveyorItems } from './logistics/drawConveyorItems';
import { updateSinkingItems, type SinkingItem } from './logistics/sinkingItems';
import { drawPowerLines, PowerCoilLayer } from './logistics/drawPowerLines';
import { updateBullets, type BulletHit } from './logistics/updateBullets';
import { updateConveyors } from './logistics/updateConveyors';
import { updateDrills } from './logistics/updateDrills';
import { updateJunctions } from './logistics/updateJunctions';
import { isPowerBuilding, updatePowerGrid } from './logistics/updatePowerGrid';
import { updateRouters } from './logistics/updateRouters';
import { updateTurrets } from './logistics/updateTurrets';
import { createWaveRuntime, isWaveCompleted, updateWave } from './spawn/waveManager';
import { createWaveHUD, layoutWaveHUD, updateWaveHUD } from './hud/createWaveHUD';
import { getHudLayout } from './hud/getHudLayout';
import { createSettingsButton } from './hud/createSettingsButton';
import { createSettingsModal } from './hud/createSettingsModal';
import { createGameOverModal, shouldTriggerGameOver, type GameOverStats } from './hud/createGameOverModal';
import { createVictoryModal } from './hud/createVictoryModal';
import { getNextWaveIndex } from './spawn/getNextWaveIndex';
import { getCycleWave } from './spawn/getCycleWave';
import { applyCycleScaling, getWaveCycle } from './enemy/applyCycleScaling';
import { updateEnemyAI } from './enemy/enemyAI';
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

const INTRO_MASK_MARGIN = 1024;

export async function main(): Promise<void> {
  let worldReady = false;
  let requestWorld = (): void => {};
  const worldRequested = new Promise<void>((resolve) => {
    requestWorld = resolve;
  });
  let hasStarted = false;
  let startIntro = (): void => {};
  let currentPlayerName = '';
  let currentMapName = '';
  const isCheatMode = (): boolean => isCheatPlayer(currentPlayerName);
  let matchElapsedSeconds = 0;
  let matchSavePromise: Promise<void> = Promise.resolve();
  const lobbyUI = createLobbyUI((playerName, mapName) => {
    currentPlayerName = playerName;
    currentMapName = mapName;
    matchElapsedSeconds = 0;
    hasStarted = true;
    document.body.dataset.state = 'playing';
    if (worldReady) {
      startIntro();
    } else {
      requestWorld();
    }
  });
  document.body.appendChild(lobbyUI.element);
  lobbyUI.showStart();

  const gameMap = await loadGameMap();
  const waveBundle = await loadGameWaves(gameMap);
  const map = gameMap.environment;
  const spawnNodeGroups = gameMap.spawnNodeGroups;
  const matchDurationSeconds = waveBundle.matchDurationSeconds || MATCH_DURATION_SECONDS;
  lobbyUI.setMapDetails(map, waveBundle.waves);
  lobbyUI.setReady(true);
  if (new URLSearchParams(window.location.search).has('testOutcome')) {
    requestWorld();
  }
  await worldRequested;
  const app = await createApp();

  const [artTextures, wallTextures, itemIcons] = await Promise.all([
    loadArtTextures(),
    loadTextureMap(ENV_WALL_TEXTURE_URLS),
    loadTextureMap(ITEM_ICON_URLS),
  ]);
  const getArt = (key: string) => artTextures.get(key);

  const world = new Container();
  world.addChild(await drawTerrainSprites(map));
  world.addChild(drawEnvironmentWalls(map, (wallId) => wallTextures.get(wallId)));
  const worldVisibilityGraphics = new Graphics();
  world.addChild(worldVisibilityGraphics);
  const powerLineGraphics = new Graphics();
  const introBackGraphics = new Graphics();
  world.addChild(powerLineGraphics, introBackGraphics);
  const entities = createStartingEntities(gameMap.corePosition);
  let visibilityTiles = getVisibilityMap(map, entities, LINE_OF_SIGHT_RANGE);
  let visibilitySourceKey = getVisibilitySourceKey(entities);
  let visibleEnemyIds = getVisibleEnemyIds(entities, visibilityTiles, map.width);
  drawVisibilityShading(worldVisibilityGraphics, map, visibilityTiles);
  const entityLayer = drawEntities(entities, getArt);
  entityLayer.setMapBounds(map.width, map.height);
  entityLayer.setVisibleEnemyIds(visibleEnemyIds);
  const entityMapMask = new Graphics();
  const setEntityMapMask = (margin: number): void => {
    entityMapMask
      .clear()
      .rect(-margin, -margin, map.width * TILE_SIZE + margin * 2, map.height * TILE_SIZE + margin * 2)
      .fill(0xffffff);
  };
  setEntityMapMask(0);
  world.addChild(entityMapMask);
  entityLayer.mask = entityMapMask;
  world.addChild(entityLayer);
  const powerCoils = new PowerCoilLayer(getArt(ART_KEYS.powerNode));
  world.addChild(powerCoils);
  const planGhosts = new Container();
  world.addChild(planGhosts);
  const previewGhosts = new Container();
  world.addChild(previewGhosts);
  const conveyorItemGraphics = new Graphics();
  world.addChild(conveyorItemGraphics);
  const bulletGraphics = new Graphics();
  world.addChild(bulletGraphics);
  const combatEffects = new CombatEffects();
  const combatGraphics = new Graphics();
  combatGraphics.blendMode = 'add';
  world.addChild(combatGraphics);
  const nanoGraphics = new Graphics();
  const nanoEffects = new NanoEffects();
  world.addChild(nanoGraphics);
  const healthBars = new Graphics();
  world.addChild(healthBars);
  const selectedMarkers = new Graphics();
  world.addChild(selectedMarkers);
  world.addChild(drawMapBorder(map));
  app.stage.addChild(world);

  const selection = new Graphics();
  app.stage.addChild(selection);

  const minimap = new Container();
  const minimapFrame = new Graphics();
  const minimapContent = new Container();
  const minimapMapContainer = new Container();
  const minimapVisibilityGraphics = new Graphics();
  const minimapCamera = new Graphics();
  const minimapEntities = new Graphics();
  minimapContent.addChild(minimapMapContainer, minimapEntities, minimapCamera);
  minimap.addChild(minimapFrame, minimapContent);
  app.stage.addChild(minimap);

  const buildMenu = new Container();
  buildMenu.visible = true;
  app.stage.addChild(buildMenu);
  const buildModeBar = new Container();
  buildModeBar.visible = false;
  app.stage.addChild(buildModeBar);
  const hoverPanel = new HoverPanel();
  const costTooltip = new CostTooltip(itemIcons);
  costTooltip.visible = false;
  app.stage.addChild(hoverPanel, costTooltip);

  const resourceCounter = createResourceCounter(itemIcons);
  app.stage.addChild(resourceCounter.container);

  const conveyorItems: ConveyorItems = new Map();
  const sinkingItems: SinkingItem[] = [];
  const drillAccumulators: DrillAccumulators = new Map();
  const coreResources: CoreResources = new Map();
  const bullets: Bullet[] = [];
  const nextBulletId = { current: 1 };
  const searchParams = new URLSearchParams(window.location.search);
  const hasPreWaveParam = window.location.search.includes('preWave=');
  const preWaveParam = Number(searchParams.get('preWave'));

  function createConfiguredWaveTemplates(): Wave[] {
    const templates = waveBundle.waves.map((wave) => ({
      ...wave,
      spawnGroups: wave.spawnGroups.map((group) => ({ ...group })),
    }));
    if (hasPreWaveParam && Number.isFinite(preWaveParam) && preWaveParam >= 0 && templates.length > 0) {
      templates[0].preWaveDelaySeconds = preWaveParam;
    }
    return templates;
  }

  let waveTemplates = createConfiguredWaveTemplates();
  let currentWaveIndex = 0;
  let waveNumber = 1;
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
      visibilityTiles = isCheatMode()
        ? new Uint8Array(map.width * map.height).fill(1)
        : getVisibilityMap(map, entities, LINE_OF_SIGHT_RANGE);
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
    updateMinimapEntities();

    layoutWaveHUD(waveHUD, hudLayout.waveRect, hudLayout.scale);
    buildMenuLayout = getBuildMenuLayout(
      droneToolState.mode === 'build' ? buildableTypes.length : 0,
      screenWidth,
      screenHeight,
    );
    buildModeBarLayout = getBuildModeBarLayout(buildMenuLayout.panel, hudLayout.scale);
    lastHudScreenKey = `${screenWidth}x${screenHeight}`;
  }

  function updateMinimapEntities(): void {
    drawMinimapEntities(minimapEntities, entities, visibleEnemyIds, TILE_SIZE * minimapScale);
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
  let selectedIds: number[] = [];
  const moveOrders: MoveOrders = new Map();
  const buildQueues: BuildQueues = new Map();
  let planGhostsKey = '';
  let previewGhostsKey = '';
  let buildRotation = 0;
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

  let introSeconds: number | null = null;

  function renderIntro(seconds: number): void {
    const core = entities.find((entity) => entity.type === BUILDING_CORE);
    if (core === undefined) {
      return;
    }
    const pose = getCoreIntroPose(seconds);
    const center = getEntityCenter(core);
    camera = center;
    cameraZoom = pose.zoom;
    applyCamera(world, camera, app.screen.width, app.screen.height, cameraZoom);
    world.x += pose.shakeX * cameraZoom;
    world.y += pose.shakeY * cameraZoom;
    entityLayer.updateViews(entities, map);
    entityLayer.applyCoreIntro(entities, pose);
    drawCoreIntroEffects(introBackGraphics, center.x, center.y, seconds);
    drawMinimapCameraRect(
      minimapCamera,
      getMinimapCameraRect(camera, app.screen.width, app.screen.height, map, minimapMaxSize, cameraZoom),
    );
  }

  function finishIntro(): void {
    introSeconds = null;
    cameraZoom = CAMERA_ZOOM_DEFAULT;
    introBackGraphics.clear();
    entityLayer.endCoreIntro(entities);
    setEntityMapMask(0);
  }

  function refillCheatResources(): void {
    if (isCheatMode()) {
      coreResources.set(ITEM_COPPER, CHEAT_RESOURCE_AMOUNT);
      coreResources.set(ITEM_IRON, CHEAT_RESOURCE_AMOUNT);
    }
  }

  startIntro = () => {
    settingsButton.element.style.display = 'inline-flex';
    introSeconds = 0;
    updateVisibility(true);
    healthBars.clear();
    selectedMarkers.clear();
    setEntityMapMask(INTRO_MASK_MARGIN);
    renderIntro(0);
  };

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
    costTooltip.visible = false;
    hoverPanel.show(null, buildMenuLayout.panel);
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
      waveReached: waveTemplates.length > 0 ? waveNumber : 0,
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
      ...(currentMapName ? { mapName: currentMapName } : {}),
    };
    const isOutcomeTest = new URLSearchParams(window.location.search).has('testOutcome');
    if (isCheatMode()) {
      gameOverModal.setSaveStatus('Chế độ cheat: kết quả không được lưu.');
      victoryModal.setSaveStatus('Chế độ cheat: kết quả không được lưu.');
    } else if (!isOutcomeTest) {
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
    entities.push(...createStartingEntities(gameMap.corePosition));
    for (const entity of entities) {
      entityLayer.addEntity(
        entity,
 getArt,
      );
    }
    updateVisibility(true);

    conveyorItems.clear();
    sinkingItems.length = 0;
    drillAccumulators.clear();
    coreResources.clear();
    bullets.length = 0;
    nextBulletId.current = 1;
    combatEffects.clear();
    combatEffects.draw(combatGraphics);
    powerCoils.update([], []);
    enemiesDefeated = 0;
    matchElapsedSeconds = 0;

    moveOrders.clear();
    buildQueues.clear();
    selectedIds = [];
    droneToolState = createDroneToolState();
    buildRotation = 0;
    nanoGraphics.clear();
    nanoEffects.clear();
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
    waveNumber = 1;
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
    drawConveyorItems(conveyorItemGraphics, entities, conveyorItems, itemIcons);
    updateMinimapEntities();
    drawPowerLines(powerLineGraphics, [], entities);
    drawBullets(bulletGraphics, bullets);
    drawHealthBars(healthBars, entities, null, visibleEnemyIds);
    drawSelectedUnits(selectedMarkers, entities, selectedIds);
    resourceCounter.update(coreResources, app.screen.width, app.screen.height);
    updateWaveHUD(waveHUD, waveTemplate, waveRuntime, waveNumber, getWaveCycle(waveNumber, waveTemplates.length));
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
    startIntro();
  }

  async function returnToLobby(): Promise<void> {
    await matchSavePromise;
    resetGame();
    hasStarted = false;
    settingsButton.element.style.display = 'none';
    lobbyUI.showLobby();
  }

  const settingsButton = createSettingsButton(() => {
    if (isSettingsOpen) {
      closeSettings();
    } else {
      openSettings();
    }
  });
  const settingsModal = createSettingsModal(closeSettings, returnToLobby);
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
  settingsButton.element.style.display = 'none';
  resourceCounter.update(coreResources, app.screen.width, app.screen.height);
  updateWaveHUD(waveHUD, waveTemplate, waveRuntime, waveNumber, getWaveCycle(waveNumber, waveTemplates.length));
  drawBuildMenu(buildMenu, buildMenuLayout, [], null);
  drawBuildModeBar(buildModeBar, buildModeBarLayout, droneToolState.mode);
  drawMinimapCameraRect(
    minimapCamera,
    getMinimapCameraRect(camera, app.screen.width, app.screen.height, map, minimapMaxSize, cameraZoom),
  );
  worldReady = true;
  if (hasStarted) {
    startIntro();
  }

  const testOutcome = searchParams.get('testOutcome');
  if (testOutcome === 'defeat' || testOutcome === 'victory') {
    hasStarted = true;
    currentPlayerName = 'Test Player';
    lobbyUI.hide();
    matchElapsedSeconds = testOutcome === 'victory' ? matchDurationSeconds : 60;
    if (testOutcome === 'defeat' && entities[0] !== undefined) {
      entities[0].hp = 0;
    }
    applyCamera(world, camera, app.screen.width, app.screen.height, cameraZoom);
    entityLayer.updateViews(entities, map);
    drawHealthBars(healthBars, entities, null, visibleEnemyIds);
    resourceCounter.update(coreResources, app.screen.width, app.screen.height);
    updateWaveHUD(waveHUD, waveTemplate, waveRuntime, waveNumber, getWaveCycle(waveNumber, waveTemplates.length));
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

  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Tab' || !hasStarted || gameOutcome !== 'playing' || isSettingsOpen) {
      return;
    }
    event.preventDefault();
    const drone = entities.find((entity) => entity.type === UNIT_DRONE);
    if (introSeconds === null && drone !== undefined) {
      camera = getEntityCenter(drone);
    }
  });

  window.addEventListener('mouseup', (event) => {
    if (gameOutcome !== 'playing' || isSettingsOpen || introSeconds !== null) {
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

    if (introSeconds !== null) {
      const escape = clicks.escapePressed;
      clearMouseClicks(clicks);
      clearToolHotkeys(toolHotkeys);
      if (escape) {
        openSettings();
        return;
      }
      introSeconds += deltaSeconds;
      if (introSeconds < INTRO_TOTAL_SECONDS) {
        buildModeBar.visible = false;
        renderIntro(introSeconds);
        return;
      }
      finishIntro();
    }
    matchElapsedSeconds += deltaSeconds;
    refillCheatResources();
    buildMenu.visible = true;
    buildModeBar.visible = selectedIds.length > 0;

    if (selectedIds.length > 0) {
      if (toolHotkeys.buildPressed) {
        droneToolState = toggleBuildMode(droneToolState, buildableTypes[0] ?? null);
      }
      if (toolHotkeys.deconstructPressed) {
        droneToolState = toggleDeconstructMode(droneToolState);
      }
      if (toolHotkeys.interactPressed) {
        droneToolState = toggleInteractMode(droneToolState);
      }
    } else {
      droneToolState = exitDroneToolMode(droneToolState);
    }
    droneToolState = stepBuildSelection(droneToolState, buildableTypes, toolHotkeys.menuX, toolHotkeys.menuY);
    clearToolHotkeys(toolHotkeys);

    buildMenuLayout = getBuildMenuLayout(
      droneToolState.mode === 'build' ? buildableTypes.length : 0,
      app.screen.width,
      app.screen.height,
    );
    buildModeBarLayout = getBuildModeBarLayout(buildMenuLayout.panel, hudLayout.scale);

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

    const direction = isOverUi(mouse.x, mouse.y)
      ? { x: 0, y: 0 }
      : getEdgeScrollDirection(mouse, app.screen.width, app.screen.height);
    camera = moveCamera(camera, direction, deltaSeconds, map, cameraZoom);

    applyCamera(world, camera, app.screen.width, app.screen.height, cameraZoom);

    const mouseWorld: Point | null =
      mouse.inside && !isOverUi(mouse.x, mouse.y) ? getMouseWorldPosition(mouse.x, mouse.y, world) : null;
    const dragStartWorld = getMouseWorldPosition(mouse.dragStartX, mouse.dragStartY, world);
    const dragStartTile = getTileAt(dragStartWorld.x, dragStartWorld.y);

    if (clicks.leftReleased) {
      if (isOverBuildMenu(mouse.dragStartX, mouse.dragStartY)) {
        if (selectedIds.length > 0 && droneToolState.mode === 'build') {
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
          const cancel = clicks.leftShift
            ? { cancelled: false, removedEntityId: null }
            : applyCancelPlanAt(buildQueues, entities, releaseTile, coreResources);
          if (cancel.removedEntityId !== null) {
            entityLayer.removeEntity(cancel.removedEntityId);
          }
          if (!cancel.cancelled) {
            const ghosts = limitByResources(
              getBuildPreview(
                map,
                entities,
                getAllPlans(buildQueues),
                buildType,
                clicks.leftShift ? dragStartTile : null,
                releaseTile,
                buildRotation,
              ),
              coreResources,
              getAllPlans(buildQueues),
            );
            const droneId = selectedIds[0];
            if (droneId !== undefined) {
              const queue = buildQueues.get(droneId) ?? [];
              applyPlacePlans(queue, ghosts);
              buildQueues.set(droneId, queue);
            }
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
        } else if (droneToolState.mode === 'interact') {
          const startTile = clicks.leftShift ? dragStartTile : null;
          const targets = getActionTargets(entities, getAllPlans(buildQueues), 'repair', startTile, releaseTile);
          const droneId = selectedIds[0];
          if (droneId !== undefined && targets.length > 0) {
            const queue = buildQueues.get(droneId) ?? [];
            applyActionPlans(queue, targets, 'repair', buildQueues);
            buildQueues.set(droneId, queue);
          } else if (droneId !== undefined && getOreItem(map, entities, releaseTile) !== null) {
            const queue = buildQueues.get(droneId) ?? [];
            toggleMinePlan(queue, releaseTile);
            const drone = entities.find((entity) => entity.id === droneId);
            if (drone !== undefined && !queue.some((plan) => plan.action === 'mine')) {
              dropCargo(drone);
            }
            buildQueues.set(droneId, queue);
          }
          if (!clicks.leftShift) {
            droneToolState = exitDroneToolMode(droneToolState);
          }
        } else {
          const box = getSelectionRect(mouse.dragStartX, mouse.dragStartY, clicks.leftX, clicks.leftY);
          const unitsHit = getUnitsInScreenRect(entities, box, world);
          const isClick = isClickRelease(mouse.dragStartX, mouse.dragStartY, clicks.leftX, clicks.leftY);
          const cancel =
            unitsHit.length === 0 && isClick
              ? applyCancelPlanAt(buildQueues, entities, releaseTile, coreResources)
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
      droneToolState = exitDroneToolMode(droneToolState);
    } else if (clicks.escapePressed) {
      openSettings();
      clearMouseClicks(clicks);
      return;
    } else if (clicks.rightPressed && !isOverUi(clicks.rightX, clicks.rightY)) {
      const target = getMouseWorldPosition(clicks.rightX, clicks.rightY, world);
      applyMoveCommand(moveOrders, entities, selectedIds, target.x, target.y, map);
      cancelMining(buildQueues, entities, selectedIds);
    }
    clearMouseClicks(clicks);

    applyMoveOrders(entities, moveOrders, DRONE_SPEED, deltaSeconds);
    const removedBuildEntityIds: number[] = [];
    for (const site of applyBuildQueues(
      buildQueues,
      entities,
      moveOrders,
      map,
      DRONE_SPEED,
      deltaSeconds,
      removedBuildEntityIds,
      coreResources,
      isCheatMode(),
    )) {
      entityLayer.addEntity(
        site,
 getArt,
      );
    }
    glideUnits(entities, map, deltaSeconds);
    for (const removedId of removedBuildEntityIds) {
      entityLayer.removeEntity(removedId);
      conveyorItems.delete(removedId);
      drillAccumulators.delete(removedId);
    }
    entityLayer.updateViews(entities, map);

    updateDrills(entities, map, drillAccumulators, conveyorItems, deltaSeconds);
    updateSinkingItems(sinkingItems, deltaSeconds);
    updateConveyors(entities, conveyorItems, coreResources, deltaSeconds, sinkingItems);
    updateJunctions(entities, conveyorItems, coreResources, deltaSeconds, sinkingItems);
    updateRouters(entities, conveyorItems, deltaSeconds, coreResources);
    const powerGrid = updatePowerGrid(entities, isCheatMode(), map);
    const turretUpdate = updateTurrets(entities, deltaSeconds, bullets, nextBulletId, map);
    const bulletHits: BulletHit[] = [];
    const deadEnemyIds = [...turretUpdate.deadIds, ...updateBullets(bullets, entities, deltaSeconds, bulletHits, map)];
    for (const muzzle of turretUpdate.muzzles) {
      combatEffects.addMuzzle(muzzle);
    }
    for (const chain of turretUpdate.chains) {
      combatEffects.addChain(chain);
      for (const enemyId of chain.enemyIds) {
        entityLayer.flashEnemy(enemyId, 0.14);
      }
    }
    for (const hit of bulletHits) {
      combatEffects.addImpact(hit);
      entityLayer.flashEnemy(hit.enemyId, 0.12);
    }
    enemiesDefeated += deadEnemyIds.length;
    for (const deadEnemyId of deadEnemyIds) {
      entityLayer.removeEntity(deadEnemyId);
    }
    if (waveRuntime && waveTemplate) {
      if (!isWaveCompleted(waveRuntime)) {
        const countBeforeWave = entities.length;
        updateWave(
          waveTemplate,
          waveRuntime,
          entities,
          map,
          spawnNodeGroups,
          groupRuntimes,
          nodeGroupRuntimes,
          deltaSeconds,
        );
        const cycle = getWaveCycle(waveNumber, waveTemplates.length);
        for (let i = countBeforeWave; i < entities.length; i++) {
          applyCycleScaling(entities[i], cycle);
          entityLayer.addEntity(
            entities[i],
 getArt,
          );
        }
      } else {
        waveRuntime.interWaveAccumulator += deltaSeconds;
        if (waveRuntime.interWaveAccumulator >= waveTemplate.interWaveIntervalSeconds) {
          currentWaveIndex = getNextWaveIndex(currentWaveIndex, waveTemplates.length);
          waveNumber++;
          waveTemplate = getCycleWave(waveTemplates, currentWaveIndex, getWaveCycle(waveNumber, waveTemplates.length));
          waveRuntime = createWaveRuntime(waveTemplate);
          waveRuntime.waitingBeforeFirstWave = false;
          groupRuntimes.clear();
          nodeGroupRuntimes.clear();
        }
      }
    }

    for (const enemy of [...entities]) {
      if (isEnemyType(enemy.type) && entities.includes(enemy)) {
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
    entityLayer.updateAnimations(entities, deltaSeconds);
    drawConveyorItems(conveyorItemGraphics, entities, conveyorItems, itemIcons, sinkingItems);
    drawPowerLines(powerLineGraphics, powerGrid.links, entities);
    powerCoils.update(powerGrid.links, entities);
    drawBullets(bulletGraphics, bullets);
    combatEffects.draw(combatGraphics);
    combatEffects.update(deltaSeconds);
    nanoEffects.draw(nanoGraphics, entities, map, deltaSeconds);
    refillCheatResources();
    resourceCounter.update(coreResources, app.screen.width, app.screen.height);

    updateWaveHUD(waveHUD, waveTemplate, waveRuntime, waveNumber, getWaveCycle(waveNumber, waveTemplates.length));

    drawHealthBars(healthBars, entities, mouseWorld, visibleEnemyIds);
    updateMinimapEntities();
    drawSelectedUnits(selectedMarkers, entities, selectedIds);

    const planGhostList = getPlanGhosts(buildQueues);
    const planKey = getGhostsKey(planGhostList);
    if (planKey !== planGhostsKey) {
      drawBuildGhosts(
        planGhosts,
        planGhostList,
        BUILD_PLAN_ALPHA,
 getArt,
      );
      planGhostsKey = planKey;
    }
    let previewList: BuildGhost[] = [];
    if (mouseWorld !== null) {
      const draggingLine = mouse.leftDown && mouse.shiftDown && !isOverUi(mouse.dragStartX, mouse.dragStartY);
      const startTile = draggingLine ? dragStartTile : null;
      const endTile = getTileAt(mouseWorld.x, mouseWorld.y);
      if (droneToolState.mode === 'build' && droneToolState.selectedBuildType !== null) {
        previewList = limitByResources(
          getBuildPreview(
            map,
            entities,
            getAllPlans(buildQueues),
            droneToolState.selectedBuildType,
            startTile,
            endTile,
            buildRotation,
          ),
          coreResources,
          getAllPlans(buildQueues),
        );
      } else if (droneToolState.mode === 'deconstruct' || droneToolState.mode === 'interact') {
        previewList = getActionPreviewGhosts(
          entities,
          getAllPlans(buildQueues),
          droneToolState.mode === 'interact' ? 'repair' : 'deconstruct',
          startTile,
          endTile,
        );
        const first = previewList[0];
        if (droneToolState.mode === 'interact' && first?.valid === false && getOreItem(map, entities, endTile) !== null) {
          previewList = [{ ...first, valid: true, blockedTiles: [] }];
        }
      }
    }
    const costType = droneToolState.mode === 'build' ? droneToolState.selectedBuildType : null;
    if (costType !== null && mouseWorld !== null) {
      costTooltip.show(getBuildCost(costType, Math.max(1, previewList.length)), coreResources, mouse.x, mouse.y);
    } else {
      costTooltip.visible = false;
    }
    hoverPanel.show(
      selectedIds.length === 0 && mouseWorld !== null
        ? getHoverInfo(getTileAt(mouseWorld.x, mouseWorld.y), entities, map, conveyorItems, coreResources)
        : null,
      buildMenuLayout.panel,
    );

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
 getArt,
        true,
        entities,
        map,
      );
      previewGhostsKey = previewKey;
    }

    drawMinimapCameraRect(
      minimapCamera,
      getMinimapCameraRect(camera, app.screen.width, app.screen.height, map, minimapMaxSize, cameraZoom),
    );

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
    const fadedTypes = getUnaffordableTypes(menuItems, coreResources, getAllPlans(buildQueues));
    const buildMenuKey = `${app.screen.width}x${app.screen.height}:${droneToolState.mode}:${activeBuildType}:${fadedTypes}`;
    if (buildMenuKey !== buildMenuDrawnKey) {
      drawBuildMenu(
        buildMenu,
        buildMenuLayout,
        menuItems,
        activeBuildType,
        getArt,
        fadedTypes,
      );
      buildMenuDrawnKey = buildMenuKey;
    }
    const buildModeBarKey = `${app.screen.width}x${app.screen.height}:${droneToolState.mode}`;
    if (buildModeBarKey !== buildModeBarDrawnKey) {
      drawBuildModeBar(buildModeBar, buildModeBarLayout, droneToolState.mode);
      buildModeBarDrawnKey = buildModeBarKey;
    }

    const action = getMouseAction(mouse);
    if (action === 'DRAGGING' && droneToolState.mode === 'none' && !isOverUi(mouse.dragStartX, mouse.dragStartY)) {
      drawSelectionBox(selection, getSelectionRect(mouse.dragStartX, mouse.dragStartY, mouse.x, mouse.y));
    } else {
      drawSelectionBox(selection, null);
    }

    if (shouldTriggerGameOver(entities)) {
      finishGame('defeat');
    }
  });
}

void main().catch((error: unknown) => {
  console.error('Không thể khởi động game:', error);
  const message = error instanceof Error ? error.message : 'Lỗi không xác định.';
  const errorElement = document.createElement('p');
  errorElement.className = 'lobby-status';
  errorElement.setAttribute('role', 'alert');
  errorElement.textContent = `Không thể tải dữ liệu game: ${message}`;
  document.body.appendChild(errorElement);
});
