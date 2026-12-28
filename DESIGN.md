# Design notes

## What changed from the first version

The first version put koi made of typed words on top of realistic water. The two looks fought each other, the fish kept turning back into a title, and a toolbar sat over the pond. This version keeps only the movement of the water and rebuilds the rest.

- **One material.** Every pixel you see belongs to a character or the background. There are no fills behind the fish.
- **The grid never moves.** Fish are not made of letters that fly around. They pass under the grid and the characters change.
- **Three colors with a job.** Koi are white and vermilion, pads are green, water is a dim gray-blue.
- **No interface.** The pond fills the page. You tap it.

## Picking a character

Usual ASCII art picks by brightness alone. Here each cell is measured in six parts, and each character is described by how much ink it has in the same six parts. The closest match wins, so an edge running down to the left finds a `/` by itself.

## Swimming

- Koi beat their tail a few times and then glide. Speed comes from the beats and drains away in the water.
- The nose leads and every joint follows the one ahead. The tail beat is a wave that grows toward the tail.
- Slow fish can only turn slowly.
- Side fins fold in when a fish pushes and open when it glides or brakes.

## Feeding

Each fish notices at its own time. It swims over, stops beating, comes up to the surface and drifts the last stretch. Koi suck food in instead of biting, so the pellet is pulled to the mouth. Then the fish loses interest for a moment. One pellet belongs to one fish.

## Access

- Space and Enter feed the fish.
- With reduced motion on, fish swim slower and ripples are smaller.

## Not checked yet

Frame rate on a real phone and laptop. It was built on a machine without a graphics card.
