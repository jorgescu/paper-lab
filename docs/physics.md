# The field model

## Native line

Axes are right-handed. The transverse components are Eᵧ [V/m] and H𝓏 [A/m]. At positive E and H the flux is in +x. The two signed traces show these components, scaling H by Z₀ for comparison. They represent a transverse field sampled along one spatial coordinate. There is no invented third spatial axis.

Use c = 0.299792458 m/ns, Z₀ = 376.7303134 Ω (rounded), h = Z₀H. Maxwell's curl equations reduce to ∂ₜh = −(c/μᵣ)∂ₓE and ∂ₜE = −(c/εᵣ)∂ₓh. With D = cΔt/Δx the Yee update is

```text
h[i+1/2,n+1/2] = h[i+1/2,n-1/2] - D/μ[i+1/2] (E[i+1,n] - E[i,n])
E[i,n+1]       = E[i,n] - D/ε[i] (h[i+1/2,n+1/2] - h[i-1/2,n+1/2])
```

Here ε and μ in the stencil are relative. Use Δx = 10 m/N and Δt = S Δx/vmax. The uniform staggered dispersion relation is sin(ωΔt/2) = (vΔt/Δx) sin(kΔx/2). Its real temporal branch requires vΔt/Δx ≤ 1. S ≤ 1 ensures this condition across the supported media. Stability alone says little about phase error. Cells are even so the midpoint is an E node.

The launch is an **initial condition**. At zero time E is A exp(−(x−x₀)²/(2σ²)) cos(k(x−x₀)), with σ = 0.42 m, k = 2πf/v. For h, sample the same wave half a cell ahead at negative half time and divide by the incident relative impedance. This approximates a right-going packet. The Gaussian tails and initialization can excite small spurious components. FDTD evolves the full waveform without clipping. A signed E map clips color beyond ±A. Time sampling retains at most 241 profiles including the final step. The endpoint interval can be shorter. Lines connect nodes and the map displays sample rows. Playback advances stored slices of the browser's own computation. Position sliders and CSV refer to nodes. H averages two times and adjacent faces (one face at either end). E×H is a local interpolated flux, not an invariant. After splitting, the E² centroid is not the location of either separate front.

PEC fixes E = 0. For outgoing first-order Mur, use the old neighbor plus (s−1)/(s+1) times the new neighbor minus the old boundary value inside parentheses, where s is the local vΔt/Δx. Neither Mur nor a finite window eliminates all contamination. In the homogeneous speed test, displacement of the E² centroid divided by elapsed time measures packet speed near 1.8 m of travel.

## Interface

At 5 m set ε to (1 + ε₂)/2, with μ defined at the adjacent faces. Use an identical vacuum control to record incident E one cell to the left. Subtract it from total E there to obtain reflected E. Record transmitted E one cell to the right. Compute a single-frequency DFT with exp(−iωt) from launch through incident travel distance 5−x₀+2.4 m. Divide by incident spectrum. Shift the two ratios to the interface using factors exp(4iκ₁) and exp(2i(κ₁+κ₂)), where κ = asin(sin(ωΔt/2)/s). Check complex distance from the real-valued references. This de-embedding uses grid dispersion, so the grid check is not entirely independent of the phase correction.

For lossless normal incidence Z = Z₀√(μᵣ/εᵣ), Γ = (Z₂−Z₁)/(Z₂+Z₁), τ = 1+Γ, R = |Γ|², T = (Z₁/Z₂)|τ|². These continuum flux formulas require real positive impedances. Applied to grid amplitudes they need not sum to one. The residual is a diagnostic of continuum agreement. For equal μ only, also compare with Schneider (7.96–97). Put a = Z₂ cos κ₁, b = Z₁ cos κ₂. The grid references are (a−b)/(a+b) and 2a/(a+b). Positive relative material constants are restricted to εᵣ∈[1,9], μᵣ∈[1,4]. Carrier resolution guards do not bound all frequencies in a broadband packet. Large contrasts and coarse grids can also bias the finite window.

## Standing waves and convergence

In a PEC interval of length L, k = mπ/L, fₘ = mv/(2L), E(x,t) = A sin(kx) cos(kvt). A single free mode is excited. Initialize h at −Δt/2 to (AZ₀/Z) cos(kx) S sin(kΔx/2), consistent with the discrete dispersion relation. Estimate frequency using two downward zero crossings and linear interpolation near the first antinode. There is no forced response or damping. The UI covers m = 2…10.

At common time S L/(2v), compare N left nodes after N/2 steps with the continuum field. Normalize RMS by the initial RMS A/√2. Also retain maximum error. Observed order is log₂(errorₙ/error₂ₙ). It can be misleading at special phases and is undefined below a normalized 10⁻¹² floor. Array bytes count four Float64 arrays only. Timings include grid initialization and measurement, are machine-dependent and are not benchmarks. When selecting Convergence, the cells field of the inherited baseline is superseded by the four row resolutions.

## Virtual coupling

An unloaded 1 mm high rectangle spanning one cell in xy has ∮E·dl = 0.001 m (Eright−Eleft) for normal +z. The native test compares this with the negative rate of change of magnetic flux. This is a stationary mathematical path, not the geometry of a sensor. No controller input, fault probability, terminal voltage or EMC result follows.

## Meep square · recorded

A separate 2D Maxwell problem uses a vacuum unit square, default perfect metal walls, no PML or Bloch wavevector, Ez excitation and a center probe. Separation with zero tangential E yields fL/c = √(m²+n²)/2. The (1,1) mode is nonzero at the center. Use a Gaussian centered on √2/2 with frequency width 0.24. After switch-off, Harminv samples 60 normalized time units and selects the strongest fitted mode within 0.12 of the target. This is a targeted check, not a blind spectrum search. Ez is a cell-centered Meep output array at the final time. Its sign and amplitude depend on phase and source normalization. The two previews use independent scales. The benchmark checks frequency only.

Reproduce from either project root on Debian Bookworm, with a fresh output directory or no existing square.json.

```sh
sudo apt-get update
sudo apt-get install python3-meep python3-scipy python3-matplotlib
/usr/bin/python3 field-lab/meep_square.py
```

[Original job and inputs](https://github.com/jorgescu/jorgescu.github.io/actions/runs/47494269033) · [installation](https://meep.readthedocs.io/en/latest/Installation/) · [Harminv tutorial](https://meep.readthedocs.io/en/stable/Python_Tutorials/Basics/)

Raw ZIP SHA-256 `a5d83d3bd4dd0b731992a63edef49486697924dc8c1d1d91afeea10b0199a449`. Extracted square.json SHA-256 `365a97f0ed590da246c610ad439fa3f7bc7a717ea49586ade41b55e35236262b`. Meep 1.25.0, NumPy 1.24.2, Python 3.11.2. Debian package repositories can change. The artifact is preserved independently of Actions retention. openEMS was considered but has no adapter. Neither engine inherits CST meshing or port conventions.

## CST Studio Suite 2025 · native run pending

Use an authorized Windows workstation. Select the Python interpreter with the vendor's CST interface and a valid solver license. From a writable checkout with no cst-through folder, run

```powershell
python field-lab/cst_bridge.py detect
python field-lab/cst_bridge.py run-licensed
```

The second command requests a new environment and a 50 mm WR-90 through guide with a PEC shell and vacuum bore. It places two single-mode end ports, a band from 8 to 12 GHz and E/H monitors at 10 GHz. A worker timeout limits Python to 480 s. Monitor the GUI and stop any remaining solver yourself if automation times out. Mesh creation precedes the count check and CST may remain resident. No unattended remote control or process killing is included. History generation is tested without CST. COM calls, available license, port validity, field outputs and S parameters are unverified.

Inspect mode, mesh, solver log and result tree. The runner's mesh density setting can be silently ignored, and its timeout and accuracy arguments do not enforce their advertised controls. Export one selected trace at a time. Inspect history after export. If the raw S11 file is not in **GHz, dB**, explicitly convert it using the documented export convention. Only after checking both columns and removing plain-text headers, use

```powershell
python field-lab/cst_bridge.py import-ghz-db reviewed.txt > imported.json
```

Two monotone, finite numeric columns, optional # comments. Import checks bounds and SHA-256. It does not authenticate CST or establish the accuracy of the trace. No native CST results are distributed.
