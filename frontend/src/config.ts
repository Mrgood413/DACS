import type { Point } from './types';

/** Số ô theo chiều ngang của map. */
export const MAP_WIDTH = 100;
/** Số ô theo chiều dọc của map. */
export const MAP_HEIGHT = 100;
/** Kích thước một ô, tính bằng pixel. */
export const TILE_SIZE = 32;
/** Bán kính tầm nhìn của mỗi công trình và đơn vị đồng minh (ô map). */
export const LINE_OF_SIGHT_RANGE = 10;
/** Tên người chơi bật chế độ cheat (không phân biệt hoa thường). */
export const CHEAT_PLAYER_NAME = 'cheat';
/** Chế độ cheat: kho nhà chính luôn được nạp lại về mức này cho mỗi loại tài nguyên. */
export const CHEAT_RESOURCE_AMOUNT = 999999;
/** Độ đục của màn sương phủ trên địa hình chưa nhìn thấy. */
export const VISIBILITY_SHADE_ALPHA = 0.78;

/**
 * Bố cục map: hai bên trái/phải phủ kín tường đá, giữa là hành lang cỏ không có tường.
 * Đáy hành lang có 2 làn quặng đối diện nhau (sắt bên trái, đồng bên phải); phía trên làn quặng là nhà chính và drone.
 */
/** Bề rộng hành lang không có tường ở giữa map (số ô). */
export const CORRIDOR_WIDTH = 24;
/** Làn quặng: bề rộng và chiều dài (số ô). */
export const ORE_LANE_WIDTH = 3;
export const ORE_LANE_LENGTH = 14;
/** Khoảng cách từ làn quặng tới tường hai bên hành lang (số ô). */
export const ORE_LANE_WALL_GAP = 2;
/** Khoảng cách từ đáy làn quặng tới mép dưới map (số ô). */
export const ORE_LANE_BOTTOM_MARGIN = 4;
/** Khoảng cách từ đỉnh làn quặng lên tới đáy nhà chính (số ô). */
export const CORE_GAP_ABOVE_LANES = 4;
/** Khoảng cách từ đỉnh nhà chính lên tới drone (số ô). */
export const DRONE_GAP_ABOVE_CORE = 2;

/** Mã loại ô: cỏ. */
export const TILE_GRASS = 1;
/** Màu của từng loại ô. */
export const TILE_COLORS: Record<number, number> = {
  [TILE_GRASS]: 0x76b947,
};
/** Màu dùng cho loại ô không có trong TILE_COLORS (hồng tím để dễ nhận ra lỗi). */
export const UNKNOWN_TILE_COLOR = 0xff00ff;

/** Màu và độ dày đường lưới giữa các ô. */
export const GRID_LINE_COLOR = 0x62a03a;
export const GRID_LINE_WIDTH = 1;

/** Màu và độ dày đường viền quanh mép map. */
export const BORDER_COLOR = 0xffd37f;
export const BORDER_WIDTH = 4;

/** Màu nền bên ngoài map. */
export const BACKGROUND_COLOR = 0x161616;

/** Tốc độ camera, tính bằng pixel mỗi giây. */
export const CAMERA_SPEED = 600;
/** Mức thu phóng camera mặc định, nhỏ nhất (zoom out), lớn nhất (zoom in) và hệ số mỗi nấc lăn chuột. */
export const CAMERA_ZOOM_DEFAULT = 1;
export const CAMERA_ZOOM_MIN = 0.4;
export const CAMERA_ZOOM_MAX = 2.5;
export const CAMERA_ZOOM_STEP = 1.15;

/** Khoảng cách (pixel) tính từ mép màn hình: chuột vào vùng này thì camera chạy về hướng mép đó. */
export const EDGE_SCROLL_MARGIN = 24;

/** Cạnh dài nhất của minimap (pixel). */
export const MINIMAP_SIZE = 200;
/** Khoảng cách từ minimap tới góc trên-trái màn hình (pixel). */
export const MINIMAP_MARGIN = 10;
/** Màu nền khung minimap. */
export const MINIMAP_BACKGROUND_COLOR = 0x000000;
/** Màu khung camera vẽ trên minimap. */
export const MINIMAP_CAMERA_COLOR = 0xffffff;

/** Màu hộp chọn khi giữ chuột trái kéo. */
export const SELECTION_COLOR = 0x6ecdff;
/** Độ trong suốt phần tô bên trong hộp chọn (0 = trong suốt hẳn, 1 = đặc). */
export const SELECTION_FILL_ALPHA = 0.15;

/** Ngưỡng (pixel): kéo xa hơn mức này tính là kéo chọn, chưa tới mức này tính là click. */
export const SELECTION_DRAG_THRESHOLD = 5;

/** Màu khung đánh dấu đơn vị đang được chọn. */
export const UNIT_SELECTED_COLOR = 0x7cff6b;
/** Tốc độ bay của drone (ô mỗi giây). */
export const DRONE_SPEED = 6;

/** Số pixel của ảnh gốc ứng với 1 ô (ảnh lấy từ Mindustry: 1 ô = 8 px). Dùng khi vẽ ảnh giữ đúng tỉ lệ gốc. */
export const SOURCE_PIXELS_PER_TILE = 8;

/** Menu xây dựng (góc dưới-phải, hiện khi đang chọn drone) — bố cục giống Mindustry: 4 ô mỗi hàng. */
export const BUILD_MENU_COLUMNS = 4;
/** Cạnh một ô biểu tượng trong menu (pixel). */
export const BUILD_MENU_SLOT_SIZE = 48;
/** Khoảng cách giữa các ô (pixel). */
export const BUILD_MENU_GAP = 4;
/** Khoảng đệm từ viền khung tới các ô (pixel). */
export const BUILD_MENU_PADDING = 6;
/** Khoảng cách từ khung menu tới mép phải và mép dưới màn hình (pixel). */
export const BUILD_MENU_MARGIN = 10;
/** Màu nền khung menu và độ đục của nó. */
export const BUILD_MENU_BACKGROUND_COLOR = 0x1b1c21;
export const BUILD_MENU_BACKGROUND_ALPHA = 0.9;
/** Màu nền mỗi ô. */
export const BUILD_MENU_SLOT_COLOR = 0x2c2f37;
/** Màu viền ô đang được chọn (vàng nhấn của Mindustry). */
export const BUILD_MENU_SELECTED_COLOR = 0xffd37f;

/** Máu tối đa của mọi thực thể (hiện tại mọi công trình đều 100). */
export const DEFAULT_MAX_HP = 100;
/** Thời gian xây một công trình từ 0 tới đầy máu (giây). */
export const BUILD_TIME_SECONDS = 1;

/** Máu drone cộng vào công trình đang xây mỗi giây. */
export const BUILD_HP_PER_SECOND = 10;
/** Tường được xây nhanh gấp từng này lần (chỉ khi xây, không áp dụng khi sửa). */
export const WALL_BUILD_MULTIPLIER = 20;
/** Máu hồi mỗi giây khi sửa chữa (mọi công trình). */
export const REPAIR_HP_PER_SECOND = 10;
/** Số quặng drone tự đào được mỗi giây. */
export const DRONE_MINE_PER_SECOND = 5;
/** Số quặng tối đa drone mang theo. */
export const DRONE_CARGO_CAPACITY = 40;
/** Drone cách mép nhà chính trong khoảng này (ô) thì quặng tự chuyển vào kho. */
export const CORE_DEPOSIT_RANGE = 4;
/** Gia tốc / hãm của drone (ô trên giây bình phương). */
export const DRONE_ACCELERATION = 18;
/** Tốc độ quay đầu drone theo hướng bay (radian/giây). */
export const DRONE_TURN_SPEED = 10;
/** Drone lơ lửng: biên độ nhấp nhô (px) và thời gian một nhịp lên xuống (giây). */
export const DRONE_HOVER_PIXELS = 2.5;
export const DRONE_HOVER_PERIOD_SECONDS = 1.6;
/** Kẻ địch tới gần điểm rẽ trong khoảng này (ô) thì bo cua sang điểm kế. */
export const ENEMY_CORNER_RADIUS = 0.45;
/** Tốc độ quay đầu của kẻ địch trên màn hình (radian/giây). */
export const ENEMY_TURN_SPEED = 9;

/** Độ mờ của công trình đang chờ xây (bóng trong hàng chờ). */
export const BUILD_PLAN_ALPHA = 0.35;
/** Độ mờ của bóng xem trước dưới con trỏ khi đang chọn công trình để xây. */
export const BUILD_PREVIEW_ALPHA = 0.55;
/** Ô đỏ vẽ lên những ô (dưới bóng công trình đang định đặt) không xây được. */
export const UNBUILDABLE_TILE_COLOR = 0xff3b3b;
export const UNBUILDABLE_TILE_ALPHA = 0.5;
/** Tầm xây của drone (số ô, tính từ tâm drone tới tâm công trình). Xa hơn thì drone bay lại gần. */
export const BUILD_RANGE = 5;
/** Độ rõ của bóng mờ cả khối công trình trong lúc đang xây. */
export const BUILD_GHOST_ALPHA = 0.25;
/** Công trình đang xây được đắp dần từng ô vuông nhỏ cạnh bấy nhiêu pixel. */
export const BUILD_CELL_SIZE = 4;
/** Số ô vừa đắp còn loé sáng. */
export const BUILD_HOT_CELLS = 9;

// Tia nano của drone (theo preview/nano-beam.html).
export const NANO_PARTICLE_SPEED = 220;
/** Số hạt sinh ra mỗi giây cho một drone. */
export const NANO_PARTICLE_RATE = 28;

/** Thanh máu: cao (pixel), khoảng cách dưới đáy công trình (pixel), màu nền và màu máu. */
export const HEALTH_BAR_HEIGHT = 4;
export const HEALTH_BAR_OFFSET = 2;
export const HEALTH_BAR_BACKGROUND_COLOR = 0x2b2b2b;
export const HEALTH_BAR_COLOR = 0x6ee06e;
/** Công trình đã xây xong chỉ hiện thanh máu khi chuột cách tâm của nó trong bán kính này (số ô). */
export const HEALTH_BAR_HOVER_RADIUS = 3;

/** Loại vật phẩm vận chuyển trên băng chuyền. */
export const ITEM_COPPER = 1;
export const ITEM_IRON = 2;
/** Màu hiển thị vật phẩm (hình vuông) khi chưa có asset. */
export const ITEM_COLORS: Record<number, number> = {
  [ITEM_COPPER]: 0xd9772b,
  [ITEM_IRON]: 0xa0a8b4,
};
/** Kích thước hình vuông vật phẩm (pixel). */
export const ITEM_SIZE = 6;

/** Đạn tối đa của trụ súng đạn. */
export const TURRET_MAX_AMMO = 5;
/** Tầm bắn của trụ súng đạn (số ô, từ tâm trụ). */
export const TURRET_RANGE = 8;
/** Sát thương mỗi phát bắn của trụ súng đạn (HP). */
export const TURRET_DAMAGE = 10;
/** Thời gian giữa hai phát của trụ súng đạn (giây): 15 phát/phút. */
export const TURRET_FIRE_INTERVAL = 4;
/** Tốc độ đạn bay của trụ súng (ô mỗi giây). */
export const TURRET_BULLET_SPEED = 18;
/** Bán kính va chạm của viên đạn (ô). */
export const TURRET_BULLET_HIT_RADIUS = 0.55;
/** Màu viên đạn và vệt đạn của trụ súng đạn. */
export const TURRET_BULLET_COLOR = 0xffd37f;
export const TURRET_BULLET_TRAIL_COLOR = 0xd9772b;
/** Màu thanh đạn: nền đen, phần đạn vàng. */
export const AMMO_BAR_BACKGROUND_COLOR = 0x111111;
export const AMMO_BAR_COLOR = 0xd4a017;
/** Màu thanh máu của kẻ địch khi bị thương. */
export const ENEMY_HEALTH_BAR_COLOR = 0xe5484d;

/** ==================== ENEMY (BUG) ==================== */

/** Tốc độ di chuyển của enemy (ô mỗi giây). */
export const ENEMY_SPEED = 2;
/** Máu tối đa của enemy (Spider). */
export const ENEMY_MAX_HP = 30;
/** Tốc độ di chuyển của Small Spider (ô mỗi giây). */
export const SMALL_SPIDER_SPEED = 2.6;
/** Máu tối đa của Small Spider. */
export const SMALL_SPIDER_MAX_HP = 5;
/** Tầm tấn công của enemy (số ô, tính từ tâm enemy tới cạnh công trình mục tiêu). */
export const ENEMY_ATTACK_RANGE = 0.5;
/** Sát thương mỗi đòn của Spider. */
export const ENEMY_DAMAGE = 30;
/** Thời gian giữa hai lần tấn công (giây). */
export const ENEMY_ATTACK_INTERVAL = 1;
/** Khoảng thời gian giữa hai lần spawn enemy (giây). */
export const ENEMY_SPAWN_INTERVAL = 5;
/** Số enemy tối đa cùng lúc trên map. */
export const ENEMY_MAX_SPAWNS = 8;

/** Vị trí các Enemy Spawn Node, nằm ngoài ranh giới bản đồ (toạ độ ô, có thể âm hoặc >= width/height).
 * Mỗi node là một điểm xuất hiện; enemy spawn ở đây rồi di chuyển về phía trong bản đồ hướng tới Core. */
export const ENEMY_SPAWN_NODES: Point[] = [
  { x: -5, y: 50 },   // trái ngoài map
  { x: 105, y: 50 },  // phải ngoài map
  { x: 50, y: -5 },   // trên ngoài map
  { x: 50, y: 105 },  // dưới ngoài map
];

/**
 * Băng chuyền: tốc độ vật phẩm (số ô mỗi giây).
 * Mindustry Classic dùng speed = 0.02 mỗi tick ≈ 1.2 ô/giây ở 60 FPS.
 */
export const CONVEYOR_SPEED_TILES_PER_SECOND = 1.2;
/** Băng chuyền: khoảng cách tối thiểu giữa 2 vật phẩm liên tiếp (theo đơn vị ô). */
export const CONVEYOR_ITEM_SPACING = 0.25;
/** Số vật phẩm tối đa trên một ô băng chuyền. */
export const CONVEYOR_ITEM_CAPACITY = 4;
/**
 * Băng chuyền: thời gian (giây) để vạch trên mặt băng trôi hết một chu kỳ (8 px = 0.25 ô), tức là trôi cùng tốc độ
 * với vật phẩm. Mọi băng chuyền dùng chung một đồng hồ nên luôn cùng pha (đồng bộ như Mindustry).
 */
export const CONVEYOR_BELT_CYCLE_SECONDS = 0.25 / CONVEYOR_SPEED_TILES_PER_SECOND;

/** Mã địa hình: cỏ. */
export const TERRAIN_GRASS = 1;
/** Mã địa hình: quặng sắt. */
export const TERRAIN_IRON_ORE = 2;
/** Mã địa hình: quặng đồng. */
export const TERRAIN_COPPER_ORE = 3;
/** Mã địa hình: cát. */
export const TERRAIN_SAND = 4;
/** Mã địa hình: nước. */
export const TERRAIN_WATER = 5;

/** Mã tường môi trường: không có tường. */
export const ENV_WALL_NONE = 0;
/** Mã tường môi trường: tường đá. */
export const ENV_WALL_STONE = 1;
/** Mã tường môi trường: tường cỏ. */
export const ENV_WALL_GRASS = 2;
/** Mã tường môi trường: tường bụi cây. */
export const ENV_WALL_BUSH = 3;

/** Mã thực thể: nhà chính (3×3). */
export const BUILDING_CORE = 1;
/** Mã thực thể: trụ súng (1×1). */
export const BUILDING_TURRET = 2;
/** Mã thực thể: trụ súng điện (1×1). */
export const BUILDING_ELECTRIC_TURRET = 3;
/** Mã thực thể: dàn khoan (2×2). */
export const BUILDING_DRILL = 4;
/** Tốc độ quay cánh khoan của máy đào đang hoạt động (radian/giây). */
export const DRILL_ROTOR_SPEED = 2.5;
/** Quãng trượt của mỗi cánh cửa nhà chính khi mở hết (px thế giới; bằng nửa bề rộng khoang 40 px). */
export const CORE_DOOR_SLIDE = 20;
/** Thời gian (giây) nhà chính mở hết cửa khi bắt đầu ván chơi (animation landing). */
export const CORE_LANDING_SECONDS = 1.6;
/** Độ lùi tối đa của nòng súng khi giật lại sau mỗi phát bắn (px thế giới). */
export const TURRET_RECOIL_DISTANCE = 3.5;
/** Thời gian (giây) nòng súng trở về vị trí cũ sau khi giật. */
export const TURRET_RECOIL_SECONDS = 0.35;
/** Mã thực thể: tường sắt (1×1). */
export const BUILDING_IRON_WALL = 5;
/** Mã thực thể: tường đồng (1×1). */
export const BUILDING_COPPER_WALL = 6;
/** Mã thực thể: băng rôn (1×1, có hướng). */
export const BUILDING_BANNER = 7;
/** Mã thực thể: drone của người chơi. */
export const UNIT_DRONE = 8;
/** Mã thực thể: bọ kẻ địch. */
export const UNIT_BUG = 9;
/** Bộ phân phối item theo 4 hướng (giống Router trong Mindustry). */
export const BUILDING_ROUTER = 10;
/** Sức chứa item tối đa của router. */
export const ROUTER_CAPACITY = 20;
/** Mã thực thể: khối giao nhau cho phép 2 băng chuyền cắt nhau không trộn hàng (giống Junction trong Mindustry). */
export const BUILDING_JUNCTION = 11;
/** Sức chứa item tối đa cho mỗi hướng đi qua junction. */
export const JUNCTION_CAPACITY = 6;
/** Mã thực thể: cối xay gió phát điện (1×1). */
export const BUILDING_WINDMILL = 12;
/** Mã thực thể: trụ cột nối điện (1×1). */
export const BUILDING_POWER_NODE = 13;
/** Mã thực thể: nhện nhỏ kẻ địch (1×1). */
export const UNIT_SMALL_SPIDER = 14;

/** Kiểm tra xem một mã thực thể có phải là kẻ địch hay không. */
export function isEnemyType(type: number): boolean {
  return type === UNIT_BUG || type === UNIT_SMALL_SPIDER;
}
/** Công suất phát điện của một cối xay gió (đơn vị/giây). */
export const WINDMILL_POWER_OUTPUT = 10;
/** Tốc độ quay cánh quạt cối xay gió (radian/giây). */
export const WINDMILL_BLADE_SPEED = 3.2;
/** Bán kính nối dây điện của trụ cột nối điện (số ô, tính từ tâm tới tâm). */
export const POWER_NODE_RANGE = 8;
/** Điện một trụ điện tiêu thụ liên tục (cần 3 cối xay gió để chạy hết công suất). */
export const ELECTRIC_TURRET_POWER_DEMAND = 30;
/** Số dây tối đa của một trụ cột nối điện. */
export const POWER_NODE_MAX_LINKS = 6;
/** Hai khối cách nhau không quá chừng này (ô) thì cùng một cụm và được kéo dây nối tiếp nhau. */
export const POWER_CLUSTER_GAP = 2;
/** Dây né nước / tường được dài hơn đường thẳng theo ô tối đa chừng này (ô); vòng xa hơn thì không nối. */
export const POWER_DETOUR_LIMIT = 8;
/** Trụ điện: tầm (ô), sát thương mỗi mục tiêu, thời gian giữa hai phát (30 phát/phút). Không dùng đạn. */
export const ELECTRIC_TURRET_RANGE = 4;
export const ELECTRIC_TURRET_DAMAGE = 3;
export const ELECTRIC_TURRET_FIRE_INTERVAL = 2;
/** Màu dây điện khi mạng đang có điện và khi mạng chưa có nguồn phát. */
export const POWER_LINE_COLOR_ACTIVE = 0xffd37f;
export const POWER_LINE_COLOR_IDLE = 0x7b8394;

/** ==================== WAVE / SPAWN SYSTEM ==================== */

/** Thời lượng một trận (giây); nếu nhà chính còn sống khi hết giờ thì người chơi thắng. */
export const MATCH_DURATION_SECONDS = 30 * 60;

/** Loại kẻ địch có thể spawn. */
export type EnemyKind = 'Bug' | 'Tank' | 'spider' | 'small_spider';

/** Mã ID của Core (luôn là 1, tạo trong createStartingEntities). */
export const CORE_ENTITY_ID = 1;

/** Mức zoom camera giữ gần chỗ nhà chính đáp xuống trong màn mở đầu. */
export const INTRO_CAMERA_ZOOM = 1.6;
/** Thời gian đầu súng xoay sang mục tiêu mới (giây); trụ súng đạn chỉ bắn khi đã xoay xong. */
export const TURRET_TURN_SECONDS = 0.32;
/** Góc lệch (radian) giữa hai khung hình đủ lớn để coi là đổi mục tiêu. */
export const TURRET_RETARGET_ANGLE = 0.2;
/** Số kẻ địch tối đa một phát sét của trụ điện lan tới. */
export const ELECTRIC_CHAIN_TARGETS = 3;
/** Khoảng cách tối đa (ô) để sét lan từ kẻ địch này sang kẻ địch kế tiếp. */
export const ELECTRIC_CHAIN_RANGE = 4;
/** Màu dây đồng nối điện. */
export const POWER_WIRE_COLOR = 0xb45a28;

/** Số đồng đổi được một viên đạn của trụ súng đạn. */
export const TURRET_COPPER_PER_AMMO = 2;
/** Số vật phẩm máy đào tự giữ được khi chưa đẩy ra được. */
export const DRILL_ITEM_CAPACITY = 60;
/** Sát thương mỗi đòn của Small Spider. */
export const SMALL_SPIDER_DAMAGE = 20;
/** Endless: mỗi cycle (một vòng lịch wave) quái thêm bấy nhiêu phần máu / damage gốc. */
export const ENEMY_HP_PER_CYCLE = 0.3;
export const ENEMY_DAMAGE_PER_CYCLE = 0.1;
/** Cỡ hiển thị của nhện (theo ô): Small Spider là bản thu nhỏ của Spider. */
export const SPIDER_SIZE_TILES = 1.25;
export const SMALL_SPIDER_SIZE_TILES = 0.5;
/** Máu tối đa theo loại công trình; loại không có trong bảng dùng DEFAULT_MAX_HP. */
export const BUILDING_MAX_HP: Record<number, number> = {
  [BUILDING_CORE]: 1000,
  [BUILDING_ELECTRIC_TURRET]: 100,
  [BUILDING_DRILL]: 50,
  [BUILDING_IRON_WALL]: 800,
  [BUILDING_COPPER_WALL]: 800,
  [BUILDING_BANNER]: 5,
  [BUILDING_ROUTER]: 5,
  [BUILDING_JUNCTION]: 5,
  [BUILDING_WINDMILL]: 20,
  [BUILDING_POWER_NODE]: 10,
};

/** Tài nguyên cần để xây mỗi công trình; loại không có trong bảng thì miễn phí. */
export const BUILDING_COSTS: Record<number, { copper?: number; iron?: number }> = {
  [BUILDING_BANNER]: { copper: 1 },
  [BUILDING_ROUTER]: { copper: 3 },
  [BUILDING_JUNCTION]: { copper: 3 },
  [BUILDING_DRILL]: { copper: 12 },
  [BUILDING_COPPER_WALL]: { copper: 6 },
  [BUILDING_IRON_WALL]: { iron: 6 },
  [BUILDING_TURRET]: { copper: 20, iron: 10 },
  [BUILDING_WINDMILL]: { copper: 20, iron: 10 },
  [BUILDING_POWER_NODE]: { copper: 5, iron: 5 },
  [BUILDING_ELECTRIC_TURRET]: { copper: 30, iron: 30 },
};

/** Độ mờ của biểu tượng trong menu xây dựng khi không đủ tài nguyên. */
export const BUILD_MENU_UNAFFORDABLE_ALPHA = 0.3;
