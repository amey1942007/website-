/* Drone-farm rules for the coding hard PS.
   Win counts live here. Player-facing wording lives in src/content/problem-statements.ts. */
(function (root) {
  "use strict";

  var DIRS = {
    North: { x: 0, y: 1 },
    South: { x: 0, y: -1 },
    East: { x: 1, y: 0 },
    West: { x: -1, y: 0 },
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

  function blank(size, ground) {
    var grid = [];
    for (var y = 0; y < size; y += 1) {
      var row = [];
      for (var x = 0; x < size; x += 1) {
        row.push({ ground: ground, entity: null, growth: 0 });
      }
      grid.push(row);
    }
    return grid;
  }

  function cloneGrid(grid) {
    return grid.map(function (row) {
      return row.map(function (cell) {
        return { ground: cell.ground, entity: cell.entity, growth: cell.growth };
      });
    });
  }

  var MATURE = { Grass: 2, Bush: 5, Carrot: 8, Pumpkin: 10, MegaPumpkin: 1 };
  var GROW = { Grass: 1, Bush: 1, Carrot: 1, Pumpkin: 1 };

  function buildLevel(id) {
    if (id === 1) {
      var grid = blank(3, "Grassland");
      var rand = mulberry32(2026);
      grid.forEach(function (row) {
        row.forEach(function (cell) {
          cell.entity = "Grass";
          cell.growth = rand() < 0.45 ? 2 : Math.floor(rand() * 2);
        });
      });
      return {
        id: 1,
        size: 3,
        budget: 80,
        grid: grid,
        inventory: {},
        goal: { type: "harvest", entity: "Grass", count: 5 },
        refund: {},
      };
    }
    if (id === 2) {
      return {
        id: 2,
        size: 4,
        budget: 220,
        grid: blank(4, "Grassland"),
        inventory: { Carrot_Seed: 10, Water: 12 },
        goal: { type: "harvest", entity: "Carrot", count: 4 },
        refund: {},
      };
    }
    if (id === 3) {
      var field = blank(6, "Grassland");
      var roll = mulberry32(77);
      field.forEach(function (row) {
        row.forEach(function (cell) {
          cell.entity = "Bush";
          cell.growth = Math.floor(roll() * 7);
        });
      });
      return {
        id: 3,
        size: 6,
        budget: 360,
        grid: field,
        inventory: {},
        goal: { type: "harvest", entity: "Bush", count: 18 },
        refund: {},
      };
    }
    if (id === 4) {
      return {
        id: 4,
        size: 4,
        budget: 420,
        grid: blank(4, "Grassland"),
        inventory: { Carrot_Seed: 6, Water: 24 },
        goal: { type: "own", entity: "Carrot", count: 10 },
        refund: { Carrot: { Carrot_Seed: 2 } },
      };
    }
    if (id === 5) {
      return {
        id: 5,
        size: 6,
        budget: 480,
        grid: blank(6, "Grassland"),
        inventory: { Pumpkin_Seed: 16, Water: 20 },
        goal: { type: "harvest", entity: "MegaPumpkin", count: 1 },
        refund: {},
      };
    }
    throw new Error("Unknown level");
  }

  function createSimulation(levelId) {
    var level = buildLevel(levelId);
    var state = {
      size: level.size,
      grid: level.grid,
      x: 0,
      y: 0,
      inventory: Object.assign({}, level.inventory),
      harvested: {},
      actions: 0,
      budget: level.budget,
      won: false,
      error: null,
      log: [],
      goal: level.goal,
      refund: level.refund,
    };

    function cell() {
      return state.grid[state.y][state.x];
    }

    function add(map, key, n) {
      map[key] = (map[key] || 0) + n;
    }

    function checkWin() {
      var goal = state.goal;
      if (goal.type === "harvest" && (state.harvested[goal.entity] || 0) >= goal.count) {
        state.won = true;
      }
      if (goal.type === "own" && (state.inventory[goal.entity] || 0) >= goal.count) {
        state.won = true;
      }
    }

    function growAll() {
      for (var y = 0; y < state.size; y += 1) {
        for (var x = 0; x < state.size; x += 1) {
          var tile = state.grid[y][x];
          if (tile.entity && GROW[tile.entity]) tile.growth += GROW[tile.entity];
        }
      }
    }

    function mergePumpkins() {
      var n = state.size;
      for (var y = 0; y <= n - 3; y += 1) {
        for (var x = 0; x <= n - 3; x += 1) {
          var ready = true;
          for (var dy = 0; dy < 3 && ready; dy += 1) {
            for (var dx = 0; dx < 3; dx += 1) {
              var tile = state.grid[y + dy][x + dx];
              if (tile.entity !== "Pumpkin" || tile.growth < MATURE.Pumpkin) {
                ready = false;
                break;
              }
            }
          }
          if (!ready) continue;
          for (var iy = 0; iy < 3; iy += 1) {
            for (var ix = 0; ix < 3; ix += 1) {
              var patch = state.grid[y + iy][x + ix];
              patch.entity = "MegaPumpkin";
              patch.growth = 9;
            }
          }
          return;
        }
      }
    }

    function snapshot(action, detail, ok) {
      var inv = {};
      Object.keys(state.inventory).forEach(function (key) {
        inv[key] = state.inventory[key];
      });
      return {
        action: action,
        detail: detail,
        ok: ok,
        drone: { x: state.x, y: state.y },
        grid: cloneGrid(state.grid),
        inventory: inv,
        actions: state.actions,
        won: state.won,
      };
    }

    function perform(action, detail, fn) {
      if (state.won) return false;
      if (state.actions >= state.budget) {
        state.error = "Action budget exceeded";
        throw new Error(state.error);
      }
      growAll();
      var ok = fn();
      state.actions += 1;
      mergePumpkins();
      checkWin();
      state.log.push(snapshot(action, detail, Boolean(ok)));
      return Boolean(ok);
    }

    function move(dir) {
      var step = DIRS[dir];
      if (!step) return perform("move", String(dir), function () { return false; });
      return perform("move", dir, function () {
        var nx = state.x + step.x;
        var ny = state.y + step.y;
        if (nx < 0 || ny < 0 || nx >= state.size || ny >= state.size) return false;
        state.x = nx;
        state.y = ny;
        return true;
      });
    }

    function till() {
      return perform("till", "", function () {
        var tile = cell();
        if (tile.entity === "MegaPumpkin") return false;
        tile.ground = "Soil";
        if (tile.entity === "Grass" || tile.entity === "Bush") {
          tile.entity = null;
          tile.growth = 0;
        }
        return true;
      });
    }

    function plant(entity) {
      return perform("plant", entity, function () {
        var tile = cell();
        if (tile.entity) return false;
        if (entity === "Carrot") {
          if (tile.ground !== "Soil") return false;
          if ((state.inventory.Carrot_Seed || 0) <= 0) return false;
          state.inventory.Carrot_Seed -= 1;
          tile.entity = "Carrot";
          tile.growth = 0;
          return true;
        }
        if (entity === "Pumpkin") {
          if (tile.ground !== "Soil") return false;
          if ((state.inventory.Pumpkin_Seed || 0) <= 0) return false;
          state.inventory.Pumpkin_Seed -= 1;
          tile.entity = "Pumpkin";
          tile.growth = 0;
          return true;
        }
        return false;
      });
    }

    function harvest() {
      return perform("harvest", "", function () {
        var tile = cell();
        if (!tile.entity) return false;
        if (tile.entity === "MegaPumpkin") {
          for (var y = 0; y < state.size; y += 1) {
            for (var x = 0; x < state.size; x += 1) {
              if (state.grid[y][x].entity === "MegaPumpkin") {
                state.grid[y][x].entity = null;
                state.grid[y][x].growth = 0;
              }
            }
          }
          add(state.inventory, "MegaPumpkin", 1);
          add(state.harvested, "MegaPumpkin", 1);
          return true;
        }
        var need = MATURE[tile.entity];
        if (!need || tile.growth < need) return false;
        var kind = tile.entity;
        add(state.inventory, kind, 1);
        add(state.harvested, kind, 1);
        var bonus = state.refund[kind];
        if (bonus) {
          Object.keys(bonus).forEach(function (key) {
            add(state.inventory, key, bonus[key]);
          });
        }
        if (kind === "Grass" || kind === "Bush") {
          tile.growth = 0;
        } else {
          tile.entity = null;
          tile.growth = 0;
        }
        return true;
      });
    }

    function useItem(item) {
      return perform("use_item", item, function () {
        if (item !== "Water") return false;
        if ((state.inventory.Water || 0) <= 0) return false;
        var tile = cell();
        if (tile.entity !== "Carrot" && tile.entity !== "Pumpkin") return false;
        state.inventory.Water -= 1;
        tile.growth += 4;
        return true;
      });
    }

    function canHarvest() {
      var tile = cell();
      if (!tile.entity) return false;
      if (tile.entity === "MegaPumpkin") return true;
      return tile.growth >= (MATURE[tile.entity] || 99);
    }

    return {
      meta: { id: level.id, size: level.size, budget: level.budget, goal: level.goal },
      snapshot: function () {
        return snapshot("idle", "", true);
      },
      move: move,
      till: till,
      plant: plant,
      harvest: harvest,
      useItem: useItem,
      flip: function () {
        return perform("flip", "", function () { return true; });
      },
      canHarvest: canHarvest,
      posX: function () { return state.x; },
      posY: function () { return state.y; },
      worldSize: function () { return state.size; },
      entityType: function () { return cell().entity; },
      groundType: function () { return cell().ground; },
      measure: function () {
        var tile = cell();
        if (!tile.entity) return null;
        return tile.growth;
      },
      numItems: function (item) { return state.inventory[item] || 0; },
      get won() { return state.won; },
      get actions() { return state.actions; },
      get budget() { return state.budget; },
      get log() { return state.log; },
      get error() { return state.error; },
      get inventory() { return state.inventory; },
      get harvested() { return state.harvested; },
    };
  }

  root.DroneEngine = { createSimulation: createSimulation };
})(typeof self !== "undefined" ? self : globalThis);
