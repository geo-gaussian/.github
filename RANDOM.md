# ⚡️ Classical Electrodynamics & Wave Propagation

This reference document validates mathematical typesetting (**AMS Euler**), vector calculus, matrix operators, diagrams, and numerical simulation code for E-Ink book rendering.

---

## 🧭 1. Maxwell's Equations in Vacuum and Matter

In classical electromagnetism, the coupled behaviour of the electric field $\mathbf{E}(\mathbf{r}, t)$ and magnetic flux density $\mathbf{B}(\mathbf{r}, t)$ is governed by four fundamental partial differential equations.

### 📐 Differential Form (Microscopic)

$$
\begin{aligned}
\nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} && \text{(Gauss's Law)} \\[6pt]
\nabla \cdot \mathbf{B} &= 0 && \text{(Gauss's Law for Magnetism)} \\[6pt]
\nabla \times \mathbf{E} &= -\frac{\partial \mathbf{B}}{\partial t} && \text{(Faraday's Law of Induction)} \\[6pt]
\nabla \times \mathbf{B} &= \mu_0 \mathbf{J} + \mu_0 \varepsilon_0 \frac{\partial \mathbf{E}}{\partial t} && \text{(Ampère–Maxwell Law)}
\end{aligned}
$$

where $\rho$ is the total volume charge density, $\mathbf{J}$ is the total current density, $\varepsilon_0 \approx 8.854 \times 10^{-12}\ \text{F}\cdot\text{m}^{-1}$ is the permittivity of free space, and $\mu_0 = 4\pi \times 10^{-7}\ \text{H}\cdot\text{m}^{-1}$ is the permeability of free space.

### 🌐 Integral Form (Macroscopic)

Applying the Divergence Theorem and Stokes' Theorem over an arbitrary closed volume $\Omega$ with boundary surface $\partial \Omega$, and an open surface $\Sigma$ with closed contour $\partial \Sigma$:

$$
\begin{aligned}
\oiint_{\partial \Omega} \mathbf{D} \cdot \mathrm{d}\mathbf{S} &= \iiint_{\Omega} \rho_{\text{free}}\,\mathrm{d}V \\[8pt]
\oiint_{\partial \Omega} \mathbf{B} \cdot \mathrm{d}\mathbf{S} &= 0 \\[8pt]
\oint_{\partial \Sigma} \mathbf{E} \cdot \mathrm{d}\boldsymbol{\ell} &= -\frac{\mathrm{d}}{\mathrm{d}t} \iint_{\Sigma} \mathbf{B} \cdot \mathrm{d}\mathbf{S} \\[8pt]
\oint_{\partial \Sigma} \mathbf{H} \cdot \mathrm{d}\boldsymbol{\ell} &= \iint_{\Sigma} \left( \mathbf{J}_{\text{free}} + \frac{\partial \mathbf{D}}{\partial t} \right) \cdot \mathrm{d}\mathbf{S}
\end{aligned}
$$

---

## 🧮 2. Vector Calculus & Wave Equation Derivation

In Cartesian coordinates $(x, y, z)$ with orthonormal basis vectors $\{\hat{\mathbf{i}}, \hat{\mathbf{j}}, \hat{\mathbf{k}}\}$, the curl operator is expressed via the determinant:

$$
\nabla \times \mathbf{E} =
\begin{vmatrix}
\hat{\mathbf{i}} & \hat{\mathbf{j}} & \hat{\mathbf{k}} \\[4pt]
\dfrac{\partial}{\partial x} & \dfrac{\partial}{\partial y} & \dfrac{\partial}{\partial z} \\[8pt]
E_x & E_y & E_z
\end{vmatrix}
= \left( \frac{\partial E_z}{\partial y} - \frac{\partial E_y}{\partial z} \right)\hat{\mathbf{i}}
+ \left( \frac{\partial E_x}{\partial z} - \frac{\partial E_z}{\partial x} \right)\hat{\mathbf{j}}
+ \left( \frac{\partial E_y}{\partial x} - \frac{\partial E_x}{\partial y} \right)\hat{\mathbf{k}}
$$

Taking the curl of Faraday's law in a source-free region (where $\rho = 0$ and $\mathbf{J} = \mathbf{0}$ are both null) and applying the vector identity $\nabla \times (\nabla \times \mathbf{E}) = \nabla(\nabla \cdot \mathbf{E}) - \nabla^2 \mathbf{E}$ yields the three-dimensional electromagnetic wave equation:

$$
\nabla^2 \mathbf{E} - \frac{1}{c^2}\frac{\partial^2 \mathbf{E}}{\partial t^2} = \mathbf{0}, \qquad c = \frac{1}{\sqrt{\mu_0 \varepsilon_0}}
$$

---

## 🧊 3. Covariant Matrix & Tensor Formulation

In special relativity, the electric and magnetic field components unify into the antisymmetric rank-2 **electromagnetic field tensor** $F^{\mu\nu}$:

$$
F^{\mu\nu} =
\begin{pmatrix}
0 & -E_x / c & -E_y / c & -E_z / c \\
E_x / c & 0 & -B_z & B_y \\
E_y / c & B_z & 0 & -B_x \\
E_z / c & -B_y & B_x & 0
\end{pmatrix}
$$

### 🔄 Lorentz Boost Along the $x$ -Axis

Transforming $F^{\mu\nu}$ into an inertial frame moving at velocity $\mathbf{v} = v\hat{\mathbf{i}}$ (where $\beta = v/c$ and $\gamma = (1 - \beta^2)^{-1/2}$ are defined) uses the matrix congruence $F'^{\mu\nu} = \Lambda^{\mu}_{\ \alpha} F^{\alpha\beta} \Lambda^{\nu}_{\ \beta}$, where:

$$
\Lambda^{\mu}_{\ \nu} =
\begin{bmatrix}
\gamma & -\gamma \beta & 0 & 0 \\
-\gamma \beta & \gamma & 0 & 0 \\
0 & 0 & 1 & 0 \\
0 & 0 & 0 & 1
\end{bmatrix}
$$

In compact index notation, all four Maxwell equations reduce to two tensor equations:

$$
\partial_\mu F^{\mu\nu} = \mu_0 J^\nu, \qquad \partial_\lambda F_{\mu\nu} + \partial_\mu F_{\nu\lambda} + \partial_\nu F_{\lambda\mu} = 0
$$

---

## 📊 4. Field Coupling & Energy Flux Pipeline

The Poynting vector $\mathbf{S} = \frac{1}{\mu_0}(\mathbf{E} \times \mathbf{B})$ describes directional energy flux density across synchronised field updates:

```mermaid
flowchart LR
  A["$$(\mathbf{\rho}, \mathbf{J})$$"] --> B["$$(\mathbf{\phi}, \mathbf{A})$$"]
  B --> C["$$\mathbf{E} = -\mathbf{\nabla}\mathbf{\phi} - \partial \mathbf{A}/\partial t$$"]
  B --> D["$$\mathbf{B} = \mathbf{\nabla} \times \mathbf{A}$$"]
  C --> E["$$\mathbf{S} = (\mathbf{E} \times \mathbf{B}) / \mu_{0}$$"]
  D --> E
```

---

## 💻 5. Numerical 1D FDTD Update Step (TypeScript)

The Finite-Difference Time-Domain (FDTD) Yee algorithm discretises Faraday's and Ampère's laws on staggered spatial and temporal grids:

```typescript
interface FdtdGrid {
  ez: Float64Array;
  hy: Float64Array;
  dx: number;
  dt: number;
}

const EPSILON_0 = 8.854187817e-12;
const MU_0 = 4 * Math.PI * 1e-7;

export function stepYee1D(grid: FdtdGrid): void {
  const { ez, hy, dx, dt } = grid;
  const ch = dt / (MU_0 * dx);
  const ce = dt / (EPSILON_0 * dx);

  // Update magnetic field H_y at half-integer time steps
  for (let i = 0; i < hy.length - 1; i++) {
    hy[i] += ch * (ez[i + 1] - ez[i]);
  }

  // Update electric field E_z at integer time steps
  for (let i = 1; i < ez.length; i++) {
    ez[i] += ce * (hy[i] - hy[i - 1]);
  }
}
```
