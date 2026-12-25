import './lobby.css';
import { Container, Graphics } from 'pixi.js';
import {
  BORDER_COLOR,
  BUILD_PLAN_ALPHA,
  BUILD_PREVIEW_ALPHA,
  BUILDING_CORE,
  BUILDING_SORTER,
  CAMERA_ZOOM_DEFAULT,
  TILE_SIZE,
  UNIT_DRONE,
  ITEM_ICON_URLS,
  ITEM_TYPES,
  MAP_COMPLETE_SCREEN_SECONDS,
} from './config';
import type {
  BuildGhost,
  BuildMenuLayout,
  Camera,
  Point,
} from './types';
import { getTileAt } from './map/getTileAt';
import { getBuildPreview } from './building/getBuildPreview';
import { getActionPreviewGhosts } from './building/getActionPreview';
import { drawBuildGhosts } from './building/drawBuildGhosts';
import { drawHealthBars } from './building/drawHealthBars';
import { getAllPlans } from './building/getAllPlans';
import { getPlanGhosts } from './building/getPlanGhosts';
import { getGhostsKey } from './building/getGhostsKey';
import { getBuildableTypes } from './entity/getBuildableTypes';
import { BUILD_PAGE_SIZE, getBuildMenuLayout, getBuildPage } from './buildMenu/getBuildMenuLayout';
import { getBuildMenuSlotAt } from './buildMenu/getBuildMenuSlotAt';
import { drawBuildMenu, drawItemMenu } from './buildMenu/drawBuildMenu';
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
import { loadMap } from './api/gameMap';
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
import { createStartingEntities } from './entity/createStartingEntities';
import { getEntityCenter } from './entity/getEntityCenter';
import { drawEntities } from './entity/drawEntities';
import { drawTerrainSprites, TERRAIN_TEXTURE_URLS } from './render/drawTerrainSprites';
import { ENV_WALL_TEXTURE_URLS, loadArtTextures, loadTextureMap } from './render/loadGameTextures';
import { createResourceCounter } from './hud/createResourceCounter';
import { ART_KEYS, getItemArtKey } from './render/buildingArt';
import { CombatEffects } from './render/combatEffects';
import {
  drawCoreIntroEffects,
  getCoreIntroPose,
  getIntroCamera,
  INTRO_LANDING_AT,
  INTRO_SEQUENCE_SECONDS,
} from './render/coreIntro';
import { NanoEffects } from './render/nanoEffects';
import { PixelLayer } from './render/pixelLayer';
import { drawBullets } from './logistics/drawBullets';
import type { SimEvents } from './sim/gameState';
import { getOreItem, hasRepairAt } from './building/mining';
import { getBuildCost, getUnaffordableTypes, limitByResources } from './building/buildCost';
import { CostTooltip } from './building/costTooltip';
import { getHoverInfo } from './hud/getHoverInfo';
import { HoverPanel } from './hud/hoverPanel';
import { drawConveyorItems } from './logistics/drawConveyorItems';
import { drawPowerLines, PowerCoilLayer } from './logistics/drawPowerLines';
import { computePowerGrid, isPowerBuilding } from './logistics/updatePowerGrid';
import type { PowerGridState } from './types';
import { createWaveHUD, layoutWaveHUD, updateWaveHUD } from './hud/createWaveHUD';
import { getHudLayout } from './hud/getHudLayout';
import { createSettingsButton } from './hud/createSettingsButton';
import { createSettingsModal } from './hud/createSettingsModal';
import { createResultModal, type ResultKind, type ResultStats } from './hud/createResultModal';
import type { MapScore } from './match/matchProgress';
import { getToken } from './api/auth';
import { createGameConnection, type ServerMessage } from './net/gameConnection';
import { applySnapshot, createClientMirror, resetClientMirror, smoothMovers } from './sim/clientMirror';
import { hasPlanAt } from './sim/commands';
import { createLobbyUI, type MatchStart } from './ui/createLobbyUI';

const INTRO_MASK_MARGIN = 1024;

export async function main(): Promise<void> {
  let worldReady = false;
  let requestWorld = (): void => {};
  const worldRequested = new Promise<void>((resolve) => {
    requestWorld = resolve;
  });
  let hasStarted = false;
  let startIntro = (): void => {};
  let currentStart: MatchStart = { mode: 'endless', mapId: 'map-1' };
  let mapIndex = 0;
  let mapCount = 1;
  let mapScores: MapScore[] = [];
  let matchElapsedSeconds = 0;
  const lobbyUI = createLobbyUI((start) => {
    currentStart = start;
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

  if (new URLSearchParams(window.location.search).has('testOutcome')) {
    requestWorld();
  }
  await worldRequested;
  let currentMap = await loadMap(currentStart.mapId);
  let map = currentMap.gameMap.environment;
  const app = await createApp();

  const [artTextures, wallTextures, terrainTextures, itemIcons] = await Promise.all([
    loadArtTextures(),
    loadTextureMap(ENV_WALL_TEXTURE_URLS),
    loadTextureMap(TERRAIN_TEXTURE_URLS),
    loadTextureMap(ITEM_ICON_URLS),
  ]);
  for (const [item, texture] of itemIcons) {
    artTextures.set(getItemArtKey(item), texture);
  }
  const getArt = (key: string) => artTextures.get(key);

  const world = new Container();
  // Nền không đổi trong trận: tách nhóm vẽ riêng để không phải gom lại hàng chục nghìn ô mỗi khung hình.
  const groundLayer = new Container({ isRenderGroup: true });
  const borderLayer = new Container();
  world.addChild(groundLayer);
  const powerLineGraphics = new Graphics();
  const introBackGraphics = new Graphics();
  world.addChild(powerLineGraphics, introBackGraphics);
  const mirror = createClientMirror();
  resetClientMirror(mirror, createStartingEntities(currentMap.gameMap.corePosition));
  const entities = mirror.entities;
  const entityLayer = drawEntities(entities, getArt);
  const entityMapMask = new Graphics();
  const setEntityMapMask = (margin: number): void => {
    entityMapMask
      .clear()
      .rect(-margin, -margin, map.width * TILE_SIZE + margin * 2, map.height * TILE_SIZE + margin * 2)
      .fill(0xffffff);
  };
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
  world.addChild(conveyorItemGraphics, entityLayer.glassLayer);
  const pixelLayer = new PixelLayer();
  world.addChild(pixelLayer);
  const bulletGraphics = new Graphics();
  const combatEffects = new CombatEffects();
  const combatGraphics = new Graphics();
  pixelLayer.content.addChild(bulletGraphics, combatGraphics);
  const nanoGraphics = new Graphics();
  const nanoEffects = new NanoEffects();
  world.addChild(nanoGraphics);
  const healthBars = new Graphics();
  world.addChild(healthBars);
  const selectedMarkers = new Graphics();
  world.addChild(selectedMarkers);
  world.addChild(borderLayer);
  app.stage.addChild(world);

  async function showMap(mapId: string): Promise<void> {
    const next = await loadMap(mapId);
    const terrain = await drawTerrainSprites(next.gameMap.environment);
    currentMap = next;
    map = next.gameMap.environment;
    for (const layer of [groundLayer, borderLayer]) {
      for (const child of layer.removeChildren()) {
        child.destroy({ children: true });
      }
    }
    groundLayer.addChild(
      terrain,
      drawEnvironmentWalls(
        map,
        (wallId) => wallTextures.get(wallId),
        (terrainId) => terrainTextures.get(terrainId),
      ),
    );
    borderLayer.addChild(drawMapBorder(map));
    entityLayer.setMapBounds(map.width, map.height);
    setEntityMapMask(0);
  }
  await showMap(currentStart.mapId);

  const selection = new Graphics();
  app.stage.addChild(selection);

  const minimap = new Container();
  const minimapFrame = new Graphics();
  const minimapContent = new Container();
  const minimapMapContainer = new Container();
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

  const conveyorItems = mirror.conveyorItems;
  const sinkingItems = mirror.sinkingItems;
  const coreResources = mirror.coreResources;
  const bullets = mirror.bullets;
  const buildQueues = mirror.buildQueues;
  const searchParams = new URLSearchParams(window.location.search);

  function createInitialWave(): void {
    mirror.wave = { number: 0, countdown: Math.ceil(currentMap.script.firstWaveSeconds) };
  }
  createInitialWave();

  function refreshWaveHUD(): void {
    updateWaveHUD(waveHUD, {
      mode: currentStart.mode,
      mapName: currentMap.id,
      mapIndex,
      mapCount,
      waveEnd: currentMap.script.waveEnd,
      wave: mirror.wave,
      score: mirror.score,
    });
  }
  const buildableTypes = getBuildableTypes();

  let hudLayout = getHudLayout(app.screen.width, app.screen.height);
  let minimapMaxSize = Math.max(80, Math.min(hudLayout.mapRect.width, hudLayout.mapRect.height) - 8);
  let minimapScale = getMinimapScale(map, minimapMaxSize);
  let minimapOffsetX = 0;
  let minimapOffsetY = 0;

  const waveHUD = createWaveHUD(hudLayout.mapRect.width, hudLayout.mapRect.height, hudLayout.waveRect, hudLayout.scale);
  app.stage.addChild(waveHUD);

  let droneToolState = createDroneToolState();
  let buildMenuPage = 0;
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
      child.destroy({ children: true });
    }
    minimapMapContainer.addChild(drawMinimap(map, minimapMaxSize));
    minimapContent.position.set(minimapOffsetX, minimapOffsetY);
    updateMinimapEntities();

    layoutWaveHUD(waveHUD, hudLayout.waveRect, hudLayout.scale);
    buildMenuLayout = getBuildMenuLayout(
      droneToolState.mode === 'build' ? buildableTypes.length : 0,
      screenWidth,
      screenHeight,
      buildMenuPage,
    );
    buildModeBarLayout = getBuildModeBarLayout(buildMenuLayout.panel, hudLayout.scale);
    lastHudScreenKey = `${screenWidth}x${screenHeight}`;
  }

  function updateMinimapEntities(): void {
    drawMinimapEntities(minimapEntities, entities, TILE_SIZE * minimapScale);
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

  function getMenuLayout(): BuildMenuLayout {
    if (openSorterId !== null) {
      return { ...getBuildMenuLayout(ITEM_TYPES.length, app.screen.width, app.screen.height), pageBars: [] };
    }
    const itemCount = droneToolState.mode === 'build' ? buildableTypes.length : 0;
    return getBuildMenuLayout(itemCount, app.screen.width, app.screen.height, buildMenuPage);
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
  /** Bộ lọc đang mở bảng chọn item. */
  let openSorterId: number | null = null;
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
  let waitingForServer = false;
  let nextMapId: string | null = null;
  let nextMapTimer = 0;
  let nextMapSnapshot: Extract<ServerMessage, { t: 'snap' }> | null = null;
  let quitting = false;
  let overResolver: (() => void) | null = null;
  let serverCheat = false;
  let powerLinks: PowerGridState['links'] = [];
  let powerKey = '';
  let lastViewSentAt = 0;
  let lastViewKey = '';
  document.body.dataset.state = 'playing';

  let introSeconds: number | null = null;

  function renderIntro(seconds: number): void {
    const core = entities.find((entity) => entity.type === BUILDING_CORE);
    if (core === undefined) {
      return;
    }
    const landingSeconds = seconds - INTRO_LANDING_AT;
    const pose = getCoreIntroPose(landingSeconds);
    const center = getEntityCenter(core);
    const view = getIntroCamera(
      seconds,
      center,
      map.width * TILE_SIZE,
      map.height * TILE_SIZE,
      app.screen.width,
      app.screen.height,
    );
    camera = { x: view.x, y: view.y };
    cameraZoom = view.zoom;
    applyCamera(world, camera, app.screen.width, app.screen.height, cameraZoom);
    world.x += pose.shakeX * cameraZoom;
    world.y += pose.shakeY * cameraZoom;
    entityLayer.updateViews(entities, map);
    entityLayer.applyCoreIntro(entities, pose);
    drawCoreIntroEffects(introBackGraphics, center.x, center.y, landingSeconds);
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
    connection.begin();
  }

  function beginIntroAnimation(): void {
    waitingForServer = false;
    introSeconds = 0;
    setEntityMapMask(INTRO_MASK_MARGIN);
    renderIntro(0);
  }

  function showNotice(message: string): void {
    const notice = document.createElement('p');
    notice.className = 'lobby-status';
    notice.setAttribute('role', 'alert');
    notice.textContent = message;
    notice.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:1000;margin:0';
    document.body.appendChild(notice);
    window.setTimeout(() => notice.remove(), 6000);
  }

  async function connectToServer(): Promise<void> {
    const { mode, mapId } = currentStart;
    try {
      if (currentMap.id !== mapId) {
        await showMap(mapId);
        if (!hasStarted) {
          return;
        }
        resetGame();
        waitingForServer = true;
        settingsButton.element.style.display = 'inline-flex';
      }
      if (!connection.isOpen) {
        await connection.open();
      }
      connection.start(getToken(), mode, mapId);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Không kết nối được tới máy chủ game.');
      await returnToLobby();
    }
  }

  startIntro = () => {
    settingsButton.element.style.display = 'inline-flex';
    introSeconds = null;
    waitingForServer = true;
    healthBars.clear();
    selectedMarkers.clear();
    void connectToServer();
  };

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
    connection.pause();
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
    if (introSeconds === null && !waitingForServer) {
      connection.resume();
    }
    settingsModal.hide();
    settingsButton.setActive(false);
    setHudDimmed(false);
    if (gameOutcome === 'playing') {
      document.body.dataset.state = 'playing';
    }
    clearTransientInputAndOverlays();
    app.canvas.focus?.();
  }

  function getLocalStats(): ResultStats {
    return {
      waveReached: mirror.wave?.number ?? 0,
      score: null,
      enemiesDefeated: mirror.defeated,
      durationSeconds: Math.floor(mirror.elapsed || matchElapsedSeconds),
      mapScores,
    };
  }

  function finishGame(
    outcome: 'defeat' | 'victory',
    stats: ResultStats,
    saveText: string,
    kind: ResultKind = outcome,
  ): void {
    if (gameOutcome !== 'playing') {
      return;
    }
    window.clearTimeout(nextMapTimer);
    isSettingsOpen = false;
    settingsModal.hide();
    settingsButton.setActive(false);
    settingsButton.element.style.display = 'none';
    setHudDimmed(false);

    gameOutcome = outcome;
    document.body.dataset.state = 'gameover';
    clearTransientInputAndOverlays();
    resultModal.show(kind, stats, saveText);
  }

  function handleOver(message: Extract<ServerMessage, { t: 'over' }>): void {
    if (quitting) {
      overResolver?.();
      return;
    }
    const saveText =
      message.save === 'saved'
        ? 'Đã lưu kết quả.'
        : message.save === 'cheat'
          ? 'Chế độ cheat: kết quả không được lưu.'
          : message.save === 'guest'
            ? 'Đăng nhập để được tính điểm vào bảng xếp hạng.'
            : message.save === 'error'
              ? `Không thể lưu kết quả: ${message.message}`
              : '';
    finishGame(message.outcome, message.stats, saveText);
  }

  function handleSnapshot(snapshot: Extract<ServerMessage, { t: 'snap' }>): void {
    if (gameOutcome !== 'playing' || !hasStarted) {
      return;
    }
    if (nextMapId !== null) {
      nextMapSnapshot = snapshot;
      return;
    }
    const changes = applySnapshot(mirror, snapshot);
    if (changes.cleared) {
      entityLayer.clear();
    }
    for (const removedId of changes.removedIds) {
      entityLayer.removeEntity(removedId);
    }
    for (const entity of changes.added) {
      entityLayer.addEntity(entity, getArt);
    }
    if (document.hidden) {
      mirror.sinkingItems.length = 0;
    } else {
      showCombatEvents(snapshot.events);
    }
    if (snapshot.full && waitingForServer) {
      refreshWaveHUD();
      beginIntroAnimation();
    }
  }

  function showCombatEvents(events: SimEvents): void {
    for (const muzzle of events.muzzles) {
      combatEffects.addMuzzle(muzzle);
    }
    for (const chain of events.chains) {
      combatEffects.addChain(chain);
      for (const enemyId of chain.enemyIds) {
        entityLayer.flashEnemy(enemyId, 0.14);
      }
    }
    for (const hit of events.hits) {
      combatEffects.addImpact(hit);
      entityLayer.flashEnemy(hit.enemyId, 0.12);
    }
    for (const turretId of events.charges) {
      combatEffects.addCharge(turretId);
    }
    for (const beam of events.beams) {
      combatEffects.addBeam(beam);
      for (const enemyId of beam.enemyIds) {
        entityLayer.flashEnemy(enemyId, 0.14);
      }
    }
    for (const explosion of events.destroyed) {
      combatEffects.addExplosion(explosion);
    }
  }

  function handleMapCompleted(message: Extract<ServerMessage, { t: 'map' }>): void {
    if (quitting || gameOutcome !== 'playing' || !hasStarted) {
      return;
    }
    nextMapId = message.mapId;
    mapIndex = message.mapIndex;
    mapScores = [...mapScores, message.completed];
    closeSettings();
    clearTransientInputAndOverlays();
    settingsButton.element.style.display = 'none';
    resultModal.show(
      'map',
      { ...getLocalStats(), score: message.completed.score, mapScores: [message.completed] },
      '',
      message.mapId,
    );
    nextMapTimer = window.setTimeout(() => void continueToNextMap(), MAP_COMPLETE_SCREEN_SECONDS * 1000);
  }

  async function continueToNextMap(): Promise<void> {
    const mapId = nextMapId;
    resultModal.hide();
    if (mapId === null) {
      return;
    }
    try {
      await showMap(mapId);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Không thể tải map.');
      await returnToLobby();
      return;
    }
    const snapshot = nextMapSnapshot;
    if (gameOutcome !== 'playing' || !hasStarted || snapshot === null) {
      return;
    }
    const progress = { mapIndex, mapCount, mapScores, serverCheat };
    resetGame();
    ({ mapIndex, mapCount, mapScores, serverCheat } = progress);
    settingsButton.element.style.display = 'inline-flex';
    waitingForServer = true;
    handleSnapshot(snapshot);
  }

  function handleServerMessage(message: ServerMessage): void {
    switch (message.t) {
      case 'ready':
        serverCheat = message.cheat;
        mapCount = message.mapCount;
        break;
      case 'snap':
        handleSnapshot(message);
        break;
      case 'map':
        handleMapCompleted(message);
        break;
      case 'over':
        handleOver(message);
        break;
      case 'error':
        showNotice(message.message);
        void returnToLobby();
        break;
    }
  }

  function handleConnectionClosed(): void {
    if (quitting || !hasStarted || gameOutcome !== 'playing') {
      return;
    }
    if (waitingForServer) {
      showNotice('Mất kết nối tới máy chủ game.');
      void returnToLobby();
      return;
    }
    finishGame('defeat', getLocalStats(), 'Trận được tính là thua.', 'disconnected');
  }

  const connection = createGameConnection(handleServerMessage, handleConnectionClosed);

  function resetGame(): void {
    entityLayer.clear();
    resetClientMirror(mirror, createStartingEntities(currentMap.gameMap.corePosition));
    createInitialWave();
    for (const entity of entities) {
      entityLayer.addEntity(entity, getArt);
    }
    combatEffects.clear();
    combatEffects.draw(combatGraphics);
    powerCoils.update([], []);
    powerLinks = [];
    powerKey = '';
    matchElapsedSeconds = 0;
    serverCheat = false;
    waitingForServer = false;
    window.clearTimeout(nextMapTimer);
    nextMapId = null;
    nextMapSnapshot = null;
    mapIndex = 0;
    mapCount = 1;
    mapScores = [];
    introSeconds = null;
    introBackGraphics.clear();
    setEntityMapMask(0);

    selectedIds = [];
    openSorterId = null;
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
    drawHealthBars(healthBars, entities, null);
    drawSelectedUnits(selectedMarkers, entities, selectedIds);
    resourceCounter.update(coreResources, app.screen.width, app.screen.height);
    refreshWaveHUD();
    drawMinimapCameraRect(
      minimapCamera,
      getMinimapCameraRect(camera, app.screen.width, app.screen.height, map, minimapMaxSize, cameraZoom),
    );
    drawBuildMenu(buildMenu, buildMenuLayout, [], null);
    drawBuildModeBar(buildModeBar, buildModeBarLayout, droneToolState.mode);

    isSettingsOpen = false;
    settingsModal.hide();
    settingsButton.setActive(false);
    settingsButton.element.style.display = 'none';
    settingsButton.updateLayout(app.screen.width, app.screen.height);
    setHudDimmed(false);

    resultModal.hide();
    gameOutcome = 'playing';
    document.body.dataset.state = 'playing';
    clearTransientInputAndOverlays();
    app.canvas.focus?.();
  }

  async function returnToLobby(): Promise<void> {
    quitting = true;
    if (gameOutcome === 'playing' && hasStarted && connection.isOpen && !waitingForServer) {
      await new Promise<void>((resolve) => {
        overResolver = resolve;
        connection.quit();
        window.setTimeout(resolve, 3000);
      });
    }
    connection.close();
    overResolver = null;
    resetGame();
    hasStarted = false;
    quitting = false;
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
  const resultModal = createResultModal(() => void returnToLobby());
  document.body.append(
    settingsButton.element,
    settingsModal.element,
    resultModal.element,
  );

  rebuildMinimapAndHudLayout(app.screen.width, app.screen.height);
  settingsButton.updateLayout(app.screen.width, app.screen.height);
  settingsButton.element.style.display = 'none';
  resourceCounter.update(coreResources, app.screen.width, app.screen.height);
  refreshWaveHUD();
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
    lobbyUI.hide();
    matchElapsedSeconds = 60;
    if (testOutcome === 'defeat' && entities[0] !== undefined) {
      entities[0].hp = 0;
    }
    applyCamera(world, camera, app.screen.width, app.screen.height, cameraZoom);
    entityLayer.updateViews(entities, map);
    drawHealthBars(healthBars, entities, null);
    resourceCounter.update(coreResources, app.screen.width, app.screen.height);
    refreshWaveHUD();
    drawMinimapCameraRect(
      minimapCamera,
      getMinimapCameraRect(camera, app.screen.width, app.screen.height, map, minimapMaxSize, cameraZoom),
    );
    finishGame(testOutcome, getLocalStats(), '');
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

    if (waitingForServer || nextMapId !== null) {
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
      if (introSeconds < INTRO_SEQUENCE_SECONDS) {
        buildModeBar.visible = false;
        renderIntro(introSeconds);
        return;
      }
      finishIntro();
    }
    matchElapsedSeconds = mirror.elapsed;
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
    const isChoosing = toolHotkeys.buildPressed || toolHotkeys.menuX !== 0 || toolHotkeys.menuY !== 0;
    droneToolState = stepBuildSelection(droneToolState, buildableTypes, toolHotkeys.menuX, toolHotkeys.menuY);
    clearToolHotkeys(toolHotkeys);
    if (isChoosing && droneToolState.selectedBuildType !== null) {
      buildMenuPage = getBuildPage(buildableTypes.indexOf(droneToolState.selectedBuildType));
    }
    if (droneToolState.mode === 'build' && clicks.rotateDelta !== 0 && isPointInRect(buildMenuLayout.panel, mouse.x, mouse.y)) {
      const lastPage = getBuildPage(buildableTypes.length - 1);
      buildMenuPage = Math.max(0, Math.min(lastPage, buildMenuPage + Math.sign(clicks.rotateDelta)));
      clicks.rotateDelta = 0;
    }

    if (droneToolState.mode !== 'none' || !entities.some((entity) => entity.id === openSorterId)) {
      openSorterId = null;
    }
    buildMenuLayout = getMenuLayout();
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
          const type = slot === null ? undefined : buildableTypes[buildMenuPage * BUILD_PAGE_SIZE + slot];
          if (type !== undefined) {
            droneToolState = selectBuildTypeInMenu(droneToolState, type);
          }
        } else if (openSorterId !== null) {
          const slot = getBuildMenuSlotAt(buildMenuLayout, clicks.leftX, clicks.leftY);
          if (slot !== null) {
            const item = ITEM_TYPES[slot];
            const current = entities.find((entity) => entity.id === openSorterId)?.filterItem;
            connection.command({ kind: 'setFilter', sorterId: openSorterId, item: item === current ? null : item });
          }
        }
      } else if (!isOverUi(mouse.dragStartX, mouse.dragStartY)) {
        const releaseWorld = getMouseWorldPosition(clicks.leftX, clicks.leftY, world);
        const releaseTile = getTileAt(releaseWorld.x, releaseWorld.y);
        if (droneToolState.mode === 'build' && droneToolState.selectedBuildType !== null) {
          const droneId = selectedIds[0];
          const cancelling = !clicks.leftShift && hasPlanAt(buildQueues, releaseTile);
          if (droneId !== undefined) {
            connection.command({
              kind: 'build',
              droneId,
              buildType: droneToolState.selectedBuildType,
              rotation: buildRotation,
              shift: clicks.leftShift,
              dragStart: dragStartTile,
              release: releaseTile,
            });
          }
          if (!cancelling && !clicks.leftShift) {
            droneToolState = exitDroneToolMode(droneToolState);
          }
        } else if (droneToolState.mode === 'deconstruct' || droneToolState.mode === 'interact') {
          const droneId = selectedIds[0];
          if (droneId !== undefined) {
            connection.command({
              kind: droneToolState.mode,
              droneId,
              shift: clicks.leftShift,
              dragStart: dragStartTile,
              release: releaseTile,
            });
          }
          if (!clicks.leftShift) {
            droneToolState = exitDroneToolMode(droneToolState);
          }
        } else {
          const box = getSelectionRect(mouse.dragStartX, mouse.dragStartY, clicks.leftX, clicks.leftY);
          const unitsHit = getUnitsInScreenRect(entities, box, world);
          const isClick = isClickRelease(mouse.dragStartX, mouse.dragStartY, clicks.leftX, clicks.leftY);
          const cancelling = unitsHit.length === 0 && isClick && hasPlanAt(buildQueues, releaseTile);
          // Xây xong drone hay đậu ngay trên bộ lọc: drone đó đang được chọn rồi thì bấm là mở bộ lọc.
          const sorter =
            isClick && unitsHit.every((id) => selectedIds.includes(id))
              ? entities.find(
                  (entity) =>
                    entity.type === BUILDING_SORTER &&
                    !entity.constructing &&
                    entity.x === releaseTile.x &&
                    entity.y === releaseTile.y,
                )
              : undefined;
          openSorterId = null;
          if (cancelling) {
            connection.command({ kind: 'cancelAt', tile: releaseTile });
          } else if (sorter !== undefined) {
            openSorterId = sorter.id;
          } else {
            selectedIds = unitsHit;
          }
        }
      }
    }
    if (droneToolState.mode !== 'none' && (clicks.escapePressed || clicks.rightPressed)) {
      droneToolState = exitDroneToolMode(droneToolState);
    } else if (clicks.escapePressed && openSorterId !== null) {
      openSorterId = null;
    } else if (clicks.escapePressed) {
      openSettings();
      clearMouseClicks(clicks);
      return;
    } else if (clicks.rightPressed && !isOverUi(clicks.rightX, clicks.rightY)) {
      const target = getMouseWorldPosition(clicks.rightX, clicks.rightY, world);
      if (selectedIds.length > 0) {
        connection.command({ kind: 'move', ids: [...selectedIds], x: target.x, y: target.y });
      }
    }
    clearMouseClicks(clicks);

    smoothMovers(mirror, deltaSeconds);
    entityLayer.updateViews(entities, map);
    entityLayer.updateAnimations(entities, deltaSeconds);
    drawConveyorItems(conveyorItemGraphics, entities, conveyorItems, itemIcons, sinkingItems);
    const nextPowerKey = entities
      .filter((entity) => !entity.constructing && isPowerBuilding(entity.type))
      .map((entity) => `${entity.id}:${entity.powered ? 1 : 0}:${entity.working ? 1 : 0}:${entity.hp > 0 ? 1 : 0}:${JSON.stringify(entity.wires)}`)
      .join(',');
    if (nextPowerKey !== powerKey) {
      powerKey = nextPowerKey;
      const grid = computePowerGrid(entities, map).state;
      if (serverCheat) {
        for (const link of grid.links) {
          link.active = true;
        }
      }
      powerLinks = grid.links;
    }
    drawPowerLines(powerLineGraphics, powerLinks, entities);
    powerCoils.update(powerLinks, entities);
    drawBullets(bulletGraphics, bullets);
    combatEffects.draw(combatGraphics, entities);
    pixelLayer.draw(app.renderer, camera, cameraZoom, bullets.length === 0 && combatEffects.size === 0);
    combatEffects.update(deltaSeconds);
    nanoEffects.draw(nanoGraphics, entities, map, deltaSeconds);
    resourceCounter.update(coreResources, app.screen.width, app.screen.height);

    refreshWaveHUD();

    drawHealthBars(healthBars, entities, mouseWorld);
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
        if (
          droneToolState.mode === 'interact' &&
          first?.valid === false &&
          (getOreItem(map, entities, endTile) !== null || (startTile === null && hasRepairAt(buildQueues, endTile)))
        ) {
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
      selectedIds.length === 0 && openSorterId === null && mouseWorld !== null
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
    buildMenuLayout = getMenuLayout();
    buildModeBarLayout = getBuildModeBarLayout(buildMenuLayout.panel, hudLayout.scale);

    const activeBuildType = droneToolState.mode === 'build' ? droneToolState.selectedBuildType : null;
    const menuItems = droneToolState.mode === 'build' ? buildableTypes : [];
    const fadedTypes = getUnaffordableTypes(menuItems, coreResources, getAllPlans(buildQueues));
    const openSorter = entities.find((entity) => entity.id === openSorterId);
    const buildMenuKey = `${app.screen.width}x${app.screen.height}:${droneToolState.mode}:${buildMenuPage}:${activeBuildType}:${fadedTypes}:${openSorterId}:${openSorter?.filterItem}`;
    if (buildMenuKey !== buildMenuDrawnKey && openSorter !== undefined) {
      drawItemMenu(buildMenu, buildMenuLayout, ITEM_TYPES, openSorter.filterItem, itemIcons);
      buildMenuDrawnKey = buildMenuKey;
    } else if (buildMenuKey !== buildMenuDrawnKey) {
      drawBuildMenu(
        buildMenu,
        buildMenuLayout,
        menuItems.slice(buildMenuPage * BUILD_PAGE_SIZE, (buildMenuPage + 1) * BUILD_PAGE_SIZE),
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

    const nowMs = performance.now();
    if (nowMs - lastViewSentAt > 250) {
      lastViewSentAt = nowMs;
      const tilePx = TILE_SIZE * cameraZoom;
      const view = {
        x: Math.floor(camera.x / TILE_SIZE - app.screen.width / 2 / tilePx),
        y: Math.floor(camera.y / TILE_SIZE - app.screen.height / 2 / tilePx),
        w: Math.ceil(app.screen.width / tilePx) + 1,
        h: Math.ceil(app.screen.height / tilePx) + 1,
      };
      const viewKey = `${view.x},${view.y},${view.w},${view.h}`;
      if (viewKey !== lastViewKey) {
        lastViewKey = viewKey;
        connection.sendView(view);
      }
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
