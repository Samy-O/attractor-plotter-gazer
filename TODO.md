# TODO

- [ ] **Tighten Shuffle.** Its check counts how many cells of a coarse 3D grid the path fills, after scaling the path to its bounding box. A slow spiral that is still decaying into a point fills many cells and passes. Require instead that the last third of the path is still as wide as the middle third, and that it keeps switching lobes at irregular intervals. That test matched the exact Lorenz condition on 138 of 153 points across the triangle.
- [ ] **Add references.** Sources for each attractor's equations and classic parameter values.
- [ ] **Explain attractors.** Basic info on what an attractor is and how it works.
- [ ] **Add inspirations.**
