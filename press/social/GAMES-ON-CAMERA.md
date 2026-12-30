# What we can put on camera
Everything here is real and recordable with `tools/capture.mjs` (we control the clock, the seed, the player and the camera).

**Ride the Twister** (vertical 3D, photoreal storm; the best-looking footage we have). One button. You leap between things flying round a tornado: cow, school bus, farmhouse, tractor, barn roof, trampoline (big bounce), outhouse, fridge, dumpster; strange ones: **shark (bucks you off, "It bites!")**, **UFO (lifts you)**, giant donut, gas-station dinosaur, piano, bathtub. Hang from edges by your fingertips and climb. Throw a lasso to save yourself mid-fall. Rivals ride objects and jump over to shove you off, or you land on them and boot them off ("Booted!"). Lightning charges a piece then destroys it. Feet counter climbs from 0 to 12,000 ft; at the top you fly out of the eye into sunlight. When you lose the end card says things like "Missed the piano by 2 feet" and "Local man leaves tornado at 3,400 feet". There is an autopilot, we can start at any height, and we can choose which objects appear.

**Rook & Rent** (3D chess board on an island, or a flat 2D board). Real chess, but coloured squares are for sale. Land on one, buy it, complete a colour set, build cottages up to castles, and the rival pays rent when a piece lands there. You win by checkmate **or by bankrupting them**. Five rivals: Lily (moves at random) to Victor (expert). We can set up any position, cash and ownership, then play it for real.

**King Tide** (3D medieval island war, third person). Build farms and towers, train an army, sail warships with cannons, board enemy ships, charge a stone castle, fight inside in first person with a sword. The sea rises every round and drowns low islands. We can start real matches; staging big battles is still being worked out.

**Mayor of Bad Town** (2D cartoon, yes/no cards). Best sold through the "Would you approve it?" cartoon skits: seven are finished and good (see `press/publish/EPISODES.md`: Pip's candle, Gerald Pond, Lorraine's peace offering, the hedge, the waiter, the picnic, the sausage thief). 13 to 16 seconds. They need sound and a Bad Town Games end card.

Audio is synthesised by us and baked in: no trending tracks can be attached to a scheduled post.

## Proven on camera (week 1)
- **King Tide:** the sea monster sinking a warship (event `beast`), the sea freezing over (event `winter`), the tide drowning a farm, an army running in at a castle gate. All staged with `tools/kingtide.mjs`.
- **Ride the Twister:** landing on and being bucked off the shark, lasso saves, hanging from and booting a rival off a bus, lightning on the object you are standing on, a near miss with the game's own distance, the climb out through the eye.
- **Rook & Rent:** checkmate that bankrupts the winner, a queen standing on a rented square, choosing what to sell. The board is the game's own; positions are set up.
