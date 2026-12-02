/* Browser farm model aligned with The Farmer Was Replaced 1.0 tick rules.
   400 ticks = 1 second. A successful farm action costs 200 ticks, a failed one costs 1. */
(function (root) {
  "use strict";

  var TICKS_PER_SECOND = 400;
  var ACTION = 200;
  var DIRS = { North: [0, 1], South: [0, -1], East: [1, 0], West: [-1, 0] };
  var SIZES = [1, 2, 3, 4, 5, 6, 8, 12, 16, 32];
  var GROW = { Grass: 200, Bush: 1600, Tree: 2800, Carrot: 2400, Pumpkin: 800, Sunflower: 2000, Cactus: 400, Apple: 80 };

  var COSTS = {
    Loops: [[{ Hay: 5 }]],
    Expand: [[{ Hay: 30 }], [{ Wood: 20 }], [{ Carrot: 20, Wood: 30 }], [{ Carrot: 50, Wood: 100 }], [{ Pumpkin: 1000 }], [{ Pumpkin: 8000 }], [{ Pumpkin: 64000 }], [{ Pumpkin: 512000 }], [{ Pumpkin: 4100000 }]],
    Plant: [[{ Hay: 50 }]],
    Hats: [[{ Hay: 50 }]],
    Debug: [[{ Hay: 50, Wood: 50 }]],
    Senses: [[{ Hay: 100 }]],
    Grass: [[{ Hay: 100 }], [{ Hay: 300 }], [{ Wood: 500 }], [{ Wood: 2500 }], [{ Wood: 12500 }], [{ Wood: 62500 }], [{ Wood: 312000 }], [{ Wood: 1560000 }], [{ Wood: 7810000 }], [{ Wood: 39100000 }]],
    Operators: [[{ Hay: 150, Wood: 10 }]],
    Speed: [[{ Hay: 20 }], [{ Wood: 20 }], [{ Carrot: 50, Wood: 50 }], [{ Carrot: 500 }], [{ Carrot: 1000 }]],
    Carrots: [[{ Wood: 50 }], [{ Wood: 250 }], [{ Wood: 1250 }], [{ Wood: 6250 }], [{ Wood: 31200 }], [{ Wood: 156000 }], [{ Wood: 781000 }], [{ Wood: 3910000 }], [{ Wood: 19500000 }], [{ Wood: 97700000 }]],
    Trees: [[{ Carrot: 70, Wood: 50 }], [{ Hay: 300 }], [{ Hay: 1200 }], [{ Hay: 4800 }], [{ Hay: 19200 }], [{ Hay: 76800 }], [{ Hay: 307000 }], [{ Hay: 1230000 }], [{ Hay: 4920000 }], [{ Hay: 19700000 }]],
    Watering: [[{ Wood: 50 }], [{ Wood: 200 }], [{ Wood: 800 }], [{ Wood: 3200 }], [{ Wood: 12800 }], [{ Wood: 51200 }], [{ Wood: 205000 }], [{ Wood: 819000 }], [{ Wood: 3280000 }]],
    Fertilizer: [[{ Wood: 500 }], [{ Wood: 1500 }], [{ Wood: 9000 }], [{ Wood: 54000 }]],
    Variables: [[{ Carrot: 35 }]],
    Functions: [[{ Carrot: 40 }]],
    Import: [[{ Carrot: 80 }]],
    Sunflowers: [[{ Carrot: 500 }]],
    Lists: [[{ Carrot: 500 }]],
    Pumpkins: [[{ Carrot: 200, Wood: 500 }], [{ Carrot: 1000 }], [{ Carrot: 4000 }], [{ Carrot: 16000 }], [{ Carrot: 64000 }], [{ Carrot: 256000 }], [{ Carrot: 1020000 }], [{ Carrot: 4100000 }], [{ Carrot: 16400000 }], [{ Carrot: 65500000 }]],
    Timing: [[{ Pumpkin: 1000 }]],
    Utilities: [[{ Pumpkin: 1000 }]],
    Costs: [[{ Pumpkin: 2500 }]],
    Dictionaries: [[{ Pumpkin: 2500 }]],
    Polyculture: [[{ Pumpkin: 3000 }], [{ Bone: 10000 }], [{ Bone: 50000 }], [{ Bone: 250000 }], [{ Bone: 1250000 }]],
    Cactus: [[{ Pumpkin: 5000 }], [{ Pumpkin: 20000 }], [{ Pumpkin: 120000 }], [{ Pumpkin: 720000 }], [{ Pumpkin: 4320000 }], [{ Pumpkin: 25900000 }]],
    Auto_Unlock: [[{ Pumpkin: 5000 }]],
    Mazes: [[{ Weird_Substance: 1000 }], [{ Cactus: 12000 }], [{ Cactus: 72000 }], [{ Cactus: 432000 }], [{ Cactus: 2590000 }], [{ Cactus: 15600000 }]],
    Dinosaurs: [[{ Cactus: 2000 }], [{ Cactus: 12000 }], [{ Cactus: 72000 }], [{ Cactus: 432000 }], [{ Cactus: 2590000 }], [{ Cactus: 15600000 }]],
    Megafarm: [[{ Gold: 2000 }], [{ Gold: 8000 }], [{ Gold: 32000 }], [{ Gold: 128000 }], [{ Gold: 512000 }]],
  };

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function blank(size) {
    var grid = [];
    for (var y = 0; y < size; y += 1) {
      var row = [];
      for (var x = 0; x < size; x += 1) {
        row.push({ ground: "Grassland", entity: "Grass", growth: 0, water: 0, extra: 0, id: 0 });
      }
      grid.push(row);
    }
    return grid;
  }

  function cloneGrid(grid) {
    return grid.map(function (row) {
      return row.map(function (cell) {
        return { ground: cell.ground, entity: cell.entity, growth: cell.growth, water: cell.water, extra: cell.extra };
      });
    });
  }

  var LEVELS = {
    1: {
      title: "Hay",
      brief: "Cut 8 hay on a 3×3 field. The drone wraps at the edge.",
      size: 3,
      unlocks: { Loops: 1, Operators: 1, Senses: 1, Expand: 2, Variables: 1, Grass: 1 },
      inventory: {},
      goal: { item: "Hay", count: 8 },
    },
    2: {
      title: "Wood and carrots",
      brief: "Till soil, plant carrots, and grow trees. Finish with 4 carrots and 5 wood.",
      size: 4,
      unlocks: { Loops: 1, Operators: 1, Senses: 1, Expand: 3, Variables: 1, Functions: 1, Plant: 1, Carrots: 1, Trees: 1 },
      inventory: { Wood: 30, Hay: 30 },
      goal: { all: [{ item: "Carrot", count: 4 }, { item: "Wood", count: 5 }] },
    },
    3: {
      title: "Giant pumpkin",
      brief: "Grow a merged pumpkin. A 3×3 of living pumpkins pays 27.",
      size: 6,
      unlocks: { Loops: 1, Operators: 1, Senses: 1, Expand: 5, Variables: 1, Functions: 1, Plant: 1, Carrots: 1, Pumpkins: 1 },
      inventory: { Carrot: 40, Wood: 20 },
      goal: { item: "Pumpkin", count: 27 },
    },
    4: {
      title: "Sorted cactus",
      brief: "Plant cacti, swap them into order, and harvest a sorted run worth at least 9.",
      size: 5,
      unlocks: { Loops: 1, Operators: 1, Senses: 1, Expand: 4, Variables: 1, Functions: 1, Lists: 1, Plant: 1, Carrots: 1, Cactus: 1, Sunflowers: 1 },
      inventory: {},
      goal: { item: "Cactus", count: 9 },
    },
    5: {
      title: "Maze treasure",
      brief: "Grow a bush, spend weird substance, and harvest the treasure.",
      size: 5,
      unlocks: { Loops: 1, Operators: 1, Senses: 1, Expand: 4, Variables: 1, Functions: 1, Lists: 1, Plant: 1, Mazes: 1, Fertilizer: 1 },
      inventory: { Weird_Substance: 5 },
      goal: { item: "Gold", count: 25 },
    },
  };

  function createFarm(options) {
    var rand = mulberry32(options.seed || 1);
    var size = options.size;
    var grid = blank(size);
    grid.forEach(function (row) {
      row.forEach(function (cell) {
        cell.growth = Math.floor(rand() * GROW.Grass);
      });
    });
    var state = {
      size: size,
      x: Number.isFinite(options.startX) ? options.startX : 0,
      y: Number.isFinite(options.startY) ? options.startY : 0,
      ticks: 0,
      grid: grid,
      inventory: Object.assign({}, options.inventory || {}),
      unlocks: Object.assign({}, options.unlocks || {}),
      hat: "Straw_Hat",
      tail: [],
      maze: null,
      apple: null,
      prints: [],
      log: [],
      actions: 0,
      error: null,
      goal: options.goal || null,
      won: false,
      line: 0,
      seed: options.seed || 1,
      maxTicks: options.maxTicks || 0,
      pumpkinSeq: 1,
    };

    function cell(x, y) {
      return state.grid[y][x];
    }
    function here() {
      return cell(state.x, state.y);
    }
    function wrap(v) {
      var n = state.size;
      return ((v % n) + n) % n;
    }
    function add(item, n) {
      state.inventory[item] = (state.inventory[item] || 0) + n;
    }
    function take(cost) {
      var key;
      for (key in cost) if ((state.inventory[key] || 0) < cost[key]) return false;
      for (key in cost) state.inventory[key] -= cost[key];
      return true;
    }
    function neighbors(x, y) {
      return Object.keys(DIRS).map(function (name) {
        var step = DIRS[name];
        return { name: name, x: wrap(x + step[0]), y: wrap(y + step[1]) };
      });
    }
    function treeFactor(x, y) {
      var n = 0;
      neighbors(x, y).forEach(function (spot) {
        if (cell(spot.x, spot.y).entity === "Tree") n += 1;
      });
      return Math.pow(2, n);
    }
    function need(tile, x, y) {
      if (!tile.entity || !GROW[tile.entity]) return Infinity;
      var base = GROW[tile.entity];
      if (tile.entity === "Tree") base *= treeFactor(x, y);
      var speed = 1 + 4 * Math.max(0, Math.min(1, tile.water));
      return base / speed;
    }
    function mature(tile, x, y) {
      return tile.entity && tile.entity !== "Dead_Pumpkin" && tile.entity !== "Hedge" && tile.growth >= need(tile, x, y);
    }
    function grow(ticks) {
      for (var y = 0; y < state.size; y += 1) {
        for (var x = 0; x < state.size; x += 1) {
          var tile = cell(x, y);
          if (tile.entity && GROW[tile.entity] && tile.entity !== "Dead_Pumpkin") {
            var before = tile.growth >= need(tile, x, y);
            tile.growth += ticks;
            if (!before && tile.entity === "Pumpkin" && tile.growth >= need(tile, x, y) && rand() < 0.2) {
              tile.entity = "Dead_Pumpkin";
            }
          } else if (!tile.entity && tile.ground === "Grassland" && !state.maze) {
            tile.entity = "Grass";
            tile.growth = ticks;
          }
          if (tile.water > 0) tile.water = Math.max(0, tile.water - ticks / 8000);
        }
      }
    }
    function checkGoal() {
      var goal = state.goal;
      if (!goal) return;
      var list = goal.all || [goal];
      state.won = list.every(function (part) {
        return (state.inventory[part.item] || 0) >= part.count;
      });
    }
    function snapshot(action, ok) {
      if (state.log.length > 240) return;
      state.log.push({
        action: action,
        ok: ok,
        drone: { x: state.x, y: state.y },
        grid: cloneGrid(state.grid),
        inventory: Object.assign({}, state.inventory),
        ticks: state.ticks,
        won: state.won,
        hat: state.hat,
        line: state.line || 0,
        tail: state.tail.map(function (part) { return { x: part.x, y: part.y }; }),
        apple: state.apple ? { x: state.apple.x, y: state.apple.y } : null,
        maze: state.maze ? { treasure: state.maze.treasure, walls: state.maze.walls } : null,
      });
    }
    function spend(action, ok, work) {
      if (state.won) return false;
      if (state.actions > 8000) {
        state.error = "Action budget exceeded";
        throw new Error(state.error);
      }
      var success = work();
      var ticks = success ? ACTION : 1;
      if (action === "flip" || action === "print") ticks = TICKS_PER_SECOND;
      state.ticks += ticks;
      grow(ticks);
      state.actions += 1;
      checkGoal();
      if (state.maxTicks && state.ticks > state.maxTicks && !state.won) {
        state.error = "Tick limit";
        throw new Error(state.error);
      }
      snapshot(action, success);
      return success;
    }
    function blocked(dir) {
      if (!state.maze) return false;
      var key = state.x + "," + state.y + "," + dir;
      return state.maze.walls[key];
    }
    function move(dir) {
      var step = DIRS[dir];
      if (!step || (state.unlocks.Expand || 0) < 1) return spend("move", false, function () { return false; });
      return spend("move", false, function () {
        if (blocked(dir)) return false;
        var nx = state.maze ? state.x + step[0] : wrap(state.x + step[0]);
        var ny = state.maze ? state.y + step[1] : wrap(state.y + step[1]);
        if (nx < 0 || ny < 0 || nx >= state.size || ny >= state.size) return false;
        if (state.hat === "Dinosaur_Hat") {
          var hit = state.tail.some(function (part) { return part.x === nx && part.y === ny; });
          if (hit) return false;
          state.tail.unshift({ x: state.x, y: state.y });
          var ate = state.apple && state.apple.x === nx && state.apple.y === ny;
          if (!ate) state.tail.pop();
          else state.apple = { x: Math.floor(rand() * state.size), y: Math.floor(rand() * state.size) };
        }
        state.x = nx;
        state.y = ny;
        return true;
      });
    }

    function plantCost(entity) {
      if (entity === "Carrot") return { Wood: 1, Hay: 1 };
      if (entity === "Pumpkin") return { Carrot: 1 };
      if (entity === "Sunflower") return { Carrot: 1 };
      return {};
    }
    function canPlant(entity, tile) {
      if (tile.entity && tile.entity !== "Grass" && tile.entity !== "Dead_Pumpkin") return false;
      if ((entity === "Carrot" || entity === "Pumpkin" || entity === "Sunflower" || entity === "Cactus") && tile.ground !== "Soil") return false;
      if (entity === "Carrot" && !(state.unlocks.Carrots > 0)) return false;
      if (entity === "Pumpkin" && !(state.unlocks.Pumpkins > 0)) return false;
      if (entity === "Sunflower" && !(state.unlocks.Sunflowers > 0)) return false;
      if (entity === "Cactus" && !(state.unlocks.Cactus > 0)) return false;
      if ((entity === "Bush" || entity === "Tree") && !(state.unlocks.Plant > 0 || state.unlocks.Trees > 0)) return false;
      if (entity === "Tree" && !(state.unlocks.Trees > 0)) return false;
      return true;
    }

    function harvestAt(x, y) {
      var tile = cell(x, y);
      if (state.maze) {
        if (tile.entity === "Treasure") {
          add("Gold", state.maze.side * state.maze.side);
          clearMaze();
          return true;
        }
        clearMaze();
        return true;
      }
      if (tile.entity === "Pumpkin" && mature(tile, x, y)) {
        var group = pumpkinGroup(x, y);
        if (!group) return false;
        group.forEach(function (spot) {
          var target = cell(spot.x, spot.y);
          target.entity = null;
          target.growth = 0;
        });
        var n = group.length;
        var side = Math.round(Math.sqrt(n));
        var yieldCount = side * side === n && side >= 6 ? 6 * n : n * n * n;
        add("Pumpkin", yieldCount);
        return true;
      }
      if (tile.entity === "Cactus" && mature(tile, x, y) && cactusReady(x, y)) {
        var patch = [];
        var seen = {};
        var stack = [{ x: x, y: y }];
        while (stack.length) {
          var spot = stack.pop();
          var id = spot.x + "," + spot.y;
          if (seen[id]) continue;
          if (!cactusReady(spot.x, spot.y)) continue;
          seen[id] = true;
          patch.push(spot);
          neighbors(spot.x, spot.y).forEach(function (next) {
            if (cell(next.x, next.y).entity === "Cactus") stack.push(next);
          });
        }
        patch.forEach(function (spot) {
          cell(spot.x, spot.y).entity = null;
          cell(spot.x, spot.y).growth = 0;
        });
        add("Cactus", patch.length * patch.length);
        return true;
      }
      if (tile.entity === "Sunflower" && mature(tile, x, y)) {
        var petals = tile.extra;
        var suns = [];
        state.grid.forEach(function (row) {
          row.forEach(function (other) {
            if (other.entity === "Sunflower") suns.push(other.extra);
          });
        });
        var max = Math.max.apply(null, suns);
        var bonus = suns.length >= 10 && petals === max;
        add("Power", bonus ? 8 : 1);
        tile.entity = null;
        tile.growth = 0;
        return true;
      }
      if (tile.entity === "Grass" && mature(tile, x, y)) {
        add("Hay", 1 + (state.unlocks.Grass || 0));
        tile.growth = 0;
        return true;
      }
      if ((tile.entity === "Bush" || tile.entity === "Tree") && mature(tile, x, y)) {
        add("Wood", tile.entity === "Tree" ? 5 * (1 + (state.unlocks.Trees || 0)) : 1);
        tile.entity = null;
        tile.growth = 0;
        return true;
      }
      if (tile.entity === "Carrot" && mature(tile, x, y)) {
        add("Carrot", 1);
        tile.entity = null;
        tile.growth = 0;
        return true;
      }
      if (tile.entity) {
        tile.entity = null;
        tile.growth = 0;
        return true;
      }
      return false;
    }

    function pumpkinGroup(x, y) {
      var seen = {};
      var stack = [{ x: x, y: y }];
      var group = [];
      while (stack.length) {
        var spot = stack.pop();
        var id = spot.x + "," + spot.y;
        if (seen[id]) continue;
        var tile = cell(spot.x, spot.y);
        if (tile.entity !== "Pumpkin" || !mature(tile, spot.x, spot.y)) return null;
        seen[id] = true;
        group.push(spot);
        neighbors(spot.x, spot.y).forEach(function (next) {
          if (cell(next.x, next.y).entity === "Pumpkin") stack.push(next);
        });
      }
      return group;
    }
    function cactusReady(x, y) {
      var tile = cell(x, y);
      if (tile.entity !== "Cactus" || !mature(tile, x, y)) return false;
      var ok = true;
      neighbors(x, y).forEach(function (spot) {
        var other = cell(spot.x, spot.y);
        if (other.entity !== "Cactus") return;
        if (!mature(other, spot.x, spot.y)) ok = false;
        if ((spot.name === "North" || spot.name === "East") && other.extra < tile.extra) ok = false;
        if ((spot.name === "South" || spot.name === "West") && other.extra > tile.extra) ok = false;
      });
      return ok;
    }
    function clearMaze() {
      state.maze = null;
      state.grid.forEach(function (row) {
        row.forEach(function (tile) {
          if (tile.entity === "Hedge" || tile.entity === "Treasure") {
            tile.entity = null;
            tile.growth = 0;
          }
        });
      });
    }
    function makeMaze(n) {
      n = Math.max(2, Math.min(state.size, n));
      var walls = {};
      function block(x, y, dir) {
        walls[x + "," + y + "," + dir] = true;
        var back = { North: "South", South: "North", East: "West", West: "East" }[dir];
        var step = DIRS[dir];
        var nx = x + step[0];
        var ny = y + step[1];
        if (nx >= 0 && ny >= 0 && nx < n && ny < n) walls[nx + "," + ny + "," + back] = true;
      }
      for (var y0 = 0; y0 < n; y0 += 1) {
        for (var x0 = 0; x0 < n; x0 += 1) {
          if (x0 + 1 < n) block(x0, y0, "East");
          if (y0 + 1 < n) block(x0, y0, "North");
          if (x0 === 0) block(x0, y0, "West");
          if (y0 === 0) block(x0, y0, "South");
          if (x0 === n - 1) block(x0, y0, "East");
          if (y0 === n - 1) block(x0, y0, "North");
        }
      }
      function inside(x, y, dir) {
        var step = DIRS[dir];
        var nx = x + step[0];
        var ny = y + step[1];
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) return null;
        return { name: dir, x: nx, y: ny };
      }
      var seen = {};
      var stack = [{ x: 0, y: 0 }];
      seen["0,0"] = true;
      while (stack.length) {
        var spot = stack[stack.length - 1];
        var options = Object.keys(DIRS).map(function (dir) { return inside(spot.x, spot.y, dir); }).filter(function (next) {
          return next && !seen[next.x + "," + next.y];
        });
        if (!options.length) {
          stack.pop();
          continue;
        }
        var pick = options[Math.floor(rand() * options.length)];
        var between = spot.x + "," + spot.y + "," + pick.name;
        delete walls[between];
        var back = { North: "South", South: "North", East: "West", West: "East" }[pick.name];
        delete walls[pick.x + "," + pick.y + "," + back];
        seen[pick.x + "," + pick.y] = true;
        stack.push(pick);
      }
      var tx = Math.floor(rand() * n);
      var ty = Math.floor(rand() * n);
      if (tx === 0 && ty === 0) tx = n - 1;
      state.maze = { walls: walls, treasure: { x: tx, y: ty }, side: n };
      for (var y = 0; y < state.size; y += 1) {
        for (var x = 0; x < state.size; x += 1) {
          var tile = cell(x, y);
          if (x < n && y < n) {
            tile.entity = x === tx && y === ty ? "Treasure" : "Hedge";
            tile.growth = GROW.Bush;
          }
        }
      }
    }

    return {
      meta: { size: size, goal: state.goal, unlocks: state.unlocks },
      setLine: function (n) { state.line = n || 0; },
      snapshot: function () {
        return {
          action: "idle",
          ok: true,
          drone: { x: state.x, y: state.y },
          grid: cloneGrid(state.grid),
          inventory: Object.assign({}, state.inventory),
          ticks: state.ticks,
          won: state.won,
          hat: state.hat,
          line: state.line || 0,
          tail: state.tail.map(function (part) { return { x: part.x, y: part.y }; }),
          apple: state.apple ? { x: state.apple.x, y: state.apple.y } : null,
          maze: null,
        };
      },
      move: move,
      canMove: function (dir) {
        if (!DIRS[dir] || blocked(dir)) return false;
        if (!state.maze) return true;
        var step = DIRS[dir];
        var nx = state.x + step[0];
        var ny = state.y + step[1];
        return nx >= 0 && ny >= 0 && nx < state.maze.side && ny < state.maze.side;
      },
      harvest: function () { return spend("harvest", false, function () { return harvestAt(state.x, state.y); }); },
      canHarvest: function () {
        var tile = here();
        if (tile.entity === "Treasure") return true;
        if (tile.entity === "Cactus") return cactusReady(state.x, state.y);
        return mature(tile, state.x, state.y);
      },
      plant: function (entity) {
        return spend("plant", false, function () {
          var tile = here();
          if (!canPlant(entity, tile)) return false;
          if (!take(plantCost(entity))) return false;
          tile.entity = entity;
          tile.growth = 0;
          tile.water = 0;
          if (entity === "Sunflower") tile.extra = 7 + Math.floor(rand() * 9);
          else if (entity === "Cactus") tile.extra = Math.floor(rand() * 10);
          else if (entity === "Pumpkin") tile.extra = state.pumpkinSeq++;
          else tile.extra = 0;
          return true;
        });
      },
      till: function () {
        return spend("till", false, function () {
          if (!(state.unlocks.Carrots > 0)) return false;
          var tile = here();
          tile.ground = tile.ground === "Soil" ? "Grassland" : "Soil";
          if (tile.entity && tile.entity !== "Grass") {
            tile.entity = null;
            tile.growth = 0;
          }
          return true;
        });
      },
      useItem: function (item, n) {
        n = n || 1;
        return spend("use", false, function () {
          if ((state.inventory[item] || 0) < n) return false;
          var tile = here();
          if (item === "Water") {
            state.inventory.Water -= n;
            tile.water = Math.min(1, tile.water + 0.25 * n);
            return true;
          }
          if (item === "Fertilizer") {
            state.inventory.Fertilizer -= n;
            tile.growth += 800 * n;
            add("Weird_Substance", n);
            return true;
          }
          if (item === "Weird_Substance") {
            if (tile.entity !== "Bush" || !(state.unlocks.Mazes > 0)) return false;
            state.inventory.Weird_Substance -= n;
            makeMaze(n);
            return true;
          }
          return false;
        });
      },
      swap: function (dir) {
        return spend("swap", false, function () {
          var step = DIRS[dir];
          if (!step) return false;
          var nx = wrap(state.x + step[0]);
          var ny = wrap(state.y + step[1]);
          var a = here();
          var b = cell(nx, ny);
          if (a.entity !== "Cactus" && b.entity !== "Cactus") return false;
          var tmp = { entity: a.entity, growth: a.growth, extra: a.extra };
          a.entity = b.entity; a.growth = b.growth; a.extra = b.extra;
          b.entity = tmp.entity; b.growth = tmp.growth; b.extra = tmp.extra;
          return true;
        });
      },
      measure: function (dir) {
        if (state.maze && !dir) return [state.maze.treasure.x, state.maze.treasure.y];
        var x = state.x;
        var y = state.y;
        if (dir && DIRS[dir]) {
          x = wrap(x + DIRS[dir][0]);
          y = wrap(y + DIRS[dir][1]);
        }
        var tile = cell(x, y);
        if (!tile.entity) return null;
        if (tile.entity === "Sunflower" || tile.entity === "Cactus" || tile.entity === "Pumpkin") return tile.extra;
        return null;
      },
      entity: function () { var tile = here(); return tile.entity; },
      ground: function () { return here().ground; },
      posX: function () { return state.x; },
      posY: function () { return state.y; },
      worldSize: function () { return state.size; },
      numItems: function (item) { return state.inventory[item] || 0; },
      water: function () { return here().water; },
      ticks: function () { return state.ticks; },
      time: function () { return state.ticks / TICKS_PER_SECOND; },
      flip: function () { return spend("flip", false, function () { return true; }); },
      print: function (text) {
        state.prints.push(String(text));
        return spend("print", false, function () { return true; });
      },
      quickPrint: function (text) { state.prints.push(String(text)); },
      clearFarm: function () {
        return spend("clear", false, function () {
          state.grid = blank(state.size);
          state.maze = null;
          return true;
        });
      },
      changeHat: function (hat) {
        return spend("hat", false, function () {
          state.hat = hat || "Straw_Hat";
          state.tail = [];
          if (state.hat === "Dinosaur_Hat") state.apple = { x: state.size - 1, y: state.size - 1 };
          return true;
        });
      },
      unlock: function (name) {
        return spend("unlock", false, function () {
          var ladder = COSTS[name];
          if (!ladder) return false;
          var level = state.unlocks[name] || 0;
          if (level >= ladder.length) return false;
          if (!take(ladder[level][0])) return false;
          state.unlocks[name] = level + 1;
          if (name === "Expand") {
            state.size = SIZES[Math.min(SIZES.length - 1, state.unlocks.Expand)];
            state.grid = blank(state.size);
            state.x = 0;
            state.y = 0;
            state.maze = null;
          }
          return true;
        });
      },
      unlocked: function (name) { return state.unlocks[name] || 0; },
      nextCost: function (name) {
        var ladder = COSTS[name];
        if (!ladder) return null;
        var level = state.unlocks[name] || 0;
        if (level >= ladder.length) return null;
        return ladder[level][0];
      },
      get won() { return state.won; },
      get actions() { return state.actions; },
      get log() { return state.log; },
      get error() { return state.error; },
      get inventory() { return state.inventory; },
      get unlocks() { return state.unlocks; },
      get prints() { return state.prints; },
    };
  }

  root.FarmEngine = { createFarm: createFarm, LEVELS: LEVELS, COSTS: COSTS, SIZES: SIZES };
})(typeof self !== "undefined" ? self : globalThis);
