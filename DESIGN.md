# Design notes

## The idea

Text art usually freezes a picture into characters. Here the characters come first: you give the pond your words and they become the animal. That gives everyone a pond that is theirs, and a reason to send it.

## Decisions

**The words stay readable on the fish.** Type runs in rows along the spine, nose to tail, so a koi swimming left reads like a line of text. Picking characters by brightness, the way ASCII art does, would look like a fish sooner and say nothing.

**Letters plus a thin skin.** When two fish crossed in the first build, their letters mixed and neither could be read. Now each koi has a translucent body in a darker shade of its own coat, and nearer fish cover farther ones. The skin fades when the letters are knocked loose, so stirring really looks like it takes the fish apart.

**Smaller type around the outline.** Straight rows leave a stepped edge. One line of small type follows the silhouette and cleans it up.

**The same letters make both things.** The big word is not a separate title. Each small letter has a place on a fish and a place in the word, and moves between them. Calling the koi back is the same animation in reverse.

**They eat punctuation.** Fish food made of commas keeps the pond in one material. A swallowed mark travels down the body as a bulge and then replaces one of the dots between words.

**A word always gets the same coat.** Markings are seeded by the word, so your name has a koi. Varieties are real ones, because koi keepers have already solved how to make a fish look good from above.

**Turning is tied to speed.** A fish that can spin in place looks like a cursor. Here a slow fish turns slowly, and the body follows the path of the head with a limit on how far it can bend.

## Trade-offs

- Ripples run on a small grid on the CPU. That is coarser than a GPU version, but fish and lily pads can read it, and it works the same everywhere.
- Fish pass over each other instead of avoiding every collision. Real koi pile up at feeding time too.
- Past eight words the rest is ignored. The words get too small to read as letters.
- Emoji keep their own colors, so an emoji koi has no markings.
- Only Latin letters ship with the font. Other scripts use a rounded font from the device.

## Access

- Everything works from the keyboard: type, Enter, Feed, Call back, Picture.
- With reduced motion on, fish swim at about a third of the speed, ripples are smaller, and the surface stays still.
- What the koi spell is announced to screen readers.

## Next

- Sound: a soft plop for food.
- Measure frame rate on real phones. It was built and filmed without a GPU.
