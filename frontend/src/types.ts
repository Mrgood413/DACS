export type GameMap = {
  width: number;
  height: number;
  tiles: Uint8Array;
};

export type ItemType = number;

export type Camera = {
  x: number;
  y: number;
};

export type Mouse = {
  x: number;
  y: number;
  inside: boolean;
  rightDown: boolean;
  leftDown: boolean;
  dragStartX: number;
  dragStartY: number;
  shiftDown: boolean;
};

export type Direction = {
  x: number;
  y: number;
};

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type MouseAction = 'NONE' | 'CLICK_PENDING' | 'DRAGGING';

export type CameraTarget = {
  x: number;
  y: number;
};

export type EnvironmentMap = {
  width: number;
  height: number;
  terrain: Uint8Array;
  wall: Uint8Array;
};

export type WallShape = 'stone';

export type WallAppearance = {
  shape: WallShape;
  color: number;
};

export type EntityGroup = 'Architecture' | 'Unit';

export type EnemyState = 'spawning' | 'entering' | 'seeking' | 'moving' | 'attacking';

export type EntityType = number;

export type EntityDefinition = {
  type: EntityType;
  width: number;
  height: number;
  group: EntityGroup;
  rotatable: boolean;
};

export type Entity = {
  id: number;
  type: EntityType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  hp: number;
  maxHp: number;
  constructing: boolean;
  ammo?: number;
  maxAmmo?: number;
  powerEfficiency?: number;
  /** Dây điện đã kéo tới khối này, giữ nguyên cho tới khi một đầu dây mất. */
  wires?: Wire[];
  storedItems?: number;
  inventory?: Map<ItemType, number>;
  working?: boolean;
  craftProgress?: number;
  burnSeconds?: number;
  laserCharge?: number;
  cooldown?: number;
  shotCount?: number;
  turretAimAngle?: number;
  routerInventory?: Map<ItemType, number>;
  routerExtra?: number;
  routerCooldowns?: number[];
  routerArrivals?: ConveyorItem[];
  junctionBuffers?: Map<number, ConveyorItem[]>;
  /** Item bộ lọc cho đi thẳng; không có là chưa chọn. */
  filterItem?: ItemType;
  /** Hướng rẽ (so với mặt trước) dành cho item khác kế tiếp. */
  sorterSide?: 1 | 3;
  powered?: boolean;
  enemyState?: EnemyState;
  enemyTargetId?: number;
  enemyPath?: Point[];
  enemyPathIndex?: number;
  enemyLastAttackTime?: number;
  enemyDamageScale?: number;
  enemyRadius?: number;
  enemyStuckSeconds?: number;
  enemySpawnNodeId?: number;
  enemySpawnDirection?: Point;
  enemyFacingAngle?: number;
  vx?: number;
  vy?: number;
  steered?: boolean;
  mineProgress?: number;
  cargoItem?: ItemType;
  cargoCount?: number;
  returning?: boolean;
  miningTile?: Point;
  work?: { action: 'build' | 'deconstruct' | 'repair'; targetId: number; x: number; y: number };
};

export type BulletStyle = 0 | 1 | 2;

export type Bullet = {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  targetId: number;
  damage: number;
  remainingDistance: number;
  style: BulletStyle;
};

export type ConveyorItem = {
  type: ItemType;
  progress: number;
  from?: number;
};

export type ConveyorItems = Map<number, ConveyorItem[]>;

export type DrillAccumulators = Map<number, number>;

export type CoreResources = Map<ItemType, number>;

export type Wire = { id: number; route?: Point[] };

export type PowerLink = {
  fromId: number;
  toId: number;
  active: boolean;
  route?: Point[];
};

export type PowerGridState = {
  links: PowerLink[];
  poweredEntityIds: Set<number>;
  totalGenerated: number;
  totalDemand: number;
};


export type Point = {
  x: number;
  y: number;
};

export type MouseClicks = {
  leftReleased: boolean;
  leftX: number;
  leftY: number;
  leftShift: boolean;
  rightPressed: boolean;
  rightX: number;
  rightY: number;
  escapePressed: boolean;
  rotateDelta: number;
};

export type MoveOrders = Map<number, Point>;

export type BuildMenuLayout = {
  panel: Rect;
  /** Các ô của trang đang xem. */
  slots: Rect[];
  /** Cột chỉ trang ở mép trái, mỗi trang một đoạn. */
  pageBars: Rect[];
  page: number;
};

export type DroneToolMode = 'none' | 'build' | 'deconstruct' | 'interact';

export type BuildPlanAction = 'build' | 'deconstruct' | 'repair' | 'mine';

export type BuildPlan = {
  type: EntityType;
  x: number;
  y: number;
  rotation: number;
  entityId: number | null;
  action?: BuildPlanAction;
};

export type BuildQueues = Map<number, BuildPlan[]>;

export type BuildGhost = {
  type: EntityType;
  x: number;
  y: number;
  rotation: number;
  valid: boolean;
  blockedTiles: Point[];
  action?: BuildPlanAction;
};

export type PlanCancelResult = {
  cancelled: boolean;
  removedEntityId: number | null;
};

export type LaneLayout = {
  corridorLeft: number;
  corridorRight: number;
  ironLane: Rect;
  copperLane: Rect;
  core: Point;
  drone: Point;
};
