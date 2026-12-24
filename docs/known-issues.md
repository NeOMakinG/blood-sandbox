# Known issues

- Validator checks stack heights and structure, not operand types. Tracked for the wast work.
- LEB128 final-byte width is not strictly validated.
- Floats, bulk memory, reference types, multi-value blocks beyond heights: not implemented yet.
- Fuel counts control transfers and calls; long straight-line code is not metered.
