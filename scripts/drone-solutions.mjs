// Reference and naive solutions for the drone levels. Test-only: never import this from the app.

export const SOLUTIONS = {
  "1": {
    "solution": "Drone.harvest()\nDrone.move(right)\nDrone.harvest()\nDrone.move(right)\nDrone.harvest()\n",
    "naive": "Drone.harvest()\nDrone.harvest()\nDrone.harvest()\n"
  },
  "2": {
    "solution": "for i in range(8):\n    Drone.harvest()\n    Drone.move(right)\n",
    "naive": "for i in range(8):\n    Drone.harvest()\n"
  },
  "3": {
    "solution": "while True:\n    if Drone.can_harvest():\n        Drone.harvest()\n    Drone.move(right)\n",
    "naive": "while True:\n    Drone.harvest()\n    Drone.move(right)\n"
  },
  "4": {
    "solution": "n = Drone.size()\nfor row in range(n):\n    for col in range(n):\n        if Drone.ground() == grass:\n            Drone.flip()\n        Drone.plant(carrot)\n        Drone.move(right)\n    Drone.move(up)\n",
    "naive": "n = Drone.size()\nfor row in range(n):\n    for col in range(n):\n        Drone.flip()\n        Drone.plant(carrot)\n        Drone.move(right)\n    Drone.move(up)\n"
  },
  "5": {
    "solution": "n = Drone.size()\nfor row in range(n):\n    for col in range(n):\n        if (Drone.x() + Drone.y()) % 2 == 0:\n            Drone.plant(tree)\n        else:\n            Drone.plant(bush)\n        Drone.move(right)\n    Drone.move(up)\n",
    "naive": "n = Drone.size()\nfor row in range(n):\n    for col in range(n):\n        if (row + col) % 2 == 0:\n            Drone.plant(tree)\n        else:\n            Drone.plant(bush)\n        Drone.move(right)\n    Drone.move(up)\n"
  },
  "6": {
    "solution": "def tend():\n    if Drone.can_harvest():\n        Drone.harvest()\n        Drone.plant(carrot)\n        Drone.water()\n\nn = Drone.size()\nwhile True:\n    for row in range(n):\n        for col in range(n):\n            tend()\n            Drone.move(right)\n        Drone.move(up)\n",
    "naive": "def tend():\n    if Drone.can_harvest():\n        Drone.harvest()\n        Drone.plant(carrot)\n\nn = Drone.size()\nwhile True:\n    for row in range(n):\n        for col in range(n):\n            tend()\n            Drone.move(right)\n        Drone.move(up)\n"
  },
  "7": {
    "solution": "n = Drone.size()\npetals = []\nfor i in range(n):\n    petals.append(Drone.measure())\n    Drone.move(right)\npos = 0\nfor k in range(n):\n    best = petals.index(max(petals))\n    while pos != best:\n        Drone.move(right)\n        pos = (pos + 1) % n\n    Drone.harvest()\n    petals[best] = -1\n",
    "naive": "n = Drone.size()\nfor i in range(n):\n    Drone.harvest()\n    Drone.move(right)\n"
  },
  "8": {
    "solution": "n = Drone.size()\n\ndef sweep():\n    done = True\n    for row in range(n):\n        for col in range(n):\n            if Drone.crop() != pumpkin:\n                Drone.plant(pumpkin)\n                done = False\n            elif not Drone.can_harvest():\n                done = False\n            Drone.move(right)\n        Drone.move(up)\n    return done\n\nwhile not sweep():\n    pass\nDrone.harvest()\n",
    "naive": "n = Drone.size()\nfor row in range(n):\n    for col in range(n):\n        Drone.plant(pumpkin)\n        Drone.move(right)\n    Drone.move(up)\nwhile not Drone.can_harvest():\n    pass\nDrone.harvest()\n"
  },
  "9": {
    "solution": "n = Drone.size()\nswapped = True\nwhile swapped:\n    swapped = False\n    for i in range(n - 1):\n        here = Drone.measure()\n        Drone.move(right)\n        if Drone.measure() < here:\n            Drone.swap(left)\n            swapped = True\n    Drone.move(right)\nDrone.harvest()\n",
    "naive": "Drone.harvest()\n"
  },
  "10": {
    "solution": "turns = [up, right, down, left]\nfacing = 0\nwhile Drone.crop() != treasure:\n    for turn in [1, 0, 3, 2]:\n        d = (facing + turn) % 4\n        if Drone.can_move(turns[d]):\n            facing = d\n            break\n    Drone.move(turns[facing])\nDrone.harvest()\n",
    "naive": "import random\nturns = [up, right, down, left]\nwhile Drone.crop() != treasure:\n    Drone.move(random.choice(turns))\nDrone.harvest()\n"
  }
};
