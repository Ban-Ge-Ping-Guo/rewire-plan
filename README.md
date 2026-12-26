# Rewire Plan

After downloading and extracting the repository, open the [new workspace](studio/index.html) in your browser. Apply the first suggested move and check the remaining steps. The [original interface](index.html) and [architecture diagram](studio/architecture.html) also open locally.

[中文说明](README.zh-CN.md) · Compare two one-to-one signal maps and produce a reversible bench checklist. The interactive board shows which socket becomes free, what is currently parked, and which lead moves next.

![rewire-plan in the browser](docs/preview.jpg)

## Try a change

Open `index.html` in a modern browser. Load `examples/old.csv` and `examples/new.csv` or paste two maps. Step through the five operations, scrub the timeline, reverse the maps and print the checklist. Lock pin 1 and generate again to see the conflict reported before a partial plan can be used.

Use this for virtual header exercises, FPGA pin-map reviews or preparing a supervised wiring change. Pin labels are identifiers. A package pin does **not** identify a physical header without a verified board-specific mapping. Disconnect power and independently verify electrical compatibility, direction, voltage and connector orientation.

## Input and limits

Supply two unquoted fields per row, separated by a comma or tab, with 1–256 unique signals. The optional `signal,pin` header may occur once before any data. Blank lines and whole-line comments starting with `#` are skipped. An embedded `#` is rejected in the table, so `A#1` and `A#2` cannot silently collapse into the same pin.

Names are case-sensitive, 1–96 characters, using ASCII letters, digits, underscores, periods, slashes, colons, plus or minus signs and complete numeric bus indexes such as `data[0]`. Both maps must contain the same signals. Enter additional locked sockets explicitly, separated by commas or spaces. The example has no implicit numeric lock. GND is protected by its name. A conservative name check also covers common labels such as AVDD, DVSS, VCCINT and VCCAUX. Unrecognized power names and aliases require manual review.

Also accepts these static constraint forms:

- `set_property PACKAGE_PIN P9 [get_ports {data[0]}]`
- `set_location_assignment PIN_AA12 -to LED`
- `set_io LED P7`

The QSF adapter removes the PIN_ prefix. XDC braces and QSF quotes must be paired. Static constraint statements allow a trailing comment after a space or `;#`. No Tcl is executed. A small list of non-pin commands is skipped with line numbers. Unsupported syntax, aliases, collisions and incomplete maps must be resolved upstream. Editing an input invalidates the previous steps, download and print controls until the new plan validates.

## Algorithm and testing

`src/constraints.js` parses and validates. `src/plan.js` first consumes paths ending in empty sockets. When none remain the remaining permutation decomposes into cycles. Removing one lead breaks a cycle. Its socket is now free, so the cycle can be completed before parking another lead. Unchanged leads are never touched. The planner uses quadratic time and linear space for small headers. `src/app.js` replays from the immutable initial map, exports versioned JSON and prints the checklist.

Run `node --test` on Node.js 20+. Eight tests enumerate all 720 permutations of six leads, check every intermediate state and reverse direction, and exercise malformed braces, quotes, inline hash marks, protected positions and a full 256-lead rotation. To check the parser manually, paste `LED,A#1` and `LED,A#2`. The planner must reject these unsupported names and keep print and download disabled.

## Future releases

A verified board-profile layer could translate package pins to header labels and compare two Git revisions. Other extensions include printable cable tags, a separate verification pass for the final layout and adapters for additional vendor formats.
