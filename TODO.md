# TODO

- [ ] **Tighten Shuffle.** Its check counts how many cells of a coarse 3D grid the path fills, after scaling the path to its bounding box. A slow spiral that is still decaying into a point fills many cells and passes. Require instead that the last third of the path is still as wide as the middle third, and that it keeps switching lobes at irregular intervals. That test matched the exact Lorenz condition on 138 of 153 points across the triangle.
- [ ] **Add references.** Sources/code snippet for each attractor equations and classic parameter values.
- [x] **Explain attractors.** Basic info on what an attractor is and how it works. Done in the About overlay (`description.md`).
- [x] **Add inspirations.** Listed in the About overlay (`description.md`).
- [ ] **Explore Gcode + serial integration.** Find a way to wrap SVG-> Gcode parser and serial sender to tool.  
- [ ] **Test low-specs mode**. For less powerful devices, constrain computation-heavy parameters to a range that provides acceptable performance, and disable some QoL features/eye candy.
- [x] **Copy a link to the current attractor.** The *Share* button (`js/share.js`).
